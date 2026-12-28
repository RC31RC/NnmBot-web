<template>
  <div class="art-full-height bot-group-page">
    <div class="art-table-card art-card group-page-shell p-5" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="groupColumnChecks"
        :loading="loading"
        :layout="tableHeaderLayout"
        :table-controls-target="tableControlsTarget"
        full-class="group-page-shell"
        show-mobile-controls
        @refresh="() => loadGroups(true)"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">群组管理</h2>
            <p class="m-0 mt-1 text-sm text-g-600">
              群聊须启用逻辑群组及对应的机器人绑定，才能接收命令
            </p>
          </div>
        </template>
        <template #right>
          <div class="group-header-actions">
            <div class="group-header-buttons">
              <ElButton v-auth="'bot:group:update'" type="primary" @click="openCreate">
                <ArtSvgIcon icon="ri:add-line" class="mr-1" />
                新增群组
              </ElButton>
              <ElButton v-auth="'bot:notification:send'" @click="notificationVisible = true">
                <ArtSvgIcon icon="ri:notification-3-line" class="mr-1" />
                文字通知
              </ElButton>
              <ElButton
                v-auth="'bot:notification:preview'"
                @click="$router.push('/bot-management/notification')"
              >
                <ArtSvgIcon icon="ri:edit-box-line" class="mr-1" />
                编辑群组通知
              </ElButton>
            </div>
            <div class="group-view-controls">
              <div ref="tableControlsTarget" class="group-table-controls"></div>
              <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
            </div>
          </div>
        </template>
      </ArtTableHeader>

      <div v-if="effectiveView === 'card'" class="group-list mt-5">
        <div v-if="loading && groups.length === 0" class="group-loading-list">
          <ArtRecordCard v-for="index in 4" :key="index" class="group-loading-card">
            <ElSkeleton :rows="2" animated />
          </ArtRecordCard>
        </div>

        <ElEmpty v-else-if="!loading && groups.length === 0" description="暂无逻辑群组" />

        <div v-else class="group-card-list">
          <ArtRecordCard
            v-for="group in groups"
            :key="group.id"
            class="group-panel"
            :hover-lift="!isGroupExpanded(group.id)"
            tabindex="0"
            @click="toggleGroup(group.id)"
            @keydown.enter.self.prevent="toggleGroup(group.id)"
            @keydown.space.self.prevent="toggleGroup(group.id)"
          >
            <div class="group-panel-header">
              <div class="group-panel-main">
                <div class="group-panel-title">
                  <span class="text-base font-medium">{{ group.name }}</span>
                  <ElTag :type="group.enabled ? 'success' : 'info'" effect="plain" size="small">
                    {{ group.enabled ? '启用' : '停用' }}
                  </ElTag>
                </div>
                <div class="group-panel-summary">
                  已绑定 {{ group.bots.length }} 个机器人，成员 {{ group.memberCount }} 人
                  <span v-if="group.description">，{{ group.description }}</span>
                </div>
                <div v-if="group.oneBotGroupId" class="text-xs text-g-600">
                  QQ群号 {{ group.oneBotGroupId }}
                </div>
                <div class="truncate text-xs text-g-600" :title="group.qqOfficialGroupOpenid">
                  群 OpenID {{ group.qqOfficialGroupOpenid || '未登记' }}
                </div>
              </div>

              <div class="group-panel-statistics">
                <div class="group-stat">
                  <span>机器人</span>
                  <strong>{{ group.bots.length }}</strong>
                </div>
                <div class="group-stat">
                  <span>成员</span>
                  <strong>{{ group.memberCount }}</strong>
                </div>
                <ArtSvgIcon
                  icon="ri:arrow-down-s-line"
                  class="group-expand-icon"
                  :class="{ 'is-expanded': isGroupExpanded(group.id) }"
                />
              </div>
            </div>

            <div
              class="group-panel-fold"
              :class="{ 'is-open': isGroupExpanded(group.id) }"
              :inert="!isGroupExpanded(group.id)"
            >
              <div class="group-panel-fold__clip">
                <div v-if="visitedGroupIds.has(group.id)" class="group-panel-content" @click.stop>
                  <div class="group-panel-toolbar">
                    <h3 class="m-0 text-sm font-medium text-g-800">机器人绑定</h3>
                    <div class="group-panel-actions">
                      <ElButton
                        v-auth="'bot:group:view'"
                        link
                        type="primary"
                        @click.stop="showMembers(group)"
                      >
                        <ArtSvgIcon icon="ri:group-line" class="mr-1" />
                        成员
                      </ElButton>
                      <ElButton
                        v-auth="'bot:group:update'"
                        link
                        type="primary"
                        @click.stop="openEdit(group)"
                      >
                        <ArtSvgIcon icon="ri:edit-line" class="mr-1" />
                        编辑
                      </ElButton>
                      <ElButton
                        v-auth="'bot:group:update'"
                        link
                        type="primary"
                        @click.stop="openBind(group)"
                      >
                        <ArtSvgIcon icon="ri:add-line" class="mr-1" />
                        绑定机器人
                      </ElButton>
                      <ElButton
                        v-auth="'bot:group:delete'"
                        link
                        type="danger"
                        :loading="deletingGroupId === group.id"
                        @click.stop="remove(group)"
                      >
                        <ArtSvgIcon icon="ri:delete-bin-line" class="mr-1" />
                        删除
                      </ElButton>
                    </div>
                  </div>

                  <GroupBindingList
                    :bindings="group.bots"
                    :can-update="hasAuth('bot:group:update')"
                    :saving-ids="bindingSavingIds"
                    :unbinding-id="unbindingId"
                    @update="(binding, changes) => updateBinding(group, binding, changes)"
                    @unbind="(binding) => unbind(group, binding)"
                  />
                </div>
              </div>
            </div>

            <div
              class="group-panel-fold"
              :class="{ 'is-open': !isGroupExpanded(group.id) }"
              :inert="isGroupExpanded(group.id)"
            >
              <div class="group-panel-fold__clip">
                <div class="group-panel-footer">
                  <ElSwitch
                    :model-value="group.enabled"
                    :disabled="!hasAuth('bot:group:update') || updatingGroupId !== undefined"
                    :loading="updatingGroupId === group.id"
                    @click.stop
                    @change="updateGroup(group, $event === true)"
                  />
                  <span class="text-sm text-g-600"
                    >群组{{ group.enabled ? '已启用' : '已停用' }}</span
                  >
                  <ElButton
                    v-auth="'bot:group:view'"
                    link
                    type="primary"
                    class="ml-auto"
                    @click.stop="showMembers(group)"
                  >
                    查看成员
                  </ElButton>
                  <ElButton link type="primary" @click.stop="routingGroupId = group.id"
                    >查看绑定</ElButton
                  >
                </div>
              </div>
            </div>
          </ArtRecordCard>
        </div>
      </div>

      <ArtTable
        v-else
        :mobile-card="false"
        :loading="loading"
        loading-mode="skeleton"
        :data="groups"
        :columns="groupColumns"
        row-key="id"
      >
        <template #enabled="{ row }">
          <ElSwitch
            :model-value="row.enabled"
            :disabled="!hasAuth('bot:group:update') || updatingGroupId !== undefined"
            :loading="updatingGroupId === row.id"
            @change="updateGroup(row, $event === true)"
          />
        </template>
        <template #bots="{ row }">
          <button
            type="button"
            class="cursor-pointer text-theme hover:underline"
            @click="routingGroupId = row.id"
          >
            {{ row.bots.length }} 条绑定
          </button>
        </template>
        <template #memberCount="{ row }">
          <span>{{ row.memberCount }}</span>
        </template>
        <template #operation="{ row }">
          <ArtTableActions>
            <ArtButtonTable
              v-if="hasAuth('bot:group:view')"
              type="view"
              icon="ri:settings-3-line"
              title="查看绑定"
              @click="routingGroupId = row.id"
            />
            <ArtButtonTable
              v-if="hasAuth('bot:group:view')"
              type="view"
              icon="ri:group-line"
              title="查看成员"
              @click="showMembers(row)"
            />
            <ArtButtonTable
              v-if="hasAuth('bot:group:update')"
              type="edit"
              title="编辑群组"
              @click="openEdit(row)"
            />
            <ArtButtonTable
              v-if="hasAuth('bot:group:delete')"
              type="delete"
              title="删除群组"
              :loading="deletingGroupId === row.id"
              @click="remove(row)"
            />
          </ArtTableActions>
        </template>
      </ArtTable>
    </div>

    <ElDialog
      :model-value="routingGroupId !== undefined"
      append-to-body
      :title="`${routingGroup?.name || '群组'}的机器人绑定`"
      :width="viewportWidth <= 784 ? 'calc(100vw - 24px)' : '760px'"
      @close="routingGroupId = undefined"
    >
      <div v-if="routingGroup" class="mb-3 space-y-1 text-sm">
        <div>QQ群号 {{ routingGroup.oneBotGroupId || '未登记' }}</div>
        <div class="break-all">群 OpenID {{ routingGroup.qqOfficialGroupOpenid || '未登记' }}</div>
      </div>
      <GroupBindingList
        v-if="routingGroup"
        :bindings="routingGroup.bots"
        :can-update="hasAuth('bot:group:update')"
        :saving-ids="bindingSavingIds"
        :unbinding-id="unbindingId"
        @update="
          (binding, changes) => routingGroup && updateBinding(routingGroup, binding, changes)
        "
        @unbind="(binding) => routingGroup && unbind(routingGroup, binding)"
      />
      <template #footer>
        <ElButton
          v-if="routingGroup && hasAuth('bot:group:update')"
          type="primary"
          @click="openBind(routingGroup)"
        >
          添加绑定
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="groupDialogVisible"
      append-to-body
      :title="editing ? '编辑逻辑群组' : '新增逻辑群组'"
      :width="viewportWidth <= 504 ? 'calc(100vw - 24px)' : '480px'"
    >
      <ElForm
        v-if="groupForm"
        :label-position="viewportWidth <= 544 ? 'top' : 'right'"
        label-width="106px"
      >
        <ElFormItem label="群组名称">
          <ElInput v-model="groupForm.name" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="说明">
          <ElInput v-model="groupForm.description" maxlength="255" />
        </ElFormItem>
        <ElFormItem label="图片主题">
          <ElSelect
            v-model="groupForm.templateThemeId"
            class="w-full"
            filterable
            placeholder="选择群聊命令的图片主题"
          >
            <ElOption
              v-for="theme in themes"
              :key="theme.id"
              :value="theme.id"
              :label="theme.defaultTheme ? `${theme.name}（默认）` : theme.name"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="QQ群号">
          <ElInput
            v-model="groupForm.oneBotGroupId"
            :disabled="Boolean(editing?.bots.length)"
            inputmode="numeric"
            placeholder="填写真实 QQ 群号"
          />
        </ElFormItem>
        <ElFormItem label="启用">
          <ElSwitch v-model="groupForm.enabled" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="groupDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" @click="saveGroup">保存</ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="bindDialogVisible"
      append-to-body
      title="添加机器人绑定"
      :width="viewportWidth <= 544 ? 'calc(100vw - 24px)' : '520px'"
    >
      <ElForm v-if="bindingGroup" label-width="100px">
        <ElFormItem label="逻辑群组">
          <span class="font-medium">{{ bindingGroup?.name }}</span>
        </ElFormItem>
        <ElFormItem label="机器人实例">
          <ElSelect
            v-model="selectedInstanceId"
            :loading="loadingBindings"
            :disabled="loadingBindings || saving || !availableInstances.length"
            class="w-full"
            placeholder="选择机器人实例"
            no-data-text="暂无可绑定的实例"
          >
            <ElOption
              v-for="instance in availableInstances"
              :key="instance.id"
              :label="`${instance.displayName} · ${platformLabel(instance.platform)} · ${instance.botAccountId}`"
              :value="instance.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem v-if="bindInstance" label="真实群聊">
          <span class="break-all">QQ群号 {{ bindingGroup?.oneBotGroupId }}</span>
        </ElFormItem>
        <ElAlert
          v-if="bindInstance?.platform === 'QQ_OFFICIAL'"
          :title="`绑定后在 QQ 群里 @ 机器人，发送「激活 ${bindingGroup?.oneBotGroupId}」登记群 OpenID。`"
          type="info"
          :closable="false"
          class="mb-4"
        />
        <ElAlert
          v-if="!loadingBindings && !availableInstances.length"
          :title="bindingHint"
          type="info"
          :closable="false"
          class="mb-4"
        />
      </ElForm>
      <template #footer>
        <ElButton @click="bindDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" :disabled="!bindInstance" @click="saveBinding"
          >绑定</ElButton
        >
      </template>
    </ElDialog>

    <ElDialog
      v-model="membersVisible"
      append-to-body
      class="member-dialog"
      :title="`${memberGroup?.name || '群组'}成员`"
      :width="memberDialogWidth"
    >
      <div class="group-member-toolbar">
        <ElInput
          v-model="memberSearch"
          clearable
          aria-label="搜索成员"
          placeholder="搜索 QQ 号或成员 OpenID"
          class="group-member-search"
        >
          <template #prefix><ArtSvgIcon icon="ri:search-line" /></template>
        </ElInput>
        <ElButton
          v-if="memberGroup"
          class="group-member-refresh"
          :disabled="membersLoading"
          :loading="refreshingGroupId === memberGroup.id"
          @click="refreshMembers(memberGroup)"
        >
          <ArtSvgIcon icon="ri:refresh-line" class="mr-1" />
          刷新成员
        </ElButton>
      </div>
      <ArtTable
        :loading="membersLoading"
        loading-mode="skeleton"
        v-if="membersLoading || filteredMembers.length"
        :data="filteredMembers"
        :columns="memberColumns"
        :max-height="memberTableMaxHeight"
        row-key="id"
        class="member-table"
      >
        <template #qqId="{ row }">
          <span class="font-mono">{{ row.qqId || '-' }}</span>
        </template>
        <template #memberOpenid="{ row }">
          <ElText truncated :title="row.memberOpenid || '-'">
            {{ row.memberOpenid || '-' }}
          </ElText>
        </template>
        <template #qqBoundAt="{ row }">{{ formatDateTime(row.qqBoundAt) }}</template>
        <template #points="{ row }">
          <ElInputNumber
            v-model="row.points"
            class="member-points-input"
            :min="0"
            :precision="0"
            controls-position="right"
            size="small"
            :disabled="!hasAuth('bot:group:update') || memberPointsSavingId !== undefined"
            @change="(points, previous) => updateMemberPoints(row, points, previous)"
          />
        </template>
        <template #enabled="{ row }">
          <ElSwitch
            :model-value="row.enabled"
            :disabled="!hasAuth('bot:group:update') || memberSavingId !== undefined"
            :loading="memberSavingId === row.id"
            @change="updateMember(row, $event === true)"
          />
        </template>
        <template #memberActions="{ row }">
          <ElButton v-auth="'bot:group:view'" type="primary" link @click="openSubscriptions(row)"
            >订阅管理</ElButton
          >
          <ElButton
            v-auth="'bot:group:delete'"
            type="danger"
            link
            :loading="memberDeletingId === row.id"
            @click="removeMember(row)"
          >
            删除
          </ElButton>
        </template>
      </ArtTable>
      <ElEmpty v-else :description="members.length ? '未找到匹配的成员' : '暂无成员记录'" />
    </ElDialog>
    <MemberSubscriptionsDialog
      v-model="subscriptionsVisible"
      :group-id="memberGroup?.id"
      :member="subscriptionMember"
    />
    <GroupNotificationDialog v-model="notificationVisible" :groups="groups" />
  </div>
