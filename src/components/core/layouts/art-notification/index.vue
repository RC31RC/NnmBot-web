<!-- 通知组件 -->
<template>
  <div
    class="art-notification-panel art-card-sm !shadow-xl"
    :style="{
      transform: show ? 'scaleY(1)' : 'scaleY(0.9)',
      opacity: show ? 1 : 0
    }"
    v-show="visible"
    @click.stop
  >
    <div class="flex-cb px-3.5 mt-3.5">
      <span class="text-base font-medium text-g-800">{{ $t('notice.title') }}</span>
      <button
        type="button"
        class="text-xs text-g-800 px-1.5 py-1 c-p select-none rounded hover:bg-g-200"
        :disabled="!counts[active] || busy"
        @click="clearCurrentTab"
      >
        {{ $t('notice.clear') }}
      </button>
    </div>

    <div class="flex items-end w-full h-12 px-3.5 border-b-d">
      <button
        v-for="(channel, index) in channels"
        :key="channel"
        type="button"
        class="h-12 mr-5 text-[13px] text-g-700 c-p select-none"
        :class="{ 'bar-active': active === channel }"
        :aria-pressed="active === channel"
        @click="active = channel"
      >
        {{ tabNames[index] }} ({{ counts[channel] }})
      </button>
    </div>
    <div class="w-full h-[calc(100%-95px)]">
      <div :key="active" class="h-[calc(100%-60px)] overflow-y-auto scrollbar-thin">
        <ul v-if="items.length">
          <li
            v-for="item in items"
            :key="item.id || item.taskId"
            class="box-border flex items-start px-3.5 py-3.5 hover:bg-g-200/60"
          >
            <div class="size-9 shrink-0 rounded-lg flex-cc" :class="iconFor(item).color">
              <ArtSvgIcon class="text-lg" :icon="iconFor(item).icon" />
            </div>
            <div class="min-w-0 flex-1 ml-3.5">
              <h4 class="text-sm font-medium text-g-900 break-words">{{ item.title }}</h4>
              <p
                v-if="item.content"
                class="mt-1 text-xs leading-5 text-g-700 whitespace-pre-wrap break-words"
                >{{ item.content }}</p
              >
              <p class="mt-1 text-xs text-g-500">{{ formatTaskTime(item.createdAt) }}</p>
              <div v-if="canReview(item)" class="mt-2">
                <ElButton link type="primary" @click="reviewTask(item)">审核预览</ElButton>
                <ElButton
                  v-if="hasAuth('warframe:game:refresh')"
                  link
                  type="danger"
                  @click="discardTask(item)"
                  >丢弃预览</ElButton
                >
              </div>
            </div>
            <button
              type="button"
              class="ml-1 size-7 shrink-0 rounded flex-cc text-g-500 hover:bg-g-300 hover:text-g-900"
              :aria-label="$t('notice.delete')"
              :disabled="busy"
              @click="removeNotice(item)"
            >
              <ArtSvgIcon icon="ri:close-line" class="text-base" />
            </button>
          </li>
        </ul>
        <div v-else class="flex-cc flex-col h-full text-g-500">
          <ArtSvgIcon icon="ri:inbox-line" class="text-4xl" />
          <p class="mt-3.5 text-xs">{{ $t('notice.text[0]') }}{{ activeName }}</p>
        </div>
      </div>
      <div class="px-3.5">
        <ElButton class="w-full mt-3" @click="handleViewAll" v-ripple>
          {{ $t('notice.viewAll') }}{{ activeName }}
        </ElButton>
      </div>
    </div>
  </div>
  <ElDialog
    v-model="historyVisible"
    :title="activeName + (active === 'MESSAGE' ? '记录（已结束任务）' : '记录')"
    append-to-body
    width="min(900px, 95vw)"
  >
    <ElTable :data="historyRecords" v-loading="historyLoading" row-key="id">
      <ElTableColumn label="标题" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">{{ noticeTitle(row) }}</template>
      </ElTableColumn>
      <ElTableColumn prop="content" label="内容" min-width="260" show-overflow-tooltip />
      <ElTableColumn label="时间" width="190">
        <template #default="{ row }">{{ formatTaskTime(row.createdAt) }}</template>
      </ElTableColumn>
      <ElTableColumn label="到期时间" width="190">
        <template #default="{ row }">{{ formatTaskTime(row.expiresAt) }}</template>
      </ElTableColumn>
      <ElTableColumn v-if="active === 'TODO'" label="操作" width="100" fixed="right">
        <template #default="{ row }">
          <ElButton v-if="canReview(row)" link type="primary" @click="reviewTask(row)"
            >审核预览</ElButton
          >
        </template>
      </ElTableColumn>
    </ElTable>
    <ElPagination
      :current-page="historyCurrent"
      :page-size="20"
      :total="historyTotal"
      layout="prev, pager, next, total"
      class="mt-4"
      @current-change="loadHistory"
    />
  </ElDialog>
