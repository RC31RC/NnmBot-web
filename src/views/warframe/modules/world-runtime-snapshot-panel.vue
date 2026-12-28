<template>
  <div ref="panel" v-loading="loading" class="runtime-snapshot-panel">
    <ArtTableHeader
      :loading="loading"
      layout="refresh,fullscreen"
      :show-mobile-controls="true"
      @refresh="load"
    >
      <template #left>
        <div>
          <h2 class="m-0 text-lg font-medium">{{ panelTitle }}</h2>
          <p class="m-0 mt-1 text-sm text-g-600"
            >查询当前实例已解析的快照，不会在页面请求时访问上游</p
          >
        </div>
      </template>
      <template #before-refresh>
        <ElSegmented
          :model-value="viewMode"
          :options="viewOptions"
          size="small"
          aria-label="世界数据视图"
          @change="setViewMode"
        />
      </template>
    </ArtTableHeader>
    <ElAlert
      v-if="snapshot?.notice"
      :title="snapshot.notice"
      type="info"
      :closable="false"
      class="mt-4"
    />
    <ElDescriptions
      :column="metadataColumns"
      :label-width="isArbitration ? 112 : undefined"
      border
      class="mt-4"
    >
      <ElDescriptionsItem label="快照状态">
        <ElTag :type="!snapshot?.available ? `info` : snapshot.stale ? `warning` : `success`">
          {{
            !snapshot?.available ? '等待首次拉取' : snapshot.stale ? '保留上次有效快照' : '数据正常'
          }}
        </ElTag>
      </ElDescriptionsItem>
      <ElDescriptionsItem label="抓取时间">
        {{ formatWorldTimestamp(snapshot?.fetchedAt) }}
      </ElDescriptionsItem>
      <ElDescriptionsItem :label="isArbitration ? '排期来源' : '来源'">{{
        snapshot?.source || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem v-if="isSchedule" label="排期覆盖范围">
        {{ formatWorldTimestamp(coverageFrom) }} ～ {{ formatWorldTimestamp(coverageUntil) }}
      </ElDescriptionsItem>
      <ElDescriptionsItem v-else-if="isRivenWeekly" label="平台">PC</ElDescriptionsItem>
      <template v-if="isArbitration">
        <ElDescriptionsItem label="效率评级">
          <ElTag :type="!rating ? 'info' : rating.stale ? 'warning' : 'success'">
            {{ !rating ? '等待首次采集' : rating.stale ? '保留上次评级' : '已自动更新' }}
          </ElTag>
          <span v-if="rating" class="ml-2">{{ formatWorldTimestamp(rating.publishedAt) }}</span>
        </ElDescriptionsItem>
        <ElDescriptionsItem label="战绩日期">
          {{ rating ? rating.from + ' ～ ' + rating.through : '—' }}
        </ElDescriptionsItem>
        <ElDescriptionsItem label="战绩统计" :span="metadataColumns">
          <div v-if="rating">
            共 {{ rating.samples.toLocaleString('zh-CN') }} 场，覆盖
            {{ rating.sampledNodes }} 个节点，其中 {{ rating.ratedNodes }} 个已评级。
          </div>
          <span class="text-g-600"
            >按北京时间统计社区战绩。典型收益取中位数，满 10 场后显示高效收益（P75）和评级。</span
          >
        </ElDescriptionsItem>
      </template>
    </ElDescriptions>
    <ElForm inline class="mt-5 snapshot-filters" @submit.prevent>
      <ElFormItem :label="isRivenWeekly ? `武器名称` : `节点／任务`">
        <ElInput
          v-model="keyword"
          clearable
          placeholder="请输入关键词"
          @keyup.enter.prevent="search"
        />
      </ElFormItem>
      <ElFormItem v-if="isSchedule" label="时间范围">
        <ElDatePicker
          v-model="timeRange"
          type="datetimerange"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
        />
      </ElFormItem>
      <ElFormItem
        ><ElButton type="primary" :loading="loading" @click="search">查询</ElButton></ElFormItem
      >
    </ElForm>
    <template v-if="viewMode === 'visualization'">
      <div v-if="isRivenWeekly" class="riven-table-scroll">
        <ElTable :data="rows" border class="riven-table" empty-text="当前没有符合条件的数据">
          <ElTableColumn prop="weaponName" label="武器" min-width="160" fixed="left">
            <template #default="{ row }">
              <span class="riven-cell-content">
                <WorldItemImage v-if="row.imageUrl" :src="row.imageUrl" class="riven-weapon-icon" />
                {{ row.weaponName }}
              </span>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="itemType" label="紫卡类型" min-width="130" />
          <ElTableColumn v-for="group in rivenGroups" :key="group.key" :label="group.label">
            <ElTableColumn
              v-for="column in rivenPriceColumns"
              :key="column.key"
              :label="column.label"
              :min-width="column.width"
            >
              <template #default="{ row }">
                <span class="riven-cell-content">
                  <WorldItemImage
                    v-if="rivenCurrencyIcon(row, group.key)"
                    :src="rivenCurrencyIcon(row, group.key)"
                    backdrop
                    class="riven-currency-icon"
                  />
                  {{
                    column.key === 'range'
                      ? rivenRange(row, group.key)
                      : rivenStatistic(row, group.key, column.key)
                  }}
                </span>
              </template>
            </ElTableColumn>
            <ElTableColumn label="热度" min-width="78">
              <template #default="{ row }">{{ rivenStatistic(row, group.key, 'pop') }}</template>
            </ElTableColumn>
          </ElTableColumn>
        </ElTable>
      </div>
      <WorldDataTable v-else-if="isArbitration" :rows="rows">
        <template #columns>
          <ElTableColumn
            v-if="compactArbitration"
            label="任务与生息精华收益（每小时）"
            align="left"
          >
            <template #default="{ row }">
              <div class="arbitration-heading">
                <strong>{{ row.node || row.nodeReference }}</strong>
                <ElTag v-if="row.efficiencyGrade" size="small">{{ row.efficiencyGrade }} 级</ElTag>
              </div>
              <div>{{ [row.planet, row.missionType, row.enemy].filter(Boolean).join(' · ') }}</div>
              <div class="text-sm text-g-600">{{
                arbitrationTime(row.activation, row.expiry)
              }}</div>
              <div class="arbitration-yields">
                <span>典型 {{ row.essenceAmount ?? '—' }}</span>
                <span>高效 {{ row.upperQuartileAmount ?? '—' }}</span>
                <span>{{ row.sampleCount ?? '—' }} 场</span>
              </div>
            </template>
          </ElTableColumn>
          <template v-else>
            <ElTableColumn label="时段（北京时间）" min-width="144">
              <template #default="{ row }">
                <div>{{ formatWorldTimestamp(row.activation) }}</div>
                <span class="text-sm text-g-600">至 {{ formatWorldTimestamp(row.expiry) }}</span>
              </template>
            </ElTableColumn>
            <ElTableColumn label="节点 / 任务" min-width="154" align="left">
              <template #default="{ row }">
                <strong>{{ row.node || row.nodeReference }}</strong>
                <div class="text-sm text-g-600">{{
                  [row.planet, row.missionType, row.enemy].filter(Boolean).join(' · ')
                }}</div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="典型收益/小时" min-width="114" align="right">
              <template #default="{ row }">{{ row.essenceAmount ?? '—' }}</template>
            </ElTableColumn>
            <ElTableColumn label="高效收益/小时" min-width="114" align="right">
              <template #default="{ row }">{{ row.upperQuartileAmount ?? '—' }}</template>
            </ElTableColumn>
            <ElTableColumn label="场数" min-width="74" align="right">
              <template #default="{ row }">{{ row.sampleCount ?? '—' }}</template>
            </ElTableColumn>
            <ElTableColumn label="评级" min-width="72">
              <template #default="{ row }">
                <ElTag v-if="row.efficiencyGrade">{{ row.efficiencyGrade }}</ElTag>
                <span v-else>—</span>
              </template>
            </ElTableColumn>
          </template>
        </template>
      </WorldDataTable>
      <WorldDataTable v-else :rows="rows" :columns="columns" />
    </template>
    <template v-else>
      <p class="mt-4 text-sm text-g-600">当前筛选与分页返回的 Java 接口 DTO 字段</p>
      <ElEmpty v-if="!rows.length" description="当前没有符合条件的数据" />
      <ElCollapse v-else class="runtime-field-records">
        <ElCollapseItem
          v-for="(row, index) in rows"
          :key="`${recordTitle(row, index)}-${index}`"
          :name="index"
          :title="recordTitle(row, index)"
        >
          <WorldFieldTree :sources="[{ kind: 'parsed', value: row }]" />
        </ElCollapseItem>
      </ElCollapse>
    </template>
    <ElPagination
      v-model:current-page="current"
      v-model:page-size="size"
      :total="snapshot?.entries.total ?? 0"
      :page-sizes="[20, 50, 100]"
      :layout="
        isArbitration && compactArbitration
          ? 'total, prev, pager, next'
          : 'total, sizes, prev, pager, next, jumper'
      "
      :pager-count="isArbitration && compactArbitration ? 5 : 7"
      :class="{ 'arbitration-pager': isArbitration }"
      class="mt-4"
      @current-change="() => load()"
      @size-change="search"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, onActivated, onDeactivated, onUnmounted, ref, watch } from 'vue'
  import { useDocumentVisibility, useElementSize, useWindowSize } from '@vueuse/core'
  import { ElMessage } from 'element-plus'
  import {
    queryArbitration,
    queryKuvaMissions,
    queryRivenWeekly,
    querySteelIncursions
  } from '@/api/warframe-runtime'
  import type { ArbitrationManagementVO, RuntimeSnapshotVO } from '@/api/warframe-runtime'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { formatWorldTimestamp } from './use-world-clock'
  import WorldDataTable from './world-data-table.vue'
  import WorldFieldTree from './world-field-tree.vue'
  import WorldItemImage from './world-item-image.vue'

  const props = defineProps<{
    kind: 'arbitration' | 'kuva-missions' | 'steel-incursions' | 'riven-weekly'
    active: boolean
    viewMode: 'visualization' | 'fields'
  }>()
  const emit = defineEmits<{
    (event: 'update:viewMode', value: 'visualization' | 'fields'): void
  }>()
  const viewMode = computed(() => props.viewMode)
  const viewOptions = [
    { label: '可视化', value: 'visualization' },
    { label: '解析状态', value: 'fields' }
  ]
  const setViewMode = (value: string | number | boolean) => {
    if (value === 'visualization' || value === 'fields') emit('update:viewMode', value)
  }
  const isArbitration = computed(() => props.kind === 'arbitration')
  const isKuvaMissions = computed(() => props.kind === 'kuva-missions')
  const isSteelIncursions = computed(() => props.kind === 'steel-incursions')
  const isSchedule = computed(() => isArbitration.value || isSteelIncursions.value)
  const isRivenWeekly = computed(() => props.kind === 'riven-weekly')
  const panelTitle = computed(() => {
    if (isArbitration.value) return '仲裁预测排期'
    if (isKuvaMissions.value) return '赤毒任务'
    if (isSteelIncursions.value) return '钢铁侵袭每日排期'
    return '紫卡周成交统计'
  })
  const { width } = useWindowSize()
  const panel = ref<HTMLElement>()
  const { width: panelWidth } = useElementSize(panel)
  // 按表格可见宽度切换，侧栏展开或缩小时也能在一行内看到收益和评级。
  const compactArbitration = computed(() => panelWidth.value < 800)
  const arbitrationTime = (start: string, end: string) => {
    const from = formatWorldTimestamp(start)
    const until = formatWorldTimestamp(end)
    return from.slice(0, 5) === until.slice(0, 5)
      ? `${from} ～ ${until.slice(6)}`
      : `${from} ～ ${until}`
  }
  const metadataColumns = computed(() =>
    width.value < 768 || (isArbitration.value && compactArbitration.value) ? 1 : 2
  )
  const loading = ref(false)
  const snapshot = ref<RuntimeSnapshotVO>()
  const rows = computed(() => snapshot.value?.entries.records ?? [])
  const keyword = ref('')
  const timeRange = ref<[Date, Date]>()
  const current = ref(1)
  const size = ref(20)
  const coverageFrom = computed(
    () => (snapshot.value as ArbitrationManagementVO | undefined)?.rangeFrom
  )
  const coverageUntil = computed(
    () => (snapshot.value as ArbitrationManagementVO | undefined)?.rangeUntil
  )
  const rating = computed(() =>
    isArbitration.value
      ? (snapshot.value as ArbitrationManagementVO | undefined)?.rating
      : undefined
  )
  const columns = computed(() =>
    isSteelIncursions.value
      ? ['activation', 'expiry', 'node', 'planet', 'missionType', 'enemy']
      : isKuvaMissions.value
        ? ['activation', 'expiry', 'node', 'missionType']
        : [
            'weaponName',
            'compatibility',
            'itemType',
            'rerolled',
            'avg',
            'median',
            'min',
            'max',
            'stddev',
            'pop'
          ]
  )
  const recordTitle = (row: Record<string, unknown>, index: number) => {
    const title = row.node ?? row.nodeReference ?? row.weaponName ?? row.missionType ?? row.id
    return title == null || title === '' ? `第 ${index + 1} 条` : String(title)
  }

  let currentRequest: AbortController | undefined
  const load = async (silent = false) => {
    if (silent && currentRequest) return
    currentRequest?.abort()
    const request = new AbortController()
    currentRequest = request
    const { signal } = request
    if (!silent) loading.value = true
    try {
      const query = { keyword: keyword.value, current: current.value, size: size.value }
      const result = isArbitration.value
        ? await queryArbitration(
            {
              ...query,
              from: timeRange.value?.[0]?.toISOString(),
              until: timeRange.value?.[1]?.toISOString()
            },
            signal
          )
        : isKuvaMissions.value
          ? await queryKuvaMissions(query, signal)
          : isSteelIncursions.value
            ? await querySteelIncursions(
                {
                  ...query,
                  from: timeRange.value?.[0]?.toISOString(),
                  until: timeRange.value?.[1]?.toISOString()
                },
                signal
              )
            : await queryRivenWeekly(
                {
                  ...query,
                  platform: 'pc'
                },
                signal
              )
      if (!signal.aborted) snapshot.value = result
    } catch {
      if (!silent && !signal.aborted) ElMessage.error('当前快照读取失败，已保留上次成功数据')
    } finally {
      if (currentRequest === request) {
        currentRequest = undefined
        loading.value = false
      }
    }
  }
  const search = () => {
    current.value = 1
    return load()
  }
  const rivenGroups = [
    { key: 'unrolled', label: '未洗' },
    { key: 'rerolled', label: '已洗' }
  ] as const
  const rivenPriceColumns = [
    { key: 'avg', label: '均价', width: 86 },
    { key: 'median', label: '中位价', width: 86 },
    { key: 'range', label: '范围', width: 120 }
  ] as const
  const rivenStatistic = (
    row: Record<string, unknown>,
    variant: 'unrolled' | 'rerolled',
    field: 'avg' | 'median' | 'pop'
  ) => {
    const statistics = row[variant]
    if (statistics === null || typeof statistics !== 'object') return '-'
    const value = (statistics as Record<string, unknown>)[field]
    return value == null ? '-' : String(value)
  }
  const rivenCurrencyIcon = (row: Record<string, unknown>, variant: 'unrolled' | 'rerolled') => {
    const statistics = row[variant] as Record<string, unknown> | null | undefined
    return statistics?.currencyIconUrl
  }
  const rivenRange = (row: Record<string, unknown>, variant: 'unrolled' | 'rerolled') => {
    const statistics = row[variant]
    if (statistics === null || typeof statistics !== 'object') return '-'
    const values = statistics as Record<string, unknown>
    if (values.min == null && values.max == null) return '-'
    return `${values.min ?? '-'} - ${values.max ?? '-'}`
  }
  const refreshInterval = 90_000
  const visibility = useDocumentVisibility()
  let pollingTimer: number | undefined
  let pageActivated = true
  const stopPolling = () => {
    if (pollingTimer === undefined) return
    window.clearInterval(pollingTimer)
    pollingTimer = undefined
  }
  const updatePolling = () => {
    stopPolling()
    if (!props.active || !pageActivated || visibility.value !== 'visible') return
    pollingTimer = window.setInterval(() => {
      void load(true).catch(() => undefined)
    }, refreshInterval)
  }
  watch([() => props.active, visibility], updatePolling, { immediate: true })
  onActivated(() => {
    pageActivated = true
    updatePolling()
  })
  onDeactivated(() => {
    pageActivated = false
    stopPolling()
  })
  onUnmounted(() => {
    stopPolling()
    currentRequest?.abort()
  })
  useRouteDataLoader(() => load())
</script>

<style scoped>
  .runtime-snapshot-panel :deep(.el-descriptions__table) {
    table-layout: fixed;
  }

  .runtime-snapshot-panel :deep(.el-descriptions__content) {
    overflow-wrap: anywhere;
  }

  .arbitration-pager {
    flex-wrap: wrap;
    row-gap: 8px;
  }

  .arbitration-heading,
  .arbitration-yields {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
    align-items: center;
    justify-content: space-between;
    font-variant-numeric: tabular-nums;
  }

  .runtime-field-records {
    margin-top: 12px;
  }

  .riven-table-scroll {
    max-width: 100%;
    margin-top: 8px;
    overflow-x: auto;
  }

  .riven-table {
    min-width: 1080px;
  }

  .riven-cell-content {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }

  .riven-weapon-icon {
    width: 30px;
    height: 30px;
  }

  .riven-currency-icon {
    width: 20px;
    height: 20px;
  }

  @media (width <= 767px) {
    .snapshot-filters :deep(.el-form-item) {
      display: flex;
      margin-right: 0;
    }

    .snapshot-filters :deep(.el-form-item__content) {
      min-width: 0;
    }

    .snapshot-filters :deep(.el-date-editor) {
      width: 100%;
      min-width: 0;
      max-width: 100%;
    }
  }
</style>
