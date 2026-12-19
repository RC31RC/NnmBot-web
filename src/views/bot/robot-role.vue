<template>
  <div class="art-full-height">
    <div class="art-table-card art-card role-panel p-5" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="columnChecks"
        :loading="loading"
        :layout="tableHeaderLayout"
        @refresh="() => load(true)"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">实例能力管理</h2>
            <p class="m-0 mt-1 text-sm text-g-600">
              创建能力角色并配置命令集合，实例与角色的关联在实例管理中完成
            </p>
          </div>
        </template>
        <template #right>
          <div class="flex items-center gap-2">
            <ElButton v-if="hasAuth('bot:command:update')" type="primary" @click="openCreate">
              <ArtSvgIcon icon="ri:add-line" class="mr-1" />
              新增能力角色
            </ElButton>
            <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
          </div>
        </template>
      </ArtTableHeader>

      <div v-if="effectiveView === 'card'" class="role-card-list mt-5">
        <div v-if="loading && roles.length === 0" class="role-loading-grid">
          <div v-for="index in 4" :key="index" class="role-loading-card">
            <ElSkeleton :rows="4" animated />
          </div>
        </div>
        <ElEmpty v-else-if="!loading && roles.length === 0" description="暂无能力角色" />
        <div v-else class="role-card-grid">
          <article v-for="role in roles" :key="role.id" class="role-card art-card">
            <div class="role-card__header">
              <div class="min-w-0">
                <strong class="block truncate text-base">{{ role.name }}</strong>
                <p class="role-card__description">{{ role.description || '暂无说明' }}</p>
              </div>
              <ElSwitch
                v-if="hasAuth('bot:command:update')"
                :model-value="role.enabled"
                :disabled="savingRoleId !== undefined"
                :loading="savingRoleId === role.id"
                @change="save(role, $event === true)"
              />
              <ElTag v-else :type="role.enabled ? 'success' : 'info'">
                {{ role.enabled ? '启用' : '停用' }}
              </ElTag>
            </div>
            <div class="role-card__section">
              <span>可处理命令</span>
              <div class="mt-2">
                <ArtScrollTagList
                  :items="commandTags(role)"
                  label="可处理命令"
                  empty-text="未配置"
                />
              </div>
            </div>
            <div class="role-card__section">
              <span>已绑定实例</span>
              <div class="role-card__tags">
                <ElTag
                  v-for="instance in role.instances"
                  :key="instance.botInstanceId"
                  effect="plain"
                >
                  {{ instance.displayName }}
                </ElTag>
                <span v-if="role.instances.length === 0">未绑定</span>
              </div>
            </div>
            <div class="role-card__footer">
              <span class="text-xs text-g-600"> 更新于 {{ formatDateTime(role.updatedAt) }} </span>
              <div v-if="hasAuth('bot:command:update')" class="flex">
                <ElButton link type="primary" @click="edit(role)">
                  <ArtSvgIcon icon="ri:edit-line" class="mr-1" />
                  编辑
                </ElButton>
                <ElButton
                  link
                  type="danger"
                  :loading="deletingRoleId === role.id"
                  @click="remove(role)"
                >
                  <ArtSvgIcon icon="ri:delete-bin-line" class="mr-1" />
                  删除
                </ElButton>
              </div>
            </div>
          </article>
        </div>
      </div>

      <ArtTable
        v-else
        :mobile-card="false"
        :loading="loading && roles.length === 0"
        loading-mode="skeleton"
        :data="roles"
        :columns="columns"
        row-key="id"
      >
        <template #commands="{ row }">
          <ArtScrollTagList :items="commandTags(row)" label="可处理命令" />
        </template>
        <template #operation="{ row }">
          <ArtTableActions v-if="hasAuth('bot:command:update')">
            <ArtButtonTable type="edit" title="编辑能力角色" @click="edit(row)" />
            <ArtButtonTable
              type="delete"
              title="删除能力角色"
              :loading="deletingRoleId === row.id"
              @click="remove(row)"
            />
          </ArtTableActions>
          <span v-else>-</span>
        </template>
      </ArtTable>
    </div>

    <ElDialog v-model="visible" :title="editing ? '编辑能力角色' : '新增能力角色'" width="520px">
      <ElForm v-if="form" label-width="90px">
        <ElFormItem label="名称">
          <ElInput v-model="form.name" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="说明">
          <ElInput v-model="form.description" maxlength="255" />
        </ElFormItem>
        <ElFormItem label="命令集合">
          <ElSelect
            v-model="form.commandCodes"
            multiple
            filterable
            clearable
            class="w-full"
            popper-class="role-command-options"
            placeholder="选择该能力角色包含的命令"
          >
            <template #tag="{ data, deleteTag, selectDisabled }">
              <ElScrollbar
                v-if="data.length"
                class="role-command-selection"
                max-height="112px"
                tabindex="0"
                role="region"
                aria-label="已选命令"
                @click.stop
              >
                <div class="role-command-selection__tags">
                  <ElTag
                    v-for="command in data"
                    :key="command.value"
                    :closable="!selectDisabled && !command.isDisabled"
                    :title="command.currentLabel"
                    type="info"
                    disable-transitions
                    @close="deleteTag($event, command)"
                  >
                    {{ command.currentLabel }}
                  </ElTag>
                </div>
              </ElScrollbar>
            </template>
            <ElOption
              v-for="command in commands"
              :key="command.code"
              :label="
                builtInSystemCommands.includes(command.code)
                  ? `${command.name}（内置）`
                  : command.code === 'bind'
                    ? `${command.name}（仅 QQ 官方群聊）`
                    : `${command.name}（${command.code}）`
              "
              :value="command.code"
              :disabled="!command.enabled || builtInSystemCommands.includes(command.code)"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="启用">
          <ElSwitch v-model="form.enabled" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="visible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" @click="submit">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import {
    fetchCreateBotRobotRole,
    fetchDeleteBotRobotRole,
    fetchGetBotCommandList,
    fetchGetBotRobotRoleList,
    fetchUpdateBotRobotRole
  } from '@/api/bot-management'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import ArtScrollTagList from '@/components/core/tables/art-scroll-tag-list/index.vue'
  import ArtTableActions from '@/components/core/tables/art-table-actions/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import { useAuth } from '@/hooks/core/useAuth'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import { ElMessage, ElMessageBox, ElSwitch, ElTag } from 'element-plus'
  import { h, ref } from 'vue'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'

  defineOptions({ name: 'BotRobotRoleManagement' })

  type Role = Api.BotManage.BotRobotRole
  type Form = Api.BotManage.BotRobotRoleSaveRequest
  const { hasAuth } = useAuth()
  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const loading = ref(false)
  const saving = ref(false)
  const savingRoleId = ref<number>()
  const deletingRoleId = ref<number>()
  const roles = ref<Role[]>([])
  const commands = ref<Api.BotManage.BotCommand[]>([])
  const visible = ref(false)
  const editing = ref<Role>()
  const form = ref<Form>()
  const builtInSystemCommands = ['status', 'help', 'sign-in']

  const { columnChecks, columns } = useTableColumns<Role>(() => [
    { prop: 'name', label: '名称', minWidth: 160 },
    {
      prop: 'description',
      label: '说明',
      minWidth: 220,
      showOverflowTooltip: true
    },
    {
      prop: 'instances',
      label: '服务实例',
      minWidth: 260,
      formatter: (row) =>
        row.instances.length
          ? h(
              'div',
              { class: 'flex flex-wrap gap-1' },
              row.instances.map((instance) =>
                h(
                  ElTag,
                  { key: instance.botInstanceId, effect: 'plain' },
                  () => instance.displayName
                )
              )
            )
          : '-'
    },
    {
      prop: 'commands',
      label: '可处理命令',
      minWidth: 260,
      useSlot: true
    },
    {
      prop: 'enabled',
      label: '状态',
      width: 100,
      formatter: (row) =>
        h(ElSwitch, {
          modelValue: row.enabled,
          loading: savingRoleId.value === row.id,
          disabled: !hasAuth('bot:command:update') || savingRoleId.value !== undefined,
          onChange: (value) => save(row, value === true)
        })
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
      width: 130,
      fixed: 'right',
      useSlot: true
    }
  ])

  const commandTags = (role: Role) =>
    role.commands.map((command) => ({ key: command.code, label: command.name }))

  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
  }

  let loadingPromise: Promise<void> | undefined

  const load = (force = false): Promise<void> => {
    if (loadingPromise) return loadingPromise
    if (!force && roles.value.length > 0 && commands.value.length > 0) return Promise.resolve()

    loadingPromise = (async () => {
      loading.value = true
      try {
        const [roleList, commandList] = await Promise.all([
          fetchGetBotRobotRoleList(),
          fetchGetBotCommandList()
        ])
        mergeReactiveList(roles.value, roleList, 'id')
        mergeReactiveList(commands.value, commandList, 'code')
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

  const openCreate = () => {
    editing.value = undefined
    form.value = {
      name: '',
      description: '',
      enabled: true,
      commandCodes: [...builtInSystemCommands]
    }
    visible.value = true
  }

  const edit = (role: Role) => {
    editing.value = role
    form.value = {
      name: role.name,
      description: role.description,
      enabled: role.enabled,
      commandCodes: [
        ...new Set([...builtInSystemCommands, ...role.commands.map((command) => command.code)])
      ]
    }
    visible.value = true
  }

  const save = async (role: Role, enabled: boolean) => {
    if (savingRoleId.value !== undefined) return
    savingRoleId.value = role.id
    try {
      await fetchUpdateBotRobotRole(role.id, {
        name: role.name,
        description: role.description,
        enabled,
        commandCodes: [
          ...new Set([...builtInSystemCommands, ...role.commands.map((command) => command.code)])
        ]
      })
      role.enabled = enabled
      ElMessage.success('能力角色已更新')
    } finally {
      savingRoleId.value = undefined
    }
  }

  const submit = async () => {
    if (!form.value?.name.trim()) {
      ElMessage.warning('请填写角色名称')
      return
    }
    saving.value = true
    try {
      if (editing.value) {
        await fetchUpdateBotRobotRole(editing.value.id, form.value)
      } else {
        await fetchCreateBotRobotRole(form.value)
      }
      visible.value = false
      ElMessage.success('能力角色已保存')
      await load(true)
    } finally {
      saving.value = false
    }
  }

  const remove = async (role: Role) => {
    await ElMessageBox.confirm(`确定删除能力角色“${role.name}”吗？`, '删除能力角色', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
    deletingRoleId.value = role.id
    try {
      await fetchDeleteBotRobotRole(role.id)
      ElMessage.success('能力角色已删除')
      await load(true)
    } finally {
      deletingRoleId.value = undefined
    }
  }

  useRouteDataLoader(load)
</script>

<style scoped lang="scss">
  .role-card-grid,
  .role-loading-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 380px));
    gap: 16px;
    justify-content: start;
  }

  .role-panel {
    overflow: hidden;
  }

  .role-card-list {
    flex: 1;
    min-height: 0;
    padding: 2px 4px 4px;
    overflow-y: auto;
    scrollbar-gutter: stable;
  }

  .role-card,
  .role-loading-card {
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

  .role-card:hover {
    box-shadow: 0 4px 12px rgb(0 0 0 / 6%);
    transform: translateY(-2px);
  }

  .role-card__header,
  .role-card__footer {
    display: flex;
    gap: 16px;
    align-items: flex-start;
    justify-content: space-between;
  }

  .role-card__header {
    padding-bottom: 12px;
  }

  .role-card__description {
    margin: 4px 0 0;
    font-size: 13px;
    line-height: 1.6;
    color: var(--art-gray-600);
    overflow-wrap: anywhere;
  }

  .role-card__section {
    padding: 12px 0;
    border-top: 1px solid var(--art-card-border, var(--default-border));

    > span {
      font-size: 12px;
      color: var(--art-gray-600);
    }
  }

  .role-card__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }

  .role-card__footer {
    align-items: center;
    padding-top: 14px;
    margin-top: 4px;
    border-top: 1px solid var(--art-card-border, var(--default-border));
  }

  .role-command-selection {
    flex-basis: 100%;
    min-width: 0;
  }

  .role-command-selection__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding-right: 10px;
  }

  :global(.role-command-options .el-select-dropdown__wrap) {
    max-height: 216px;
  }

  @media (width <= 640px) {
    .role-card-grid,
    .role-loading-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