</template>

<script setup lang="ts">
  import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
  import { useDocumentVisibility } from '@vueuse/core'
  import { useI18n } from 'vue-i18n'
  import { useRouter } from 'vue-router'
  import { mittBus, type AdminTaskNotificationEvent } from '@/utils/sys'
  import { useAuth } from '@/hooks/core/useAuth'
  import { fetchDiscardWarframeDataset } from '@/api/warframe'
  import {
    fetchAdminNotices,
    fetchAdminNoticeHistory,
    dismissAdminNotice,
    dismissAllAdminNotices
  } from '@/api/admin-notice'
  import type { AdminNotice, AdminNoticeInbox, NoticeChannel } from '@/api/admin-notice'
  import { ElMessage, ElMessageBox } from 'element-plus'

  defineOptions({ name: 'ArtNotification' })

  const props = defineProps<{ value: boolean }>()
  const emit = defineEmits<{ 'update:value': [value: boolean]; count: [total: number] }>()
  const { t } = useI18n()
  const router = useRouter()
  const { hasAuth } = useAuth()
  const show = ref(false)
  const visible = ref(false)
  const busy = ref(false)
  const channels: NoticeChannel[] = ['NOTICE', 'MESSAGE', 'TODO']
  const active = ref<NoticeChannel>('NOTICE')
  const tabNames = computed(() => channels.map((_, i) => t('notice.bar[' + i + ']')))
  const activeName = computed(() => tabNames.value[channels.indexOf(active.value)])
  const inbox = ref<AdminNoticeInbox>({ records: [], totals: { NOTICE: 0, MESSAGE: 0, TODO: 0 } })
  const running = ref(new Map<string, AdminTaskNotificationEvent>())
  const counts = computed(() => ({
    ...inbox.value.totals,
    MESSAGE: inbox.value.totals.MESSAGE + running.value.size
  }))
  watch(counts, (value) => emit('count', value.NOTICE + value.MESSAGE + value.TODO), {
    immediate: true
  })

  type InboxItem = Pick<
    AdminNotice,
    'channel' | 'title' | 'content' | 'createdAt' | 'taskId' | 'previewId'
  > &
    Partial<Pick<AdminNotice, 'id' | 'expiresAt' | 'taskStatus'>>

  const taskTypeLabels: Record<string, string> = {
    WARFRAME_OFFICIAL_REFRESH: 'Warframe 官方数据刷新',
    WARFRAME_WORLD_STATE_REFRESH: 'Warframe 世界状态刷新',
    BOT_GROUP_DISCOVERY: '机器人群组发现'
  }

  const formatTaskTime = (value: string) => {
    const date = new Date(value)
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString('zh-CN', {
          timeZone: 'Asia/Shanghai',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        })
  }

  const taskName = (taskType: string) => {
    if (taskType.startsWith('WARFRAME_OFFICIAL_APPLY:')) return 'Warframe 官方 JSON 采纳入库'
    if (taskType.startsWith('WARFRAME_OFFICIAL_REFRESH_ALL:')) return 'Warframe 官方数据全量刷新'
    if (taskType.startsWith('WARFRAME_OFFICIAL_REFRESH:')) return 'Warframe 官方数据单文件刷新'
    const memberRefreshPrefix = 'BOT_GROUP_MEMBER_REFRESH:'
    if (taskType.startsWith(memberRefreshPrefix)) {
      return `群组 ${taskType.slice(memberRefreshPrefix.length)} 成员刷新`
    }
    return taskTypeLabels[taskType] || taskType
  }

  const statusNames = { FAILED: '失败', COMPLETED: '完成', CANCELLED: '已取消' }
  const noticeTitle = (notice: AdminNotice) => {
    if (!notice.taskType || !notice.taskStatus) return notice.title
    const status = notice.channel === 'TODO' ? '待审核' : statusNames[notice.taskStatus]
    return taskName(notice.taskType) + ' · ' + status
  }
  const iconFor = (item: InboxItem) => {
    if (item.channel === 'NOTICE')
      return { icon: 'ri:notification-3-line', color: 'bg-theme/12 text-theme' }
    if (item.channel === 'TODO')
      return { icon: 'ri:file-search-line', color: 'bg-warning/12 text-warning' }
    if (item.taskStatus === 'FAILED')
      return { icon: 'ri:error-warning-line', color: 'bg-danger/12 text-danger' }
    if (item.taskStatus === 'COMPLETED')
      return { icon: 'ri:checkbox-circle-line', color: 'bg-success/12 text-success' }
    return { icon: 'ri:message-3-line', color: 'bg-info/12 text-info' }
  }
  const items = computed<InboxItem[]>(() => {
    const saved = inbox.value.records
      .filter((item) => item.channel === active.value)
      .map((item) => ({ ...item, title: noticeTitle(item) }))
    if (active.value !== 'MESSAGE') return saved
    const live = Array.from(running.value.values())
      .reverse()
      .map(
        (event): InboxItem => ({
          channel: 'MESSAGE',
          taskId: event.taskId,
          title: taskName(event.taskType) + (event.status === 'QUEUED' ? ' · 排队中' : ' · 进行中'),
          content: event.message + (event.total > 0 ? ' (' + event.percent + '%)' : ''),
          createdAt: event.updatedAt
        })
      )
    return [...live, ...saved]
  })

  const historyVisible = ref(false)
  const historyLoading = ref(false)
  const historyRecords = ref<AdminNotice[]>([])
  const historyCurrent = ref(1)
  const historyTotal = ref(0)
  let historyRequest = 0
  const loadHistory = async (page: number) => {
    const request = ++historyRequest
    historyLoading.value = true
    try {
      const result = await fetchAdminNoticeHistory(active.value, page)
      if (request !== historyRequest) return
      historyRecords.value = result.records
      historyTotal.value = result.total
      historyCurrent.value = result.current
    } catch {
      // 请求层展示失败提示，保留当前页。
    } finally {
      if (request === historyRequest) historyLoading.value = false
    }
  }
  const handleViewAll = () => {
    emit('update:value', false)
    historyRecords.value = []
    historyTotal.value = 0
    historyVisible.value = true
    void loadHistory(1)
  }

  // 服务端负责终态、权限和审核状态。实时进度只保留在消息栏，避免同一任务在多栏计数。
  let refreshing = false
  let refreshAgain = false
  let disposed = false
  const reloadNotices = async () => {
    if (disposed) return
    if (refreshing) {
      refreshAgain = true
      return
    }
    refreshing = true
    try {
      const snapshot = await fetchAdminNotices()
      if (disposed) return
      for (const item of snapshot.records) {
        if (item.taskId) running.value.delete(item.taskId)
      }
      inbox.value = snapshot
    } catch {
      // 短暂断网时保留上一次成功读取的收件箱。
    } finally {
      refreshing = false
      if (refreshAgain) {
        refreshAgain = false
        void reloadNotices()
      }
    }
  }
  // 仅保留有限的近期序列号和活动任务，防止长期开启管理页导致内存持续增长。
  const sequences = new Map<string, number>()
  let syncTimer: ReturnType<typeof setTimeout>
  const handleAdminTaskEvent = (event: AdminTaskNotificationEvent) => {
    if (event.sequence <= (sequences.get(event.taskId) ?? -1)) return
    sequences.delete(event.taskId)
    sequences.set(event.taskId, event.sequence)
    if (sequences.size > 200) sequences.delete(sequences.keys().next().value!)
    running.value.delete(event.taskId)
    if (event.status === 'QUEUED' || event.status === 'RUNNING') {
      running.value.set(event.taskId, event)
      if (running.value.size > 100) running.value.delete(running.value.keys().next().value!)
      return
    }
    // SSE 可能早于事务提交到达，合并短时间内多个终态事件的读取。
    clearTimeout(syncTimer)
    syncTimer = setTimeout(reloadNotices, 400)
  }

  const canReview = (item: InboxItem) =>
    item.channel === 'TODO' &&
    item.previewId &&
    item.expiresAt &&
    Date.parse(item.expiresAt) > Date.now() &&
    hasAuth('warframe:game:view')
  const reviewTask = async (item: InboxItem) => {
    if (!canReview(item)) return
    historyVisible.value = false
    emit('update:value', false)
    await router.push({
      path: '/warframe/data',
      query: { previewId: item.previewId, reviewAt: String(Date.now()) }
    })
  }
  const discardTask = async (item: InboxItem) => {
    if (!item.previewId || !canReview(item) || !hasAuth('warframe:game:refresh')) return
    const confirmed = await ElMessageBox.confirm(
      '丢弃后将删除该预览及其冻结差异，不能再审核采纳。',
      '丢弃待审核预览',
      { type: 'warning' }
    ).catch(() => false)
    if (!confirmed) return
    try {
      await fetchDiscardWarframeDataset(item.previewId)
      mittBus.emit('officialPreviewHandled', item.previewId)
      ElMessage.success('待审核预览已丢弃')
    } catch {
      // 预览可能已由另一名管理员处理，重新核实状态。
      syncInbox()
    }
  }
  const removeNotice = async (item: InboxItem) => {
    if (busy.value) return
    if (!item.id) {
      if (item.taskId) running.value.delete(item.taskId)
      return
    }
    busy.value = true
    try {
      await dismissAdminNotice(item.id)
      await reloadNotices()
    } catch {
      // 请求层已提示失败，保留当前收件箱。
    } finally {
      busy.value = false
    }
  }
  const clearCurrentTab = async () => {
    const channel = active.value
    const confirmed = await ElMessageBox.confirm(
      '仅清空你在「' + activeName.value + '」中的提醒，任务和审核数据会保留。',
      '清空当前栏目',
      { type: 'warning' }
    ).catch(() => false)
    if (!confirmed || busy.value) return
    busy.value = true
    try {
      await dismissAllAdminNotices(channel)
      if (channel === 'MESSAGE') running.value.clear()
      await reloadNotices()
    } catch {
      // 请求层已提示失败，保留当前收件箱。
    } finally {
      busy.value = false
    }
  }

  const visibility = useDocumentVisibility()
  const syncInbox = () => {
    void reloadNotices()
    if (historyVisible.value) void loadHistory(historyCurrent.value)
  }
  watch(visibility, (state) => {
    if (state === 'visible') syncInbox()
  })
  let noticePoller: ReturnType<typeof setInterval>
  let animationTimer: ReturnType<typeof setTimeout>
  onMounted(() => {
    mittBus.on('adminTaskEvent', handleAdminTaskEvent)
    mittBus.on('officialPreviewHandled', syncInbox)
    mittBus.on('adminNoticePublished', syncInbox)
    syncInbox()
    noticePoller = setInterval(() => {
      if (visibility.value === 'visible') syncInbox()
    }, 30000)
  })
  onUnmounted(() => {
    disposed = true
    mittBus.off('adminTaskEvent', handleAdminTaskEvent)
    mittBus.off('officialPreviewHandled', syncInbox)
    mittBus.off('adminNoticePublished', syncInbox)
    clearInterval(noticePoller)
    clearTimeout(syncTimer)
    clearTimeout(animationTimer)
  })
  watch(
    () => props.value,
    (open) => {
      clearTimeout(animationTimer)
      if (open) {
        if (!counts.value[active.value]) {
          active.value = channels.find((channel) => counts.value[channel] > 0) ?? 'NOTICE'
        }
        visible.value = true
        animationTimer = setTimeout(() => {
          show.value = true
        }, 5)
        void reloadNotices()
      } else {
        show.value = false
        animationTimer = setTimeout(() => {
          visible.value = false
        }, 350)
      }
    }
  )
</script>

<style scoped>
  @reference '@styles/core/tailwind.css';

  .art-notification-panel {
    @apply absolute 
    top-14.5 
    right-5 
    w-90 
    h-125 
    overflow-hidden 
    transition-all 
    duration-300
    origin-top 
    will-change-[top,left] 
    max-[640px]:top-[65px]
    max-[640px]:right-0
    max-[640px]:w-full 
    max-[640px]:h-[80vh];
  }

  .bar-active {
    color: var(--theme-color) !important;
    border-bottom: 2px solid var(--theme-color);
  }

  .scrollbar-thin::-webkit-scrollbar {
    width: 5px !important;
  }

  .dark .scrollbar-thin::-webkit-scrollbar-track {
    background-color: var(--default-box-color);
  }

  .dark .scrollbar-thin::-webkit-scrollbar-thumb {
    background-color: #222 !important;
  }
</style>
