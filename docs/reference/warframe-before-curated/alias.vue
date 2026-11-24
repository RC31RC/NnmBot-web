<template>
  <div class="art-full-height">
    <div class="art-table-card art-card p-5" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="activeColumnChecks"
        :loading="activeState.loading"
        layout="refresh,fullscreen,columns,settings"
        @refresh="refreshActive"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">物品别名</h2>
            <p class="m-0 mt-1 text-sm text-g-600">
              仅维护需要人工调整的物品别名，社区原始数据统一在社区数据中管理
            </p>
          </div>
        </template>
        <template #right>
          <ElButton
            v-if="activeTab === 'MANUAL'"
            v-auth="'warframe:community:update'"
            type="primary"
            @click="openCreate"
          >
            <ArtSvgIcon icon="ri:add-line" class="mr-1" />
            新增人工别名
          </ElButton>
        </template>
      </ArtTableHeader>

      <div class="mt-4">
        <ElForm class="alias-search" inline @submit.prevent="searchManual">
          <ElFormItem label="关键词">
            <ElInput
              v-model="manualSearch.keyword"
              clearable
              placeholder="别名、规范化别名"
              @keyup.enter="searchManual"
            />
          </ElFormItem>
          <ElFormItem label="所属物品">
            <ElSelect
              v-model="manualSearch.itemId"
              filterable
              remote
              clearable
              reserve-keyword
              :remote-method="searchFilterItems"
              :loading="filterItemLoading"
              placeholder="输入人工物品名称检索"
              class="w-[280px]"
            >
              <ElOption
                v-for="item in filterItemOptions"
                :key="item.id"
                :label="itemOptionLabel(item)"
                :value="item.id"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem>
            <ElButton type="primary" @click="searchManual">
              <ArtSvgIcon icon="ri:search-line" class="mr-1" />
              查询
            </ElButton>
            <ElButton @click="resetManualSearch">重置</ElButton>
          </ElFormItem>
        </ElForm>

        <ArtTable
          :loading="states.MANUAL.loading && states.MANUAL.records.length === 0"
          loading-mode="skeleton"
          :data="states.MANUAL.records"
          :columns="manualColumns"
          :pagination="states.MANUAL"
          row-key="id"
          class="mt-3"
          @pagination:size-change="(size) => changeSize('MANUAL', size)"
          @pagination:current-change="(current) => changePage('MANUAL', current)"
        />
      </div>
    </div>

    <ElDialog
      v-model="aliasDialogVisible"
      :title="editing ? '编辑人工别名' : '新增人工别名'"
      width="560px"
    >
      <ElForm v-if="aliasForm" label-width="90px">
        <ElFormItem label="所属物品">
          <ElSelect
            v-model="aliasForm.itemId"
            filterable
            remote
            reserve-keyword
            :remote-method="searchDialogItems"
            :loading="dialogItemLoading"
            placeholder="输入人工物品名称远程检索"
            class="w-full"
          >
            <ElOption
              v-for="item in dialogItemOptions"
              :key="item.id"
              :label="itemOptionLabel(item)"
              :value="item.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="别名">
          <ElInput
            v-model="aliasForm.aliasName"
            maxlength="200"
            placeholder="例如：电池、土豆、核桃"
          />
        </ElFormItem>
        <ElFormItem label="来源">
          <ElTag type="warning" effect="plain">人工维护</ElTag>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="aliasDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" @click="saveAlias">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import {
    fetchCreateWarframeAlias,
    fetchDeleteWarframeAlias,
    fetchGetWarframeAliases,
    fetchGetWarframeItems,
    fetchUpdateWarframeAlias
  } from '@/api/warframe'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { useAuth } from '@/hooks/core/useAuth'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'
  import { ElMessage, ElMessageBox, ElTag } from 'element-plus'
  import { computed, h, reactive, ref } from 'vue'

  defineOptions({ name: 'WarframeAliasManagement' })

  type Alias = Api.Warframe.Alias
  type AliasForm = Api.Warframe.AliasSaveRequest
  type AliasTab = Extract<Api.Warframe.AliasSourceType, 'MANUAL'>
  type Item = Api.Warframe.Item
  type AliasState = {
    records: Alias[]
    current: number
    size: number
    total: number
    loading: boolean
  }

  const { hasAuth } = useAuth()
  const activeTab = ref<AliasTab>('MANUAL')
  const saving = ref(false)
  const deletingId = ref<number>()
  const editing = ref<Alias>()
  const aliasForm = ref<AliasForm>()
  const aliasDialogVisible = ref(false)
  const manualSearch = reactive<{ keyword: string; itemId?: number }>({
    keyword: '',
    itemId: undefined
  })
  const filterItemLoading = ref(false)
  const dialogItemLoading = ref(false)
  const filterItemOptions = ref<Item[]>([])
  const dialogItemOptions = ref<Item[]>([])

  const createState = (): AliasState => ({
    records: [],
    current: 1,
    size: 20,
    total: 0,
    loading: false
  })
  const states = reactive<Record<AliasTab, AliasState>>({
    MANUAL: createState()
  })
  const activeState = computed(() => states[activeTab.value])

  const { columns: manualColumns, columnChecks: manualColumnChecks } = useTableColumns<Alias>(
    () => [
      { prop: 'id', label: 'ID', width: 80 },
      { prop: 'aliasName', label: '人工别名', minWidth: 160, showOverflowTooltip: true },
      {
        prop: 'normalizedAlias',
        label: '规范化别名',
        minWidth: 170,
        showOverflowTooltip: true,
        formatter: (row) => h('span', { class: 'font-mono text-sm' }, row.normalizedAlias)
      },
      { prop: 'itemId', label: '人工物品 ID', width: 120 },
      {
        prop: 'localizedName',
        label: '本地化名称',
        minWidth: 180,
        showOverflowTooltip: true,
        formatter: (row) => row.localizedName || '-'
      },
      {
        prop: 'officialName',
        label: '英文名称',
        minWidth: 200,
        showOverflowTooltip: true,
        formatter: (row) => row.officialName || '-'
      },
      {
        prop: 'createdAt',
        label: '创建时间',
        width: 180,
        formatter: (row) => formatDateTime(row.createdAt)
      },
      {
        prop: 'operation',
        label: '操作',
        width: 110,
        fixed: 'right',
        disabled: true,
        formatter: (row) => {
          const actions = []
          if (hasAuth('warframe:community:update')) {
            actions.push(
              h(ArtButtonTable, {
                type: 'edit',
                title: '编辑人工别名',
                onClick: () => openEdit(row)
              })
            )
          }
          if (hasAuth('warframe:community:delete')) {
            actions.push(
              h(ArtButtonTable, {
                type: 'delete',
                title: '删除人工别名',
                loading: deletingId.value === row.id,
                onClick: () => remove(row)
              })
            )
          }
          return actions.length > 0 ? h('div', { class: 'flex' }, actions) : '-'
        }
      }
    ]
  )

  const activeColumnChecks = computed({
    get: () => manualColumnChecks.value,
    set: (value) => (manualColumnChecks.value = value)
  })

  const loadingPromises = new Map<AliasTab, Promise<void>>()
  let filterRequestSequence = 0
  let dialogRequestSequence = 0

  const load = (sourceType: AliasTab, force = false): Promise<void> => {
    const pending = loadingPromises.get(sourceType)
    if (pending) return pending
    const state = states[sourceType]
    if (!force && state.records.length > 0) return Promise.resolve()

    const promise = (async () => {
      state.loading = true
      try {
        const result = await fetchGetWarframeAliases({
          current: state.current,
          size: state.size,
          sourceType,
          keyword: manualSearch.keyword.trim() || undefined,
          itemId: manualSearch.itemId
        })
        mergeReactiveList(state.records, result.records, 'id')
        state.current = result.current
        state.size = result.size
        state.total = result.total
      } finally {
        state.loading = false
      }
    })()
    loadingPromises.set(sourceType, promise)
    void promise.finally(() => {
      if (loadingPromises.get(sourceType) === promise) loadingPromises.delete(sourceType)
    })
    return promise
  }

  const refreshActive = () => load('MANUAL', true)

  const searchManual = async () => {
    states.MANUAL.current = 1
    await load('MANUAL', true)
  }

  const resetManualSearch = async () => {
    manualSearch.keyword = ''
    manualSearch.itemId = undefined
    filterItemOptions.value = []
    await searchManual()
  }

  const changePage = async (sourceType: AliasTab, current: number) => {
    states[sourceType].current = current
    await load(sourceType, true)
  }

  const changeSize = async (sourceType: AliasTab, size: number) => {
    states[sourceType].current = 1
    states[sourceType].size = size
    await load(sourceType, true)
  }

  const openCreate = () => {
    editing.value = undefined
    aliasForm.value = {
      itemId: 0,
      aliasName: '',
      sourceType: 'MANUAL'
    }
    dialogItemOptions.value = []
    aliasDialogVisible.value = true
  }

  const openEdit = (alias: Alias) => {
    editing.value = alias
    aliasForm.value = {
      itemId: alias.itemId,
      aliasName: alias.aliasName,
      sourceType: 'MANUAL'
    }
    dialogItemOptions.value = [
      {
        id: alias.itemId,
        sourceKey: '',
        officialName: alias.officialName || '',
        localizedName: alias.localizedName || '',
        sourceType: 'MANUAL',
        enabled: true,
        aliasCount: 0,
        createdAt: '',
        updatedAt: ''
      }
    ]
    aliasDialogVisible.value = true
  }

  const saveAlias = async () => {
    if (!aliasForm.value?.itemId || !aliasForm.value.aliasName.trim()) {
      ElMessage.warning('请选择所属物品并填写别名')
      return
    }
    saving.value = true
    try {
      const request: AliasForm = {
        ...aliasForm.value,
        aliasName: aliasForm.value.aliasName.trim(),
        sourceType: 'MANUAL'
      }
      if (editing.value) {
        await fetchUpdateWarframeAlias(editing.value.id, request)
      } else {
        await fetchCreateWarframeAlias(request)
      }
      aliasDialogVisible.value = false
      ElMessage.success('人工别名已保存')
      await load('MANUAL', true)
    } finally {
      saving.value = false
    }
  }

  const remove = async (alias: Alias) => {
    await ElMessageBox.confirm(`确定删除人工别名“${alias.aliasName}”吗？`, '删除人工别名', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
    deletingId.value = alias.id
    try {
      await fetchDeleteWarframeAlias(alias.id)
      if (states.MANUAL.records.length === 1 && states.MANUAL.current > 1) {
        states.MANUAL.current--
      }
      ElMessage.success('人工别名已删除')
      await load('MANUAL', true)
    } finally {
      deletingId.value = undefined
    }
  }

  const searchFilterItems = async (keyword: string) => {
    const sequence = ++filterRequestSequence
    filterItemLoading.value = true
    try {
      const result = await findManualItems(keyword)
      if (sequence === filterRequestSequence) filterItemOptions.value = result
    } finally {
      if (sequence === filterRequestSequence) filterItemLoading.value = false
    }
  }

  const searchDialogItems = async (keyword: string) => {
    const sequence = ++dialogRequestSequence
    dialogItemLoading.value = true
    try {
      const result = await findManualItems(keyword)
      if (sequence === dialogRequestSequence) dialogItemOptions.value = result
    } finally {
      if (sequence === dialogRequestSequence) dialogItemLoading.value = false
    }
  }

  const findManualItems = async (keyword: string) => {
    const result = await fetchGetWarframeItems({
      current: 1,
      size: 50,
      keyword: keyword.trim() || undefined,
      sourceType: 'MANUAL'
    })
    return result.records
  }

  const itemOptionLabel = (item: Item) =>
    `${item.localizedName || item.officialName}（${item.officialName || item.sourceKey}）`

  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
  }

  useRouteDataLoader(() => load('MANUAL'))
</script>

<style scoped>
  .alias-search {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
  }

  .alias-search :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  .alias-search :deep(.el-input) {
    width: 280px;
  }

  @media (width <= 768px) {
    .alias-search,
    .alias-search :deep(.el-form-item),
    .alias-search :deep(.el-form-item__content),
    .alias-search :deep(.el-input),
    .alias-search :deep(.el-select) {
      width: 100%;
    }
  }
</style>
