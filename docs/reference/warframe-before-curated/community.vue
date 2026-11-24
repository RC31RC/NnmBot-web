<template>
  <div class="art-full-height">
    <div class="art-table-card art-card p-5" style="margin-top: 0">
      <ArtTableHeader
        :loading="loading"
        layout="refresh,fullscreen,settings"
        @refresh="refreshActive"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">Warframe 社区数据</h2>
            <p class="m-0 mt-1 text-sm text-g-600">
              DataSource 候选快照需审批后生效，手工数据由管理员独立维护
            </p>
          </div>
        </template>
        <template #right>
          <div class="flex items-center gap-2">
            <ElButton v-auth="'warframe:community:sync'" :loading="syncing" @click="syncCommunity">
              <ArtSvgIcon icon="ri:github-line" class="mr-1" />
              拉取社区数据
            </ElButton>
            <ElButton v-auth="'warframe:community:update'" @click="openImport">
              <ArtSvgIcon icon="ri:upload-cloud-2-line" class="mr-1" />
              上传快照
            </ElButton>
            <ElButton
              v-if="activeTab === 'items'"
              v-auth="'warframe:community:update'"
              type="primary"
              @click="openCreate"
            >
              <ArtSvgIcon icon="ri:add-line" class="mr-1" />
              新增物品
            </ElButton>
          </div>
        </template>
      </ArtTableHeader>

      <div v-if="syncing" class="warframe-task-progress mt-4">
        <div class="flex items-center justify-between gap-3">
          <span class="truncate text-sm text-g-600">{{ taskProgress.message }}</span>
          <span class="shrink-0 text-sm text-g-600">{{ taskProgress.percent }}%</span>
        </div>
        <ElProgress :percentage="taskProgress.percent" :show-text="false" class="mt-2" />
      </div>

      <ElTabs v-model="activeTab" class="community-tabs mt-4" @tab-change="changeTab">
        <ElTabPane label="社区物品" name="items">
          <ElForm class="community-search" inline @submit.prevent="searchItems">
            <ElFormItem label="关键词">
              <ElInput
                v-model="keyword"
                clearable
                placeholder="中文名、英文名、Translation ID、Wiki 或 Market"
                @keyup.enter="searchItems"
              />
            </ElFormItem>
            <ElFormItem>
              <ElButton type="primary" @click="searchItems">
                <ArtSvgIcon icon="ri:search-line" class="mr-1" />
                查询
              </ElButton>
              <ElButton @click="resetItems">重置</ElButton>
            </ElFormItem>
          </ElForm>

          <ArtTable
            :loading="itemLoading && items.length === 0"
            loading-mode="skeleton"
            :data="items"
            :columns="itemColumns"
            :pagination="pagination"
            row-key="id"
            class="mt-3"
            @pagination:size-change="changeItemSize"
            @pagination:current-change="changeItemPage"
          />
        </ElTabPane>

        <ElTabPane label="候选快照" name="snapshots">
          <ElAlert
            title="拉取或上传只会创建待审批快照。采用前请检查差异，拒绝不会修改当前社区数据。"
            type="info"
            :closable="false"
            class="mb-4"
          />
          <ArtTable
            :loading="snapshotLoading && snapshots.length === 0"
            loading-mode="skeleton"
            :data="snapshots"
            :columns="snapshotColumns"
            row-key="id"
          />
        </ElTabPane>
      </ElTabs>
    </div>

    <ElDialog
      v-model="itemDialogVisible"
      :title="editing ? '编辑社区物品' : '新增社区物品'"
      width="680px"
    >
      <ElAlert
        v-if="editing?.sourceType === 'COMMUNITY_SNAPSHOT'"
        title="保存后该物品将转为手工维护，后续社区快照不会覆盖它。"
        type="warning"
        :closable="false"
        class="mb-4"
      />
      <ElForm v-if="itemForm" label-width="100px">
        <div class="community-form-grid">
          <ElFormItem label="本地化名称">
            <ElInput v-model="itemForm.localizedName" maxlength="200" />
          </ElFormItem>
          <ElFormItem label="官方名称">
            <ElInput v-model="itemForm.officialName" maxlength="200" />
          </ElFormItem>
          <ElFormItem label="业务标识" class="community-form-grid__wide">
            <ElInput
              v-model="itemForm.sourceKey"
              maxlength="160"
              placeholder="稳定且全局唯一，例如 manual:orokin-cell"
            />
          </ElFormItem>
          <ElFormItem label="维护方式">
            <ElTag type="warning" effect="plain">手工维护</ElTag>
          </ElFormItem>
          <ElFormItem label="数据批次">
            <ElInput v-model="itemForm.sourceVersion" maxlength="80" />
          </ElFormItem>
          <ElFormItem label="Wiki 路径">
            <ElInput v-model="itemForm.wikiSlug" maxlength="240" />
          </ElFormItem>
          <ElFormItem label="Market 标识">
            <ElInput v-model="itemForm.marketSlug" maxlength="240" />
          </ElFormItem>
          <ElFormItem label="启用">
            <ElSwitch v-model="itemForm.enabled" />
          </ElFormItem>
        </div>
      </ElForm>
      <template #footer>
        <ElButton @click="itemDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" @click="saveItem">保存</ElButton>
      </template>
    </ElDialog>

    <ElDialog v-model="importDialogVisible" title="上传社区候选快照" width="580px">
      <ElAlert
        title="文件校验通过后只生成候选快照，不会立即覆盖当前数据。"
        type="info"
        :closable="false"
        class="mb-5"
      />
      <ElForm label-width="120px">
        <ElFormItem label="translation.json" required>
          <ElUpload
            :auto-upload="false"
            :limit="1"
            accept=".json,application/json"
            :on-change="changeTranslationFile"
            :on-remove="removeTranslationFile"
          >
            <ElButton>
              <ArtSvgIcon icon="ri:file-code-line" class="mr-1" />
              选择文件
            </ElButton>
          </ElUpload>
        </ElFormItem>
        <ElFormItem label="alias.json">
          <ElUpload
            :auto-upload="false"
            :limit="1"
            accept=".json,application/json"
            :on-change="changeAliasFile"
            :on-remove="removeAliasFile"
          >
            <ElButton>
              <ArtSvgIcon icon="ri:file-code-line" class="mr-1" />
              选择文件
            </ElButton>
          </ElUpload>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="importDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="importing" @click="importCommunity">
          生成候选快照
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="diffDialogVisible"
      :title="diffMode === 'apply' ? '确认采用社区快照' : '社区快照差异'"
      width="900px"
    >
      <template v-if="selectedSnapshot">
        <ElDescriptions :column="2" border class="mb-5">
          <ElDescriptionsItem label="快照 ID">{{ selectedSnapshot.id }}</ElDescriptionsItem>
          <ElDescriptionsItem label="状态">
            <ElTag :type="statusTagType(selectedSnapshot.status)" effect="plain">
              {{ statusLabel(selectedSnapshot.status) }}
            </ElTag>
          </ElDescriptionsItem>
          <ElDescriptionsItem label="创建时间">
            {{ formatDateTime(selectedSnapshot.createdAt) }}
          </ElDescriptionsItem>
          <ElDescriptionsItem label="来源地址" :span="2">
            <span class="break-all font-mono text-xs">{{ selectedSnapshot.sourceUrl }}</span>
          </ElDescriptionsItem>
        </ElDescriptions>
        <div class="diff-grid">
          <section v-for="section in diffSections(selectedSnapshot.diff)" :key="section.key">
            <header>
              <span>{{ section.label }}</span>
              <ElTag :type="section.type" size="small" effect="plain">
                {{ section.values.length }}
              </ElTag>
            </header>
            <ElEmpty v-if="section.values.length === 0" description="无差异" :image-size="42" />
            <ElScrollbar v-else max-height="220px">
              <ul>
                <li v-for="value in section.values" :key="value">{{ value }}</li>
              </ul>
            </ElScrollbar>
          </section>
        </div>
      </template>
      <template #footer>
        <ElButton @click="diffDialogVisible = false">关闭</ElButton>
        <ElButton
          v-if="diffMode === 'apply' && selectedSnapshot?.status === 'PENDING'"
          v-auth="'warframe:community:apply'"
          type="primary"
          :loading="processingId === selectedSnapshot.id"
          @click="applySelected"
        >
          确认采用
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="detailVisible"
      :title="selectedItem?.localizedName || '社区原始数据'"
      width="860px"
    >
      <pre v-if="selectedItem" class="community-json">{{ formatJson(selectedItem.rawJson) }}</pre>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  // 历史页面保留作源码参考；当前管理入口使用 community-datasets.vue。
  // 该页面不应再被路由加载，避免调用已废弃的快照接口。
  import {
    fetchApplyWarframeCommunitySnapshot,
    fetchCreateWarframeItem,
    fetchDeleteWarframeItem,
    fetchGetWarframeCommunitySnapshots,
    fetchGetWarframeItems,
    fetchImportWarframeCommunityData,
    fetchRejectWarframeCommunitySnapshot,
    fetchSyncWarframeCommunity,
    fetchUpdateWarframeItem
  } from '@/api/warframe'
  import { waitAdminTask } from '@/api/admin-task'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { useAuth } from '@/hooks/core/useAuth'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { ElButton, ElMessage, ElMessageBox, ElTag } from 'element-plus'
  import type { TabsPaneContext, UploadFile } from 'element-plus'
  import { h, reactive, ref } from 'vue'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'

  defineOptions({ name: 'WarframeCommunityData' })

  type Item = Api.Warframe.Item
  type ItemForm = Api.Warframe.ItemSaveRequest
  type Snapshot = Api.Warframe.CommunitySnapshot
  type SnapshotStatus = Snapshot['status']
  type DiffTagType = 'success' | 'warning' | 'danger'
  const { hasAuth } = useAuth()
  const activeTab = ref('items')
  const itemLoading = ref(true)
  const snapshotLoading = ref(false)
  const saving = ref(false)
  const importing = ref(false)
  const syncing = ref(false)
  const taskProgress = reactive({ percent: 0, message: '正在提交同步任务' })
  const deletingId = ref<number>()
  const items = ref<Item[]>([])
  const snapshots = ref<Snapshot[]>([])
  const keyword = ref('')
  const pagination = reactive({ current: 1, size: 20, total: 0 })
  const editing = ref<Item>()
  const itemForm = ref<ItemForm>()
  const itemDialogVisible = ref(false)
  const importDialogVisible = ref(false)
  const translationFile = ref<File>()
  const aliasFile = ref<File>()
  const selectedSnapshot = ref<Snapshot>()
  const selectedItem = ref<Item>()
  const diffMode = ref<'view' | 'apply'>('view')
  const diffDialogVisible = ref(false)
  const detailVisible = ref(false)
  const loading = ref(false)
  const processingId = ref<number>()

  const { columns: itemColumns } = useTableColumns<Item>(() => [
    { prop: 'id', label: 'ID', width: 80 },
    { prop: 'localizedName', label: '社区中文名', minWidth: 170, showOverflowTooltip: true },
    { prop: 'officialName', label: '社区英文名', minWidth: 190, showOverflowTooltip: true },
    {
      prop: 'translationId',
      label: 'Translation ID',
      minWidth: 220,
      showOverflowTooltip: true,
      formatter: (row) => attributeText(row, 'translationId')
    },
    {
      prop: 'prime',
      label: 'Prime',
      width: 90,
      formatter: (row) => booleanText(row, 'isPrime')
    },
    {
      prop: 'set',
      label: '套装',
      width: 90,
      formatter: (row) => booleanText(row, 'isSet')
    },
    { prop: 'aliasCount', label: '别名数', width: 90 },
    {
      prop: 'enabled',
      label: '状态',
      width: 90,
      formatter: (row) =>
        h(ElTag, { type: row.enabled ? 'success' : 'info' }, () => (row.enabled ? '启用' : '停用'))
    },
    {
      prop: 'operation',
      label: '操作',
      width: 110,
      fixed: 'right',
      disabled: true,
      formatter: (row) => {
        if (row.sourceType !== 'MANUAL' || !hasAuth('warframe:community:update')) return '-'
        return h('div', { class: 'flex' }, [
          h(ArtButtonTable, {
            type: 'edit',
            title: '编辑社区物品',
            onClick: () => openEdit(row)
          }),
          h(ArtButtonTable, {
            type: 'delete',
            title: '删除社区物品',
            loading: deletingId.value === row.id,
            onClick: () => removeItem(row)
          })
        ])
      }
    },
    {
      prop: 'rawJson',
      label: '原始数据',
      width: 100,
      formatter: (row) =>
        h('a', { class: 'cursor-pointer text-primary', onClick: () => showRaw(row) }, '查看')
    }
  ])

  const { columns: snapshotColumns } = useTableColumns<Snapshot>(() => [
    { prop: 'id', label: 'ID', width: 80 },
    {
      prop: 'status',
      label: '状态',
      width: 100,
      formatter: (row) =>
        h(ElTag, { type: statusTagType(row.status), effect: 'plain' }, () =>
          statusLabel(row.status)
        )
    },
    {
      prop: 'sourceUrl',
      label: '来源地址',
      minWidth: 240,
      showOverflowTooltip: true,
      formatter: (row) => h('span', { class: 'font-mono text-xs' }, row.sourceUrl)
    },
    {
      prop: 'diff',
      label: '差异',
      width: 180,
      formatter: (row) =>
        `物品 +${row.diff.addedItems.length} ~${row.diff.changedItems.length} -${row.diff.removedItems.length}；` +
        `别名 +${row.diff.addedAliases.length} ~${row.diff.changedAliases.length} -${row.diff.removedAliases.length}`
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
      width: 210,
      fixed: 'right',
      disabled: true,
      formatter: (row) => {
        const actions = [
          h(
            ElButton,
            { link: true, type: 'primary', onClick: () => openDiff(row, 'view') },
            () => '查看差异'
          )
        ]
        if (row.status === 'PENDING' && hasAuth('warframe:community:apply')) {
          actions.push(
            h(
              ElButton,
              { link: true, type: 'primary', onClick: () => openDiff(row, 'apply') },
              () => '采用'
            ),
            h(
              ElButton,
              {
                link: true,
                type: 'danger',
                loading: processingId.value === row.id,
                onClick: () => rejectSnapshot(row)
              },
              () => '拒绝'
            )
          )
        }
        return h('div', { class: 'flex' }, actions)
      }
    }
  ])

  let itemLoadingPromise: Promise<void> | undefined
  let snapshotLoadingPromise: Promise<void> | undefined
  const loadItems = (force = false): Promise<void> => {
    if (itemLoadingPromise) return itemLoadingPromise
    if (!force && items.value.length > 0) return Promise.resolve()
    itemLoadingPromise = (async () => {
      itemLoading.value = true
      try {
        const result = await fetchGetWarframeItems({
          current: pagination.current,
          size: pagination.size,
          keyword: keyword.value.trim() || undefined,
          sourceType: 'COMMUNITY_SNAPSHOT,MANUAL'
        })
        mergeReactiveList(items.value, result.records, 'id')
        pagination.current = result.current
        pagination.size = result.size
        pagination.total = result.total
      } finally {
        itemLoading.value = false
      }
    })()
    const currentPromise = itemLoadingPromise
    void currentPromise.finally(() => {
      if (itemLoadingPromise === currentPromise) itemLoadingPromise = undefined
    })
    return currentPromise
  }
  const loadSnapshots = (force = false): Promise<void> => {
    if (snapshotLoadingPromise) return snapshotLoadingPromise
    if (!force && snapshots.value.length > 0) return Promise.resolve()
    snapshotLoadingPromise = (async () => {
      snapshotLoading.value = true
      try {
        mergeReactiveList(snapshots.value, await fetchGetWarframeCommunitySnapshots(), 'id')
      } finally {
        snapshotLoading.value = false
      }
    })()
    const currentPromise = snapshotLoadingPromise
    void currentPromise.finally(() => {
      if (snapshotLoadingPromise === currentPromise) snapshotLoadingPromise = undefined
    })
    return currentPromise
  }
  const load = async () => {
    await Promise.all([loadItems(), loadSnapshots()])
  }
  const refreshActive = async () => {
    loading.value = true
    try {
      if (activeTab.value === 'items') await loadItems(true)
      else await loadSnapshots(true)
    } finally {
      loading.value = false
    }
  }
  const changeTab = async (name: TabsPaneContext['paneName']) => {
    if (name === 'snapshots') await loadSnapshots()
  }
  const searchItems = async () => {
    pagination.current = 1
    await loadItems(true)
  }
  const resetItems = async () => {
    keyword.value = ''
    await searchItems()
  }
  const changeItemPage = async (current: number) => {
    pagination.current = current
    await loadItems(true)
  }
  const changeItemSize = async (size: number) => {
    pagination.current = 1
    pagination.size = size
    await loadItems(true)
  }

  const openCreate = () => {
    editing.value = undefined
    itemForm.value = {
      sourceKey: '',
      officialName: '',
      localizedName: '',
      wikiSlug: '',
      marketSlug: '',
      sourceType: 'MANUAL',
      sourceVersion: '',
      enabled: true
    }
    itemDialogVisible.value = true
  }
  const openEdit = (item: Item) => {
    editing.value = item
    itemForm.value = {
      sourceKey: item.sourceKey,
      officialName: item.officialName,
      localizedName: item.localizedName,
      wikiSlug: item.wikiSlug || '',
      marketSlug: item.marketSlug || '',
      sourceType: 'MANUAL',
      sourceVersion: item.sourceVersion || '',
      enabled: item.enabled
    }
    itemDialogVisible.value = true
  }
  const saveItem = async () => {
    if (
      !itemForm.value?.sourceKey.trim() ||
      !itemForm.value.officialName.trim() ||
      !itemForm.value.localizedName.trim()
    ) {
      ElMessage.warning('请填写来源标识、官方名称和本地化名称')
      return
    }
    saving.value = true
    try {
      const request: ItemForm = {
        ...itemForm.value,
        sourceKey: itemForm.value.sourceKey.trim(),
        officialName: itemForm.value.officialName.trim(),
        localizedName: itemForm.value.localizedName.trim(),
        wikiSlug: itemForm.value.wikiSlug?.trim() || undefined,
        marketSlug: itemForm.value.marketSlug?.trim() || undefined,
        sourceType: 'MANUAL',
        sourceVersion: itemForm.value.sourceVersion?.trim() || undefined
      }
      if (editing.value) await fetchUpdateWarframeItem(editing.value.id, request)
      else await fetchCreateWarframeItem(request)
      itemDialogVisible.value = false
      ElMessage.success('社区物品已保存')
      await loadItems(true)
    } finally {
      saving.value = false
    }
  }
  const removeItem = async (item: Item) => {
    await ElMessageBox.confirm(
      `确定删除物品“${item.localizedName}”及其 ${item.aliasCount} 条别名吗？`,
      '删除社区物品',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
    deletingId.value = item.id
    try {
      await fetchDeleteWarframeItem(item.id)
      if (items.value.length === 1 && pagination.current > 1) pagination.current--
      ElMessage.success('社区物品已删除')
      await loadItems(true)
    } finally {
      deletingId.value = undefined
    }
  }

  const openImport = () => {
    translationFile.value = undefined
    aliasFile.value = undefined
    importDialogVisible.value = true
  }
  const changeTranslationFile = (file: UploadFile) => {
    translationFile.value = file.raw
  }
  const changeAliasFile = (file: UploadFile) => {
    aliasFile.value = file.raw
  }
  const removeTranslationFile = () => {
    translationFile.value = undefined
  }
  const removeAliasFile = () => {
    aliasFile.value = undefined
  }
  const importCommunity = async () => {
    if (!translationFile.value) {
      ElMessage.warning('请选择 translation.json')
      return
    }
    importing.value = true
    try {
      const formData = new FormData()
      formData.append('translationFile', translationFile.value)
      if (aliasFile.value) formData.append('aliasFile', aliasFile.value)
      const snapshot = await fetchImportWarframeCommunityData(formData)
      importDialogVisible.value = false
      if (!snapshot) {
        ElMessage.info('社区数据无变化，已跳过候选快照')
        return
      }
      snapshots.value = [snapshot, ...snapshots.value.filter((item) => item.id !== snapshot.id)]
      activeTab.value = 'snapshots'
      openDiff(snapshot, 'apply')
      ElMessage.success('候选快照已生成，请检查差异')
    } finally {
      importing.value = false
    }
  }
  const syncCommunity = async () => {
    syncing.value = true
    taskProgress.percent = 0
    taskProgress.message = '正在提交同步任务'
    try {
      const submission = await fetchSyncWarframeCommunity()
      const event = await waitAdminTask<Api.Warframe.CommunitySyncResult>(
        submission.taskId,
        (current) => {
          taskProgress.percent = current.percent
          taskProgress.message = current.message
        }
      )
      const result = event.result
      if (result?.skipped) {
        ElMessage.info('社区数据无变化，已跳过候选快照')
        return
      }
      if (!result?.snapshot) {
        throw new Error('社区数据同步未返回候选快照')
      }
      const snapshot = result.snapshot
      snapshots.value = [snapshot, ...snapshots.value.filter((item) => item.id !== snapshot.id)]
      activeTab.value = 'snapshots'
      openDiff(snapshot, 'apply')
      ElMessage.success('社区数据拉取完成，请检查差异')
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '社区数据拉取失败')
    } finally {
      syncing.value = false
    }
  }
  const openDiff = (snapshot: Snapshot, mode: 'view' | 'apply') => {
    selectedSnapshot.value = snapshot
    diffMode.value = mode
    diffDialogVisible.value = true
  }
  const applySelected = async () => {
    if (!selectedSnapshot.value) return
    processingId.value = selectedSnapshot.value.id
    try {
      await fetchApplyWarframeCommunitySnapshot(selectedSnapshot.value.id)
      diffDialogVisible.value = false
      ElMessage.success('社区快照已采用')
      await Promise.all([loadSnapshots(true), loadItems(true)])
    } finally {
      processingId.value = undefined
    }
  }
  const rejectSnapshot = async (snapshot: Snapshot) => {
    await ElMessageBox.confirm(`确定拒绝候选快照 #${snapshot.id} 吗？`, '拒绝社区快照', {
      type: 'warning',
      confirmButtonText: '拒绝',
      cancelButtonText: '取消'
    })
    processingId.value = snapshot.id
    try {
      await fetchRejectWarframeCommunitySnapshot(snapshot.id)
      ElMessage.success('社区快照已拒绝')
      await loadSnapshots(true)
    } finally {
      processingId.value = undefined
    }
  }
  const diffSections = (diff: Api.Warframe.CommunityDiff) => [
    {
      key: 'addedItems',
      label: '新增物品',
      values: diff.addedItems,
      type: 'success' as DiffTagType
    },
    {
      key: 'changedItems',
      label: '修改物品',
      values: diff.changedItems,
      type: 'warning' as DiffTagType
    },
    {
      key: 'removedItems',
      label: '删除物品',
      values: diff.removedItems,
      type: 'danger' as DiffTagType
    },
    {
      key: 'addedAliases',
      label: '新增别名',
      values: diff.addedAliases,
      type: 'success' as DiffTagType
    },
    {
      key: 'changedAliases',
      label: '修改别名',
      values: diff.changedAliases,
      type: 'warning' as DiffTagType
    },
    {
      key: 'removedAliases',
      label: '删除别名',
      values: diff.removedAliases,
      type: 'danger' as DiffTagType
    },
    {
      key: 'unresolvedAliases',
      label: '未解析别名',
      values: diff.unresolvedAliases || [],
      type: 'danger' as DiffTagType
    },
    {
      key: 'ambiguousAliases',
      label: '歧义别名',
      values: diff.ambiguousAliases || [],
      type: 'warning' as DiffTagType
    }
  ]
  const statusLabel = (status: SnapshotStatus) => {
    if (status === 'PENDING') return '待审批'
    if (status === 'APPLIED') return '已采用'
    return '已拒绝'
  }
  const statusTagType = (status: SnapshotStatus) => {
    if (status === 'PENDING') return 'warning'
    if (status === 'APPLIED') return 'success'
    return 'info'
  }
  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
  }
  const attributeText = (item: Item, key: string) => {
    const value = item.attributes?.[key]
    if (value === undefined || value === null || value === '') return '-'
    if (typeof value === 'object') return JSON.stringify(value)
    return String(value)
  }
  const booleanText = (item: Item, key: string) => {
    const value = item.attributes?.[key]
    return value === true || value === 'true' ? '是' : '否'
  }
  const formatJson = (value?: string) => {
    if (!value) return '{}'
    try {
      return JSON.stringify(JSON.parse(value), null, 2)
    } catch {
      return value
    }
  }
  const showRaw = (item: Item) => {
    selectedItem.value = item
    detailVisible.value = true
  }

  useRouteDataLoader(load)
