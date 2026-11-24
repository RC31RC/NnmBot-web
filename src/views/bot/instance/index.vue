<template>
  <div class="art-full-height instance-page">
    <div class="art-table-card art-card instance-panel p-5" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="columnChecks"
        :loading="loading"
        :layout="tableHeaderLayout"
        class="shrink-0"
        @refresh="() => loadInstances(true)"
      >
        <template #left>
          <ElButton v-auth="'bot:instance:create'" type="primary" @click="showDialog('add')">
            <ArtSvgIcon icon="ri:add-line" class="mr-1" />
            新增实例
          </ElButton>
        </template>
        <template #right>
          <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
        </template>
      </ArtTableHeader>

      <div v-if="effectiveView === 'card'" class="instance-card-list mt-5">
        <div v-if="loading && instances.length === 0" class="instance-card-grid">
          <div
            v-for="index in 4"
            :key="index"
            class="instance-loading-card h-80 animate-pulse border border-g-300 bg-g-200/40"
          />
        </div>
        <div v-else-if="instances.length" class="instance-card-grid">
          <ArtRecordCard v-for="item in instances" :key="item.id" class="p-5">
            <div class="flex items-start justify-between gap-3 border-b border-g-300 pb-4">
              <div class="flex min-w-0 items-center gap-3">
                <div
                  class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
                  :class="
                    item.platform === 'QQ_OFFICIAL'
                      ? 'bg-success/12 text-success'
                      : 'bg-theme/12 text-theme'
                  "
                >
                  <ArtSvgIcon
                    :icon="item.platform === 'QQ_OFFICIAL' ? 'ri:qq-line' : 'ri:plug-2-line'"
                    class="text-xl"
                  />
                </div>
                <div class="min-w-0">
                  <p class="m-0 truncate text-base font-medium">{{ item.displayName }}</p>
                  <p class="m-0 mt-1 truncate font-mono text-xs text-g-600">{{
                    item.instanceId
                  }}</p>
                </div>
              </div>
              <ElTag :type="platformTagType(item.platform)" effect="plain">
                {{ platformLabel(item.platform) }}
              </ElTag>
            </div>

            <div class="mt-4 grid gap-3 text-sm">
              <div class="flex items-center justify-between gap-4">
                <span class="text-g-600">运行状态</span>
                <ElTooltip v-if="item.lastError" :content="item.lastError" placement="top">
                  <ElTag :type="runtimeMeta(item).type">{{ runtimeMeta(item).label }}</ElTag>
                </ElTooltip>
                <ElTag v-else :type="runtimeMeta(item).type">{{ runtimeMeta(item).label }}</ElTag>
              </div>
              <div class="flex items-center justify-between gap-4">
                <span class="text-g-600">机器人账号</span>
                <span class="truncate font-mono text-right">{{ item.botAccountId || '-' }}</span>
              </div>
              <div class="flex items-center justify-between gap-4">
                <span class="text-g-600">连接地址</span>
                <ElTooltip :content="connectionMain(item) || '-'"
                  ><span class="max-w-[62%] truncate text-right">{{
                    connectionMain(item) || '-'
                  }}</span></ElTooltip
                >
              </div>
              <div class="flex items-center justify-between gap-4">
                <span class="text-g-600">连接配置</span>
                <span class="max-w-[62%] truncate text-right">{{ connectionSecondary(item) }}</span>
              </div>
              <div class="flex items-center justify-between gap-4">
                <span class="text-g-600">凭据状态</span>
                <ElTag :type="credentialConfigured(item) ? 'success' : 'info'" effect="plain">
                  {{ credentialLabel(item) }}
                </ElTag>
              </div>
              <div class="flex items-center justify-between gap-4">
                <span class="text-g-600">启用状态</span>
                <ElTag :type="item.enabled ? 'success' : 'info'">
                  {{ item.enabled ? '已启用' : '已禁用' }}
                </ElTag>
              </div>
              <div class="flex items-start justify-between gap-4">
                <span class="text-g-600">能力角色</span>
                <div class="flex max-w-[68%] flex-wrap justify-end gap-1">
                  <ElTag
                    v-for="role in rolesForInstance(item.id)"
                    :key="role.id"
                    size="small"
                    effect="plain"
                  >
                    {{ role.name }}
                  </ElTag>
                  <span v-if="rolesForInstance(item.id).length === 0" class="text-g-600">
                    未配置
                  </span>
                </div>
              </div>
            </div>

            <div class="mt-5 flex items-center justify-between border-t border-g-300 pt-4">
              <span class="text-xs text-g-600">更新于 {{ formatDateTime(item.updatedAt) }}</span>
              <div class="flex items-center gap-1">
                <ElButton
                  v-if="hasAuth('bot:instance:operate') && item.enabled"
                  link
                  :type="shouldStop(item) ? 'warning' : 'success'"
                  :loading="isOperating(item)"
                  @click="changeRuntime(item, shouldStop(item) ? 'stop' : 'start')"
                >
                  <ArtSvgIcon
                    :icon="shouldStop(item) ? 'ri:stop-circle-line' : 'ri:play-circle-line'"
                    class="mr-1"
                  />
                  {{ runtimeActionLabel(item) }}
                </ElButton>
                <ElButton
                  v-if="hasAuth('bot:instance:update')"
                  link
                  type="primary"
                  @click="showDialog('edit', item)"
                >
                  <ArtSvgIcon icon="ri:edit-line" class="mr-1" />
                  编辑
                </ElButton>
                <ElButton
                  v-if="hasAuth('bot:instance:delete')"
                  link
                  type="danger"
                  :loading="deletingId === item.id"
                  @click="deleteInstance(item)"
                >
                  <ArtSvgIcon icon="ri:delete-bin-line" class="mr-1" />
                  删除
                </ElButton>
                <ElTooltip
                  v-if="hasAuth('bot:command:update')"
                  content="配置实例能力"
                  placement="top"
                >
                  <ArtButtonTable
                    icon="ri:shield-user-line"
                    icon-class="bg-info/12 text-info"
                    @click="openCapability(item)"
                  />
                </ElTooltip>
              </div>
            </div>
          </ArtRecordCard>
        </div>
        <ElEmpty v-else description="暂无机器人实例" />
      </div>

      <ArtTable
        v-else
        :mobile-card="false"
        :loading="loading"
        loading-mode="skeleton"
        :data="instances"
        :columns="columns"
        row-key="id"
      />
    </div>

    <InstanceDialog
      v-model="dialogVisible"
      :dialog-type="dialogType"
      :instance="currentInstance"
      @success="() => loadInstances(true)"
    />

    <ElDialog v-model="capabilityVisible" title="配置实例能力" width="560px">
      <div v-if="capabilityInstance" class="mb-4 text-sm text-g-600">
        为“{{ capabilityInstance.displayName }}”选择可处理的命令能力角色。
      </div>
      <ElCheckboxGroup
        v-model="selectedRoleIds"
        v-loading="capabilityLoading"
        class="min-h-12 flex flex-col gap-3"
      >
        <ElCheckbox v-for="role in roles" :key="role.id" :label="role.id" :disabled="!role.enabled">
          <span>{{ role.name }}</span>
          <span class="ml-2 font-mono text-xs text-g-600">{{ role.code }}</span>
        </ElCheckbox>
      </ElCheckboxGroup>
      <ElEmpty
        v-if="!capabilityLoading && roles.length === 0"
        description="请先在实例能力管理中创建角色"
      />
      <template #footer>
        <ElButton @click="capabilityVisible = false">取消</ElButton>
        <ElButton
          type="primary"
          :loading="capabilitySaving"
          :disabled="capabilityLoading"
          @click="saveCapabilities"
        >
          保存
        </ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import {
    fetchDeleteBotInstance,
    fetchGetBotInstanceList,
    fetchGetBotRobotRoleList,
    fetchStartBotInstance,
    fetchStopBotInstance,
    fetchUpdateBotInstanceRobotRoles,
    consumeBotInstanceStatusStream,
    type BotInstanceStatusEvent
  } from '@/api/bot-management'
  import { useAuth } from '@/hooks/core/useAuth'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { ElMessage, ElMessageBox, ElTag, ElTooltip } from 'element-plus'
  import { h, onBeforeUnmount, onMounted, ref } from 'vue'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'
  import InstanceDialog from './modules/instance-dialog.vue'

  defineOptions({ name: 'BotManagement' })

  type BotInstance = Api.BotManage.BotInstance
  type RuntimeStatus = Api.BotManage.RuntimeStatus
  type DialogType = 'add' | 'edit'
  type StatusTagType = 'primary' | 'success' | 'warning' | 'info' | 'danger'

  const { hasAuth } = useAuth()
  const loading = ref(false)
  const instances = ref<BotInstance[]>([])
  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const dialogVisible = ref(false)
  const dialogType = ref<DialogType>('add')
  const currentInstance = ref<BotInstance>()
  type RuntimeAction = 'start' | 'stop'
  interface PendingRuntimeAction {
    action: RuntimeAction
    baselineStatus: RuntimeStatus
    baselineStatusChangedAt?: string
    accepted: boolean
  }
  const operatingActions = ref<Record<string, RuntimeAction>>({})
  const pendingRuntimeActions = new Map<string, PendingRuntimeAction>()
  const pendingRuntimeTimers = new Map<string, number>()
  const runtimeOperationTimeout = 45_000
  const roles = ref<Api.BotManage.BotRobotRole[]>([])
  const capabilityVisible = ref(false)
  const capabilityLoading = ref(false)
  const capabilitySaving = ref(false)
  const capabilityInstance = ref<BotInstance>()
  const selectedRoleIds = ref<number[]>([])
  const deletingId = ref<number>()
  let statusStreamAbortController: AbortController | undefined
  let statusStreamReconnectTimer: ReturnType<typeof setTimeout> | undefined
  let statusStreamStopped = false
  // SSE 事件可能先于列表请求返回，也可能在后续刷新期间到达；
  // 始终保留每个实例的最新事件，避免旧列表响应覆盖实时状态。
  const latestStatusEvents = new Map<string, BotInstanceStatusEvent>()

  const statusMeta: Record<RuntimeStatus, { label: string; type: StatusTagType }> = {
    DISABLED: { label: '已禁用', type: 'info' },
    STOPPED: { label: '已停止', type: 'info' },
    START_FAILED: { label: '启动失败', type: 'danger' },
    STOPPING: { label: '停止中', type: 'warning' },
    DISCONNECTED: { label: '未连接', type: 'warning' },
    CONNECTING: { label: '连接中', type: 'primary' },
    CONNECTED: { label: '已连接', type: 'success' },
    ERROR: { label: '异常', type: 'danger' }
  }
  const terminalStatuses: RuntimeStatus[] = ['STOPPED', 'DISABLED']

  const platformLabel = (platform: BotInstance['platform']) =>
    platform === 'QQ_OFFICIAL' ? 'QQ 官方' : 'OneBot'

  const platformTagType = (platform: BotInstance['platform']): StatusTagType =>
    platform === 'QQ_OFFICIAL' ? 'success' : 'primary'

  const runtimeMeta = (row: BotInstance) =>
    statusMeta[row.runtimeStatus] || { label: row.runtimeStatus, type: 'info' as StatusTagType }

  const connectionMain = (row: BotInstance) =>
    row.platform === 'ONEBOT' ? row.connectionUrl : row.apiBaseUrl

  const connectionSecondary = (row: BotInstance) =>
    row.platform === 'ONEBOT'
      ? `重连 ${row.reconnectIntervalSeconds ?? '-'} 秒`
      : `Gateway：${row.gatewayUrl || '自动获取'}`

  const credentialConfigured = (row: BotInstance) =>
    row.platform === 'ONEBOT' ? row.accessTokenConfigured : row.clientSecretConfigured

  const credentialLabel = (row: BotInstance) => {
    const label = row.platform === 'ONEBOT' ? 'Token' : 'Secret'
    return credentialConfigured(row) ? `${label} 已配置` : `${label} 未配置`
  }

  const isRunning = (row: BotInstance) =>
    ['STOPPING', 'DISCONNECTED', 'CONNECTING', 'CONNECTED'].includes(row.runtimeStatus)

  const isOperating = (row: BotInstance) => Boolean(operatingActions.value[row.instanceId])

  const shouldStop = (row: BotInstance) => {
    const action = operatingActions.value[row.instanceId]
    return action ? action === 'stop' : isRunning(row)
  }

  const runtimeActionLabel = (row: BotInstance) => {
    const action = operatingActions.value[row.instanceId]
    if (action === 'start') return '启动中'
    if (action === 'stop') return '停止中'
    return shouldStop(row) ? '停止' : '启动'
  }

  const { columnChecks, columns } = useTableColumns<BotInstance>(() => [
    { prop: 'id', label: 'ID', width: 90 },
    {
      prop: 'platform',
      label: '协议',
      width: 120,
      formatter: (row) =>
        h(ElTag, { type: platformTagType(row.platform) }, () => platformLabel(row.platform))
    },
    {
      prop: 'displayName',
      label: '实例名称',
      minWidth: 160,
      formatter: (row) => h('span', { class: 'font-medium' }, row.displayName)
    },
    {
      prop: 'instanceId',
      label: '实例编码',
      minWidth: 170,
      formatter: (row) => h('span', { class: 'font-mono text-sm' }, row.instanceId)
    },
    {
      prop: 'botAccountId',
      label: '账号',
      minWidth: 145,
      formatter: (row) => h('span', { class: 'font-mono text-sm' }, row.botAccountId)
    },
    {
      prop: 'connectionUrl',
      label: 'OneBot 地址',
      minWidth: 240,
      showOverflowTooltip: true,
      formatter: (row) => row.connectionUrl || '-'
    },
    {
      prop: 'accessTokenConfigured',
      label: 'Token',
      width: 100,
      formatter: (row) =>
        h(ElTag, { type: row.accessTokenConfigured ? 'success' : 'info', effect: 'plain' }, () =>
          row.accessTokenConfigured ? '已配置' : '未配置'
        )
    },
    {
      prop: 'reconnectIntervalSeconds',
      label: '重连秒数',
      width: 110,
      formatter: (row) => row.reconnectIntervalSeconds ?? '-'
    },
    {
      prop: 'appId',
      label: 'QQ AppID',
      minWidth: 150,
      formatter: (row) => row.appId || '-'
    },
    {
      prop: 'clientSecretConfigured',
      label: 'Secret',
      width: 100,
      formatter: (row) =>
        h(ElTag, { type: row.clientSecretConfigured ? 'success' : 'info', effect: 'plain' }, () =>
          row.clientSecretConfigured ? '已配置' : '未配置'
        )
    },
    {
      prop: 'tokenUrl',
      label: 'Token 地址',
      minWidth: 240,
      showOverflowTooltip: true,
      formatter: (row) => row.tokenUrl || '-'
    },
    {
      prop: 'apiBaseUrl',
      label: 'API 地址',
      minWidth: 240,
      showOverflowTooltip: true,
      formatter: (row) => row.apiBaseUrl || '-'
    },
    {
      prop: 'gatewayUrl',
      label: 'Gateway 地址',
      minWidth: 240,
      showOverflowTooltip: true,
      formatter: (row) => row.gatewayUrl || '-'
    },
    {
      prop: 'intents',
      label: 'Intents',
      width: 120,
      formatter: (row) => row.intents ?? '-'
    },
    {
      prop: 'gatewayConnectTimeoutSeconds',
      label: '连接超时秒数',
      width: 140,
      formatter: (row) => row.gatewayConnectTimeoutSeconds ?? '-'
    },
    {
      prop: 'reconnectDelaySeconds',
      label: '重连延迟秒数',
      width: 140,
      formatter: (row) => row.reconnectDelaySeconds ?? '-'
    },
    {
      prop: 'enabled',
      label: '启用',
      width: 85,
      formatter: (row) =>
        h(ElTag, { type: row.enabled ? 'success' : 'info' }, () =>
          row.enabled ? '已启用' : '已禁用'
        )
    },
    {
      prop: 'runtimeStatus',
      label: '运行状态',
      width: 105,
      formatter: (row) => {
        const meta = runtimeMeta(row)
        const tag = h(ElTag, { type: meta.type }, () => meta.label)
        return row.lastError
          ? h(ElTooltip, { content: row.lastError, placement: 'top' }, () => tag)
          : tag
      }
    },
    {
      prop: 'statusChangedAt',
      label: '状态变更时间',
      width: 180,
      formatter: (row) => formatDateTime(row.statusChangedAt)
    },
    {
      prop: 'lastError',
      label: '最近错误',
      minWidth: 220,
      showOverflowTooltip: true,
      formatter: (row) => row.lastError || '-'
    },
    {
      prop: 'capabilityRoles',
      label: '能力角色',
      minWidth: 220,
      formatter: (row) => {
        const assignedRoles = rolesForInstance(row.id)
        return assignedRoles.length
          ? h(
              'div',
              { class: 'flex flex-wrap gap-1' },
              assignedRoles.map((role) =>
                h(ElTag, { key: role.id, effect: 'plain' }, () => role.name)
              )
            )
          : '-'
      }
    },
    {
      prop: 'createdAt',
      label: '创建时间',
      width: 180,
      formatter: (row) => formatDateTime(row.createdAt)
    },
    {
      prop: 'updatedAt',
      label: '更新时间',
      width: 170,
      formatter: (row) => formatDateTime(row.updatedAt)
    },
    {
      prop: 'operation',
      label: '操作',
      width: 190,
      fixed: 'right',
      formatter: (row) => {
        const actions = []
        if (hasAuth('bot:instance:operate') && row.enabled) {
          const running = shouldStop(row)
          actions.push(
            h(ArtButtonTable, {
              icon: running ? 'ri:stop-circle-line' : 'ri:play-circle-line',
              iconClass: running ? 'bg-warning/12 text-warning' : 'bg-success/12 text-success',
              title: runtimeActionLabel(row),
              loading: isOperating(row),
              onClick: () => changeRuntime(row, running ? 'stop' : 'start')
            })
          )
        }
        if (hasAuth('bot:instance:update')) {
          actions.push(
            h(ArtButtonTable, {
              type: 'edit',
              title: '编辑实例',
              onClick: () => showDialog('edit', row)
            })
          )
        }
        if (hasAuth('bot:command:update')) {
          actions.push(
            h(ArtButtonTable, {
              icon: 'ri:shield-user-line',
              title: '配置实例能力',
              loading: capabilityLoading.value && capabilityInstance.value?.id === row.id,
              onClick: () => openCapability(row)
            })
          )
        }
        if (hasAuth('bot:instance:delete')) {
          actions.push(
            h(ArtButtonTable, {
              type: 'delete',
              title: '删除实例',
              loading: deletingId.value === row.id,
              onClick: () => deleteInstance(row)
            })
          )
        }
        return actions.length ? h('div', { class: 'flex' }, actions) : '-'
      }
    }
  ])

  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
  }

  const shouldReplaceLatestStatus = (
    event: BotInstanceStatusEvent,
    latestEvent?: BotInstanceStatusEvent
  ) => {
    if (!latestEvent) return true
    if (!event.statusChangedAt) {
      if (latestEvent.statusChangedAt) {
        return (
          terminalStatuses.includes(event.status) &&
          (event.status !== latestEvent.status || event.lastError !== latestEvent.lastError)
        )
      }
      return event.status !== latestEvent.status || event.lastError !== latestEvent.lastError
    }
    if (!latestEvent.statusChangedAt) return true
    const eventTime = Date.parse(event.statusChangedAt)
    const latestTime = Date.parse(latestEvent.statusChangedAt)
    if (Number.isNaN(eventTime) || Number.isNaN(latestTime)) {
      return Number.isNaN(eventTime) && Number.isNaN(latestTime)
    }
    return eventTime >= latestTime
  }

  let loadingPromise: Promise<void> | undefined

  const loadInstances = (force = false): Promise<void> => {
    if (loadingPromise) return loadingPromise
    if (!force && instances.value.length > 0) return Promise.resolve()

    loadingPromise = (async () => {
      loading.value = true
      try {
        const [instanceList, roleList] = await Promise.all([
          fetchGetBotInstanceList(),
          hasAuth('bot:command:view')
            ? fetchGetBotRobotRoleList()
            : Promise.resolve<Api.BotManage.BotRobotRole[]>([])
        ])
        mergeReactiveList(instances.value, instanceList, 'id')
        mergeReactiveList(roles.value, roleList, 'id')
        // SSE 事件和列表查询是两条独立链路，列表合并后统一回放最新状态。
        for (const instance of instances.value) {
          const latestEvent = latestStatusEvents.get(instance.instanceId)
          if (latestEvent) applyStatusEvent(latestEvent)
        }
      } finally {
        loading.value = false
      }
    })()

    const currentPromise = loadingPromise
    void currentPromise.finally(() => {
      if (loadingPromise === currentPromise) loadingPromise = undefined
    })
    return currentPromise
  }

  const rolesForInstance = (instanceId: number) =>
    roles.value.filter((role) => role.instances.some((item) => item.botInstanceId === instanceId))

  const openCapability = async (instance: BotInstance) => {
    capabilityInstance.value = instance
    capabilityVisible.value = true
    capabilityLoading.value = true
    selectedRoleIds.value = []
    try {
      // 角色可能刚刚在实例能力管理中创建，打开弹窗时读取最新列表。
      roles.value = await fetchGetBotRobotRoleList()
      selectedRoleIds.value = rolesForInstance(instance.id).map((role) => role.id)
    } finally {
      capabilityLoading.value = false
    }
  }

  const saveCapabilities = async () => {
    if (!capabilityInstance.value) return
    capabilitySaving.value = true
    try {
      await fetchUpdateBotInstanceRobotRoles(capabilityInstance.value.id, {
        roleIds: [...new Set(selectedRoleIds.value)]
      })
      ElMessage.success('实例能力已更新')
      capabilityVisible.value = false
      await loadInstances(true)
    } finally {
      capabilitySaving.value = false
    }
  }

  const showDialog = (type: DialogType, row?: BotInstance) => {
    dialogType.value = type
    currentInstance.value = row
    dialogVisible.value = true
  }

  const deleteInstance = async (row: BotInstance) => {
    await ElMessageBox.confirm(`确定删除机器人实例“${row.displayName}”吗？`, '删除实例', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning'
    })
    deletingId.value = row.id
    try {
      await fetchDeleteBotInstance(row.id)
      latestStatusEvents.delete(row.instanceId)
      ElMessage.success('删除成功')
      await loadInstances(true)
    } finally {
      deletingId.value = undefined
    }
  }

  const clearRuntimeOperation = (instanceId: string) => {
    delete operatingActions.value[instanceId]
    pendingRuntimeActions.delete(instanceId)
    const timer = pendingRuntimeTimers.get(instanceId)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      pendingRuntimeTimers.delete(instanceId)
    }
  }

  const eventIsNewerThanBaseline = (
    event: BotInstanceStatusEvent,
    pending: PendingRuntimeAction
  ) => {
    if (!pending.baselineStatusChangedAt) {
      return Boolean(event.statusChangedAt) || event.status !== pending.baselineStatus
    }
    if (!event.statusChangedAt) return false
    const eventTime = Date.parse(event.statusChangedAt)
    const baselineTime = Date.parse(pending.baselineStatusChangedAt)
    return Number.isNaN(eventTime) || Number.isNaN(baselineTime)
      ? event.status !== pending.baselineStatus
      : eventTime > baselineTime
  }

  const completesRuntimeOperation = (
    event: BotInstanceStatusEvent,
    pending: PendingRuntimeAction
  ) => {
    if (!pending.accepted || !eventIsNewerThanBaseline(event, pending)) return false
    if (pending.action === 'start') {
      return ['CONNECTED', 'START_FAILED', 'ERROR'].includes(event.status)
    }
    return ['STOPPED', 'DISABLED'].includes(event.status)
  }

  const completeRuntimeOperationIfConfirmed = (event: BotInstanceStatusEvent) => {
    const pending = pendingRuntimeActions.get(event.instanceId)
    if (!pending || !completesRuntimeOperation(event, pending)) return
    clearRuntimeOperation(event.instanceId)
    if (pending.action === 'stop') {
      ElMessage.success('实例已停止')
    } else if (event.status === 'ERROR' || event.status === 'START_FAILED') {
      ElMessage.warning('实例已进入异常状态，请检查最近错误')
    } else {
      ElMessage.success('实例已进入运行状态')
    }
  }

  const startRuntimeOperationTimeout = (instanceId: string) => {
    const timer = window.setTimeout(async () => {
      if (!pendingRuntimeActions.has(instanceId)) return
      await syncRuntimeStatus(instanceId)
      if (!pendingRuntimeActions.has(instanceId)) return
      clearRuntimeOperation(instanceId)
      ElMessage.warning('实例状态仍在同步，请稍后查看运行状态')
    }, runtimeOperationTimeout)
    pendingRuntimeTimers.set(instanceId, timer)
  }

  const changeRuntime = async (row: BotInstance, action: RuntimeAction) => {
    if (isOperating(row)) return
    if (action === 'stop') {
      await ElMessageBox.confirm(`确定停止机器人实例“${row.displayName}”吗？`, '停止实例', {
        confirmButtonText: '停止',
        cancelButtonText: '取消',
        type: 'warning'
      })
    }
    const instanceId = row.instanceId
    const baselineEvent = latestStatusEvents.get(instanceId)
    pendingRuntimeActions.set(instanceId, {
      action,
      baselineStatus: row.runtimeStatus,
      baselineStatusChangedAt: baselineEvent?.statusChangedAt || row.statusChangedAt,
      accepted: false
    })
    operatingActions.value[instanceId] = action
    startRuntimeOperationTimeout(instanceId)
    try {
      if (action === 'start') {
        await fetchStartBotInstance(row.id)
      } else {
        await fetchStopBotInstance(row.id)
      }
      const pending = pendingRuntimeActions.get(instanceId)
      if (!pending) return
      pending.accepted = true
      const latestEvent = latestStatusEvents.get(instanceId)
      if (latestEvent) completeRuntimeOperationIfConfirmed(latestEvent)
      if (pendingRuntimeActions.has(instanceId)) {
        ElMessage.info(
          action === 'start'
            ? '启动指令已发送，等待运行状态确认'
            : '停止指令已发送，等待运行状态确认'
        )
      }
    } catch (error) {
      clearRuntimeOperation(instanceId)
      throw error
    }
  }

  const syncRuntimeStatus = async (instanceId: string) => {
    try {
      const latestInstances = await fetchGetBotInstanceList()
      const latest = latestInstances.find((item) => item.instanceId === instanceId)
      if (!latest) return
      applyStatusEvent({
        instanceId: latest.instanceId,
        platform: latest.platform,
        botAccountId: latest.botAccountId,
        status: latest.runtimeStatus,
        statusChangedAt: latest.statusChangedAt,
        lastError: latest.lastError
      })
    } catch {
      // SSE 仍是主通道，补偿查询失败时交给自动重连继续处理。
    }
  }

  const applyStatusEvent = (event: BotInstanceStatusEvent) => {
    const instance = instances.value.find((item) => item.instanceId === event.instanceId)
    const latestEvent = latestStatusEvents.get(event.instanceId)
    if (!shouldReplaceLatestStatus(event, latestEvent)) return
    latestStatusEvents.set(event.instanceId, event)
    if (!instance) {
      return
    }
    if (!isStatusEventAtLeastAsFresh(event, instance.statusChangedAt)) {
      // 初始快照可能与实时事件交错，旧快照不能覆盖更新后的连接状态。
      return
    }
    instance.runtimeStatus = event.status
    instance.statusChangedAt = event.statusChangedAt
    instance.lastError = event.lastError
    completeRuntimeOperationIfConfirmed(event)
  }

  const isStatusEventAtLeastAsFresh = (
    event: BotInstanceStatusEvent,
    currentStatusChangedAt?: string
  ) => {
    if (!currentStatusChangedAt) return true
    if (!event.statusChangedAt) return terminalStatuses.includes(event.status)
    const eventTime = Date.parse(event.statusChangedAt)
    const currentTime = Date.parse(currentStatusChangedAt)
    if (Number.isNaN(eventTime) || Number.isNaN(currentTime)) {
      return false
    }
    return eventTime >= currentTime
  }

  const waitForStatusReconnect = () =>
    new Promise<void>((resolve) => {
      statusStreamReconnectTimer = setTimeout(resolve, 1000)
    })

  // 状态流可能因后端重启或网络切换断开，页面存活期间持续尝试恢复订阅。
  const consumeStatusStream = async () => {
    while (!statusStreamStopped) {
      const controller = new AbortController()
      statusStreamAbortController = controller
      try {
        await consumeBotInstanceStatusStream(applyStatusEvent, controller.signal)
      } catch {
        if (statusStreamStopped || controller.signal.aborted) return
      } finally {
        if (statusStreamAbortController === controller) {
          statusStreamAbortController = undefined
        }
      }
      if (!statusStreamStopped) await waitForStatusReconnect()
    }
  }

  onMounted(() => {
    statusStreamStopped = false
    void consumeStatusStream()
  })

  onBeforeUnmount(() => {
    statusStreamStopped = true
    statusStreamAbortController?.abort()
    if (statusStreamReconnectTimer) {
      clearTimeout(statusStreamReconnectTimer)
      statusStreamReconnectTimer = undefined
    }
    for (const instanceId of pendingRuntimeActions.keys()) {
      clearRuntimeOperation(instanceId)
    }
  })

  useRouteDataLoader(loadInstances)
</script>

<style scoped lang="scss">
  .instance-panel {
    overflow: hidden;
  }

  .instance-card-list {
    flex: 1;
    min-height: 0;
    padding: 2px 4px 4px;
    overflow-y: auto;
  }

  .instance-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
    gap: 20px;
  }

  @media (width <= 640px) {
    .instance-page {
      height: var(--art-full-height);
    }
  }
</style>
