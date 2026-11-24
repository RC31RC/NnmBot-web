<template>
  <div class="art-full-height">
    <div class="art-table-card art-card p-5" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="templateColumnChecks"
        :loading="loading"
        layout="refresh,size,fullscreen,columns,settings"
        @refresh="() => load(true)"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">模板管理</h2>
            <p class="m-0 mt-1 text-sm text-g-600"
              >维护 HTML 图片候选模板；每个命令在命令配置页选择一份</p
            >
          </div>
        </template>
        <template #right>
          <ElButton v-auth="'bot:command:update'" type="primary" @click="openCreate">
            <ArtSvgIcon icon="ri:add-line" class="mr-1" />
            新增模板
          </ElButton>
        </template>
      </ArtTableHeader>
      <ElButton
        v-auth="'bot:command:update'"
        type="primary"
        class="mt-3 sm:!hidden"
        @click="openCreate"
      >
        <ArtSvgIcon icon="ri:add-line" class="mr-1" />新增模板
      </ElButton>

      <ArtTable
        :loading="loading && templates.length === 0"
        :data="templates"
        :columns="columns"
        row-key="id"
        class="mt-5"
      >
        <template #name="{ row }">
          <span class="font-medium">{{ row.name }}</span>
        </template>
        <template #htmlContent="{ row }">
          <ElPopover
            v-if="row.htmlContent"
            placement="right"
            trigger="hover"
            :width="430"
            :show-after="180"
          >
            <template #reference>
              <span class="block max-w-[420px] cursor-help truncate font-mono text-xs text-g-600">
                {{ row.htmlContent }}
              </span>
            </template>
            <iframe
              :srcdoc="row.htmlContent"
              sandbox=""
              class="h-[300px] w-[400px] border-0 bg-white"
              title="HTML 模板预览"
            />
          </ElPopover>
          <span v-else class="text-g-500">空模板</span>
        </template>
        <template #enabled="{ row }">
          <ElTag :type="row.enabled ? 'success' : 'info'">
            {{ row.enabled ? '启用' : '停用' }}
          </ElTag>
        </template>
        <template #functionDescription="{ row }">
          <ElTag :type="row.functionDescription ? 'warning' : 'info'">
            {{ row.functionDescription ? '功能说明' : '业务结果' }}
          </ElTag>
        </template>
        <template #operation="{ row }">
          <ElButton v-auth="'bot:command:update'" link type="primary" @click="openEdit(row)">
            编辑
          </ElButton>
          <ElButton
            v-auth="'bot:command:update'"
            link
            type="danger"
            :disabled="row.commandCount > 0"
            :loading="deletingId === row.id"
            @click="remove(row)"
          >
            删除
          </ElButton>
        </template>
      </ArtTable>
    </div>

    <ElDialog
      v-model="visible"
      :title="editing ? '编辑模板' : '新增模板'"
      width="min(820px, calc(100vw - 32px))"
    >
      <ElForm v-if="form" label-width="90px">
        <ElFormItem label="模板编码">
          <ElInput v-model="form.templateCode" :disabled="Boolean(editing)" maxlength="80" />
        </ElFormItem>
        <ElFormItem label="模板名称">
          <ElInput v-model="form.name" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="所属命令">
          <ElSelect
            v-model="form.commandId"
            class="w-full"
            clearable
            filterable
            placeholder="暂不归属命令"
          >
            <ElOption
              v-for="command in commandsWithId"
              :key="command.id"
              :label="`${command.name}（${command.code}）`"
              :value="command.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="命令内顺序">
          <ElInputNumber v-model="form.sortOrder" :min="0" :max="9999" controls-position="right" />
        </ElFormItem>
        <ElFormItem label="HTML 内容">
          <ElInput
            v-model="form.htmlContent"
            type="textarea"
            :rows="16"
            resize="vertical"
            placeholder="使用 Thymeleaf 模板语法，数据由命令返回的键值对提供"
          />
        </ElFormItem>
        <ElFormItem label="用途">
          <ElSwitch
            v-model="form.functionDescription"
            active-text="无参时展示"
            inactive-text="业务结果"
          />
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
    fetchCreateBotTemplate,
    fetchDeleteBotTemplate,
    fetchGetBotCommandList,
    fetchGetBotTemplateList,
    fetchUpdateBotTemplate
  } from '@/api/bot-management'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { computed, ref } from 'vue'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'

  defineOptions({ name: 'BotTemplateManagement' })

  type BotTemplate = Api.BotManage.BotTemplate
  type Form = Api.BotManage.BotTemplateSaveRequest
  const loading = ref(false)
  const saving = ref(false)
  const templates = ref<BotTemplate[]>([])
  const commands = ref<Api.BotManage.BotCommand[]>([])
  const commandsWithId = computed(() =>
    commands.value.filter(
      (command): command is Api.BotManage.BotCommand & { id: number } => command.id != null
    )
  )
  const visible = ref(false)
  const editing = ref<BotTemplate>()
  const form = ref<Form>()
  const deletingId = ref<number>()
  const { columnChecks: templateColumnChecks, columns } = useTableColumns<BotTemplate>(() => [
    { prop: 'id', label: 'ID', width: 90 },
    { prop: 'name', label: '模板名称', minWidth: 180, useSlot: true },
    {
      prop: 'templateCode',
      label: '模板编码',
      minWidth: 180,
      showOverflowTooltip: true
    },
    {
      prop: 'commandId',
      label: '所属命令 ID',
      width: 130,
      formatter: (row) => row.commandId ?? '未绑定'
    },
    { prop: 'sortOrder', label: '命令内顺序', width: 110 },
    { prop: 'functionDescription', label: '用途', width: 120, useSlot: true },
    { prop: 'htmlContent', label: 'HTML 内容', minWidth: 260, useSlot: true },
    { prop: 'enabled', label: '状态', width: 100, useSlot: true },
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
      width: 160,
      fixed: 'right',
      useSlot: true,
      disabled: true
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
    if (!force && templates.value.length > 0) return Promise.resolve()

    loadingPromise = (async () => {
      loading.value = true
      try {
        const [templateList, commandList] = await Promise.all([
          fetchGetBotTemplateList(),
          fetchGetBotCommandList()
        ])
        mergeReactiveList(templates.value, templateList, 'id')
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
      templateCode: '',
      name: '',
      commandId: null,
      sortOrder: 0,
      htmlContent: '',
      enabled: true,
      functionDescription: false
    }
    visible.value = true
  }

  const openEdit = (template: BotTemplate) => {
    editing.value = template
    form.value = {
      templateCode: template.templateCode,
      name: template.name,
      commandId: template.commandId ?? null,
      sortOrder: template.sortOrder,
      htmlContent: template.htmlContent,
      enabled: template.enabled,
      functionDescription: template.functionDescription
    }
    visible.value = true
  }

  const submit = async () => {
    if (!form.value?.templateCode.trim() || !form.value.name.trim()) {
      ElMessage.warning('请填写模板编码和名称')
      return
    }
    if (!form.value.htmlContent.trim()) {
      ElMessage.warning('请填写 HTML 模板')
      return
    }
    saving.value = true
    try {
      if (editing.value) {
        await fetchUpdateBotTemplate(editing.value.id, form.value)
      } else {
        await fetchCreateBotTemplate({
          ...form.value,
          templateCode: form.value.templateCode.trim().toLowerCase()
        })
      }
      visible.value = false
      ElMessage.success('模板已保存')
      await load(true)
    } finally {
      saving.value = false
    }
  }

  const remove = async (template: BotTemplate) => {
    await ElMessageBox.confirm(`确定删除模板“${template.name}”吗？`, '删除模板', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
    deletingId.value = template.id
    try {
      await fetchDeleteBotTemplate(template.id)
      ElMessage.success('模板已删除')
      await load(true)
    } finally {
      deletingId.value = undefined
    }
  }

  useRouteDataLoader(load)
</script>