</script>

<style scoped>
  .community-tabs :deep(.el-tabs__header) {
    margin-bottom: 18px;
  }

  .community-search {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
  }

  .community-search :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  .community-search :deep(.el-input) {
    width: 280px;
  }

  .community-form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
  }

  .community-form-grid__wide {
    grid-column: 1 / -1;
  }

  .diff-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .diff-grid section {
    min-width: 0;
    border: 1px solid var(--art-border-color);
    border-radius: 8px;
  }

  .diff-grid header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    font-weight: 500;
    border-bottom: 1px solid var(--art-border-color);
  }

  .diff-grid ul {
    padding: 10px 14px 12px 32px;
    margin: 0;
  }

  .diff-grid li {
    padding: 3px 0;
    overflow-wrap: anywhere;
  }

  .community-json {
    max-height: 65vh;
    padding: 16px;
    margin: 0;
    overflow: auto;
    font-family: var(--art-font-family-mono, monospace);
    font-size: 12px;
    line-height: 1.6;
    word-break: break-word;
    white-space: pre-wrap;
    background: var(--art-main-bg-color);
    border: 1px solid var(--art-border-color);
    border-radius: 6px;
  }

  @media (width <= 768px) {
    .community-search,
    .community-search :deep(.el-form-item),
    .community-search :deep(.el-form-item__content),
    .community-search :deep(.el-input),
    .community-form-grid {
      width: 100%;
    }

    .community-form-grid,
    .diff-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
