<template>
  <div class="art-full-height">
    <div class="art-table-card art-card p-5" style="margin-top: 0">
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
                <span class="mt-1 block truncate font-mono text-xs text-g-600">
                  {{ role.code }}
                </span>
              </div>
              <ElSwitch
                v-if="hasAuth('bot:command:update')"
                v-model="role.enabled"
                :loading="savingRoleId === role.id"
                @change="save(role)"
              />
              <ElTag v-else :type="role.enabled ? 'success' : 'info'">
                {{ role.enabled ? '启用' : '停用' }}
              </ElTag>
            </div>
            <p class="role-card__description">{{ role.description || '暂无说明' }}</p>
            <div class="role-card__section">
              <span>可处理命令</span>
              <div class="role-card__tags">
                <ElTag v-for="command in role.commands" :key="command.code" effect="plain">
                  {{ command.name }}
                </ElTag>
                <span v-if="role.commands.length === 0">未配置</span>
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
      />
    </div>

    <ElDialog v-model="visible" :title="editing ? '编辑能力角色' : '新增能力角色'" width="520px">
      <ElForm v-if="form" label-width="90px">
        <ElFormItem label="编码">
          <ElInput v-model="form.code" maxlength="64" />
        </ElFormItem>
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
            placeholder="选择该能力角色包含的命令"
          >
            <ElOption
              v-for="command in commands"
              :key="command.code"
              :label="
                ['status', 'help', 'sign-in', 'bind'].includes(command.code)
                  ? `${command.name}（内置）`
                  : `${command.name}（${command.code}）`
              "
              :value="command.code"
              :disabled="
                !command.enabled || ['status', 'help', 'sign-in', 'bind'].includes(command.code)
              "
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
  const builtInSystemCommands = ['status', 'help', 'sign-in', 'bind']

  const { columnChecks, columns } = useTableColumns<Role>(() => [
    { prop: 'id', label: 'ID', width: 90 },
    { prop: 'name', label: '名称', minWidth: 160 },
    {
      prop: 'code',
      label: '编码',
      minWidth: 160,
      showOverflowTooltip: true,
      formatter: (row) => h('span', { class: 'font-mono text-sm' }, row.code)
    },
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
      formatter: (row) =>
        row.commands.length
          ? h(
              'div',
              { class: 'flex flex-wrap gap-1' },
              row.commands.map((command) =>
                h(ElTag, { key: command.code, effect: 'plain' }, () => command.name)
              )
            )
          : '-'
    },
    {
      prop: 'enabled',
      label: '状态',
      width: 100,
      formatter: (row) =>
        h(ElSwitch, {
          modelValue: row.enabled,
          loading: savingRoleId.value === row.id,
          disabled: !hasAuth('bot:command:update'),
          'onUpdate:modelValue': (value) => {
            row.enabled = Boolean(value)
          },
          onChange: () => save(row)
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
      formatter: (row) => {
        if (!hasAuth('bot:command:update')) return '-'
        return h('div', { class: 'flex' }, [
          h(ArtButtonTable, {
            type: 'edit',
            title: '编辑能力角色',
            onClick: () => edit(row)
          }),
          h(ArtButtonTable, {
            type: 'delete',
            title: '删除能力角色',
            loading: deletingRoleId.value === row.id,
            onClick: () => remove(row)
          })
        ])
      }
    }
  ])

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
      code: '',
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
      code: role.code,
      name: role.name,
      description: role.description,
      enabled: role.enabled,
      commandCodes: [
        ...new Set([...builtInSystemCommands, ...role.commands.map((command) => command.code)])
      ]
    }
    visible.value = true
  }

  const save = async (role: Role) => {
    savingRoleId.value = role.id
    try {
      await fetchUpdateBotRobotRole(role.id, {
        code: role.code,
        name: role.name,
        description: role.description,
        enabled: role.enabled,
        commandCodes: [
          ...new Set([...builtInSystemCommands, ...role.commands.map((command) => command.code)])
        ]
      })
      ElMessage.success('能力角色已更新')
    } finally {
      savingRoleId.value = undefined
    }
  }

  const submit = async () => {
    if (!form.value?.code.trim() || !form.value.name.trim()) {
      ElMessage.warning('请填写角色编码和名称')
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
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: 16px;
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
    padding-bottom: 16px;
    border-bottom: 1px solid var(--art-card-border, var(--default-border));
  }

  .role-card__description {
    min-height: 42px;
    margin: 16px 0;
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

  @media (width <= 640px) {
    .role-card-grid,
    .role-loading-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
