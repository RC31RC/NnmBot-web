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
        @click="clearCurrentTab"
      >
        {{ $t('notice.clear') }}
      </button>
    </div>

    <ul class="box-border flex items-end w-full h-12.5 px-3.5 border-b-d">
      <li
        v-for="(item, index) in barList"
        :key="index"
        class="h-12 leading-12 mr-5 overflow-hidden text-[13px] text-g-700 c-p select-none"
        :class="{ 'bar-active': barActiveIndex === index }"
        @click="changeBar(index)"
      >
        {{ item.name }} ({{ item.num }})
      </li>
    </ul>

    <div class="w-full h-[calc(100%-95px)]">
      <div class="h-[calc(100%-60px)] overflow-y-scroll scrollbar-thin">
        <!-- 通知 -->
        <ul v-show="barActiveIndex === 0">
          <li
            v-for="(item, index) in noticeList"
            :key="index"
            class="box-border flex-c px-3.5 py-3.5 c-p last:border-b-0 hover:bg-g-200/60"
          >
            <div
              class="size-9 leading-9 text-center rounded-lg flex-cc"
              :class="[getNoticeStyle(item.type).iconClass]"
            >
              <ArtSvgIcon class="text-lg !bg-transparent" :icon="getNoticeStyle(item.type).icon" />
            </div>
            <div class="min-w-0 flex-1 ml-3.5">
              <h4 class="text-xs font-normal leading-5 text-g-900 break-words">
                {{ item.title }}
              </h4>
              <p v-if="item.content" class="mt-1.5 text-xs text-g-600 break-words">{{
                item.content
              }}</p>
              <p class="mt-1 text-xs text-g-500">{{ item.time }}</p>
            </div>
            <div class="ml-1 shrink-0 flex flex-col items-center">
              <ElTooltip
                v-if="canReview(item) && canReviewPermission()"
                content="审核"
                placement="top"
              >
                <button
                  type="button"
                  class="size-7 rounded flex-cc text-primary hover:bg-primary/10"
                  aria-label="审核"
                  @click.stop="reviewTask(item)"
                >
                  <ArtSvgIcon icon="ri:file-search-line" class="text-base" />
                </button>
              </ElTooltip>
              <ElTooltip v-if="canDiscard(item)" content="丢弃预览" placement="top">
                <button
                  type="button"
                  class="size-7 rounded flex-cc text-danger hover:bg-danger/10"
                  aria-label="丢弃预览"
                  @click.stop="discardTask(item)"
                >
                  <ArtSvgIcon icon="ri:delete-bin-line" class="text-base" />
                </button>
              </ElTooltip>
              <ElTooltip :content="$t('notice.delete')" placement="top">
                <button
                  type="button"
                  class="size-7 rounded flex-cc text-g-500 hover:bg-g-300 hover:text-g-900"
                  :aria-label="$t('notice.delete')"
                  @click.stop="removeNotice(item)"
                >
                  <ArtSvgIcon icon="ri:close-line" class="text-base" />
                </button>
              </ElTooltip>
            </div>
          </li>
        </ul>

        <!-- 消息 -->
        <ul v-show="barActiveIndex === 1">
          <li
            v-for="(item, index) in msgList"
            :key="index"
            class="box-border flex-c px-3.5 py-3.5 c-p last:border-b-0 hover:bg-g-200/60"
          >
            <div class="w-9 h-9">
              <img :src="item.avatar" class="w-full h-full rounded-lg" />
            </div>
            <div class="w-[calc(100%-45px)] ml-3.5">
              <h4 class="text-xs font-normal leading-5.5">{{ item.title }}</h4>
              <p class="mt-1.5 text-xs text-g-500">{{ item.time }}</p>
            </div>
          </li>
        </ul>

        <!-- 待办 -->
        <ul v-show="barActiveIndex === 2">
          <li
            v-for="(item, index) in pendingList"
            :key="index"
            class="box-border px-5 py-3.5 last:border-b-0"
          >
            <h4>{{ item.title }}</h4>
            <p class="text-xs text-g-500">{{ item.time }}</p>
          </li>
        </ul>

        <!-- 空状态 -->
        <div
          v-show="currentTabIsEmpty"
          class="relative top-25 h-full text-g-500 text-center !bg-transparent"
        >
          <ArtSvgIcon icon="system-uicons:inbox" class="text-5xl" />
          <p class="mt-3.5 text-xs !bg-transparent"
            >{{ $t('notice.text[0]') }}{{ barList[barActiveIndex].name }}</p
          >
        </div>
      </div>

      <div class="relative box-border w-full px-3.5">
        <ElButton class="w-full mt-3" @click="handleViewAll" v-ripple>
          {{ $t('notice.viewAll') }}
        </ElButton>
      </div>
    </div>

    <div class="h-25"></div>
  </div>
  <ElDialog v-model="historyVisible" title="历史通知" width="min(900px, 95vw)">
    <ElTable :data="historyRecords" v-loading="historyLoading" row-key="id">
      <ElTableColumn label="标题" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">{{
          row.taskType ? taskName(row.taskType) : row.title
        }}</template>
      </ElTableColumn>
      <ElTableColumn prop="content" label="内容" min-width="260" show-overflow-tooltip />
      <ElTableColumn label="时间" width="190">
        <template #default="{ row }">{{ formatTaskTime(row.createdAt) }}</template>
      </ElTableColumn>
      <ElTableColumn label="到期时间" width="190">
        <template #default="{ row }">{{ formatTaskTime(row.expiresAt) }}</template>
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
  import { computed, onMounted, onUnmounted, ref, watch, type Ref, type ComputedRef } from 'vue'
  import { useDocumentVisibility } from '@vueuse/core'
  import { useI18n } from 'vue-i18n'
  import { useRouter } from 'vue-router'
  import { mittBus, type AdminTaskNotificationEvent } from '@/utils/sys'
  import { useAuth } from '@/hooks/core/useAuth'
  import { fetchDiscardWarframeDataset, fetchWarframePendingDatasetPreviews } from '@/api/warframe'
  import {
    fetchAdminNotices,
    fetchAdminNoticeHistory,
    dismissAdminNotice,
    dismissAllAdminNotices
  } from '@/api/admin-notice'
  import type { AdminNotice } from '@/api/admin-notice'
  import { ElMessage, ElMessageBox } from 'element-plus'

  defineOptions({ name: 'ArtNotification' })

  interface NoticeItem {
    /** 服务端的个人通知主键；进行删除时使用。 */
    id?: string
    content?: string
    /** 管理端任务标识 */
    taskId?: string
    task?: AdminTaskNotificationEvent
    /** 标题 */
    title: string
    /** 时间 */
    time: string
    /** 类型 */
    type: NoticeType
  }

  interface MessageItem {
    /** 标题 */
    title: string
    /** 时间 */
    time: string
    /** 头像 */
    avatar: string
  }

  interface PendingItem {
    /** 标题 */
    title: string
    /** 时间 */
    time: string
  }

  interface BarItem {
    /** 名称 */
    name: ComputedRef<string>
    /** 数量 */
    num: number
  }

  interface NoticeStyle {
    /** 图标 */
    icon: string
    /** icon 样式 */
    iconClass: string
  }

  type NoticeType = 'email' | 'message' | 'collection' | 'user' | 'notice'

  const { t } = useI18n()
  const router = useRouter()
  const { hasAuth } = useAuth()

  const props = defineProps<{
    value: boolean
  }>()

  const emit = defineEmits<{
    'update:value': [value: boolean]
  }>()

  const show = ref(false)
  const visible = ref(false)
  const barActiveIndex = ref(0)
  const historyVisible = ref(false)
  const historyLoading = ref(false)
  const historyCurrent = ref(1)
  const historyTotal = ref(0)
  const historyRecords = ref<AdminNotice[]>([])
  const loadHistory = async (page: number) => {
    historyLoading.value = true
    try {
      const result = await fetchAdminNoticeHistory(page)
      historyRecords.value = result.records
      historyCurrent.value = result.current
      historyTotal.value = result.total
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '读取历史通知失败')
    } finally {
      historyLoading.value = false
    }
  }

  const useNotificationData = () => {
    // 通知数据
    const noticeList = ref<NoticeItem[]>([])

    // 消息数据
    const msgList = ref<MessageItem[]>([])

    // 待办数据
    const pendingList = ref<PendingItem[]>([])

    // 标签栏数据
    const barList = computed<BarItem[]>(() => [
      {
        name: computed(() => t('notice.bar[0]')),
        num: noticeList.value.length
      },
      {
        name: computed(() => t('notice.bar[1]')),
        num: msgList.value.length
      },
      {
        name: computed(() => t('notice.bar[2]')),
        num: pendingList.value.length
      }
    ])

    return {
      noticeList,
      msgList,
      pendingList,
      barList
    }
  }

  // 样式管理
  const useNotificationStyles = () => {
    const noticeStyleMap: Record<NoticeType, NoticeStyle> = {
      email: {
        icon: 'ri:mail-line',
        iconClass: 'bg-warning/12 text-warning'
      },
      message: {
        icon: 'ri:volume-down-line',
        iconClass: 'bg-success/12 text-success'
      },
      collection: {
        icon: 'ri:heart-3-line',
        iconClass: 'bg-danger/12 text-danger'
      },
      user: {
        icon: 'ri:volume-down-line',
        iconClass: 'bg-info/12 text-info'
      },
      notice: {
        icon: 'ri:notification-3-line',
        iconClass: 'bg-theme/12 text-theme'
      }
    }

    const getNoticeStyle = (type: NoticeType): NoticeStyle => {
      const defaultStyle: NoticeStyle = {
        icon: 'ri:arrow-right-circle-line',
        iconClass: 'bg-theme/12 text-theme'
      }

      return noticeStyleMap[type] || defaultStyle
    }

    return {
      getNoticeStyle
    }
  }

  // 动画管理
  const useNotificationAnimation = () => {
    const showNotice = (open: boolean) => {
      if (open) {
        visible.value = true
        setTimeout(() => {
          show.value = true
        }, 5)
      } else {
        show.value = false
        setTimeout(() => {
          visible.value = false
        }, 350)
      }
    }

    return {
      showNotice
    }
  }

  // 标签页管理
  const useTabManagement = (
    noticeList: Ref<NoticeItem[]>,
    msgList: Ref<MessageItem[]>,
    pendingList: Ref<PendingItem[]>,
    businessHandlers: {
      handleNoticeAll: () => void
      handleMsgAll: () => void
      handlePendingAll: () => void
    }
  ) => {
    const changeBar = (index: number) => {
      barActiveIndex.value = index
    }

    // 检查当前标签页是否为空
    const currentTabIsEmpty = computed(() => {
      const tabDataMap = [noticeList.value, msgList.value, pendingList.value]

      const currentData = tabDataMap[barActiveIndex.value]
      return currentData && currentData.length === 0
    })

    const handleViewAll = () => {
      // 查看全部处理器映射
      const viewAllHandlers: Record<number, () => void> = {
        0: businessHandlers.handleNoticeAll,
        1: businessHandlers.handleMsgAll,
        2: businessHandlers.handlePendingAll
      }

      const handler = viewAllHandlers[barActiveIndex.value]
      handler?.()

      // 关闭通知面板
      emit('update:value', false)
    }

    return {
      changeBar,
      currentTabIsEmpty,
      handleViewAll
    }
  }

  // 业务逻辑处理
  const useBusinessLogic = () => {
    const handleNoticeAll = () => {
      historyVisible.value = true
      void loadHistory(1)
    }

    const handleMsgAll = () => {
      // 处理查看全部消息
      console.log('查看全部消息')
    }

    const handlePendingAll = () => {
      // 处理查看全部待办
      console.log('查看全部待办')
    }

    return {
      handleNoticeAll,
      handleMsgAll,
      handlePendingAll
    }
  }

  // 组合所有逻辑
  const { noticeList, msgList, pendingList, barList } = useNotificationData()
  const { getNoticeStyle } = useNotificationStyles()
  const { showNotice } = useNotificationAnimation()
  const { handleNoticeAll, handleMsgAll, handlePendingAll } = useBusinessLogic()
  const { changeBar, currentTabIsEmpty, handleViewAll } = useTabManagement(
    noticeList,
    msgList,
    pendingList,
    { handleNoticeAll, handleMsgAll, handlePendingAll }
  )

  const taskSequences = new Map<string, number>()
  const handledPreviews = new Set<string>()
  const validPreviewIds = ref(new Set<string>())
  const taskTypeLabels: Record<string, string> = {
    WARFRAME_OFFICIAL_REFRESH: 'Warframe 官方数据刷新',
    WARFRAME_WORLD_STATE_REFRESH: 'Warframe 世界状态刷新',
    BOT_GROUP_DISCOVERY: '机器人群组发现'
  }

  const formatTaskTime = (value: string) => {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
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

  const taskTitle = (event: AdminTaskNotificationEvent) => {
    const name = taskName(event.taskType)
    if (event.status === 'FAILED') {
      const code = event.errorCode ? ` [${event.errorCode}]` : ''
      const type = event.errorType === 'BUSINESS' ? '业务异常' : '系统异常'
      return `${name}失败 [${type}]${code}: ${event.error || event.message}`
    }
    if (event.status === 'COMPLETED') return `${name}完成: ${event.message}`
    if (event.status === 'CANCELLED') return `${name}已取消`
    if (event.status === 'QUEUED') return `${name}已排队`
    const percent = event.total > 0 ? ` (${event.percent}%)` : ''
    return `${name}${percent}: ${event.message}`
  }

  const storedNotice = (notice: AdminNotice): NoticeItem => {
    const task: AdminTaskNotificationEvent | undefined =
      notice.taskId && notice.taskType && notice.taskStatus
        ? {
            taskId: notice.taskId,
            taskType: notice.taskType,
            status: notice.taskStatus,
            stage: notice.taskStatus,
            message: notice.content,
            current: 1,
            total: 1,
            percent: 100,
            result: notice.previewId
              ? {
                  id: notice.previewId,
                  dataset: notice.previewDataset,
                  expiresAt: notice.expiresAt,
                  status: 'PENDING'
                }
              : undefined,
            sequence: 1,
            updatedAt: notice.createdAt
          }
        : undefined
    return {
      id: notice.id,
      taskId: notice.taskId,
      task,
      title: task ? taskTitle(task) : notice.title,
      content: task ? undefined : notice.content,
      time: formatTaskTime(notice.createdAt),
      type: notice.taskStatus === 'FAILED' ? 'email' : 'notice'
    }
  }

  const readNotices = async () => {
    try {
      const notices = await fetchAdminNotices()
      const stored = notices.map(storedNotice)
      const storedTaskIds = new Set(stored.map((item) => item.taskId))
      // 查询补偿覆盖终态；仅保留尚未结束、还未持久化的实时任务状态。
      const inFlight = noticeList.value.filter(
        (item) =>
          item.taskId &&
          (!item.task || item.task.status === 'QUEUED' || item.task.status === 'RUNNING') &&
          !storedTaskIds.has(item.taskId)
      )
      noticeList.value = [...inFlight, ...stored].slice(0, 100)
      const now = Date.now()
      const needsPreviewState =
        hasAuth('warframe:game:view') &&
        notices.some(
          (notice) =>
            notice.taskStatus === 'COMPLETED' &&
            notice.previewId &&
            !handledPreviews.has(notice.previewId) &&
            Date.parse(notice.expiresAt) > now &&
            notice.taskType?.startsWith('WARFRAME_OFFICIAL_REFRESH')
        )
      if (needsPreviewState) {
        try {
          const official = await fetchWarframePendingDatasetPreviews()
          validPreviewIds.value = new Set(official.map((item) => item.id))
        } catch (error) {
          console.warn('读取待审核预览状态失败', error)
        }
      } else {
        validPreviewIds.value = new Set()
      }
    } catch (error) {
      console.error('恢复管理通知失败', error)
    }
  }

  let noticesRequest: Promise<void> | undefined
  let refreshAfterRequest = false
  const reloadNotices = (taskFinished = false) => {
    if (!hasAuth('system:notification:view')) return
    if (noticesRequest) {
      refreshAfterRequest ||= taskFinished
      return
    }
    noticesRequest = readNotices().finally(() => {
      noticesRequest = undefined
      // 终态可能晚于当前查询快照，合并到下一次读取。
      if (refreshAfterRequest) {
        refreshAfterRequest = false
        reloadNotices()
      }
    })
  }

  const handleAdminTaskEvent = (event: AdminTaskNotificationEvent) => {
    const previousSequence = taskSequences.get(event.taskId) || 0
    if (event.sequence <= previousSequence) return
    taskSequences.set(event.taskId, event.sequence)

    const notice: NoticeItem = {
      taskId: event.taskId,
      task: event,
      title: taskTitle(event),
      time: formatTaskTime(event.updatedAt),
      type: event.status === 'FAILED' ? 'email' : 'notice'
    }
    const index = noticeList.value.findIndex((item) => item.taskId === event.taskId)
    if (index >= 0) noticeList.value.splice(index, 1)
    noticeList.value.unshift(notice)
    if (noticeList.value.length > 100) noticeList.value.length = 100
    if (event.status === 'COMPLETED' || event.status === 'FAILED' || event.status === 'CANCELLED') {
      reloadNotices(true)
    }
  }

  const canReview = (notice: NoticeItem) => {
    const task = notice.task
    const result = task?.result
    return (
      task?.status === 'COMPLETED' &&
      result != null &&
      typeof result === 'object' &&
      'id' in result &&
      !handledPreviews.has(String(result.id)) &&
      validPreviewIds.value.has(String(result.id)) &&
      'expiresAt' in result &&
      Date.parse(String(result.expiresAt)) > Date.now() &&
      task.taskType.startsWith('WARFRAME_OFFICIAL_REFRESH') &&
      'status' in result &&
      result.status === 'PENDING'
    )
  }
  const canReviewPermission = () => hasAuth('warframe:game:view')
  const canDiscard = (notice: NoticeItem) => canReview(notice) && hasAuth('warframe:game:refresh')
  const reviewTask = async (notice: NoticeItem) => {
    if (!canReview(notice) || !notice.taskId) return
    try {
      const preview = notice.task?.result as { id?: string } | undefined
      await router.push({
        path: '/warframe/data',
        query: { previewId: preview?.id, reviewAt: String(Date.now()) }
      })
    } finally {
      emit('update:value', false)
    }
  }

  const discardTask = async (notice: NoticeItem) => {
    if (!canDiscard(notice)) return
    const preview = notice.task?.result as { id?: string } | undefined
    if (!preview?.id) return
    try {
      await ElMessageBox.confirm(
        '丢弃后将删除该预览及其冻结差异，不能再审核采纳。',
        '丢弃待审核预览',
        { type: 'warning' }
      )
      await fetchDiscardWarframeDataset(preview.id)
      mittBus.emit('officialPreviewHandled', preview.id)
      await removeNotice(notice)
      ElMessage.success('待审核预览已丢弃')
    } catch (error) {
      if (error === 'cancel' || error === 'close') return
      ElMessage.error(error instanceof Error ? error.message : '丢弃数据预览失败')
    }
  }

  const removeNotice = async (notice: NoticeItem) => {
    try {
      if (notice.id) await dismissAdminNotice(notice.id)
      noticeList.value = noticeList.value.filter((item) => item !== notice)
      if (notice.taskId) taskSequences.delete(notice.taskId)
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '删除通知失败')
    }
  }

  const clearCurrentTab = () => {
    if (barActiveIndex.value === 0) {
      void dismissAllAdminNotices()
        .then(() => {
          noticeList.value.forEach((item) => {
            if (item.taskId) taskSequences.delete(item.taskId)
          })
          noticeList.value = []
        })
        .catch((error: unknown) =>
          ElMessage.error(error instanceof Error ? error.message : '清空通知失败')
        )
      return
    }
    if (barActiveIndex.value === 1) {
      msgList.value = []
      return
    }
    pendingList.value = []
  }

  const markPreviewHandled = (id: string) => handledPreviews.add(id)
  const visibility = useDocumentVisibility()
  watch(visibility, (state) => {
    if (state === 'visible') reloadNotices()
  })
  let noticePoller: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    mittBus.on('adminTaskEvent', handleAdminTaskEvent)
    mittBus.on('officialPreviewHandled', markPreviewHandled)
    reloadNotices()
    noticePoller = setInterval(() => {
      if (visibility.value === 'visible') reloadNotices()
    }, 30000)
  })
  onUnmounted(() => {
    refreshAfterRequest = false
    mittBus.off('adminTaskEvent', handleAdminTaskEvent)
    mittBus.off('officialPreviewHandled', markPreviewHandled)
    if (noticePoller) clearInterval(noticePoller)
  })

  // 监听属性变化
  watch(
    () => props.value,
    (newValue) => {
      showNotice(newValue)
      if (newValue) reloadNotices()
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
