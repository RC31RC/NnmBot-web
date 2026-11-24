<template>
  <div class="art-full-height command-page">
    <div class="art-table-card art-card p-5 command-panel" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="columnChecks"
        :loading="loading"
        :layout="tableHeaderLayout"
        @refresh="() => loadCommands(true)"
      >
        <template #left>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="m-0 text-lg font-medium">命令配置</h2>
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
          <div v-for="index in 4" :key="index" class="command-loading-card">
            <ElSkeleton :rows="4" animated />
          </div>
        </div>
        <ElEmpty v-else-if="!loading && visibleCommands.length === 0" description="暂无命令" />
        <div v-else class="command-card-grid">
          <article
            v-for="command in visibleCommands"
            :key="command.code"
            class="command-card art-card"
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
                v-if="hasAuth('bot:command:update')"
                v-model="command.enabled"
                :loading="savingCommandCode === command.code"
                @change="save(command)"
              />
              <ElTag v-else :type="command.enabled ? 'success' : 'info'">
                {{ command.enabled ? '启用' : '停用' }}
              </ElTag>
            </div>
            <p class="command-card__description">{{ command.description || '暂无说明' }}</p>
            <div class="command-card__fields">
              <div>
                <span>帮助菜单</span>
                <strong>{{ command.showInHelp ? '显示' : '隐藏' }}</strong>
              </div>
              <div>
                <span>触发词</span>
                <strong>{{ triggerSummary(command.triggers) }}</strong>
              </div>
              <div>
                <span>冷却秒数</span>
                <strong>{{ command.cooldownSeconds ?? 0 }}</strong>
              </div>
              <div>
                <span>触发者提及</span>
                <strong>{{ command.mentionInvoker ? '启用' : '关闭' }}</strong>
              </div>
              <div>
                <span>群组角色</span>
                <strong>{{ groupRoleText(command.groupRoleRequired) }}</strong>
              </div>
              <div>
                <span>HTML 模板</span>
                <strong>{{
                  templates.find((template) => template.id === command.templateId)?.name ||
                  (command.templateId ? `#${command.templateId}` : '-')
                }}</strong>
              </div>
              <div>
                <span>权限覆盖</span>
                <strong>{{ command.permissionOverride || '-' }}</strong>
              </div>
            </div>
            <div v-if="hasAuth('bot:command:update')" class="command-card__footer">
              <ElButton link type="primary" @click="edit(command)">
                <ArtSvgIcon icon="ri:edit-line" class="mr-1" />
                编辑命令
              </ElButton>
            </div>
          </article>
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

    <ElDialog v-model="dialogVisible" title="编辑命令" width="720px">
      <ElForm v-if="editing" v-loading="dialogLoading" label-width="90px">
        <ElFormItem label="命令">
          <ElInput v-model="editing.name" />
        </ElFormItem>
        <ElFormItem label="说明">
          <ElInput v-model="editing.description" type="textarea" :rows="2" />
        </ElFormItem>
        <ElFormItem label="触发词">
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
              <ElButton
                circle
                plain
                type="danger"
                aria-label="删除触发词"
                @click="removeTrigger(index)"
              >
                <ArtSvgIcon icon="ri:delete-bin-line" />
              </ElButton>
            </div>
            <ElButton plain class="trigger-editor__add" @click="addTrigger">
              <ArtSvgIcon icon="ri:add-line" class="mr-1" />
              添加触发词
            </ElButton>
          </div>
        </ElFormItem>
        <ElFormItem label="冷却秒数">
          <ElInputNumber v-model="editing.cooldownSeconds" :min="0" :max="86400" />
        </ElFormItem>
        <ElFormItem label="回复时提及">
          <ElSwitch v-model="editing.mentionInvoker" />
          <span class="ml-2 text-sm text-g-600">仅支持提及能力的渠道会生效</span>
        </ElFormItem>
        <ElFormItem label="HTML 模板">
          <div class="flex w-full items-center gap-2">
            <ElSelect
              v-model="editing.templateId"
              class="min-w-0 flex-1"
              clearable
              filterable
              placeholder="请选择一个 HTML 模板"
            >
              <ElOption
                v-for="template in availableTemplates"
                :key="template.id"
                :label="template.name"
                :value="template.id"
                :disabled="!template.enabled && editing.templateId !== template.id"
              />
            </ElSelect>
            <ElPopover
              v-if="selectedTemplate"
              placement="right"
              trigger="hover"
              :width="430"
              :show-after="180"
            >
              <template #reference>
                <button
                  type="button"
                  class="flex h-8 w-8 shrink-0 items-center justify-center text-g-500"
                  aria-label="预览模板"
                >
                  <ArtSvgIcon icon="ri:eye-line" />
                </button>
              </template>
              <iframe
                :srcdoc="selectedTemplate.htmlContent"
                sandbox=""
                class="h-[300px] w-[400px] border-0 bg-white"
                title="HTML 模板预览"
              />
            </ElPopover>
          </div>
        </ElFormItem>

        <ElDivider content-position="left">使用权限</ElDivider>
        <ElFormItem label="系统角色">
          <ElSelect
            v-model="assignedSystemRoleIds"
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
        </ElFormItem>
        <ElFormItem label="群组角色">
          <ElSelect
            v-model="editing.groupRoleRequired"
            clearable
            class="w-full"
            placeholder="不限制群组角色"
          >
            <ElOption label="群主或管理员" value="ADMIN" />
            <ElOption label="仅群主" value="OWNER" />
          </ElSelect>
        </ElFormItem>
        <ElDivider content-position="left">积分规则</ElDivider>
        <div class="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          <ElFormItem label="启用扣费" class="mb-0">
            <ElSwitch v-model="commandCost.enabled" />
          </ElFormItem>
          <ElFormItem label="扣除积分" class="mb-0">
            <ElInputNumber
              v-model="commandCost.costPoints"
              :min="0"
              :max="9223372036854775807"
              :disabled="!commandCost.enabled"
              controls-position="right"
            />
          </ElFormItem>
          <ElFormItem label="增加积分" class="mb-0">
            <ElSwitch v-model="commandCost.rewardEnabled" />
          </ElFormItem>
          <ElFormItem label="奖励数量" class="mb-0">
            <ElInputNumber
              v-model="commandCost.rewardPoints"
              :min="0"
              :max="9223372036854775807"
              :disabled="!commandCost.rewardEnabled"
              controls-position="right"
            />
          </ElFormItem>
        </div>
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
    fetchGetBotTemplateList,
    fetchUpdateBotCommand,
    fetchUpdateBotCommandCost,
    fetchUpdateBotCommandSystemRoles
  } from '@/api/bot-management'
  import { fetchGetRoleList } from '@/api/system-manage'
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
  const { hasAuth } = useAuth()
  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const loading = ref(false)
  const saving = ref(false)
  const commands = ref<BotCommand[]>([])
  const commandSearch = ref('')
  const dialogVisible = ref(false)
  const editing = ref<BotCommand>()
  const dialogLoading = ref(false)
  const systemRoles = ref<Api.SystemManage.RoleListItem[]>([])
  const assignedSystemRoleIds = ref<number[]>([])
  const templates = ref<Api.BotManage.BotTemplate[]>([])
  const commandCost = ref<Api.BotManage.BotCommandCost>({
    commandCode: '',
    costPoints: 0,
    enabled: false,
    rewardPoints: 0,
    rewardEnabled: false
  })
  const savingCommandCode = ref<string>()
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
  const selectedTemplate = computed(() =>
    templates.value.find((template) => template.id === editing.value?.templateId)
  )
  const templateValidationError = computed(() => {
    const command = editing.value
    if (!command) return ''
    if (
      command.templateId != null &&
      !templates.value.some(
        (template) =>
          template.id === command.templateId &&
          template.commandId === command.id &&
          template.enabled
      )
    )
      return '只能选用归属于当前命令且已启用的 HTML 模板'
    return ''
  })
  const availableTemplates = computed(() =>
    templates.value.filter((template) => template.commandId === editing.value?.id)
  )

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
      formatter: (row) =>
        h(ElSwitch, {
          modelValue: row.enabled,
          inlinePrompt: true,
          activeText: '开',
          inactiveText: '关',
          loading: savingCommandCode.value === row.code,
          'onUpdate:modelValue': (value) => {
            row.enabled = Boolean(value)
          },
          onChange: () => save(row)
        })
    },
    {
      prop: 'showInHelp',
      label: '帮助',
      width: 100,
      formatter: (row) =>
        h(ElSwitch, {
          modelValue: row.showInHelp,
          loading: savingCommandCode.value === row.code,
          'onUpdate:modelValue': (value) => {
            row.showInHelp = Boolean(value)
          },
          onChange: () => save(row)
        })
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
      prop: 'permissionOverride',
      label: '权限覆盖',
      minWidth: 180,
      showOverflowTooltip: true,
      formatter: (row) => row.permissionOverride || '-'
    },
    {
      prop: 'groupRoleRequired',
      label: '群组角色',
      width: 140,
      formatter: (row) => {
        if (row.groupRoleRequired === 'OWNER') return '仅群主'
        if (row.groupRoleRequired === 'ADMIN') return '群主或管理员'
        return '不限制'
      }
    },
    {
      prop: 'templateId',
      label: '选用 HTML 模板',
      minWidth: 170,
      formatter: (row) =>
        templates.value.find((template) => template.id === row.templateId)?.name || '-'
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
        hasAuth('bot:command:update')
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
    editing.value = {
      ...command,
      triggers: (command.triggers || []).map((trigger) => ({ ...trigger }))
    }
    dialogVisible.value = true
    dialogLoading.value = true
    try {
      const [rolesResult, assignedRoleIdsResult, templatesResult, costResult] =
        await Promise.allSettled([
          fetchGetRoleList({ current: 1, size: 100 }),
          command.id ? fetchGetBotCommandSystemRoleIds(command.code) : Promise.resolve([]),
          fetchGetBotTemplateList(),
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
      if (templatesResult.status === 'fulfilled') {
        templates.value = normalizeTemplates(templatesResult.value)
      } else {
        templates.value = []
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

      const failedCount = [rolesResult, assignedRoleIdsResult, templatesResult, costResult].filter(
        (result) => result.status === 'rejected'
      ).length
      if (failedCount > 0) {
        ElMessage.warning('部分命令附属配置加载失败，请检查权限或后端服务状态')
      }
    } finally {
      dialogLoading.value = false
    }
  }

  const normalizeTemplates = (items: Api.BotManage.BotTemplate[]): Api.BotManage.BotTemplate[] => {
    const byId = new Map<number, Api.BotManage.BotTemplate>()
    items.forEach((item) => {
      const id = Number(item.id)
      if (Number.isFinite(id)) {
        byId.set(id, { ...item, id })
      }
    })

    return [...byId.values()].sort((left, right) =>
      left.templateCode.localeCompare(right.templateCode)
    )
  }

  const toSaveRequest = (command: BotCommand): Api.BotManage.BotCommandSaveRequest => ({
    name: command.name,
    gameCode: command.gameCode,
    description: command.description,
    enabled: command.enabled,
    showInHelp: command.showInHelp,
    triggers: (command.triggers || [])
      .map((trigger) => ({
        name: trigger.name.trim(),
        boundaryPolicy: trigger.boundaryPolicy
      }))
      .filter((trigger) => trigger.name.length > 0),
    cooldownSeconds: command.cooldownSeconds || 0,
    mentionInvoker: command.mentionInvoker,
    permissionOverride: command.permissionOverride,
    groupRoleRequired: command.groupRoleRequired,
    templateId: command.templateId ?? null
  })

  const save = async (command: BotCommand) => {
    savingCommandCode.value = command.code
    try {
      await fetchUpdateBotCommand(command.code, toSaveRequest(command))
      ElMessage.success('命令配置已更新')
      await loadCommands(true)
    } finally {
      savingCommandCode.value = undefined
    }
  }

  const saveEditing = async () => {
    if (!editing.value) return
    if (templateValidationError.value) {
      ElMessage.warning(templateValidationError.value)
      return
    }
    saving.value = true
    try {
      await save(editing.value)
      const persisted = commands.value.find((command) => command.code === editing.value?.code)
      if (persisted) {
        editing.value = {
          ...editing.value,
          id: persisted.id,
          createdAt: persisted.createdAt,
          updatedAt: persisted.updatedAt
        }
      }
      await saveSystemRoles()
      await fetchUpdateBotCommandCost(editing.value.code, {
        costPoints: Math.max(0, Number(commandCost.value.costPoints) || 0),
        enabled: commandCost.value.enabled,
        rewardPoints: Math.max(0, Number(commandCost.value.rewardPoints) || 0),
        rewardEnabled: commandCost.value.rewardEnabled
      })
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
    padding: 0 4px 16px;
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

  .command-card,
  .command-loading-card {
    box-sizing: border-box;
    min-width: 0;
    padding: 20px;
    background: var(--default-box-color);
    border: 1px solid var(--art-card-border, var(--default-border));
    border-radius: calc(var(--custom-radius) + 2px);
    transition:
      transform 0.2s ease,
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .command-card:hover {
    box-shadow: 0 4px 12px rgb(0 0 0 / 6%);
    transform: translateY(-2px);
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

  .command-card__footer {
    display: flex;
    justify-content: flex-end;
    padding-top: 14px;
    margin-top: 16px;
    border-top: 1px solid var(--art-card-border, var(--default-border));
  }

  .trigger-editor {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
  }

  .trigger-editor__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 150px 32px;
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
      grid-template-columns: minmax(0, 1fr) 32px;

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
