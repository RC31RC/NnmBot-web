<template>
  <div ref="panelRef" class="world-state-panel">
    <div>
      <ArtTableHeader
        :loading="loading"
        layout="refresh,fullscreen"
        :show-mobile-controls="true"
        @refresh="load(true)"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">当前世界状态</h2>
            <p class="m-0 mt-1 text-sm text-g-600">
              官方 worldState.php
              为主，赤毒任务等独立结构化数据按可用性补充；本页每90秒静默刷新本机快照
            </p>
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

      <ElSkeleton v-if="loading && !viewAvailable" :rows="8" animated class="mt-5" />
      <ElEmpty v-else-if="!loading && !viewAvailable" description="世界数据尚未加载" class="mt-5" />
      <template v-else-if="viewMode === 'fields'">
        <ElDescriptions :column="metadataColumns" border class="mt-5">
          <ElDescriptionsItem label="数据来源">
            {{ fieldInspection.source || '-' }}
          </ElDescriptionsItem>
          <ElDescriptionsItem label="抓取时间">
            {{ formatWorldTimestamp(fieldInspection.fetchedAt) }}
          </ElDescriptionsItem>
          <ElDescriptionsItem label="协议模型">
            {{ fieldInspection.protocolModelAvailable ? 'OfficialWorldStateRawData' : '未保留' }}
          </ElDescriptionsItem>
          <ElDescriptionsItem label="上游摘要">
            {{ fieldInspection.contentHash || '-' }}
          </ElDescriptionsItem>
        </ElDescriptions>
        <div class="world-tabs-shell world-tabs-shell--fields">
          <div class="world-section-navigation">
            <ElSelect
              v-model="activeSection"
              filterable
              :filter-method="searchSections"
              placeholder="搜索分区并跳转"
              class="world-section-search"
              aria-label="搜索世界状态分区"
              @visible-change="resetSectionSearch"
              @change="jumpToSection"
            >
              <ElOption
                v-for="section in matchingSections"
                :key="section.key"
                :label="`${section.title} (${section.itemCount})`"
                :value="section.key"
              />
            </ElSelect>
            <div class="world-section-stepper">
              <ElTooltip content="上一个分区">
                <ElButton
                  circle
                  plain
                  aria-label="上一个分区"
                  :disabled="activeSectionIndex <= 0"
                  @click="stepSection(-1)"
                >
                  <ElIcon><ArrowLeft /></ElIcon>
                </ElButton>
              </ElTooltip>
              <ElTooltip content="下一个分区">
                <ElButton
                  circle
                  plain
                  aria-label="下一个分区"
                  :disabled="
                    activeSectionIndex < 0 || activeSectionIndex >= currentSections.length - 1
                  "
                  @click="stepSection(1)"
                >
                  <ElIcon><ArrowRight /></ElIcon>
                </ElButton>
              </ElTooltip>
            </div>
          </div>
          <ElTabs ref="tabsRef" v-model="activeSection" class="world-state-tabs world-field-tabs">
            <ElTabPane
              v-for="section in fieldInspection.sections"
              :key="section.key"
              :name="section.key"
              lazy
            >
              <template #label>
                <span>{{ section.title }}</span>
                <ElTag size="small" effect="plain" class="ml-2">{{ section.itemCount }}</ElTag>
              </template>
              <WorldFieldTree
                :sources="fieldTreeSources(section)"
                :resolutions="section.pendingResolutions"
                comparison
              />
            </ElTabPane>
          </ElTabs>
        </div>
      </template>
      <template v-else>
        <ElDescriptions :column="metadataColumns" border class="mt-5">
          <ElDescriptionsItem label="状态">
            <ElTag :type="worldState.stale ? 'warning' : 'success'">
              {{ worldState.stale ? '缓存已过期' : '数据正常' }}
            </ElTag>
          </ElDescriptionsItem>
          <ElDescriptionsItem label="数据来源">{{ worldState.source || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="抓取时间">{{
            formatWorldTimestamp(worldState.fetchedAt)
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="上游时间">{{
            formatWorldTimestamp(worldState.providerTimestamp)
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="状态更新时间">{{
            formatWorldTimestamp(worldState.updatedAt)
          }}</ElDescriptionsItem>
        </ElDescriptions>

        <div class="world-tabs-shell">
          <div class="world-section-navigation">
            <ElSelect
              v-model="activeSection"
              filterable
              :filter-method="searchSections"
              placeholder="搜索分区并跳转"
              class="world-section-search"
              aria-label="搜索世界状态分区"
              @visible-change="resetSectionSearch"
              @change="jumpToSection"
            >
              <ElOption
                v-for="section in matchingSections"
                :key="section.key"
                :label="`${section.title} (${section.itemCount})`"
                :value="section.key"
              />
            </ElSelect>
            <div class="world-section-stepper">
              <ElTooltip content="上一个分区">
                <ElButton
                  circle
                  plain
                  aria-label="上一个分区"
                  :disabled="activeSectionIndex <= 0"
                  @click="stepSection(-1)"
                >
                  <ElIcon><ArrowLeft /></ElIcon>
                </ElButton>
              </ElTooltip>
              <ElTooltip content="下一个分区">
                <ElButton
                  circle
                  plain
                  aria-label="下一个分区"
                  :disabled="
                    activeSectionIndex < 0 || activeSectionIndex >= currentSections.length - 1
                  "
                  @click="stepSection(1)"
                >
                  <ElIcon><ArrowRight /></ElIcon>
                </ElButton>
              </ElTooltip>
            </div>
          </div>
          <ElTabs ref="tabsRef" v-model="activeSection" class="world-state-tabs">
            <ElTabPane
              v-for="section in worldState.sections"
              :key="section.key"
              :name="section.key"
              lazy
            >
              <template #label>
                <span>{{ section.title }}</span>
                <ElTag size="small" effect="plain" class="ml-2">{{ section.itemCount }}</ElTag>
              </template>
              <p
                v-if="section.key === 'syndicate-missions' || section.key === 'syndicateMissions'"
                class="world-section-intro"
              >
                只显示六个常规集团。官方快照下发任务节点，类型来自这些节点的星图资料。
              </p>
              <p
                v-if="section.key === 'temporary-activities' || section.key === 'temporaryActivity'"
                class="world-section-intro"
              >
                寻呼机消息和 QTCC 活动累计目标来自官方快照中的 Tmp；不同物品分别计数。
              </p>
              <p
                v-if="section.key === 'sentient-outposts' || section.key === 'sentientOutpost'"
                class="world-section-intro"
              >
                面纱比邻星的感知者先遣舰。进入标记的九重天节点，登舰完成异常目标可获得异常碎片。节点每
                30 分钟轮换。
              </p>
              <p v-if="section.key === 'alerts'" class="world-section-intro">
                本栏按官方警报快照显示奖励；快照没有普通／钢铁路径的区分字段，不能由当前数字推算另一难度的奖励。
              </p>
              <p v-if="section.key === 'steel-path'" class="world-section-intro">
                优先显示官方快照的本周奖励。快照缺少本周商品时，按泰辛官方商品顺序和周次锚点计算。
              </p>
              <p
                v-if="section.key === 'flash-sales' || section.key === 'flashSales'"
                class="world-section-intro"
              >
                展示官方快照中已开始、尚未到期且两周内结束的限时促销。TennoGen 人民币价格来自 Steam
                国区商店。
              </p>
              <p
                v-if="section.key === 'in-game-market' || section.key === 'marketCategories'"
                class="world-section-intro"
              >
                分类与商品来自当前官方商城；只保留玩家社区活动和传家宝，售价请查看限时促销。
              </p>
              <p
                v-if="section.key === 'clan-initiative' || section.key === 'clanInitiatives'"
                class="world-section-intro"
              >
                上游同时下发本周及下周时，仅展示较早的周次；任务与奖励直接读取当前官方数据。
              </p>
              <WorldStateResolutionNotes
                v-if="section.pendingResolutions?.length"
                :entries="section.pendingResolutions"
              />
              <WorldStateCircuitList
                v-if="section.key === 'circuit-normal' || section.key === 'circuit-hard'"
                :track="section.key === 'circuit-hard' ? 'HARD' : 'NORMAL'"
                :entries="section.items"
              />
              <ElEmpty
                v-else-if="!section.items.length"
                description="当前没有可用数据"
                class="py-8"
              />
              <WorldStateInvasionList
                v-else-if="section.key === 'invasions'"
                :entries="section.items"
              />
              <WorldStateCalendarList
                v-else-if="section.key === 'calendar' || section.key === 'calendarSeasons'"
                :entries="section.items"
              />
              <WorldStateFissureList
                v-else-if="fissureSections.has(section.key)"
                :entries="section.items"
              />
              <WorldStateBountyList
                v-else-if="
                  openWorldBountySections.has(section.key) ||
                  section.key.startsWith('bounty-cycle-')
                "
                :entries="section.items"
                :title="section.title"
                :supplemental="section.key.startsWith('bounty-cycle-')"
              />
              <WorldStateSteelRewards
                v-else-if="section.key === 'steel-path'"
                :entries="section.items"
              />
              <WorldStateDescentList
                v-else-if="section.key === 'descents'"
                :entries="section.items"
              />
              <div
                v-else
                class="world-state-grid"
                :class="{ 'world-state-grid--expanded': expandSection(section) }"
              >
                <WorldStateEntryCard
                  v-for="(entry, index) in section.items"
                  :key="`${section.key}-${entry.id ?? index}`"
                  :entry="entry"
                  :section-key="section.key"
                  :section-title="section.title"
                  :expanded="expandSection(section)"
                />
              </div>
            </ElTabPane>
          </ElTabs>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { fetchGetWarframeWorldState } from '@/api/warframe'
  import { queryWorldStateFields } from '@/api/warframe-runtime'
  import {
    computed,
    nextTick,
    onActivated,
    onDeactivated,
    onUnmounted,
    reactive,
    ref,
    watch
  } from 'vue'
  import { useDocumentVisibility, useWindowSize } from '@vueuse/core'
  import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
  import WorldStateEntryCard from './world-state-entry-card.vue'
  import WorldStateFissureList from './world-state-fissure-list.vue'
  import WorldStateInvasionList from './world-state-invasion-list.vue'
  import WorldStateResolutionNotes from './world-state-resolution-notes.vue'
  import WorldStateCalendarList from './world-state-calendar-list.vue'
  import WorldStateBountyList from './world-state-bounty-list.vue'
  import WorldStateDescentList from './world-state-descent-list.vue'
  import WorldStateSteelRewards from './world-state-steel-rewards.vue'
  import WorldStateCircuitList from './world-state-circuit-list.vue'
  import WorldFieldTree from './world-field-tree.vue'
  import type { WorldFieldSource } from './world-field-rows'
  import { formatWorldTimestamp, useWorldClock } from './use-world-clock'
  import { ElMessage } from 'element-plus'

  defineOptions({ name: 'WarframeWorldStatePanel' })
  type WorldStateView = 'visualization' | 'fields'
  const props = defineProps<{
    active: boolean
    viewMode: WorldStateView
  }>()
  const emit = defineEmits<{
    (event: 'update:viewMode', value: WorldStateView): void
  }>()

  const { sync } = useWorldClock(() => props.active && props.viewMode === 'visualization')
  const fissureSections = new Set(['fissures', 'steel-fissures', 'void-storms'])
  const openWorldBountySections = new Set(['ostrons', 'solaris', 'entrati'])
  const viewMode = computed(() => props.viewMode)
  const viewOptions = [
    { label: '可视化', value: 'visualization' },
    { label: '解析状态', value: 'fields' }
  ]
  const setViewMode = (value: string | number | boolean) => {
    if (value === 'visualization' || value === 'fields') emit('update:viewMode', value)
  }
  const foregroundLoads = reactive({ visualization: false, fields: false })
  const loading = computed(() => foregroundLoads[props.viewMode])
  const panelRef = ref<HTMLDivElement>()
  const tabsRef = ref<{ $el?: HTMLElement }>()
  const activeSection = ref('')
  const sectionSearch = ref('')
  const worldState = ref<Api.Warframe.WorldStateManagementVO>({
    available: false,
    stale: false,
    sections: []
  })
  const fieldInspection = ref<Api.Warframe.WorldStateFieldInspectionVO>({
    available: false,
    protocolModelAvailable: false,
    sections: []
  })
  const fieldTreeSources = (section: Api.Warframe.WorldStateFieldSectionVO): WorldFieldSource[] => {
    const unwrap = (model: Record<string, unknown>) => {
      const entries = Object.entries(model)
      return entries.length === 1 ? entries[0][1] : model
    }
    const projectedItems = section.projectionModel.items ?? section.projectionModel
    return [
      { kind: 'raw', value: { items: unwrap(section.protocolModel) } },
      { kind: 'parsed', value: { items: unwrap(section.parsedModel) } },
      { kind: 'shown', value: { items: projectedItems } }
    ]
  }
  const viewAvailable = computed(() =>
    props.viewMode === 'fields' ? fieldInspection.value.available : worldState.value.available
  )
  const { width } = useWindowSize()
  const currentSections = computed(() =>
    props.viewMode === 'fields' ? fieldInspection.value.sections : worldState.value.sections
  )
  const activeSectionIndex = computed(() =>
    currentSections.value.findIndex((section) => section.key === activeSection.value)
  )
  const matchingSections = computed(() => {
    const search = sectionSearch.value.trim().toLocaleLowerCase()
    return currentSections.value.filter(
      (section) => !search || `${section.title} ${section.key}`.toLocaleLowerCase().includes(search)
    )
  })
  const searchSections = (value: string) => {
    sectionSearch.value = value
  }
  const resetSectionSearch = (visible: boolean) => {
    if (!visible) sectionSearch.value = ''
  }
  const scrollActiveSectionIntoView = () => {
    const root = tabsRef.value?.$el ?? panelRef.value
    const nav = root?.querySelector<HTMLElement>('.el-tabs__nav-wrap')
    const item = root?.querySelector<HTMLElement>('.el-tabs__item.is-active')
    if (!nav || !item) return
    const navBounds = nav.getBoundingClientRect()
    const itemBounds = item.getBoundingClientRect()
    if (itemBounds.left < navBounds.left)
      nav.scrollBy({ left: itemBounds.left - navBounds.left - 12, behavior: 'smooth' })
    if (itemBounds.right > navBounds.right)
      nav.scrollBy({ left: itemBounds.right - navBounds.right + 12, behavior: 'smooth' })
  }
  const jumpToSection = () => void nextTick(scrollActiveSectionIntoView)
  const stepSection = (step: number) => {
    const next = currentSections.value[activeSectionIndex.value + step]
    if (next) activeSection.value = next.key
  }
  const expandSection = (section: Api.Warframe.WorldStateSectionVO) =>
    section.items.length === 1 ||
    section.key === 'cycles' ||
    section.key === 'descents' ||
    section.key.startsWith('bounty-cycle-')
  const metadataColumns = computed(() => (width.value < 768 ? 1 : 2))
  const setWorldState = (next: Api.Warframe.WorldStateManagementVO) => {
    const previousTitle = worldState.value.sections.find(
      (section) => section.key === activeSection.value
    )?.title
    worldState.value = next
    sync(next.servedAt)
    if (props.viewMode !== 'visualization') return
    const sameSection = next.sections.find((section) => section.key === activeSection.value)
    const sameTitle = previousTitle
      ? next.sections.find((section) => section.title === previousTitle)
      : undefined
    if (sameSection) {
      activeSection.value = sameSection.key
    } else if (sameTitle) {
      activeSection.value = sameTitle.key
    } else {
      activeSection.value =
        next.sections.find((section) => section.itemCount > 0)?.key ?? next.sections[0]?.key ?? ''
    }
  }
  watch(
    [
      activeSection,
      () =>
        viewMode.value === 'fields' ? fieldInspection.value.sections : worldState.value.sections
    ],
    () => {
      const sections = currentSections.value
      if (sections.length && !sections.some((section) => section.key === activeSection.value)) {
        activeSection.value =
          sections.find((section) => section.itemCount > 0)?.key ?? sections[0].key
      }
      jumpToSection()
    },
    { flush: 'post' }
  )
  const refreshInterval = 90_000
  const loadedAt = { visualization: 0, fields: 0 }
  const pendingLoads = new Map<WorldStateView, Promise<void>>()
  const load = async (force = false, silent = false) => {
    const requestedView = props.viewMode
    if (!force && Date.now() - loadedAt[requestedView] < refreshInterval) return
    if (!silent) foregroundLoads[requestedView] = true
    let request = pendingLoads.get(requestedView)
    if (!request) {
      request = (async () => {
        if (requestedView === 'fields') {
          fieldInspection.value = await queryWorldStateFields()
        } else {
          setWorldState(await fetchGetWarframeWorldState())
        }
        loadedAt[requestedView] = Date.now()
      })().finally(() => pendingLoads.delete(requestedView))
      pendingLoads.set(requestedView, request)
    }
    try {
      await request
    } catch {
      if (!silent && props.viewMode === requestedView) {
        ElMessage.error('当前世界状态读取失败，已保留上次成功数据')
      }
    } finally {
      if (!silent) foregroundLoads[requestedView] = false
    }
  }
  let pageActivated = true
  watch(
    () => props.viewMode,
    () => {
      if (props.active && pageActivated) void load()
    }
  )
  const visibility = useDocumentVisibility()
  let pollingTimer: number | undefined
  const stopPolling = () => {
    if (pollingTimer === undefined) return
    window.clearInterval(pollingTimer)
    pollingTimer = undefined
  }
  const updatePolling = () => {
    stopPolling()
    if (!props.active || !pageActivated || visibility.value !== 'visible') return
    pollingTimer = window.setInterval(() => {
      void load(true, true)
    }, refreshInterval)
  }
  watch(
    () => props.active,
    (active) => {
      updatePolling()
      if (active && pageActivated) void load(true, viewAvailable.value)
    },
    { immediate: true }
  )
  const resumePolling = () => {
    updatePolling()
    if (props.active && pageActivated && visibility.value === 'visible') void load(false, true)
  }
  watch(visibility, resumePolling)
  onActivated(() => {
    pageActivated = true
    resumePolling()
  })
  onDeactivated(() => {
    pageActivated = false
    stopPolling()
  })
  onUnmounted(stopPolling)
</script>

<style scoped>
  .world-state-panel :deep(.el-descriptions__table) {
    table-layout: fixed;
  }

  .world-state-panel :deep(.el-descriptions__content) {
    overflow-wrap: anywhere;
  }

  .world-state-tabs :deep(.el-tabs__nav-wrap) {
    overflow: auto hidden;
  }

  .world-state-tabs :deep(.el-tabs__nav-scroll) {
    overflow: visible;
  }

  .world-state-tabs :deep(.el-tabs__nav-wrap::after) {
    display: none;
  }

  .world-state-tabs :deep(.el-tabs__nav) {
    display: flex;
    flex-wrap: nowrap;
    width: max-content;
    min-width: 100%;
  }

  .world-state-tabs :deep(.el-tabs__item) {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    white-space: nowrap;
  }

  .world-tabs-shell {
    position: relative;
    margin-top: 20px;
  }

  .world-section-navigation {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: flex-end;
    margin-bottom: 8px;
  }

  .world-section-search {
    width: min(33%, 300px);
  }

  .world-section-stepper {
    display: flex;
    flex: 0 0 auto;
    gap: 6px;
  }

  .world-section-stepper :deep(.el-button) {
    width: 36px;
    height: 36px;
    margin: 0;
    color: var(--el-text-color-primary);
    background: var(--el-bg-color);
    border-color: var(--el-border-color);
  }

  .world-section-stepper :deep(.el-button:hover:not(:disabled)) {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary);
  }

  .world-section-stepper :deep(.el-button:focus-visible) {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }

  @media (width <= 760px) {
    .world-section-navigation {
      justify-content: stretch;
    }

    .world-section-search {
      width: 100%;
    }
  }

  .world-state-tabs :deep(.el-tabs__nav-prev),
  .world-state-tabs :deep(.el-tabs__nav-next) {
    display: none;
  }

  .world-section-intro {
    margin: 4px 0 12px;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .world-state-grid--expanded {
    grid-template-columns: minmax(0, 1fr) !important;
  }

  .world-state-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr));
    gap: 16px;
    align-items: stretch;
    padding: 4px 0 16px;
  }
</style>
