<template>
  <div class="art-full-height command-page">
    <div class="art-table-card art-card p-5 command-panel" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="columnChecks"
        :loading="commandControlsDisabled"
        :layout="tableHeaderLayout"
        @refresh="() => loadCommands(true)"
      >
        <template #left>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="m-0 text-lg font-medium">{{
                $t(
                  commandScope === 'warframe'
                    ? 'menus.bot.command.warframe'
                    : 'menus.bot.command.system'
                )
              }}</h2>
              <ElTag size="small" type="primary">当前分组 {{ visibleCommands.length }}</ElTag>
              <ElTag size="small" type="info">全部命令 {{ commands.length }}</ElTag>
            </div>
            <p class="m-0 mt-1 text-sm text-g-600">插件返回有序内容，渠道适配器编排为单条消息</p>
          </div>
        </template>
        <template #right>
          <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
        </template>
      </ArtTableHeader>

      <div class="mt-4 flex flex-wrap items-center gap-3">
        <ElInput
          v-model="commandSearch"
          clearable
          class="w-full sm:w-96"
          placeholder="搜索命令名称、编码、说明或触发词"
        >
          <template #prefix>
            <ArtSvgIcon icon="ri:search-line" />
          </template>
        </ElInput>
      </div>

      <div v-if="effectiveView === 'card'" class="command-card-list mt-5">
        <div v-if="loading && commands.length === 0" class="command-loading-grid">
          <ArtRecordCard v-for="index in 4" :key="index" class="command-card">
            <ElSkeleton :rows="4" animated />
          </ArtRecordCard>
        </div>
        <ElEmpty v-else-if="!loading && visibleCommands.length === 0" description="暂无命令" />
        <div v-else class="command-card-grid">
          <ArtRecordCard
            v-for="command in visibleCommands"
            :key="command.code"
            class="command-card"
          >
            <div class="command-card__header">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <strong class="truncate text-base">{{ command.name }}</strong>
                  <ElTag size="small" effect="plain">{{ command.gameCode || '-' }}</ElTag>
                  <ElTag v-if="command.isNew" size="small" type="warning">NEW!</ElTag>
                </div>
                <span class="mt-1 block truncate font-mono text-xs text-g-600">
                  {{ command.code }}
                </span>
              </div>
              <ElSwitch
                v-if="canUpdateCommand"
                :model-value="command.enabled"
                aria-label="启用命令"
                :disabled="commandControlsDisabled"
                :loading="isSavingFlag(command, 'enabled')"
                @change="updateCommandFlag(command, 'enabled', $event === true)"
              />
              <ElTag v-else :type="command.enabled ? 'success' : 'info'">
                {{ command.enabled ? '启用' : '停用' }}
              </ElTag>
            </div>
            <div class="command-card__preferred">
              <span>首选触发词</span>
              <strong class="truncate" :title="command.preferredTrigger || command.name">
                {{ command.preferredTrigger || command.name }}
              </strong>
            </div>
            <p class="command-card__description">{{ command.description || '暂无说明' }}</p>
            <div class="command-card__fields">
              <div>
                <span>触发词</span>
                <strong class="command-card__scroll-value" tabindex="0" @wheel="scrollCardValue">
                  {{ triggerSummary(command.triggers) }}
                </strong>
              </div>
              <div>
                <span>冷却秒数</span>
                <strong>{{ command.cooldownSeconds ?? 0 }}</strong>
              </div>
              <div>
                <span>系统角色</span>
                <strong class="command-card__scroll-value" tabindex="0" @wheel="scrollCardValue">
                  {{ systemRoleSummary(command.systemRoles) }}
                </strong>
              </div>
              <div>
                <span>群组角色</span>
                <strong class="command-card__scroll-value" tabindex="0" @wheel="scrollCardValue">
                  {{ groupRoleText(command.groupRoleRequired) }}
                </strong>
              </div>
              <div>
                <span>回复时提及</span>
                <ElSwitch
                  v-if="canUpdateCommand"
                  :model-value="command.mentionInvoker"
                  aria-label="回复时提及触发者"
                  :disabled="commandControlsDisabled"
                  :loading="isSavingFlag(command, 'mentionInvoker')"
                  @change="updateCommandFlag(command, 'mentionInvoker', $event === true)"
                />
                <strong v-else>{{ command.mentionInvoker ? '启用' : '关闭' }}</strong>
              </div>
              <div>
                <span>成员记录</span>
                <ElSwitch
                  v-if="command.id && canUpdateCommand"
                  :model-value="command.memberRecordRequired"
                  aria-label="要求成员记录"
                  :disabled="commandControlsDisabled"
                  :loading="isSavingFlag(command, 'memberRecordRequired')"
                  @change="updateCommandFlag(command, 'memberRecordRequired', $event === true)"
                />
                <strong v-else>{{ command.memberRecordRequired ? '必需' : '不限' }}</strong>
              </div>
            </div>
            <div v-if="canUpdateCommand" class="command-card__footer">
              <ElButton
                link
                type="primary"
                :disabled="commandControlsDisabled"
                @click="edit(command)"
              >
                <ArtSvgIcon icon="ri:edit-line" class="mr-1" />
                编辑命令
              </ElButton>
            </div>
          </ArtRecordCard>
        </div>
      </div>

      <ArtTable
        v-else
        :mobile-card="false"
        :loading="loading && commands.length === 0"
        loading-mode="skeleton"
        :data="visibleCommands"
        :columns="columns"
        row-key="code"
      />
    </div>

    <ElDialog
      v-model="dialogVisible"
      title="编辑命令"
      width="min(860px, calc(100vw - 24px))"
      class="command-dialog"
    >
      <ElForm v-if="editing" v-loading="dialogLoading" label-position="top" class="command-form">
        <ElFormItem label="命令名称">
          <ElInput v-model="editing.name" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="冷却秒数">
          <ElInputNumber v-model="editing.cooldownSeconds" :min="0" :max="86400" />
        </ElFormItem>
        <ElFormItem label="说明" class="command-form__full">
          <ElInput v-model="editing.description" type="textarea" :rows="2" />
        </ElFormItem>
        <ElFormItem label="触发词" class="command-form__full">
          <div class="trigger-editor">
            <div
              v-for="(trigger, index) in editing.triggers"
              :key="index"
              class="trigger-editor__row"
            >
              <ElInput v-model="trigger.name" maxlength="100" placeholder="例如 wm、市场、交易" />
              <ElSelect v-model="trigger.boundaryPolicy" aria-label="参数边界策略">
                <ElOption
                  v-for="option in boundaryPolicyOptions"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </ElSelect>
              <ElButton plain type="danger" aria-label="删除触发词" @click="removeTrigger(index)">
                删除
              </ElButton>
            </div>
            <ElButton plain class="trigger-editor__add" @click="addTrigger">
              <ArtSvgIcon icon="ri:add-line" class="mr-1" />
              添加触发词
            </ElButton>
          </div>
        </ElFormItem>
        <ElFormItem label="首选触发词" class="command-form__full">
          <ElRadioGroup
            :model-value="selectedOption?.key"
            class="preferred-options"
            aria-label="首选触发词"
            @change="selectPreferred"
          >
            <ElRadio
              v-for="option in preferredOptions"
              :key="option.key"
              :value="option.key"
              border
            >
              {{ option.label }}
            </ElRadio>
          </ElRadioGroup>
          <span class="command-form__hint">
            默认使用命令名称。跨命令操作和主动提醒使用首选词，同一命令翻页沿用本次触发词。
          </span>
        </ElFormItem>
        <ElFormItem label="允许前置参数" class="command-form__full">
          <div class="command-form__switch">
            <ElSwitch v-model="editing.leadingArgumentsEnabled" aria-label="允许前置参数" />
            <span class="command-form__hint">
              开启后，命令名和所有触发词都可接收前置参数。参数由命令解析，边界仍生效。
              <template v-if="editing.matchType === 'EXACT'">
                精确命令仅允许前置。无参命令可能误触发，建议保持关闭。
              </template>
            </span>
          </div>
        </ElFormItem>
        <ElFormItem label="回复时提及" class="command-form__full">
          <div class="command-form__switch">
            <ElSwitch v-model="editing.mentionInvoker" aria-label="回复时提及" />
            <span class="command-form__hint">仅在支持提及的渠道生效</span>
          </div>
        </ElFormItem>

        <ElDivider content-position="left" class="command-form__full">使用权限</ElDivider>
        <ElFormItem label="系统角色">
          <ElSelect
            v-model="assignedSystemRoleIds"
            @change="enableMemberRecordGate($event.length > 0)"
            multiple
            clearable
            class="w-full"
            placeholder="不限制系统角色"
          >
            <ElOption
              v-for="role in systemRoles"
              :key="role.roleId"
              :label="`${role.roleName}（${role.roleCode}）`"
              :value="role.roleId"
              :disabled="!role.enabled"
            />
          </ElSelect>
          <span class="command-form__hint"
            >按发送者的 QQ 号匹配后台账号，拥有任一所选角色即可使用</span
          >
        </ElFormItem>
        <ElFormItem label="群组角色">
          <ElSelect
            v-model="editing.groupRoleRequired"
            clearable
            class="w-full"
            placeholder="不限制群组角色"
          >
            <template #label="{ value }">{{ groupRoleText(value) }}</template>
            <ElOption label="群主或管理员" value="ADMIN" />
            <ElOption label="仅群主" value="OWNER" />
          </ElSelect>
          <span class="command-form__hint">读取 QQ 官方或 OneBot 消息中的发送者角色</span>
        </ElFormItem>
        <ElFormItem label="要求成员记录" class="command-form__full">
          <div class="command-form__switch">
            <ElSwitch v-model="editing.memberRecordRequired" aria-label="要求成员记录" />
            <span class="command-form__hint">发送者须在逻辑群组中已有可用的成员记录</span>
          </div>
        </ElFormItem>
        <div v-if="editing?.code === 'fencing'" class="command-form__full"
          >击剑使用金币，道具价格在击剑商店管理。</div
        >
        <template v-else>
          <ElDivider content-position="left" class="command-form__full">积分规则</ElDivider>
          <div class="command-form__full command-form__points">
            <ElFormItem label="启用扣费">
              <ElSwitch
                v-model="commandCost.enabled"
                @change="enableMemberRecordGate($event === true)"
              />
            </ElFormItem>
            <ElFormItem label="扣除积分">
              <ElInputNumber
                v-model="commandCost.costPoints"
                :min="0"
                :max="9223372036854775807"
                :disabled="!commandCost.enabled"
                controls-position="right"
              />
            </ElFormItem>
            <ElFormItem label="增加积分">
              <ElSwitch v-model="commandCost.rewardEnabled" />
            </ElFormItem>
            <ElFormItem label="奖励数量">
              <ElInputNumber
                v-model="commandCost.rewardPoints"
                :min="0"
                :max="9223372036854775807"
                :disabled="!commandCost.rewardEnabled"
                controls-position="right"
              />
            </ElFormItem>
          </div>
        </template>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" :disabled="dialogLoading" @click="saveEditing">
          保存
        </ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import {
    fetchGetBotCommandList,
    fetchGetBotCommandCost,
    fetchGetBotCommandSystemRoleIds,
    fetchUpdateBotCommand,
    fetchUpdateBotCommandCost,
    fetchUpdateBotCommandSystemRoles
  } from '@/api/bot-management'
  import { fetchGetRoleList } from '@/api/system-manage'
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import { useAuth } from '@/hooks/core/useAuth'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import { ElMessage, ElSwitch, ElTag } from 'element-plus'
  import { computed, h, ref } from 'vue'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useRoute } from 'vue-router'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'

  defineOptions({ name: 'BotCommandManagement' })

  type BotCommand = Api.BotManage.BotCommand
  type BotCommandTrigger = Api.BotManage.BotCommandTrigger
  type CommandFlag = 'enabled' | 'mentionInvoker' | 'memberRecordRequired'
  const { hasAuth } = useAuth()
  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const loading = ref(false)
  const saving = ref(false)
  const commands = ref<BotCommand[]>([])
  const commandSearch = ref('')
  const dialogVisible = ref(false)
  const editing = ref<BotCommand>()
  // 编辑时以行定位别名，重命名后仍指向同一行。保存前才取文本，快速开关沿用原配置。
  const preferredChoice = ref<string | number>('name')
  const preferredOptions = computed(() => {
    const command = editing.value
    if (!command) return []
    const name = command.name.trim()
    const options: { key: string | number; label: string; value: string | null }[] = [
      { key: 'name', label: name ? '名称 · ' + name : '命令名称', value: null }
    ]
    // 同名别名可以单独设置边界，无需再提供重复的首选项。
    const seen = new Set([name.toLowerCase()])
    command.triggers.forEach((trigger, index) => {
      const alias = trigger.name.trim()
      if (!alias || seen.has(alias.toLowerCase())) return
      seen.add(alias.toLowerCase())
      options.push({ key: index, label: alias, value: alias })
    })
    return options
  })
  const selectedOption = computed(
    () =>
      preferredOptions.value.find((option) => option.key === preferredChoice.value) ??
      preferredOptions.value[0]
  )
  const selectPreferred = (key: unknown) => {
    if (typeof key === 'string' || typeof key === 'number') preferredChoice.value = key
  }
  const dialogLoading = ref(false)
  const systemRoles = ref<Api.SystemManage.RoleListItem[]>([])
  const assignedSystemRoleIds = ref<number[]>([])
  const commandCost = ref<Api.BotManage.BotCommandCost>({
    commandCode: '',
    costPoints: 0,
    enabled: false,
    rewardPoints: 0,
    rewardEnabled: false
  })
  const pendingFlag = ref<{ code: string; field: CommandFlag }>()
  const canUpdateCommand = computed(() => hasAuth('bot:command:update'))
  const commandControlsDisabled = computed(
    () => loading.value || saving.value || pendingFlag.value !== undefined
  )
  const isSavingFlag = (command: BotCommand, field: CommandFlag) =>
    pendingFlag.value?.code === command.code && pendingFlag.value.field === field
  const route = useRoute()
  const routeValueContainsWarframe = (value: unknown): boolean => {
    const normalized = String(value ?? '')
      .trim()
      .toLowerCase()
    return normalized.includes('warframe') || normalized.includes('war-frame')
  }

  const commandScope = computed<'system' | 'warframe'>(() => {
    const routeValues = [
      route.name,
      route.path,
      route.meta?.title,
      ...route.matched.flatMap((matchedRoute) => [
        matchedRoute.name,
        matchedRoute.path,
        matchedRoute.meta?.title
      ])
    ]

    return routeValues.some(routeValueContainsWarframe) ? 'warframe' : 'system'
  })
  const systemCommandCodes = new Set(['status', 'help', 'sign-in', 'bind'])
  const systemGameCodes = new Set(['system', 'admin', 'core'])
  const warframeGameCodes = new Set(['warframe', 'war-frame', 'wf'])

  /**
   * 业务域由后端命令配置决定，稳定编码只作为旧数据的兜底。
   * 这样新增 Warframe 插件无需再次修改前端命令白名单。
   */
  const normalizeCommandScope = (command: BotCommand): 'system' | 'warframe' => {
    const gameCode = String(command.gameCode ?? '')
      .trim()
      .toLowerCase()
    const commandCode = String(command.code ?? '')
      .trim()
      .toLowerCase()
    if (systemGameCodes.has(gameCode)) return 'system'
    if (warframeGameCodes.has(gameCode)) return 'warframe'

    // 兼容早期数据库未保存业务域的命令；未知命令仍归入当前唯一的游戏命令页。
    return systemCommandCodes.has(commandCode) ? 'system' : 'warframe'
  }

  const visibleCommands = computed(() => {
    const keyword = commandSearch.value.trim().toLowerCase()
    return commands.value.filter((command) => {
      if (normalizeCommandScope(command) !== commandScope.value) return false
      if (!keyword) return true
      const searchable = [
        command.name,
        command.code,
        command.description,
        command.gameCode,
        ...(command.triggers || []).map((trigger) => trigger.name)
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return searchable.includes(keyword)
    })
  })

  const groupRoleText = (value?: string) => {
    if (value === 'OWNER') return '仅群主'
    if (value === 'ADMIN') return '群主或管理员'
    if (value === 'MEMBER') return '群员及以上'
    return '不限制'
  }

  const boundaryPolicyOptions: Array<{
    value: Api.BotManage.CommandBoundaryPolicy
    label: string
  }> = [
    { value: 'WHITESPACE_REQUIRED', label: '需要空格' },
    { value: 'CJK_OR_WHITESPACE', label: '中文或空格' },
    { value: 'NONE', label: '允许紧连' }
  ]

  const triggerSummary = (triggers?: BotCommandTrigger[]) =>
    triggers?.map((trigger) => trigger.name).join('、') || '-'

  const scrollCardValue = (event: WheelEvent) => {
    const { deltaMode, deltaX, deltaY } = event
    if (event.ctrlKey || event.shiftKey || Math.abs(deltaX) >= Math.abs(deltaY)) return

    const field = event.currentTarget as HTMLElement
    const maxScroll = field.scrollWidth - field.clientWidth
    const { scrollLeft } = field
    const atEdge = deltaY < 0 ? scrollLeft <= 0 : Math.ceil(scrollLeft) >= maxScroll
    if (maxScroll <= 0 || atEdge) return

    const unit =
      deltaMode === WheelEvent.DOM_DELTA_LINE
        ? field.offsetHeight
        : deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? field.clientWidth
          : 1
    event.preventDefault()
    field.scrollLeft += deltaY * unit
  }

  const systemRoleSummary = (roles: BotCommand['systemRoles']) =>
    roles.length
      ? roles
          .map((role) => {
            if (!role.name) return `角色 #${role.id}（已删除）`
            return role.enabled ? role.name : `${role.name}（已停用）`
          })
          .join('、')
      : '不限制'

  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
  }

  const { columnChecks, columns } = useTableColumns<BotCommand>(() => [
    {
      prop: 'id',
      label: 'ID',
      width: 90,
      formatter: (row) => row.id ?? '-'
    },
    {
      prop: 'name',
      label: '命令',
      minWidth: 150,
      formatter: (row) => h('span', { class: 'font-medium' }, row.name)
    },
    {
      prop: 'code',
      label: '命令编码',
      minWidth: 170,
      formatter: (row) => h('span', { class: 'font-mono text-sm' }, row.code)
    },
    { prop: 'gameCode', label: '业务域', width: 120 },
    {
      prop: 'description',
      label: '说明',
      minWidth: 220,
      showOverflowTooltip: true
    },
    {
      prop: 'enabled',
      label: '状态',
      width: 130,
      formatter: (row) => {
        if (!canUpdateCommand.value) return row.enabled ? '启用' : '停用'
        return h(ElSwitch, {
          modelValue: row.enabled,
          ariaLabel: '启用命令',
          inlinePrompt: true,
          activeText: '开',
          inactiveText: '关',
          disabled: commandControlsDisabled.value,
          loading: isSavingFlag(row, 'enabled'),
          onChange: (value) => updateCommandFlag(row, 'enabled', value === true)
        })
      }
    },
    {
      prop: 'preferredTrigger',
      label: '首选触发词',
      minWidth: 150,
      showOverflowTooltip: true,
      formatter: (row) => row.preferredTrigger || row.name
    },
    {
      prop: 'triggers',
      label: '触发词',
      minWidth: 180,
      showOverflowTooltip: true,
      formatter: (row) => triggerSummary(row.triggers)
    },
    {
      prop: 'cooldownSeconds',
      label: '冷却秒数',
      width: 110
    },
    {
      prop: 'systemRoles',
      label: '系统角色',
      minWidth: 150,
      showOverflowTooltip: true,
      formatter: (row) => systemRoleSummary(row.systemRoles)
    },
    {
      prop: 'groupRoleRequired',
      label: '群组角色',
      width: 140,
      formatter: (row) => groupRoleText(row.groupRoleRequired)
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
      width: 180,
      formatter: (row) => formatDateTime(row.updatedAt)
    },
    {
      prop: 'operation',
      label: '操作',
      width: 90,
      fixed: 'right',
      formatter: (row) =>
        canUpdateCommand.value
          ? h(ArtButtonTable, {
              type: 'edit',
              title: '编辑命令',
              onClick: () => edit(row)
            })
          : '-'
    }
  ])

  let loadingPromise: Promise<void> | undefined

  const loadCommands = (force = false): Promise<void> => {
    if (loadingPromise) return loadingPromise
    if (!force && commands.value.length > 0) return Promise.resolve()

    loadingPromise = (async () => {
      loading.value = true
      try {
        mergeReactiveList(commands.value, await fetchGetBotCommandList(), 'code')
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

  const edit = async (command: BotCommand) => {
    if (commandControlsDisabled.value) return
    editing.value = {
      ...command,
      triggers: (command.triggers || []).map((trigger) => ({ ...trigger }))
    }
    preferredChoice.value =
      preferredOptions.value.find((option) => option.value === command.preferredTrigger)?.key ??
      'name'
    dialogVisible.value = true
    dialogLoading.value = true
    try {
      const [rolesResult, assignedRoleIdsResult, costResult] = await Promise.allSettled([
        fetchGetRoleList({ current: 1, size: 100 }),
        command.id ? fetchGetBotCommandSystemRoleIds(command.code) : Promise.resolve([]),
        command.id
          ? fetchGetBotCommandCost(command.code)
          : Promise.resolve({
              commandCode: command.code,
              costPoints: 0,
              enabled: false,
              rewardPoints: 0,
              rewardEnabled: false
            })
      ])

      if (rolesResult.status === 'fulfilled') {
        systemRoles.value = rolesResult.value.records
      } else {
        systemRoles.value = []
      }
      if (assignedRoleIdsResult.status === 'fulfilled') {
        assignedSystemRoleIds.value = assignedRoleIdsResult.value
      } else {
        assignedSystemRoleIds.value = []
      }
      if (costResult.status === 'fulfilled') {
        commandCost.value = costResult.value
      } else {
        commandCost.value = {
          commandCode: command.code,
          costPoints: 0,
          enabled: false,
          rewardPoints: 0,
          rewardEnabled: false
        }
      }

      const failedCount = [rolesResult, assignedRoleIdsResult, costResult].filter(
        (result) => result.status === 'rejected'
      ).length
      if (failedCount > 0) {
        ElMessage.warning('部分命令附属配置加载失败，请检查权限或后端服务状态')
      }
    } finally {
      dialogLoading.value = false
    }
  }

  const toSaveRequest = (command: BotCommand): Api.BotManage.BotCommandSaveRequest => ({
    name: command.name,
    gameCode: command.gameCode,
    description: command.description,
    enabled: command.enabled,
    preferredTrigger: command.preferredTrigger ?? null,
    triggers: (command.triggers || [])
      .map((trigger) => ({
        name: trigger.name.trim(),
        boundaryPolicy: trigger.boundaryPolicy
      }))
      .filter((trigger) => trigger.name.length > 0),
    cooldownSeconds: command.cooldownSeconds || 0,
    mentionInvoker: command.mentionInvoker,
    leadingArgumentsEnabled: command.leadingArgumentsEnabled,
    permissionOverride: command.permissionOverride,
    groupRoleRequired: command.groupRoleRequired,
    memberRecordRequired: command.memberRecordRequired
  })

  const save = async (command: BotCommand) => {
    await fetchUpdateBotCommand(command.code, toSaveRequest(command))
    ElMessage.success('命令配置已更新')
    await loadCommands(true)
  }

  const updateCommandFlag = async (command: BotCommand, field: CommandFlag, value: boolean) => {
    if (commandControlsDisabled.value || command[field] === value) return
    pendingFlag.value = { code: command.code, field }
    try {
      await save({ ...command, [field]: value })
    } finally {
      pendingFlag.value = undefined
    }
  }

  const enableMemberRecordGate = (enabled: boolean) => {
    if (enabled && editing.value) editing.value.memberRecordRequired = true
  }

  // 同名触发词可单独指定命令自身的参数边界。跨实例的最终校验由后端在事务内执行。
  const validateTriggers = (command: BotCommand) => {
    const normalize = (text: string) => text.trim().toLowerCase()
    if (!command.name.trim()) {
      ElMessage.warning('请填写命令名称')
      return false
    }
    const aliases = command.triggers.map((trigger) => normalize(trigger.name)).filter(Boolean)
    if (new Set(aliases).size !== aliases.length) {
      ElMessage.warning('触发词重复，请检查大小写和首尾空格')
      return false
    }
    const requested = new Set([normalize(command.name), ...aliases])
    for (const other of commands.value) {
      if (other.code === command.code) continue
      const conflict = [other.name, ...other.triggers.map((trigger) => trigger.name)].find((name) =>
        requested.has(normalize(name))
      )
      if (conflict) {
        ElMessage.warning(`「${conflict}」已被命令「${other.name}」占用`)
        return false
      }
    }
    return true
  }

  const saveEditing = async () => {
    if (!editing.value || !validateTriggers(editing.value)) return
    saving.value = true
    try {
      // 主配置通过冲突校验后才保存角色与积分，避免触发词被拒绝时改动其他配置。
      const request = toSaveRequest(editing.value)
      request.preferredTrigger = selectedOption.value?.value ?? null
      await fetchUpdateBotCommand(editing.value.code, request)
      await saveSystemRoles()
      if (editing.value.code !== 'fencing') {
        await fetchUpdateBotCommandCost(editing.value.code, {
          costPoints: Math.max(0, Number(commandCost.value.costPoints) || 0),
          enabled: commandCost.value.enabled,
          rewardPoints: Math.max(0, Number(commandCost.value.rewardPoints) || 0),
          rewardEnabled: commandCost.value.rewardEnabled
        })
      }
      ElMessage.success('命令配置已更新')
      await loadCommands(true)
      dialogVisible.value = false
    } finally {
      saving.value = false
    }
  }

  const saveSystemRoles = async () => {
    if (!editing.value) return
    await fetchUpdateBotCommandSystemRoles(editing.value.code, {
      roleIds: assignedSystemRoleIds.value
    })
  }

  const addTrigger = () => {
    editing.value?.triggers.push({
      name: '',
      boundaryPolicy: 'WHITESPACE_REQUIRED'
    })
  }

  const removeTrigger = (index: number) => {
    const selected = preferredChoice.value
    if (typeof selected === 'number') {
      if (selected === index) preferredChoice.value = 'name'
      else if (selected > index) preferredChoice.value = selected - 1
    }
    editing.value?.triggers.splice(index, 1)
  }

  useRouteDataLoader(loadCommands)
</script>

<style scoped lang="scss">
  .command-panel {
    overflow: hidden;
  }

  .command-card-list {
    flex: 1;
    min-height: 0;
    padding: 8px 4px 16px;
    overflow-y: auto;
  }

  .command-panel > :not(.command-card-list, .art-table) {
    flex-shrink: 0;
  }

  @media (width <= 640px) {
    .command-page {
      height: var(--art-full-height);
      min-height: 0;
    }
  }

  .command-card-grid,
  .command-loading-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 420px));
    gap: 16px;
    justify-content: center;
  }

  .command-card {
    padding: 20px;
  }

  .command-card__header {
    display: flex;
    gap: 16px;
    align-items: flex-start;
    justify-content: space-between;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--art-card-border, var(--default-border));
  }

  .command-card__description {
    min-height: 42px;
    margin: 16px 0;
    font-size: 13px;
    line-height: 1.6;
    color: var(--art-gray-600);
    overflow-wrap: anywhere;
  }

  .command-card__fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px 20px;

    > div {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }

    span {
      font-size: 12px;
      color: var(--art-gray-600);
    }

    strong {
      font-size: 13px;
      font-weight: 500;
      overflow-wrap: anywhere;
    }
  }

  .command-card__scroll-value {
    overflow: auto hidden;
    white-space: nowrap;
    scrollbar-width: none;
  }

  .command-card__footer {
    display: flex;
    justify-content: flex-end;
    padding-top: 14px;
    margin-top: 16px;
    border-top: 1px solid var(--art-card-border, var(--default-border));
  }

  :global(.command-dialog) {
    display: flex;
    flex-direction: column;
    max-height: calc(100dvh - 2 * min(6vh, 48px));
    margin-top: min(6vh, 48px);
  }

  :global(.command-dialog .el-dialog__body) {
    min-height: 0;
    overflow-y: auto;
  }

  :global(.command-dialog .el-dialog__header),
  :global(.command-dialog .el-dialog__footer) {
    flex: none;
  }

  .command-form {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 20px;

    :deep(.el-form-item) {
      min-width: 0;
      margin-bottom: 0;
    }

    :deep(.el-form-item__label) {
      // 覆盖全局固定标签高度，长标签换行时随文本撑开。
      height: auto !important;
      margin-bottom: 5px;
      line-height: 1.4 !important;
      white-space: normal;
    }

    :deep(.el-form-item__content) {
      min-width: 0;
    }

    :deep(.el-divider) {
      margin: 8px 0 2px;
    }

    :deep(.el-input-number) {
      max-width: 100%;
    }
  }

  .command-form__full {
    grid-column: 1 / -1;
  }

  .command-form__switch {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: 8px;
    align-items: center;
  }

  .command-form__hint {
    display: block;
    margin-top: 4px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--art-gray-600);
    overflow-wrap: anywhere;
  }

  .command-form__switch .command-form__hint {
    margin-top: 0;
  }

  .command-form__points {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px 16px;
  }

  @media (width <= 600px) {
    .command-form {
      grid-template-columns: minmax(0, 1fr);
    }

    .command-form__points {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .command-card__preferred {
    display: flex;
    gap: 8px;
    align-items: center;
    min-width: 0;
    margin-top: 12px;
    font-size: 13px;
    color: var(--art-gray-600);

    span {
      flex-shrink: 0;
    }

    strong {
      color: var(--el-color-primary);
    }
  }

  .preferred-options {
    display: flex;
    gap: 8px;
    width: 100%;

    :deep(.el-radio) {
      max-width: 100%;
      height: auto;
      min-height: 32px;
      padding-block: 6px;
      margin-right: 0;
    }

    :deep(.el-radio__label) {
      overflow-wrap: anywhere;
      white-space: normal;
    }
  }

  .trigger-editor {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
  }

  .trigger-editor__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 150px max-content;
    gap: 8px;
    align-items: center;
    min-width: 0;
  }

  .trigger-editor__add {
    align-self: flex-start;
  }

  @media (width <= 640px) {
    .command-card-grid,
    .command-loading-grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .trigger-editor__row {
      grid-template-columns: minmax(0, 1fr) max-content;

      :deep(.el-select) {
        grid-row: 2;
        grid-column: 1 / -1;
      }

      :deep(.el-button) {
        grid-row: 1;
        grid-column: 2;
      }
    }
  }
</style>
