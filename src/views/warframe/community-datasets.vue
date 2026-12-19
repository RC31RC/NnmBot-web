<template>
  <div class="art-full-height community-data-page" :class="{ 'has-community-tabs': !onlyDataset }">
    <ElTabs v-if="!onlyDataset" v-model="communityView" class="community-view-tabs">
      <ElTabPane label="资料目录" name="records" />
      <ElTabPane label="回廊轮换" name="circuit" />
    </ElTabs>
    <WarframeCircuitTimeline v-if="communityView === 'circuit'" />
    <div v-else class="art-table-card art-card p-5 community-data-panel" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="columnChecks"
        :loading="loading"
        :layout="tableHeaderLayout"
        @refresh="loadRecords"
      >
        <template #left
          ><h2 class="m-0 text-lg font-medium">{{ pageTitle }}</h2></template
        >
        <template #right>
          <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
        </template>
      </ArtTableHeader>
      <ElForm inline class="mt-4" @submit.prevent="search">
        <ElFormItem v-if="!onlyDataset" label="资料分类">
          <ElSelect v-model="dataset" style="width: 260px" @change="changeDataset">
            <ElOption
              v-for="item in datasets"
              :key="item.code"
              :value="item.code"
              :label="`${item.label} (${item.recordCount})`"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="关键词"
          ><ElInput v-model="keyword" clearable @keyup.enter="search"
        /></ElFormItem>
        <ElFormItem>
          <ElButton type="primary" @click="search">查询</ElButton>
          <ElButton @click="resetSearch">重置</ElButton>
        </ElFormItem>
      </ElForm>
      <div class="community-category-summary mt-2">
        <div class="min-w-0">
          <strong>{{ activeDataset?.label ?? pageTitle }}</strong>
          <span>{{ activeDataset?.description ?? '' }}</span>
        </div>
        <ElTag effect="plain">{{ total }} 条</ElTag>
      </div>
      <div v-if="editable" class="community-dataset-toolbar mt-3">
        <span class="text-sm text-g-600">{{ activeDataset?.label ?? pageTitle }} 数据操作</span>
        <div class="flex flex-wrap items-center gap-2">
          <ElButton v-auth="'warframe:community:view'" @click="openPending">
            待审核预览 ({{ pendingPreviews.length }})
          </ElButton>
          <ElButton v-auth="'warframe:community:update'" @click="openEditor()">
            <ArtSvgIcon icon="ri:add-line" class="mr-1" />新增资料
          </ElButton>
          <ElButton v-auth="'warframe:community:update'" @click="fileInput?.click()">
            <ArtSvgIcon icon="ri:upload-2-line" class="mr-1" />上传 JSON
          </ElButton>
        </div>
      </div>
      <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="upload" />

      <div v-if="effectiveView === 'card'" class="warframe-card-list mt-3">
        <div v-if="loading && rows.length === 0" class="warframe-card-grid">
          <WarframeRecordCard v-for="index in 6" :key="index" loading />
        </div>
        <ElEmpty v-else-if="!loading && rows.length === 0" description="暂无社区资料" />
        <div v-else class="warframe-card-grid">
          <WarframeRecordCard
            v-for="row in rows"
            :key="row.id"
            :title="communityTitle(row)"
            :status="activeDataset?.label ?? '社区资料'"
            :details="
              fields.map((field) => ({
                key: field.key,
                label: field.label,
                value: renderValue(row.value[field.key])
              }))
            "
            :footer="formatDateTime(row.updatedAt)"
          >
            <template v-if="editable" #actions>
              <ElButton
                v-auth="'warframe:community:update'"
                text
                type="primary"
                @click="openEditor(row)"
                >编辑</ElButton
              >
              <ElButton v-auth="'warframe:community:delete'" text type="danger" @click="remove(row)"
                >删除</ElButton
              >
            </template>
          </WarframeRecordCard>
        </div>
      </div>
      <ArtTable
        v-else
        :mobile-card="false"
        :loading="loading"
        :data="rows"
        :columns="tableColumns"
        :pagination="{ current, size, total }"
        :pagination-options="{ pageSizes: [20, 50, 100] }"
        row-key="id"
        class="mt-3"
        @pagination:current-change="changePage"
        @pagination:size-change="changeSize"
      >
        <template v-if="editable" #actions="{ row }">
          <ElButton
            v-auth="'warframe:community:update'"
            text
            type="primary"
            @click="openEditor(row)"
            >编辑</ElButton
          >
          <ElButton v-auth="'warframe:community:delete'" text type="danger" @click="remove(row)"
            >删除</ElButton
          >
        </template>
      </ArtTable>
      <ElPagination
        v-if="effectiveView === 'card'"
        v-model:current-page="current"
        v-model:page-size="size"
        :total="total"
        :page-sizes="[20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        class="mt-4"
        @current-change="loadRecords"
        @size-change="search"
      />
    </div>
    <ElDialog v-model="pendingVisible" title="社区数据待审核" width="min(900px, 95vw)">
      <ElTable :data="pendingPreviews" row-key="id" :border="isBorder">
        <template #empty><ElEmpty description="暂无有效的待审核预览" /></template>
        <ElTableColumn label="分类" min-width="130">
          <template #default="{ row }">{{
            datasets.find((item) => item.code === row.dataset)?.label ?? row.dataset
          }}</template>
        </ElTableColumn>
        <ElTableColumn label="生成时间" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </ElTableColumn>
        <ElTableColumn label="有效期至" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.expiresAt) }}</template>
        </ElTableColumn>
        <ElTableColumn label="变更" min-width="115">
          <template #default="{ row }"
            >新增 {{ row.addedCount }} / 修改 {{ row.changedCount }}</template
          >
        </ElTableColumn>
        <ElTableColumn label="操作" width="160">
          <template #default="{ row }">
            <ElButton
              v-auth="'warframe:community:view'"
              text
              type="primary"
              @click="reviewPending(row)"
              >审核</ElButton
            >
            <ElButton
              v-auth="'warframe:community:apply'"
              text
              type="danger"
              @click="discardPending(row)"
              >丢弃</ElButton
            >
          </template>
        </ElTableColumn>
      </ElTable>
    </ElDialog>
    <ElDialog v-model="editorVisible" title="资料编辑" width="min(680px, 94vw)">
      <ElForm label-width="120px">
        <ElFormItem v-for="field in fields" :key="field.key" :label="field.label">
          <ElSelect
            v-if="dataset === 'arbitration_essence' && field.key === 'nodeKey'"
            v-model="form.nodeKey"
            filterable
            clearable
            :loading="arbitrationOptionsLoading"
            :disabled="arbitrationOptionsLoading || Boolean(recordKey)"
            class="w-full"
            placeholder="选择官方星图节点"
            @change="updateArbitrationNodeName"
          >
            <ElOption
              v-for="option in arbitrationNodeOptions"
              :key="option.nodeKey"
              :value="option.nodeKey"
              :label="`${option.nodeName} ${option.systemName ?? ''} ${option.nodeKey}`"
            >
              <span>{{ option.nodeName }}</span>
              <span class="ml-2 text-xs text-g-500"
                >{{ option.systemName }} · {{ option.nodeKey }}</span
              >
            </ElOption>
          </ElSelect>
          <ElInput
            v-else-if="dataset === 'arbitration_essence' && field.key === 'systemName'"
            :model-value="String(form.systemName ?? '')"
            readonly
            placeholder="选择节点后自动填入"
          />
          <div
            v-else-if="dataset === 'arbitration_essence' && field.key === 'efficiencyGrade'"
            class="flex flex-wrap items-center gap-x-3"
          >
            <ElRate
              v-if="arbitrationGradeOptions.length > 0"
              v-model="arbitrationGradeStars"
              :max="arbitrationGradeOptions.length"
              :allow-half="false"
              :texts="arbitrationGradeLabels"
              :disabled="arbitrationOptionsLoading"
              clearable
              show-text
              aria-label="仲裁效率等级"
            />
            <span v-if="arbitrationGradeStars === 0" class="text-sm text-g-600">未评级</span>
          </div>
          <ElSelect
            v-else-if="dataset === `riven_alias` && field.key === `attributeCode`"
            v-model="selectedAttributes"
            multiple
            filterable
            :multiple-limit="3"
            :loading="attributesLoading"
            :disabled="attributesLoading"
            class="w-full"
            placeholder="选择一至三个官方裂罅属性"
          >
            <ElOption
              v-for="option in attributeOptions"
              :key="option.code"
              :value="option.code"
              :label="option.label"
            >
              <span>{{ option.label }}</span>
              <span class="ml-2 text-xs text-g-500">{{ option.code }}</span>
            </ElOption>
          </ElSelect>
          <ElSelect
            v-else-if="dataset === 'riven_splice' && field.key === 'weaponFamily'"
            :model-value="String(form.weaponFamily ?? '')"
            :disabled="Boolean(recordKey)"
            @update:model-value="form.weaponFamily = $event"
          >
            <ElOption label="全部" value="any" />
            <ElOption label="枪械" value="gun" />
            <ElOption label="近战" value="melee" />
          </ElSelect>
          <ElSelect
            v-else-if="dataset === 'riven_splice'"
            :model-value="String(form[field.key] ?? '')"
            filterable
            :loading="attributesLoading"
            :disabled="attributesLoading || (Boolean(recordKey) && field.key !== 'resultAttribute')"
            @update:model-value="form[field.key] = $event"
          >
            <ElOption
              v-for="option in attributeOptions"
              :key="option.code"
              :value="option.code"
              :label="option.label"
            />
          </ElSelect>
          <ElSelect
            v-else-if="field.key === 'difficulty'"
            v-model="form.difficulty"
            :disabled="Boolean(recordKey)"
          >
            <ElOption label="普通" value="normal" />
            <ElOption label="钢铁" value="steelPath" />
          </ElSelect>
          <ElSelect
            v-else-if="field.key === 'mappingScope'"
            :model-value="String(form.mappingScope ?? '')"
            @update:model-value="form.mappingScope = $event"
          >
            <ElOption
              v-for="[code, name] in Object.entries(mappingScopes)"
              :key="code"
              :value="code"
              :label="name"
            />
          </ElSelect>
          <ElSwitch
            v-else-if="field.key === 'guaranteed'"
            :model-value="form.guaranteed === true"
            @change="form.guaranteed = $event === true"
          />
          <ElInputNumber
            v-else-if="field.key === 'floorNumber' || field.key === 'itemCountOverride'"
            v-model="form[field.key]"
            :min="1"
            :max="field.key === 'floorNumber' ? 21 : undefined"
            :disabled="field.key === 'floorNumber' && Boolean(recordKey)"
            :precision="0"
          />
          <ElInputNumber
            v-else-if="field.key === 'essenceAmount'"
            v-model="form[field.key]"
            :min="0"
            :precision="0"
          />
          <ElInput
            v-else
            :model-value="String(form[field.key] ?? '')"
            @update:model-value="form[field.key] = $event"
          />
        </ElFormItem>
      </ElForm>
      <p v-if="dataset === 'riven_alias'" class="text-sm text-g-600"
        >请选择一至三个已采纳的官方属性，单属性别名与组合都会用于紫卡查询。</p
      >
      <ElAlert
        v-if="
          dataset === 'arbitration_essence' &&
          !arbitrationOptionsLoading &&
          arbitrationNodeOptions.length === 0
        "
        title="官方星图节点资料尚未采纳，暂时无法选择仲裁节点。"
        type="warning"
        :closable="false"
      />
      <ElAlert
        v-if="dataset === `riven_alias` && !attributesLoading && attributeOptions.length === 0"
        title="暂无官方裂罅属性，请先在官方数据中拉取并采纳裂罅属性定义。"
        type="warning"
        :closable="false"
      />
      <ElAlert
        v-else-if="
          dataset === `riven_alias` && selectedAttributes.length > 0 && !validAttributeSelection
        "
        title="当前组合包含已失效的官方属性，请重新选择。"
        type="warning"
        :closable="false"
      />
      <template #footer
        ><ElButton @click="editorVisible = false">取消</ElButton
        ><ElButton
          type="primary"
          :disabled="dataset === 'riven_alias' && (attributesLoading || !validAttributeSelection)"
          @click="previewManual"
          >生成差异预览</ElButton
        ></template
      >
    </ElDialog>
    <ElDialog
      v-model="previewVisible"
      title="审核差异"
      width="1000px"
      :close-on-click-modal="false"
    >
      <template v-if="preview">
        <ElAlert
          :title="`输入 ${preview.inputCount} 条，新增 ${preview.addedCount} 条，修改 ${preview.changedCount} 条，无效 ${preview.invalidCount} 条。逐条勾选后统一提交。`"
          type="info"
          :closable="false"
          class="mb-4"
        />
        <ElAlert
          :title="`预览有效期至 ${formatDateTime(preview.expiresAt)}`"
          type="warning"
          :closable="false"
          class="mb-4"
        />
        <template v-if="preview.invalidCount > 0">
          <ElAlert
            :title="`发现 ${preview.invalidCount} 条无效记录，展示前 ${preview.issues.length} 条错误。请修正原文件并重新生成预览，当前预览无法采纳。`"
            type="error"
            :closable="false"
            class="mb-4"
          />
          <ElButton class="mb-4" @click="downloadIssues">下载错误报告</ElButton>
          <ElTable :data="preview.issues" max-height="280" :border="isBorder" class="mb-4">
            <ElTableColumn prop="recordNumber" label="记录序号" width="100" />
            <ElTableColumn prop="field" label="字段" min-width="140" />
            <ElTableColumn prop="message" label="错误原因" min-width="300" />
          </ElTable>
        </template>
        <ElTable :data="preview.operations.records" row-key="id" :border="isBorder">
          <ElTableColumn label="选择" width="70"
            ><template #default="{ row }"
              ><ElCheckbox
                :model-value="selected.has(row.id)"
                :disabled="preview.invalidCount > 0"
                @change="toggle(row.id)" /></template
          ></ElTableColumn>
          <ElTableColumn label="变化" width="90"
            ><template #default="{ row }">{{
              row.type === 'ADDED' ? '新增' : '修改'
            }}</template></ElTableColumn
          >
          <ElTableColumn label="字段差异" min-width="400"
            ><template #default="{ row }">
              <div v-for="(change, key) in row.fields" :key="key" class="py-1"
                ><strong>{{ key }}</strong
                >：{{ renderValue(change.before) }} → {{ renderValue(change.after) }}</div
              >
            </template></ElTableColumn
          >
        </ElTable>
        <ElPagination
          :current-page="preview.operations.current"
          :page-size="20"
          :total="preview.operations.total"
          layout="total, prev, pager, next"
          class="mt-4"
          @current-change="previewPage"
        />
      </template>
      <template #footer
        ><span class="mr-4">已选 {{ selected.size }} 条</span
        ><ElButton :disabled="!preview || preview.invalidCount > 0" @click="selectAllOperations"
          >全选所有变更</ElButton
        ><ElButton :disabled="selected.size === 0" @click="selected.clear()">清空选择</ElButton
        ><ElButton @click="previewVisible = false">稍后审核</ElButton
        ><ElButton v-auth="'warframe:community:apply'" type="danger" plain @click="discardPreview"
          >丢弃预览</ElButton
        ><ElButton
          v-auth="'warframe:community:apply'"
          type="primary"
          :loading="applying"
          :disabled="selected.size === 0 || !preview || preview.invalidCount > 0"
          @click="apply"
          >提交所选变化</ElButton
        ></template
      >
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { computed, defineAsyncComponent, h, onMounted, reactive, ref, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { mittBus } from '@/utils/sys'
  import { storeToRefs } from 'pinia'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
  import ArtTable from '@/components/core/tables/art-table/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import WarframeRecordCard from './modules/warframe-record-card.vue'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import { useTableStore } from '@/store/modules/table'
  import type { ColumnOption } from '@/types/component'
  import {
    getCommunityDatasets,
    getCommunityRivenAttributes,
    getCommunityArbitrationNodes,
    getCommunityArbitrationGrades,
    queryCommunity,
    previewCommunity,
    uploadCommunity,
    getCommunityPreview,
    getCommunityOperationIds,
    getPendingCommunityPreviews,
    discardCommunityPreview,
    applyCommunity,
    deleteCommunity
  } from '@/api/warframe-community'
  import type {
    CommunityRivenAttributeVO,
    CommunityArbitrationNodeVO,
    CommunityArbitrationGradeVO,
    CommunityDataset,
    CommunityDatasetVO,
    CommunityRecordVO,
    CommunityPreviewPageVO,
    CommunityPendingPreviewVO,
    CommunityValue
  } from '@/api/warframe-community'

  defineOptions({ name: 'WarframeCommunityDatasets' })
  const WarframeCircuitTimeline = defineAsyncComponent({
    loader: () => import('./modules/warframe-circuit-timeline.vue'),
    errorComponent: () =>
      h(
        'p',
        { role: 'alert', class: 'rounded-md bg-red-50 p-3 text-red-700' },
        '回廊轮换组件加载失败，请刷新页面后重试'
      )
  })
  const props = defineProps<{ onlyDataset?: CommunityDataset }>()
  const route = useRoute()
  const communityView = ref<'records' | 'circuit'>('records')
  const dataset = ref<CommunityDataset>(props.onlyDataset ?? 'alias')
  const datasets = ref<CommunityDatasetVO[]>([])
  const rows = ref<CommunityRecordVO[]>([])
  const loading = ref(false)
  const initialized = ref(false)
  const applying = ref(false)
  const keyword = ref('')
  const current = ref(1)
  const size = ref(20)
  const total = ref(0)
  const editorVisible = ref(false)
  const previewVisible = ref(false)
  const pendingVisible = ref(false)
  const pendingPreviews = ref<CommunityPendingPreviewVO[]>([])
  const attributeOptions = ref<CommunityRivenAttributeVO[]>([])
  const arbitrationNodeOptions = ref<CommunityArbitrationNodeVO[]>([])
  const arbitrationGradeOptions = ref<CommunityArbitrationGradeVO[]>([])
  const arbitrationOptionsLoading = ref(false)
  const selectedAttributes = ref<string[]>([])
  const attributesLoading = ref(false)
  const validAttributeSelection = computed(
    () =>
      selectedAttributes.value.length >= 1 &&
      selectedAttributes.value.length <= 3 &&
      selectedAttributes.value.every((code) =>
        attributeOptions.value.some((option) => option.code === code)
      )
  )
  const recordKey = ref('')
  const form = reactive<CommunityValue>({})
  const arbitrationGradeLabels = computed(() =>
    arbitrationGradeOptions.value.map((grade) => grade.label)
  )
  const arbitrationGradeStars = computed({
    get: () =>
      arbitrationGradeOptions.value.find((grade) => grade.code === form.efficiencyGrade)?.stars ??
      0,
    set: (stars: number) => {
      form.efficiencyGrade =
        arbitrationGradeOptions.value.find((grade) => grade.stars === stars)?.code ?? null
    }
  })
  const preview = ref<CommunityPreviewPageVO>()
  const selected = ref(new Set<string>())
  const fileInput = ref<HTMLInputElement>()
  const mappingScopes: Record<string, string> = {
    'mission-type': '入侵任务类型',
    circuit: '灵化轮换物品',
    'bounty-pool': '赏金奖励池',
    'bounty-difficulty': '赏金等级与声望',
    'worldstate-image': '世界状态配图',
    'item-icon': '物品图标补充',
    'worldstate-reward': '奖励物品身份',
    'vault-clear-pool': '隔离库完成奖励组',
    archimedea: '科研显示补充',
    bounty_stage: '赏金阶段显示补充',
    bounty_ally: '赏金友军显示补充',
    sortie_modifier: '突击条件显示补充',
    isolation_vault_phase: '隔离库阶段显示补充',
    'riven-stat-type': '紫卡数值类别（市场 slug → MOD 类别）',
    'riven-attribute-tag': '紫卡官方词条标签',
    'twitch-drop': 'Twitch 掉宝活动与奖励译名',
    'riven-wfsim': 'WFSim 词条编码'
  }
  const definitions: Record<CommunityDataset, { key: string; label: string }[]> = {
    alias: [
      { key: 'aliasName', label: '别名' },
      { key: 'targetName', label: '物品名称或完整键' }
    ],
    term: [
      { key: 'termGroup', label: '分组' },
      { key: 'chineseText', label: '玩家称呼' },
      { key: 'englishText', label: 'Wiki 页名' }
    ],
    arbitration_essence: [
      { key: 'nodeKey', label: '节点键名' },
      { key: 'systemName', label: '星球名称' },
      { key: 'essenceAmount', label: '每小时预估精华' },
      { key: 'efficiencyGrade', label: '效率等级' }
    ],
    riven_alias: [
      { key: 'attributeCode', label: '官方裂罅属性' },
      { key: 'aliasName', label: '中文别名或组合' }
    ],
    riven_splice: [
      { key: 'weaponFamily', label: '适用范围' },
      { key: 'firstAttribute', label: '来源词条一' },
      { key: 'secondAttribute', label: '来源词条二' },
      { key: 'resultAttribute', label: '融合结果' }
    ],
    reference_mapping: [
      { key: 'mappingScope', label: '作用域' },
      { key: 'sourceKey', label: '原始字段或用途键' },
      { key: 'targetKey', label: '目标业务键或显示值' }
    ],
    descendia_reward: [
      { key: 'floorNumber', label: '楼层' },
      { key: 'difficulty', label: '难度' },
      { key: 'label', label: '奖励说明' },
      { key: 'guaranteed', label: '固定奖励' },
      { key: 'officialPoolKey', label: '官方掉落表业务键' },
      { key: 'expectedPoolName', label: '官方奖池名称' },
      { key: 'itemCountOverride', label: '楼层覆盖数量' },
      { key: 'note', label: '备注' },
      { key: 'sourceUrl', label: '资料来源' }
    ]
  }
  const fields = computed(() => definitions[dataset.value])
  const activeDataset = computed(() => datasets.value.find((item) => item.code === dataset.value))
  const editable = computed(() => activeDataset.value?.editable === true)
  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const { isBorder } = storeToRefs(useTableStore())
  const pageTitle = computed(() => {
    if (!props.onlyDataset) return '社区数据'
    return datasets.value.find((item) => item.code === props.onlyDataset)?.label ?? '社区数据'
  })
  const renderValue = (value: unknown) => {
    if (value == null) return '空'
    if (typeof value === 'boolean') return value ? '是' : '否'
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
  }
  const communityTitle = (row: CommunityRecordVO) => {
    const value = row.value
    if (dataset.value === 'reference_mapping')
      return `${mappingScopes[String(value.mappingScope)] ?? value.mappingScope} · ${value.sourceKey}`
    if (dataset.value === 'riven_splice')
      return `${value.firstAttribute} + ${value.secondAttribute} → ${value.resultAttribute}`
    if (dataset.value === 'descendia_reward') return `第 ${value.floorNumber} 层 · ${value.label}`
    const title =
      dataset.value === 'alias'
        ? value.aliasName
        : dataset.value === 'term'
          ? value.englishText || value.chineseText
          : dataset.value === 'arbitration_essence'
            ? value.nodeName || value.nodeKey
            : dataset.value === 'riven_alias'
              ? value.aliasName || value.attributeCode
              : value.label
    return title == null ? (activeDataset.value?.label ?? '社区资料') : String(title)
  }
  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return value
    const pad = (part: number) => String(part).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  }
  const buildColumns = (): ColumnOption<CommunityRecordVO>[] => [
    ...fields.value.map((field) => ({
      prop: `value_${field.key}`,
      label: field.label,
      minWidth: 180,
      showOverflowTooltip: true,
      formatter: (row: CommunityRecordVO) =>
        field.key === 'mappingScope'
          ? (mappingScopes[String(row.value[field.key])] ?? renderValue(row.value[field.key]))
          : renderValue(row.value[field.key])
    })),
    {
      prop: 'updatedAt',
      label: '更新时间',
      width: 190,
      formatter: (row: CommunityRecordVO) => formatDateTime(row.updatedAt)
    },
    {
      prop: 'actions',
      label: '操作',
      width: 155,
      fixed: 'right',
      useSlot: true,
      slotName: 'actions'
    }
  ]
  const columnChecks = ref<ColumnOption<CommunityRecordVO>[]>(buildColumns())
  const tableColumns = computed(() =>
    columnChecks.value.filter(
      (column) =>
        (editable.value || column.prop !== 'actions') && (column.visible ?? column.checked ?? true)
    )
  )
  const reloadDatasets = async () => {
    datasets.value = await getCommunityDatasets()
  }
  const loadRecords = async () => {
    loading.value = true
    try {
      const page = await queryCommunity(dataset.value, {
        keyword: keyword.value,
        current: current.value,
        size: size.value
      })
      rows.value = page.records
      total.value = page.total
    } finally {
      loading.value = false
    }
  }
  const search = () => {
    current.value = 1
    return loadRecords()
  }
  const changePage = (page: number) => {
    current.value = page
    return loadRecords()
  }
  const changeSize = (pageSize: number) => {
    size.value = pageSize
    current.value = 1
    return loadRecords()
  }
  const resetSearch = () => {
    keyword.value = ''
    return search()
  }
  const changeDataset = async () => {
    columnChecks.value = buildColumns()
    preview.value = undefined
    selected.value.clear()
    keyword.value = ''
    await reloadDatasets()
    await search()
  }
  const openEditor = async (row?: CommunityRecordVO) => {
    if (!editable.value) return
    Object.keys(form).forEach((key) => delete form[key])
    fields.value.forEach((field) => {
      const value = row?.value[field.key]
      form[field.key] =
        typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
          ? value
          : null
    })
    recordKey.value = row?.key ?? ''
    if (!row && dataset.value === 'term') {
      form.termGroup = 'wiki'
    }
    if (!row && dataset.value === 'riven_splice') {
      form.weaponFamily = 'any'
    }
    if (!row && dataset.value === 'descendia_reward') {
      form.difficulty = 'normal'
      form.guaranteed = false
      form.sourceUrl = 'https://www.warframe.com/en/patch-notes/pc/41-0-0'
    }
    selectedAttributes.value =
      typeof form.attributeCode === 'string' && form.attributeCode
        ? form.attributeCode.split('+')
        : []
    editorVisible.value = true
    if (dataset.value === 'riven_alias' || dataset.value === 'riven_splice') {
      attributesLoading.value = true
      attributeOptions.value = []
      try {
        attributeOptions.value = await getCommunityRivenAttributes()
      } finally {
        attributesLoading.value = false
      }
    }
    if (dataset.value === 'arbitration_essence') {
      arbitrationOptionsLoading.value = true
      try {
        const [nodes, grades] = await Promise.all([
          getCommunityArbitrationNodes(),
          getCommunityArbitrationGrades()
        ])
        arbitrationNodeOptions.value = nodes
        arbitrationGradeOptions.value = [...grades].sort((left, right) => left.stars - right.stars)
        updateArbitrationNodeName(String(form.nodeKey ?? ''))
      } finally {
        arbitrationOptionsLoading.value = false
      }
    }
  }
  const updateArbitrationNodeName = (nodeKey: string | number) => {
    const node = arbitrationNodeOptions.value.find((item) => item.nodeKey === String(nodeKey))
    form.nodeName = node?.nodeName ?? null
    form.systemName = node?.systemName ?? null
  }
  const loadPending = async () => {
    const entries = await getPendingCommunityPreviews()
    pendingPreviews.value = props.onlyDataset
      ? entries.filter((entry) => entry.dataset === props.onlyDataset)
      : entries
  }
  const openPending = async () => {
    await loadPending()
    pendingVisible.value = true
  }
  const reviewPending = async (entry: CommunityPendingPreviewVO) => {
    try {
      const frozen = await getCommunityPreview(entry.dataset, entry.id, 1)
      dataset.value = entry.dataset
      columnChecks.value = buildColumns()
      await loadRecords()
      showPreview(frozen)
      pendingVisible.value = false
    } catch {
      ElMessage.warning('预览已失效，请重新生成')
      await loadPending()
    }
  }
  const discardPending = async (entry: CommunityPendingPreviewVO) => {
    await ElMessageBox.confirm('丢弃后这份预览将无法再审核。', '丢弃社区数据预览', {
      type: 'warning'
    })
    await discardCommunityPreview(entry.dataset, entry.id)
    mittBus.emit('communityPreviewHandled', entry.id)
    if (preview.value?.id === entry.id) {
      previewVisible.value = false
      preview.value = undefined
      selected.value.clear()
    }
    await loadPending()
    ElMessage.success('社区数据预览已丢弃')
  }
  const showPreview = (value: CommunityPreviewPageVO) => {
    preview.value = value
    selected.value = new Set()
    previewVisible.value = true
    void loadPending().catch(() => ElMessage.error('读取待审核预览失败'))
  }
  const previewManual = async () => {
    if (dataset.value === 'riven_alias') {
      if (attributesLoading.value || !validAttributeSelection.value) {
        ElMessage.warning('请选择一至三个不同的官方裂罅属性')
        return
      }
      form.attributeCode = [...selectedAttributes.value].sort().join('+')
    }
    showPreview(
      await previewCommunity(dataset.value, {
        ...form,
        ...(recordKey.value ? { key: recordKey.value } : {})
      })
    )
    editorVisible.value = false
  }
  const upload = async (event: Event) => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    const data = new FormData()
    data.append('file', file)
    try {
      showPreview(await uploadCommunity(dataset.value, data))
    } finally {
      input.value = ''
    }
  }
  const openNotifiedPreview = async () => {
    const id = route.query.previewId
    const code = route.query.dataset
    if (typeof id !== 'string' || typeof code !== 'string' || !(code in definitions)) return
    if (props.onlyDataset && props.onlyDataset !== code) return
    dataset.value = code as CommunityDataset
    columnChecks.value = buildColumns()
    try {
      showPreview(await getCommunityPreview(dataset.value, id, 1))
    } catch {
      ElMessage.warning('预览已失效，请重新生成')
      await loadPending()
    }
  }
  const discardPreview = async () => {
    if (!preview.value) return
    await ElMessageBox.confirm('丢弃后这份预览将无法再审核。', '丢弃社区数据预览', {
      type: 'warning'
    })
    await discardCommunityPreview(dataset.value, preview.value.id)
    mittBus.emit('communityPreviewHandled', preview.value.id)
    previewVisible.value = false
    preview.value = undefined
    selected.value.clear()
    await loadPending()
    ElMessage.success('社区数据预览已丢弃')
  }
  const toggle = (id: string) => {
    if (selected.value.has(id)) selected.value.delete(id)
    else selected.value.add(id)
  }
  const selectAllOperations = async () => {
    if (!preview.value || preview.value.invalidCount > 0) return
    selected.value = new Set(await getCommunityOperationIds(dataset.value, preview.value.id))
  }
  const previewPage = async (page: number) => {
    if (preview.value)
      preview.value = await getCommunityPreview(dataset.value, preview.value.id, page)
  }
  const apply = async () => {
    if (!preview.value || preview.value.invalidCount > 0) return
    applying.value = true
    try {
      if (selected.value.size < preview.value.operations.total) {
        await ElMessageBox.confirm(
          '未选择的变更不会应用；如需稍后处理，请重新生成预览。',
          '确认部分采纳',
          { type: 'warning' }
        )
      }
      const result = await applyCommunity(dataset.value, preview.value.id, [...selected.value])
      mittBus.emit('communityPreviewHandled', preview.value.id)
      ElMessage.success(`已提交 ${result.appliedCount} 条变化`)
      previewVisible.value = false
      await reloadDatasets()
      await loadRecords()
      await loadPending()
    } finally {
      applying.value = false
    }
  }
  const downloadIssues = () => {
    if (!preview.value) return
    const report = {
      dataset: preview.value.dataset,
      inputCount: preview.value.inputCount,
      invalidCount: preview.value.invalidCount,
      reportedCount: preview.value.issues.length,
      issues: preview.value.issues
    }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `${preview.value.dataset}-import-errors.json`
    link.click()
    URL.revokeObjectURL(url)
  }
  const remove = async (row: CommunityRecordVO) => {
    await ElMessageBox.confirm(`确认删除“${communityTitle(row)}”？`, '删除人工资料', {
      type: 'warning'
    })
    await deleteCommunity(dataset.value, row.id)
    await reloadDatasets()
    await loadRecords()
  }
  onMounted(async () => {
    await reloadDatasets()
    await loadRecords()
    await loadPending()
    initialized.value = true
    await openNotifiedPreview()
  })
  watch(
    () => [route.query.previewId, route.query.reviewAt],
    () => {
      if (initialized.value) void openNotifiedPreview()
    }
  )
</script>

<style scoped>
  .community-category-summary {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    min-height: 50px;
    padding: 10px 14px;
    background: var(--art-main-bg-color);
    border-left: 3px solid var(--theme-color);
  }

  .community-category-summary > div {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    min-width: 0;
  }

  .community-category-summary span {
    color: var(--art-gray-600);
  }

  .community-dataset-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
  }

  .community-data-page.has-community-tabs {
    display: flex;
    flex-direction: column;
  }

  .community-view-tabs {
    flex: none;
  }

  .has-community-tabs > :is(.community-data-panel, .circuit-rotation) {
    flex: 1;
    min-height: 0;
  }

  .community-data-panel {
    overflow: hidden;
  }

  .warframe-card-list {
    flex: 1;
    min-height: 0;
    padding: 8px 4px 16px;
    overflow-y: auto;
  }

  .community-data-panel > :not(.warframe-card-list, .art-table) {
    flex-shrink: 0;
  }

  @media (width <= 640px) {
    .community-data-page {
      height: var(--art-full-height);
      min-height: 0;
    }
  }

  .warframe-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
    gap: 14px;
    min-height: 160px;
  }
</style>