</template>

<script setup lang="ts">
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'
  import MemberSubscriptionsDialog from './modules/member-subscriptions-dialog.vue'
  import GroupNotificationDialog from './modules/group-notification-dialog.vue'
  import GroupBindingList from './modules/group-binding-list.vue'
  import {
    fetchBindBotGroupBot,
    fetchCreateBotGroup,
    fetchDeleteBotGroup,
    fetchDeleteBotGroupMember,
    fetchGetBotGroupList,
    fetchGetBotTemplateThemes,
    fetchGetBotGroupMembers,
    fetchGetBotInstanceList,
    fetchPreviewBotGroupBinding,
    fetchPreviewBotGroupBindingUpdate,
    fetchPreviewBotGroupUpdate,
    fetchUnbindBotGroupBot,
    fetchUpdateBotGroup,
    fetchUpdateBotGroupBot,
    fetchUpdateBotGroupMember,
    fetchUpdateBotGroupMemberPoints
  } from '@/api/bot-management'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import ArtTableActions from '@/components/core/tables/art-table-actions/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import { useAuth } from '@/hooks/core/useAuth'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { computed, h, onMounted, onUnmounted, ref } from 'vue'
  import type { ColumnOption } from '@/types'
  import { useWindowSize } from '@vueuse/core'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'
  import { mittBus } from '@/utils/sys'

  defineOptions({ name: 'BotGroupManagement' })
  const notificationVisible = ref(false)
  const subscriptionsVisible = ref(false)
  const subscriptionMember = ref<Api.BotManage.BotGroupMember>()
  const openSubscriptions = (member: Api.BotManage.BotGroupMember) => {
    subscriptionMember.value = member
    subscriptionsVisible.value = true
  }

  type BotGroup = Api.BotManage.BotGroup
  type BotInstance = Api.BotManage.BotInstance
  type BotGroupMember = Api.BotManage.BotGroupMember
  type Platform = Api.BotManage.BotPlatform

  const { hasAuth } = useAuth()
  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const tableControlsTarget = ref<HTMLElement | null>(null)
  const { width: viewportWidth, height: viewportHeight } = useWindowSize()
  const loading = ref(true)
  const saving = ref(false)
  const updatingGroupId = ref<number>()
  const deletingGroupId = ref<number>()
  const refreshingGroupId = ref<number>()
  const unbindingId = ref<number>()
  const bindingSavingIds = ref(new Set<number>())
  const routingGroupId = ref<number>()
  const memberSavingId = ref<number>()
  const memberPointsSavingId = ref<number>()
  const memberDeletingId = ref<number>()
  const groups = ref<BotGroup[]>([])
  const routingGroup = computed(() =>
    groups.value.find((group) => group.id === routingGroupId.value)
  )
  const instances = ref<BotInstance[]>([])
  const editing = ref<BotGroup>()
  const groupForm = ref<Api.BotManage.BotGroupCreateRequest>()
  const themes = ref<Api.BotManage.BotTemplateTheme[]>([])
  const groupDialogVisible = ref(false)
  const bindingGroup = ref<BotGroup>()
  const selectedInstanceId = ref<number>()
  const loadingBindings = ref(false)
  const bindDialogVisible = ref(false)
  const memberGroup = ref<BotGroup>()
  const members = ref<BotGroupMember[]>([])
  const memberSearch = ref('')
  const filteredMembers = computed(() => {
    const keyword = memberSearch.value.trim().toLowerCase()
    if (!keyword) return members.value
    return members.value.filter(
      (member) =>
        member.qqId?.toLowerCase().includes(keyword) ||
        member.memberOpenid?.toLowerCase().includes(keyword)
    )
  })
  const membersVisible = ref(false)
  const membersLoading = ref(false)
  let memberLoadSequence = 0
  const expandedGroupIds = ref(new Set<number>())
  const visitedGroupIds = ref(new Set<number>())
  const memberTableMaxHeight = computed(() =>
    Math.max(160, Math.min(620, Math.floor(viewportHeight.value * 0.58)))
  )
  const memberDialogWidth = computed(() => {
    if (viewportWidth.value <= 768) return 'calc(100vw - 24px)'
    if (viewportWidth.value <= 0) return 'calc(100vw - 32px)'
    return `${Math.max(1080, Math.min(1500, viewportWidth.value - 64))}px`
  })
  const { columnChecks: groupColumnChecks, columns: groupColumns } = useTableColumns<BotGroup>(
    () => [
      { prop: 'id', label: 'ID', width: 90 },
      { prop: 'name', label: '群组名称', minWidth: 180 },
      { prop: 'description', label: '说明', minWidth: 220, showOverflowTooltip: true },
      {
        prop: 'qqOfficialGroupOpenid',
        label: '群 OpenID',
        minWidth: 170,
        showOverflowTooltip: true
      },
      { prop: 'bots', label: '机器人绑定', width: 120, useSlot: true },
      { prop: 'memberCount', label: '成员数', width: 100, useSlot: true },
      { prop: 'enabled', label: '状态', width: 100, useSlot: true },
      { prop: 'operation', label: '操作', width: 208, fixed: 'right', useSlot: true }
    ]
  )
  const memberColumns: ColumnOption[] = [
    { prop: 'qqId', label: 'QQ 号', minWidth: 112, useSlot: true },
    { prop: 'memberOpenid', label: 'QQ 官方成员 OpenID', minWidth: 250, useSlot: true },
    { prop: 'qqBoundAt', label: '绑定时间', minWidth: 170, useSlot: true },
    { prop: 'points', label: '当前积分', minWidth: 120, useSlot: true },
    { prop: 'totalEarned', label: '累计获得', minWidth: 104 },
    { prop: 'totalSpent', label: '累计消费', minWidth: 104 },
    { prop: 'enabled', label: '启用', minWidth: 72, useSlot: true },
    { prop: 'memberActions', label: '操作', minWidth: 220, fixed: 'right', useSlot: true }
  ]

  const hasBinding = (group: BotGroup | undefined, platform: Platform) =>
    group?.bots.some((binding) => binding.platform === platform) ?? false

  const canBind = (group: BotGroup | undefined, platform: Platform, instanceId: number) =>
    Boolean(group?.oneBotGroupId) &&
    !group?.bots.some((binding) => binding.botInstanceId === instanceId) &&
    (platform !== 'QQ_OFFICIAL' || !hasBinding(group, platform))

  const availableInstances = computed(() =>
    instances.value.filter((instance) =>
      canBind(bindingGroup.value, instance.platform, instance.id)
    )
  )
  const bindInstance = computed(() =>
    availableInstances.value.find((instance) => instance.id === selectedInstanceId.value)
  )
  const bindingHint = computed(() =>
    !bindingGroup.value?.oneBotGroupId
      ? '请先编辑群组，填写真实 QQ 群号。'
      : instances.value.length
        ? '当前没有可添加的实例。已绑定的实例不能重复添加，每个群只能绑定一个 QQ 官方机器人。'
        : '请先在机器人实例页面添加机器人。'
  )
  const platformLabel = (platform: Platform) => (platform === 'QQ_OFFICIAL' ? 'QQ 官方' : 'OneBot')

  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
  }

  let loadingPromise: Promise<void> | undefined

  const loadGroups = (force = false): Promise<void> => {
    if (loadingPromise) return loadingPromise
    if (!force && groups.value.length > 0 && instances.value.length > 0) return Promise.resolve()

    loadingPromise = (async () => {
      loading.value = true
      try {
        const [groupList, instanceList, themeList] = await Promise.all([
          fetchGetBotGroupList(),
          fetchGetBotInstanceList(),
          fetchGetBotTemplateThemes()
        ])
        themes.value = themeList
        mergeReactiveList(groups.value, groupList, 'id')
        const availableGroupIds = new Set(groupList.map(({ id }) => id))
        for (const id of visitedGroupIds.value) {
          if (availableGroupIds.has(id)) continue
          visitedGroupIds.value.delete(id)
          expandedGroupIds.value.delete(id)
        }
        mergeReactiveList(instances.value, instanceList, 'id')
      } finally {
        loading.value = false
      }
    })().finally(() => {
      loadingPromise = undefined
    })
    return loadingPromise
  }

  const reloadThemes = async (form: Api.BotManage.BotGroupCreateRequest) => {
    themes.value = await fetchGetBotTemplateThemes()
    if (groupForm.value === form && !form.templateThemeId) {
      form.templateThemeId = themes.value.find((theme) => theme.defaultTheme)?.id ?? 0
    }
  }

  const openCreate = () => {
    editing.value = undefined
    groupForm.value = {
      name: '',
      description: '',
      enabled: true,
      templateThemeId: themes.value.find((theme) => theme.defaultTheme)?.id ?? 0
    }
    groupDialogVisible.value = true
    void reloadThemes(groupForm.value).catch(() => undefined)
  }

  const openEdit = (group: BotGroup) => {
    editing.value = group
    groupForm.value = {
      name: group.name,
      description: group.description,
      enabled: group.enabled,
      oneBotGroupId: group.oneBotGroupId,
      templateThemeId: group.templateThemeId
    }
    groupDialogVisible.value = true
    void reloadThemes(groupForm.value).catch(() => undefined)
  }

  const saveGroup = async () => {
    const form = groupForm.value
    if (!form?.name.trim()) {
      ElMessage.warning('请填写群组名称')
      return
    }
    if (!form.templateThemeId) {
      ElMessage.warning('请选择图片主题')
      return
    }
    saving.value = true
    try {
      if (editing.value) {
        const saved = await saveGroupUpdate(editing.value.id, form)
        if (!saved) return
      } else {
        await fetchCreateBotGroup(form)
      }
      groupDialogVisible.value = false
      ElMessage.success('群组已保存')
      await loadGroups(true)
    } finally {
      saving.value = false
    }
  }

  const updateGroup = async (group: BotGroup, enabled: boolean) => {
    if (updatingGroupId.value !== undefined) return
    updatingGroupId.value = group.id
    try {
      const saved = await saveGroupUpdate(group.id, {
        name: group.name,
        description: group.description,
        enabled,
        templateThemeId: group.templateThemeId,
        oneBotGroupId: group.oneBotGroupId
      })
      if (!saved) return
      group.enabled = enabled
      ElMessage.success('群组状态已更新')
      await loadGroups(true)
    } finally {
      updatingGroupId.value = undefined
    }
  }

  const remove = async (group: BotGroup) => {
    await ElMessageBox.confirm(
      `确定删除逻辑群组“${group.name}”及其机器人绑定、成员、积分记录和订阅吗？`,
      '删除群组',
      {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消'
      }
    )
    deletingGroupId.value = group.id
    try {
      await fetchDeleteBotGroup(group.id)
      ElMessage.success('群组已删除')
      await loadGroups(true)
    } finally {
      deletingGroupId.value = undefined
    }
  }

  const openBind = async (group: BotGroup) => {
    if (loadingBindings.value) return
    bindingGroup.value = group
    selectedInstanceId.value = undefined
    bindDialogVisible.value = true
    loadingBindings.value = true
    try {
      // 页面由 KeepAlive 保留，打开弹窗时以最新的实例和群绑定共同计算候选。
      await loadGroups(true)
      bindingGroup.value = groups.value.find((item) => item.id === group.id)
      if (!bindingGroup.value) {
        bindDialogVisible.value = false
        ElMessage.warning('该群组已不存在，请重新选择')
        return
      }
      selectedInstanceId.value = availableInstances.value[0]?.id
    } catch {
      // 刷新失败时不能继续提交缓存的实例，错误提示由请求层统一处理。
      bindDialogVisible.value = false
    } finally {
      loadingBindings.value = false
    }
  }

  const confirmPlacement = async (preview: Api.BotManage.BotGroupBindingPreview) => {
    if (!preview.requiresConfirmation) return true
    const message = h('div', [
      h('p', '本次操作需要迁移以下机器人连接，迁移期间连接会短暂中断：'),
      ...preview.moves.map((move) => {
        const instance = instances.value.find((item) => item.instanceId === move.instanceId)
        return h(
          'p',
          `${instance?.displayName || move.instanceId}：${move.fromNode} → ${move.toNode}`
        )
      }),
      h('p', '确认后保存绑定并进行迁移；取消则不保存本次操作。')
    ])
    return ElMessageBox.confirm(message, '确认迁移机器人连接', {
      type: 'warning',
      confirmButtonText: '确认迁移并保存',
      cancelButtonText: '取消本次操作',
      closeOnClickModal: false
    }).then(
      () => true,
      (action: unknown) => {
        if (action === 'cancel' || action === 'close') return false
        throw action
      }
    )
  }

  const saveGroupUpdate = async (id: number, request: Api.BotManage.BotGroupUpdateRequest) => {
    const preview = await fetchPreviewBotGroupUpdate(id, request)
    if (!(await confirmPlacement(preview))) return false
    await fetchUpdateBotGroup(id, {
      ...request,
      confirmationToken: preview.requiresConfirmation ? preview.confirmationToken : undefined
    })
    return true
  }

  const saveGroupBinding = async (id: number, request: Api.BotManage.BotGroupBotSaveRequest) => {
    const preview = await fetchPreviewBotGroupBinding(id, request)
    if (!(await confirmPlacement(preview))) return false
    await fetchBindBotGroupBot(id, {
      ...request,
      confirmationToken: preview.requiresConfirmation ? preview.confirmationToken : undefined
    })
    return true
  }

  const saveBinding = async () => {
    if (saving.value || loadingBindings.value || !bindingGroup.value || !bindInstance.value) return
    saving.value = true
    try {
      const saved = await saveGroupBinding(bindingGroup.value.id, {
        botInstanceId: bindInstance.value.id,
        enabled: true
      })
      if (!saved) return
      bindDialogVisible.value = false
      ElMessage.success('机器人已绑定')
      await loadGroups(true)
    } finally {
      saving.value = false
    }
  }

  const unbind = async (group: BotGroup, binding: BotGroup['bots'][number]) => {
    await ElMessageBox.confirm(`确定解绑“${binding.displayName}”吗？`, '解绑机器人', {
      type: 'warning',
      confirmButtonText: '解绑',
      cancelButtonText: '取消'
    })
    unbindingId.value = binding.id
    try {
      await fetchUnbindBotGroupBot(group.id, binding.id)
      ElMessage.success('机器人已解绑')
      await loadGroups(true)
    } finally {
      unbindingId.value = undefined
    }
  }

  const updateBinding = async (
    group: BotGroup,
    binding: BotGroup['bots'][number],
    changes: Partial<Api.BotManage.BotGroupBotUpdateRequest>
  ) => {
    if (bindingSavingIds.value.has(binding.id)) return
    bindingSavingIds.value.add(binding.id)
    try {
      const request = {
        enabled: binding.enabled,
        replyPriority: binding.replyPriority,
        ...changes
      }
      const preview = await fetchPreviewBotGroupBindingUpdate(group.id, binding.id, request)
      if (!(await confirmPlacement(preview))) return
      await fetchUpdateBotGroupBot(group.id, binding.id, {
        ...request,
        confirmationToken: preview.requiresConfirmation ? preview.confirmationToken : undefined
      })
      ElMessage.success('回复设置已保存')
      await loadGroups(true)
    } finally {
      bindingSavingIds.value.delete(binding.id)
    }
  }

  const isCurrentMemberGroup = (groupId: number) =>
    membersVisible.value && memberGroup.value?.id === groupId

  const loadMemberRows = async (group: BotGroup) => {
    const sequence = isCurrentMemberGroup(group.id) ? ++memberLoadSequence : undefined
    if (sequence !== undefined) membersLoading.value = true
    try {
      const result = await fetchGetBotGroupMembers(group.id)
      if (sequence === undefined || sequence === memberLoadSequence) {
        group.memberCount = result.length
        if (sequence !== undefined && isCurrentMemberGroup(group.id)) members.value = result
      }
    } finally {
      if (sequence === memberLoadSequence) membersLoading.value = false
    }
  }

  const refreshMembers = async (group: BotGroup) => {
    if (refreshingGroupId.value !== undefined) return
    refreshingGroupId.value = group.id
    try {
      await loadMemberRows(group)
      ElMessage.success('成员列表已刷新')
    } finally {
      refreshingGroupId.value = undefined
    }
  }

  const removeMember = async (member: BotGroupMember) => {
    const group = memberGroup.value
    if (!group) return
    await ElMessageBox.confirm('删除该成员及其积分和订阅记录？', '删除成员', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
    memberDeletingId.value = member.id
    try {
      await fetchDeleteBotGroupMember(group.id, member.id)
      group.memberCount = Math.max(0, group.memberCount - 1)
      if (isCurrentMemberGroup(group.id)) {
        members.value = members.value.filter((row) => row.id !== member.id)
        if (membersLoading.value) await loadMemberRows(group)
      }
      ElMessage.success('成员已删除')
    } finally {
      memberDeletingId.value = undefined
    }
  }

  const isGroupExpanded = (groupId: number) => expandedGroupIds.value.has(groupId)

  const toggleGroup = (groupId: number) => {
    if (expandedGroupIds.value.delete(groupId)) return
    visitedGroupIds.value.add(groupId)
    expandedGroupIds.value.add(groupId)
  }

  const showMembers = async (group: BotGroup) => {
    if (!isCurrentMemberGroup(group.id)) {
      members.value = []
      memberSearch.value = ''
    }
    memberGroup.value = group
    membersVisible.value = true
    await loadMemberRows(group)
  }

  const updateMember = async (member: BotGroupMember, enabled: boolean) => {
    const groupId = memberGroup.value?.id
    if (!groupId || memberSavingId.value !== undefined) return
    memberSavingId.value = member.id
    try {
      await fetchUpdateBotGroupMember(groupId, member.id, { enabled })
      const group = memberGroup.value
      if (group && isCurrentMemberGroup(groupId)) {
        const current = members.value.find((item) => item.id === member.id)
        if (current) current.enabled = enabled
        if (membersLoading.value) await loadMemberRows(group)
      }
      ElMessage.success('成员配置已更新')
    } finally {
      memberSavingId.value = undefined
    }
  }

  const updateMemberPoints = async (
    member: BotGroupMember,
    points: number | undefined,
    previous: number | undefined
  ) => {
    const group = memberGroup.value
    if (
      !group ||
      memberPointsSavingId.value !== undefined ||
      points === undefined ||
      !Number.isSafeInteger(points) ||
      points < 0
    ) {
      if (previous !== undefined) member.points = previous
      return
    }
    memberPointsSavingId.value = member.id
    try {
      try {
        await fetchUpdateBotGroupMemberPoints(group.id, member.id, { points })
      } catch (error) {
        if (previous !== undefined) member.points = previous
        throw error
      }
      ElMessage.success('成员积分已更新')
      if (isCurrentMemberGroup(group.id)) await loadMemberRows(group)
    } finally {
      memberPointsSavingId.value = undefined
    }
  }

  useRouteDataLoader(loadGroups)

  const refreshGroupsAfterThemeDelete = async () => {
    await loadingPromise?.catch(() => undefined)
    await loadGroups(true).catch(() => undefined)
  }
  onMounted(() => mittBus.on('botTemplateThemeDeleted', refreshGroupsAfterThemeDelete))
  onUnmounted(() => mittBus.off('botTemplateThemeDeleted', refreshGroupsAfterThemeDelete))
</script>

<style scoped lang="scss">
  .bot-group-page {
    .group-page-shell {
      overflow: hidden;
      border-radius: calc(var(--custom-radius) + 2px) !important;
    }

    :deep(#art-table-header > div:last-child) {
      align-items: flex-start;
    }

    .group-header-actions {
      display: grid;
      gap: 8px;
      min-width: 0;
    }

    .group-header-buttons,
    .group-view-controls,
    .group-table-controls {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: flex-end;
    }

    .group-header-buttons :deep(.el-button) {
      margin-left: 0;
    }

    .group-table-controls :deep(.button) {
      margin: 0;
    }

    .group-view-controls :deep(.art-table-view-switcher) {
      padding-left: 0;
      margin-left: 0;
      border-left: 0;
    }

    .group-list {
      flex: 1;
      min-height: 0;
      padding: 8px 4px 4px;
      overflow: auto;
      scrollbar-gutter: stable;
    }

    .group-card-list,
    .group-loading-list {
      display: grid;
      gap: 12px;
    }

    .group-loading-card {
      min-height: 132px;
      padding: 20px;
    }

    .group-panel {
      cursor: pointer;

      &:focus-visible {
        outline: 2px solid var(--el-color-primary);
        outline-offset: -2px;
      }
    }

    .group-panel-header {
      display: flex;
      gap: 24px;
      align-items: center;
      justify-content: space-between;
      min-height: 132px;
      padding: 24px 28px;
    }

    .group-panel-main {
      min-width: 0;
    }

    .group-panel-title {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 10px;
      align-items: center;
    }

    .group-panel-summary {
      margin-top: 24px;
      font-size: 13px;
      color: var(--art-gray-600);
      overflow-wrap: anywhere;
    }

    .group-panel-statistics {
      display: flex;
      flex-shrink: 0;
      gap: 26px;
      align-items: center;
    }

    .group-stat {
      display: flex;
      flex-direction: column;
      gap: 4px;
      align-items: center;
      min-width: 72px;
      font-size: 12px;
      color: var(--art-gray-600);

      strong {
        font-size: 18px;
        font-weight: 600;
        color: var(--art-gray-800);
      }
    }

    .group-expand-icon {
      font-size: 20px;
      color: var(--art-gray-500);
      transition: transform 0.2s ease;

      &.is-expanded {
        transform: rotate(180deg);
      }
    }

    .group-panel-content {
      box-sizing: border-box;
      padding: 0 28px 22px;
      cursor: default;
      border-top: 1px solid var(--art-card-border, var(--default-border));
    }

    .group-panel-fold {
      display: grid;
      grid-template-rows: 0fr;
      opacity: 0;
      transition:
        grid-template-rows 240ms cubic-bezier(0.25, 0.7, 0.3, 1),
        opacity 180ms ease;

      &.is-open {
        grid-template-rows: 1fr;
        opacity: 1;
      }
    }

    .group-panel-fold__clip {
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .group-panel-toolbar {
      display: flex;
      gap: 16px;
      align-items: center;
      justify-content: space-between;
      padding: 16px 0 10px;
    }

    .group-panel-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      justify-content: flex-end;
    }

    .group-panel-footer {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 0 28px 18px;
    }
  }

  .group-member-toolbar {
    display: flex;
    gap: 12px;
    align-items: center;
    margin-bottom: 12px;
  }

  .group-member-search {
    flex: 1;
    min-width: 0;
    max-width: 320px;
  }

  .group-member-refresh {
    flex: none;
    margin-left: auto;
  }

  :global(.el-dialog.member-dialog) {
    box-sizing: border-box;
    max-width: calc(100vw - 24px) !important;
  }

  :global(.el-dialog.member-dialog .el-dialog__body) {
    padding-top: 8px;
    overflow-x: auto;
  }

  .member-table,
  .member-table :deep(.el-table),
  .member-table :deep(.art-mobile-table-cards) {
    flex: 0 1 auto;
  }

  .member-table {
    min-width: 1152px;
  }

  .member-table :deep(.art-mobile-table-cards) {
    max-height: min(58vh, 620px);
    overflow-y: auto;
  }

  :global(.el-dialog.member-dialog .member-points-input) {
    width: 112px;
  }

  :global(.el-dialog.member-dialog .el-input-number),
  :global(.el-dialog.member-dialog .el-select) {
    max-width: 100%;
  }

  @media (width <= 768px) {
    .bot-group-page {
      .group-panel-header {
        flex-direction: column;
        align-items: flex-start;
        min-height: 0;
        padding: 18px;
      }

      .group-panel-statistics {
        justify-content: space-between;
        width: 100%;
      }

      .group-panel-content {
        padding: 0 14px 16px;
      }

      .group-panel-toolbar {
        flex-direction: column;
        align-items: flex-start;
      }

      .group-panel-actions {
        justify-content: flex-start;
        width: 100%;
      }

      .group-panel-footer {
        padding: 0 18px 16px;
      }
    }
  }

  @media (width <= 640px) {
    .bot-group-page {
      height: var(--art-full-height);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bot-group-page {
      .group-panel,
      .group-panel-fold,
      .group-expand-icon {
        transition: none;
      }
    }
  }
</style>
