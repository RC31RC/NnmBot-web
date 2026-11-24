<template>
  <div class="art-full-height">
    <div class="art-table-card art-card p-5" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="columnChecks"
        :loading="loading"
        :layout="tableHeaderLayout"
        @refresh="() => load(activeDomain, true)"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">官方游戏数据</h2>
            <p class="m-0 mt-1 text-sm text-g-600">
              固定 tag / commit 成品，完整校验后生成预览；审核采纳前不会更新业务数据
            </p>
          </div>
        </template>
        <template #right>
          <div class="flex items-center gap-2">
            <ElSelect
              v-if="hasAuth('warframe:game:refresh')"
              v-model="selectedRef"
              placeholder="留空时远程查询最新 tag"
              clearable
              style="width: 230px"
            >
              <ElOption
                v-for="version in versions"
                :key="version.ref"
                :label="version.ref"
                :value="version.ref"
              />
            </ElSelect>
            <ElButton
              v-auth="'warframe:game:refresh'"
              :loading="loadingVersions"
              @click="loadVersions"
            >
              更新版本列表
            </ElButton>
            <ElButton v-if="datasetPreview" @click="previewVisible = true">查看审核预览</ElButton>
            <ElButton
              v-auth="'warframe:game:refresh'"
              type="primary"
              :loading="refreshing"
              @click="refreshOfficial"
            >
              <ArtSvgIcon icon="ri:refresh-line" class="mr-1" />
              拉取并预览
            </ElButton>
            <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
          </div>
        </template>
      </ArtTableHeader>

      <div v-if="refreshing" class="warframe-task-progress mt-4">
        <div class="flex items-center justify-between gap-3">
          <span class="truncate text-sm text-g-600">{{ taskProgress.message }}</span>
          <span class="shrink-0 text-sm text-g-600">{{ taskProgress.percent }}%</span>
        </div>
        <ElProgress :percentage="taskProgress.percent" :show-text="false" class="mt-2" />
      </div>

      <ElSelect
        v-model="activeDomain"
        class="official-domain-select mt-4"
        filterable
        @change="changeDomain"
      >
        <ElOption
          v-for="domain in domainOptions"
          :key="domain.value"
          :value="domain.value"
          :label="domain.label"
        />
      </ElSelect>

      <div class="domain-summary">
        <div>
          <strong>{{ activeDomainOption.label }}</strong>
          <span>{{ activeDomainOption.description }}</span>
        </div>
        <ElTag effect="plain">{{ activeState.total }} 条</ElTag>
      </div>

      <ElForm class="warframe-search mt-4" inline @submit.prevent="search">
        <ElFormItem label="关键词">
          <ElInput
            v-model="keyword"
            clearable
            :placeholder="activeDomainOption.placeholder"
            @keyup.enter="search"
          />
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" @click="search">
            <ArtSvgIcon icon="ri:search-line" class="mr-1" />
            查询
          </ElButton>
          <ElButton @click="resetSearch">重置</ElButton>
        </ElFormItem>
      </ElForm>

      <div v-if="effectiveView === 'card'" class="mt-3">
        <div v-if="loading && items.length === 0" class="warframe-card-grid">
          <article v-for="index in 6" :key="index" class="warframe-card">
            <ElSkeleton :rows="5" animated />
          </article>
        </div>
        <ElEmpty v-else-if="!loading && items.length === 0" :description="emptyDescription" />
        <div v-else class="warframe-card-grid">
          <article v-for="item in items" :key="item.id" class="warframe-card">
            <header class="warframe-card__header">
              <div class="min-w-0">
                <strong class="warframe-card__title">{{ displayName(item) }}</strong>
                <span class="warframe-card__subtitle">{{ item.officialName || item.bkey }}</span>
              </div>
              <ElTag :type="item.enabled ? 'success' : 'info'" effect="plain">
                {{ item.enabled ? activeDomainOption.shortLabel : '停用' }}
              </ElTag>
            </header>

            <p v-if="item.description" class="warframe-card__description">
              {{ item.description }}
            </p>

            <div class="warframe-card__identity">
              <span>业务 bkey</span>
              <code :title="item.bkey">{{ item.bkey }}</code>
            </div>

            <dl class="warframe-card__details">
              <div v-for="field in activeFields" :key="field.key">
                <dt>{{ field.label }}</dt>
                <dd :title="fieldValue(item, field)">{{ fieldValue(item, field) }}</dd>
              </div>
            </dl>

            <footer class="warframe-card__footer">
              <span :title="item.bkey">{{ item.productPath }}</span>
              <ElTooltip content="查看原始数据" placement="top">
                <ElButton
                  text
                  type="primary"
                  circle
                  aria-label="查看原始数据"
                  @click="showRaw(item)"
                >
                  <ArtSvgIcon icon="ri:eye-line" />
                </ElButton>
              </ElTooltip>
            </footer>
          </article>
        </div>

        <div v-if="activeState.total > 0" class="warframe-pagination">
          <ElPagination
            v-model:current-page="activeState.current"
            v-model:page-size="activeState.size"
            :total="activeState.total"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
            @size-change="changeSize"
            @current-change="changePage"
          />
        </div>
      </div>

      <ArtTable
        v-else
        :loading="loading && items.length === 0"
        loading-mode="skeleton"
        :data="items"
        :columns="columns"
        :pagination="activeState"
        row-key="id"
        class="mt-3"
        @pagination:size-change="changeSize"
        @pagination:current-change="changePage"
      />
    </div>

    <ElDialog
      v-model="previewVisible"
      title="官方完整快照审核"
      width="min(1180px, 95vw)"
      :close-on-click-modal="false"
    >
      <template v-if="datasetPreview">
        <ElDescriptions :column="2" border>
          <ElDescriptionsItem label="版本">{{ datasetPreview.version.ref }}</ElDescriptionsItem>
          <ElDescriptionsItem label="构建">{{ datasetPreview.buildId }}</ElDescriptionsItem>
          <ElDescriptionsItem label="固定 commit">{{
            datasetPreview.version.commit
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="状态">{{
            datasetPreview.status === 'APPLIED' ? '已采纳' : '待审核'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="结构化差异"
            >新增 {{ datasetPreview.addedRecords }} / 修改 {{ datasetPreview.changedRecords }} /
            移除 {{ datasetPreview.removedRecords }}</ElDescriptionsItem
          >
          <ElDescriptionsItem label="完整校验"
            >{{ datasetPreview.files.length }} 文件 /
            {{ (datasetPreview.totalBytes / 1024 / 1024).toFixed(1) }} MB</ElDescriptionsItem
          >
        </ElDescriptions>
        <ElAlert
          class="mt-4"
          type="warning"
          :closable="false"
          title="当前为首批六领域适配，未映射文件不会写入现有业务表。"
        >
          <template #default>
            <ElCollapse
              ><ElCollapseItem :title="`未映射 ${datasetPreview.unmappedPaths.length} 个完整路径`">
                <pre class="whitespace-pre-wrap">{{ datasetPreview.unmappedPaths.join('\n') }}</pre>
              </ElCollapseItem></ElCollapse
            >
          </template>
        </ElAlert>
        <ElTabs class="mt-4">
          <ElTabPane label="记录差异">
            <ElTable
              v-loading="changesLoading"
              :data="changes"
              max-height="360"
              @row-click="(row: Api.Warframe.DatasetRecordChange) => (changeDetail = row)"
            >
              <ElTableColumn prop="changeType" label="变更" width="110" />
              <ElTableColumn prop="path" label="业务路径" min-width="200" />
              <ElTableColumn prop="displayName" label="名称" min-width="150" />
              <ElTableColumn
                prop="recordKey"
                label="完整业务键（点击查看原文）"
                min-width="300"
                show-overflow-tooltip
              />
            </ElTable>
            <ElPagination
              class="mt-3"
              :current-page="changePageNumber"
              :page-size="20"
              :total="changesTotal"
              layout="total, prev, pager, next"
              @current-change="loadChanges"
            />
            <div v-if="changeDetail" class="mt-4 grid grid-cols-2 gap-4">
              <div
                ><h4>原英文记录</h4
                ><pre class="warframe-json">{{ formatJson(changeDetail.previousJson) }}</pre>
              </div>
              <div
                ><h4>成品英文记录</h4
                ><pre class="warframe-json">{{ formatJson(changeDetail.incomingJson) }}</pre>
              </div>
              <div
                ><h4>原本地化记录</h4
                ><pre class="warframe-json">{{
                  formatJson(changeDetail.previousLocalizedJson)
                }}</pre>
              </div>
              <div
                ><h4>成品本地化记录</h4
                ><pre class="warframe-json">{{
                  formatJson(changeDetail.incomingLocalizedJson)
                }}</pre>
              </div>
            </div>
          </ElTabPane>
          <ElTabPane label="完整文件清单">
            <ElTable :data="datasetPreview.files" max-height="420">
              <ElTableColumn prop="path" label="完整业务路径" min-width="250" />
              <ElTableColumn prop="changeType" label="变更" width="110" />
              <ElTableColumn prop="bytes" label="字节数" width="120" />
              <ElTableColumn prop="sha256" label="SHA-256" min-width="280" show-overflow-tooltip />
            </ElTable>
          </ElTabPane>
        </ElTabs>
      </template>
      <template #footer>
        <ElButton @click="previewVisible = false">关闭</ElButton>
        <ElButton
          v-if="datasetPreview?.status === 'PENDING'"
          v-auth="'warframe:game:refresh'"
          type="primary"
          :loading="applying"
          @click="applyDataset"
          >确认采纳已适配领域</ElButton
        >
      </template>
    </ElDialog>

    <ElDialog
      v-model="detailVisible"
      :title="selectedItem ? displayName(selectedItem) : '原始数据'"
      width="860px"
    >
      <ElTabs v-if="selectedItem" v-model="rawLanguage">
        <ElTabPane label="官方原文" name="official">
          <pre class="warframe-json">{{ formatJson(selectedItem.rawJson) }}</pre>
        </ElTabPane>
        <ElTabPane label="本地化数据" name="localized">
          <pre class="warframe-json">{{ formatJson(selectedItem.localizedRawJson) }}</pre>
        </ElTabPane>
      </ElTabs>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { waitAdminTask } from '@/api/admin-task'
  import {
    fetchGetWarframeOfficialRecords,
    fetchRefreshWarframeOfficial,
    fetchWarframeDatasetVersions,
    fetchWarframeDatasetChanges,
    fetchApplyWarframeDataset
  } from '@/api/warframe'
  import { useAuth } from '@/hooks/core/useAuth'
  import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import type { ColumnOption } from '@/types/component'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'
  import { ElButton, ElMessage, ElMessageBox, ElTag } from 'element-plus'
  import { computed, h, reactive, ref } from 'vue'

  defineOptions({ name: 'WarframeOfficialData' })

  type Domain = Api.Warframe.OfficialDataDomain
  type Item = Api.Warframe.OfficialRecord
  type DomainState = {
    items: Item[]
    current: number
    size: number
    total: number
  }
  type DomainOption = {
    value: Domain
    label: string
    shortLabel: string
    description: string
    placeholder: string
  }
  type DomainField = {
    key: string
    label: string
    format?: (item: Item) => string
    minWidth?: number
  }

  const primaryDomainOptions: DomainOption[] = [
    {
      value: 'WEAPON',
      label: '武器',
      shortLabel: '武器',
      description: '伤害、暴击、触发、射速与弹匣等武器属性',
      placeholder: '武器名称、内部路径或产品分类'
    },
    {
      value: 'WARFRAME',
      label: '战甲',
      shortLabel: '战甲',
      description: '生命、护盾、护甲、能量、冲刺速度与技能数据',
      placeholder: '战甲名称、内部路径或父级名称'
    },
    {
      value: 'UPGRADE',
      label: 'MOD / 升级',
      shortLabel: 'MOD',
      description: '稀有度、极性、容量消耗、适用对象与特殊属性',
      placeholder: 'MOD 名称、类型、稀有度或适用对象'
    },
    {
      value: 'RELIC',
      label: '遗物',
      shortLabel: '遗物',
      description: '遗物奖励、精炼状态与获取位置',
      placeholder: '遗物、奥术名称或奖励内容'
    },
    {
      value: 'ARCANE',
      label: '奥术',
      shortLabel: '奥术',
      description: '奥术等级效果与稀有度',
      placeholder: '奥术名称或稀有度'
    },
    {
      value: 'REGION',
      label: '星图节点',
      shortLabel: '节点',
      description: '星系、节点类型、阵营与敌人等级范围',
      placeholder: '节点名称、星系名称或内部路径'
    },
    {
      value: 'RECIPE',
      label: '蓝图 / 配方',
      shortLabel: '配方',
      description: '制造结果、价格、耗时、产量与材料',
      placeholder: '蓝图名称、制造结果或内部路径'
    },
    {
      value: 'CUSTOMS',
      label: '自定义内容',
      shortLabel: '自定义',
      description: 'ExportCustoms.json 中的官方记录',
      placeholder: '名称、记录类型或内部路径'
    },
    {
      value: 'DRONES',
      label: '无人机',
      shortLabel: '无人机',
      description: 'ExportDrones.json 中的官方记录',
      placeholder: '名称、记录类型或内部路径'
    },
    {
      value: 'FUSION_BUNDLES',
      label: '融合包',
      shortLabel: '融合包',
      description: 'ExportFusionBundles.json 中的官方记录',
      placeholder: '名称、记录类型或内部路径'
    },
    {
      value: 'GEAR',
      label: '装备',
      shortLabel: '装备',
      description: 'ExportGear.json 中的官方记录',
      placeholder: '名称、记录类型或内部路径'
    },
    {
      value: 'KEYS',
      label: '钥匙',
      shortLabel: '钥匙',
      description: 'ExportKeys.json 中的官方记录',
      placeholder: '名称、记录类型或内部路径'
    },
    {
      value: 'RESOURCES',
      label: '资源',
      shortLabel: '资源',
      description: 'ExportResources.json 中的官方记录',
      placeholder: '名称、记录类型或内部路径'
    },
    {
      value: 'SENTINELS',
      label: '守护者',
      shortLabel: '守护者',
      description: 'ExportSentinels.json 中的官方记录',
      placeholder: '名称、记录类型或内部路径'
    }
  ]

  const genericDomainDefinitions: Array<[Domain, string]> = [
    ['ARBITRATION', '仲裁排期'],
    ['DOJO_RECIPE', '道场配方'],
    ['ABILITY', '技能'],
    ['ARCHWING', 'Archwing'],
    ['ANIMAL', '动物与保育生物'],
    ['RAILJACK_WEAPON', '九重天武器'],
    ['SHIP', '飞船'],
    ['AYATAN', '阿耶檀识珍宝'],
    ['BOOSTER', '增幅器'],
    ['BUNDLE', '礼包'],
    ['CAPTURA', 'Captura 场景'],
    ['COMPONENT', '制造部件'],
    ['CREDIT_BUNDLE', '现金礼包'],
    ['DECORATION', '装饰'],
    ['INTERNAL_DEFINITION', '内部定义'],
    ['MISC', '杂项'],
    ['REWARD_PACK', '随机奖励包'],
    ['SKIN', '外观'],
    ['SONG', '歌曲'],
    ['SUPPLY_DROP', '补给'],
    ['MARKET_ITEM', '市场商品'],
    ['ACHIEVEMENT', '成就'],
    ['CHALLENGE', '挑战'],
    ['INTRINSIC', '内源之力'],
    ['NIGHTWAVE', '午夜电波'],
    ['IMAGE', '图片引用'],
    ['ITEM_LOCALIZATION', '物品本地化'],
    ['TEXT_ICON', '文本图标'],
    ['BOUNTY', '赏金定义'],
    ['DROP_TABLE', '掉落表'],
    ['REWARD_POOL', '奖励池'],
    ['AVIONIC', '航电'],
    ['FOCUS', '专精'],
    ['MOD_SET', 'MOD 套装'],
    ['RIVEN_ATTRIBUTE', '裂罅属性'],
    ['RIVEN_DEFINITION', '裂罅定义'],
    ['CODEX', '资料库'],
    ['ENEMY', '敌人'],
    ['INBOX', '邮件'],
    ['TILESET', '场景'],
    ['VENDOR', '商人目录'],
    ['ACTIVITY', '科研与下降定义'],
    ['BOSS', '执刑官'],
    ['FACTION', '阵营'],
    ['FISSURE_MODIFIER', '裂缝类型'],
    ['MISSION_TYPE', '任务类型'],
    ['SYNDICATE', '集团'],
    ['UPGRADE_TYPE', '全局增益']
  ]
  const domainOptions: DomainOption[] = [
    ...primaryDomainOptions,
    ...genericDomainDefinitions.map(([value, label]) => ({
      value,
      label,
      shortLabel: label,
      description: '固定版本成品中的官方业务记录',
      placeholder: '名称、业务 bkey 或成品字段'
    }))
  ]

  const attribute = (item: Item, key: string) => item.attributes?.[key]
  const text = (value: unknown): string => {
    if (value === undefined || value === null || value === '') return '-'
    if (typeof value === 'boolean') return value ? '是' : '否'
    if (typeof value === 'object') return JSON.stringify(value)
    return String(value)
  }
  const percent = (item: Item, key: string) => {
    const value = Number(attribute(item, key))
    return Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : '-'
  }
  const jsonCount = (item: Item, key: string, unit: string) => {
    const value = attribute(item, key)
    if (!value) return '-'
    try {
      const parsed = typeof value === 'string' ? JSON.parse(value) : value
      return Array.isArray(parsed) ? `${parsed.length} ${unit}` : text(parsed)
    } catch {
      return text(value)
    }
  }
  const enemyLevel = (item: Item) => {
    const min = text(attribute(item, 'minEnemyLevel'))
    const max = text(attribute(item, 'maxEnemyLevel'))
    return min === '-' && max === '-' ? '-' : `${min} - ${max}`
  }
  const featureFlags = (item: Item) => {
    const flags = [
      attribute(item, 'isUtility') === true ? '功能' : '',
      attribute(item, 'isAugment') === true ? '集团' : '',
      attribute(item, 'isExilus') === true ? '特殊槽' : ''
    ].filter(Boolean)
    return flags.length > 0 ? flags.join(' / ') : '-'
  }

  const genericFields: DomainField[] = [
    { key: 'domainCode', label: '业务领域', format: (item) => item.domainCode || '-' },
    { key: 'recordType', label: '记录类型', format: (item) => item.recordType || '-' },
    {
      key: 'productCategory',
      label: '产品分类',
      format: (item) => item.productCategory || '-'
    },
    { key: 'parentName', label: '父级名称', format: (item) => item.parentName || '-' }
  ]

  const domainFields: Partial<Record<Domain, DomainField[]>> = {
    WEAPON: [
      { key: 'masteryReq', label: '段位要求' },
      { key: 'totalDamage', label: '总伤害' },
      { key: 'criticalChance', label: '暴击率', format: (item) => percent(item, 'criticalChance') },
      { key: 'criticalMultiplier', label: '暴击倍率' },
      { key: 'procChance', label: '触发率', format: (item) => percent(item, 'procChance') },
      { key: 'fireRate', label: '射速' },
      { key: 'magazineSize', label: '弹匣' },
      { key: 'reloadTime', label: '装填时间' },
      { key: 'trigger', label: '扳机类型' }
    ],
    WARFRAME: [
      { key: 'health', label: '生命' },
      { key: 'shield', label: '护盾' },
      { key: 'armor', label: '护甲' },
      { key: 'power', label: '能量' },
      { key: 'sprintSpeed', label: '冲刺速度' },
      { key: 'masteryReq', label: '段位要求' },
      { key: 'abilities', label: '技能', format: (item) => jsonCount(item, 'abilities', '项') }
    ],
    UPGRADE: [
      { key: 'rarity', label: '稀有度' },
      { key: 'polarity', label: '极性' },
      { key: 'baseDrain', label: '基础消耗' },
      { key: 'fusionLimit', label: '最高等级' },
      { key: 'type', label: '类型' },
      { key: 'subtype', label: '子类型' },
      { key: 'compatName', label: '适用对象', minWidth: 160 },
      { key: 'features', label: '特殊属性', format: featureFlags }
    ],
    RELIC: [
      { key: 'tier', label: '遗物纪元' },
      { key: 'relicCode', label: '遗物代码' },
      { key: 'states', label: '精炼状态', format: (item) => jsonCount(item, 'states', '种') }
    ],
    ARCANE: [
      { key: 'type', label: '类型' },
      { key: 'rarity', label: '稀有度' },
      {
        key: 'relicRewards',
        label: '遗物奖励',
        format: (item) => jsonCount(item, 'relicRewards', '项')
      },
      {
        key: 'levelStats',
        label: '等级效果',
        format: (item) => jsonCount(item, 'levelStats', '级')
      }
    ],
    REGION: [
      { key: 'systemName', label: '星系' },
      { key: 'nodeType', label: '节点类型' },
      { key: 'factionIndex', label: '阵营编号' },
      { key: 'enemyLevel', label: '敌人等级', format: enemyLevel },
      { key: 'masteryReq', label: '段位要求' },
      { key: 'missionIndex', label: '任务编号' }
    ],
    RECIPE: [
      { key: 'resultType', label: '制造结果', minWidth: 180 },
      { key: 'buildPrice', label: '制造价格' },
      { key: 'buildTime', label: '制造耗时' },
      { key: 'num', label: '产量' },
      { key: 'primeSellingPrice', label: '杜卡德金币' },
      {
        key: 'ingredients',
        label: '材料',
        format: (item) => jsonCount(item, 'ingredients', '种')
      }
    ],
    CUSTOMS: genericFields,
    DRONES: genericFields,
    FUSION_BUNDLES: genericFields,
    GEAR: genericFields,
    KEYS: genericFields,
    RESOURCES: genericFields,
    SENTINELS: genericFields
  }

  const createState = (): DomainState => ({ items: [], current: 1, size: 20, total: 0 })
  const states = reactive<Partial<Record<Domain, DomainState>>>({
    WEAPON: createState(),
    WARFRAME: createState(),
    UPGRADE: createState(),
    RELIC: createState(),
    ARCANE: createState(),
    REGION: createState(),
    RECIPE: createState(),
    CUSTOMS: createState(),
    DRONES: createState(),
    FUSION_BUNDLES: createState(),
    GEAR: createState(),
    KEYS: createState(),
    RESOURCES: createState(),
    SENTINELS: createState()
  })

  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const activeDomain = ref<Domain>('WEAPON')
  const keyword = ref('')
  const refreshing = ref(false)
  const { hasAuth } = useAuth()
  const versions = ref<Api.Warframe.DatasetVersion[]>([])
  const selectedRef = ref('')
  const loadingVersions = ref(false)
  const applying = ref(false)
  const previewVisible = ref(false)
  const datasetPreview = ref<Api.Warframe.DatasetPreview>()
  const changesLoading = ref(false)
  const changes = ref<Api.Warframe.DatasetRecordChange[]>([])
  const changePageNumber = ref(1)
  const changesTotal = ref(0)
  const changeDetail = ref<Api.Warframe.DatasetRecordChange>()
  const loadingDomains = reactive(new Set<Domain>())
  const taskProgress = reactive({ percent: 0, message: '正在提交刷新任务' })
  const selectedItem = ref<Item>()
  const detailVisible = ref(false)
  const rawLanguage = ref<'official' | 'localized'>('official')
  const ensureState = (domain: Domain): DomainState => {
    states[domain] ??= createState()
    return states[domain]!
  }
  const activeState = computed(() => ensureState(activeDomain.value))
  const items = computed(() => activeState.value.items)
  const activeFields = computed(() => domainFields[activeDomain.value] ?? genericFields)
  const activeDomainOption = computed(
    () => domainOptions.find((item) => item.value === activeDomain.value) ?? domainOptions[0]
  )
  const loading = computed(() => loadingDomains.has(activeDomain.value))
  const emptyDescription = computed(() => `暂无${activeDomainOption.value.label}数据`)

  const fieldValue = (item: Item, field: DomainField) =>
    field.format ? field.format(item) : text(attribute(item, field.key))
  const displayName = (item: Item) =>
    item.localizedName || item.officialName || item.bkey || `记录 ${item.id}`

  const rawColumn = (): ColumnOption<Item> => ({
    prop: 'rawJson',
    label: '原始数据',
    width: 90,
    fixed: 'right',
    formatter: (row) =>
      h(
        ElButton,
        {
          text: true,
          type: 'primary',
          circle: true,
          title: '查看原始数据',
          onClick: () => showRaw(row)
        },
        () => h(ArtSvgIcon, { icon: 'ri:eye-line' })
      )
  })
  const buildColumns = (domain: Domain): ColumnOption<Item>[] => [
    {
      prop: 'bkey',
      label: '业务 bkey',
      minWidth: 300,
      showOverflowTooltip: true,
      formatter: (row) => h('span', { class: 'font-mono text-xs' }, row.bkey)
    },
    {
      prop: 'officialName',
      label: '官方英文名',
      minWidth: 190,
      showOverflowTooltip: true
    },
    {
      prop: 'localizedName',
      label: '官方本地化名',
      minWidth: 180,
      showOverflowTooltip: true
    },
    ...(domainFields[domain] ?? genericFields).map((field) => ({
      prop: `attribute_${field.key}`,
      label: field.label,
      minWidth: field.minWidth ?? 110,
      showOverflowTooltip: true,
      formatter: (row: Item) => fieldValue(row, field)
    })),
    {
      prop: 'enabled',
      label: '状态',
      width: 90,
      formatter: (row) =>
        h(ElTag, { type: row.enabled ? 'success' : 'info' }, () => (row.enabled ? '启用' : '停用'))
    },
    rawColumn()
  ]

  const columnChecks = ref<ColumnOption<Item>[]>(buildColumns(activeDomain.value))
  const columns = computed(() =>
    columnChecks.value.filter((column) => column.visible ?? column.checked ?? true)
  )
  const loadingPromises = new Map<Domain, Promise<void>>()

  const load = (domain: Domain, force = false): Promise<void> => {
    const pending = loadingPromises.get(domain)
    if (pending) return pending
    const state = ensureState(domain)
    if (!force && state.items.length > 0) return Promise.resolve()

    const promise = (async () => {
      loadingDomains.add(domain)
      try {
        const result = await fetchGetWarframeOfficialRecords({
          domain,
          current: state.current,
          size: state.size,
          keyword: keyword.value.trim() || undefined
        })
        mergeReactiveList(state.items, result.records, 'id')
        state.current = result.current
        state.size = result.size
        state.total = result.total
      } finally {
        loadingDomains.delete(domain)
      }
    })()
    loadingPromises.set(domain, promise)
    void promise.finally(() => {
      if (loadingPromises.get(domain) === promise) loadingPromises.delete(domain)
    })
    return promise
  }

  const changeDomain = async (name: string) => {
    const domain = String(name) as Domain
    if (!domainOptions.some((item) => item.value === domain)) return
    activeDomain.value = domain
    ensureState(domain).current = 1
    columnChecks.value = buildColumns(domain)
    await load(domain, true)
  }
  const search = async () => {
    activeState.value.current = 1
    await load(activeDomain.value, true)
  }
  const resetSearch = async () => {
    keyword.value = ''
    await search()
  }
  const changePage = async (current: number) => {
    activeState.value.current = current
    await load(activeDomain.value, true)
  }
  const changeSize = async (size: number) => {
    activeState.value.current = 1
    activeState.value.size = size
    await load(activeDomain.value, true)
  }
  const loadVersions = async () => {
    loadingVersions.value = true
    try {
      versions.value = await fetchWarframeDatasetVersions()
      if (!selectedRef.value) selectedRef.value = versions.value[0]?.ref ?? ''
    } finally {
      loadingVersions.value = false
    }
  }
  const loadChanges = async (page = 1) => {
    if (!datasetPreview.value) return
    changesLoading.value = true
    try {
      const result = await fetchWarframeDatasetChanges(datasetPreview.value.id, page)
      changes.value = result.records
      changePageNumber.value = result.current
      changesTotal.value = result.total
    } finally {
      changesLoading.value = false
    }
  }
  const refreshOfficial = async () => {
    refreshing.value = true
    taskProgress.percent = 0
    taskProgress.message = '正在提交完整数据包校验任务'
    try {
      const submission = await fetchRefreshWarframeOfficial(selectedRef.value || undefined)
      const event = await waitAdminTask<Api.Warframe.DatasetPreview>(
        submission.taskId,
        (current) => {
          taskProgress.percent = current.percent
          taskProgress.message = current.message
        }
      )
      if (!event.result) throw new Error('官方数据拉取未返回审核预览')
      datasetPreview.value = event.result
      changeDetail.value = undefined
      previewVisible.value = true
      await loadChanges()
      ElMessage.success('完整数据包已校验，尚未修改生效数据，请审核后采纳')
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '官方数据拉取失败')
    } finally {
      refreshing.value = false
    }
  }
  const applyDataset = async () => {
    if (!datasetPreview.value) return
    try {
      await ElMessageBox.confirm(
        '本次仅采纳预览中已实现结构化适配的六个领域；未映射文件只保留完整校验成品，不更新对应命令数据。确认继续？',
        '采纳官方数据',
        { type: 'warning' }
      )
    } catch {
      return
    }
    applying.value = true
    try {
      const submission = await fetchApplyWarframeDataset(datasetPreview.value.id)
      const event = await waitAdminTask<Api.Warframe.DatasetPreview>(submission.taskId, () => {})
      if (!event.result) throw new Error('采纳任务未返回结果')
      datasetPreview.value = event.result
      Object.values(states).forEach((state) => {
        state.items.splice(0)
        state.current = 1
        state.total = 0
      })
      await load(activeDomain.value, true)
      ElMessage.success('已通过事务采纳，生效物品索引已失效重建')
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '官方数据采纳失败')
    } finally {
      applying.value = false
    }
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
    rawLanguage.value = 'official'
    detailVisible.value = true
  }

  useRouteDataLoader(() => load(activeDomain.value))
</script>

<style scoped>
  .official-domain-tabs :deep(.el-tabs__header) {
    margin-bottom: 12px;
  }

  .official-domain-tabs :deep(.el-tabs__nav-wrap) {
    overflow: auto hidden;
  }

  .official-domain-tabs :deep(.el-tabs__nav-scroll) {
    overflow: visible;
  }

  .official-domain-tabs :deep(.el-tabs__nav-wrap::after) {
    display: none;
  }

  .official-domain-tabs :deep(.el-tabs__nav) {
    display: flex;
    flex-wrap: nowrap;
    width: max-content;
    min-width: 100%;
  }

  .official-domain-tabs :deep(.el-tabs__item) {
    flex: 0 0 auto;
    white-space: nowrap;
  }

  .domain-summary {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    min-height: 50px;
    padding: 10px 14px;
    background: var(--art-main-bg-color);
    border-left: 3px solid var(--theme-color);
  }

  .domain-summary div {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .domain-summary span {
    overflow: hidden;
    font-size: 13px;
    color: var(--art-text-gray-600);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .warframe-search {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
  }

  .warframe-search :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  .warframe-search :deep(.el-input) {
    width: 320px;
  }

  .warframe-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
    gap: 14px;
  }

  .warframe-card {
    display: flex;
    flex-direction: column;
    min-height: 270px;
    padding: 18px;
    overflow: hidden;
    background: var(--art-main-bg-color);
    border: 1px solid var(--art-border-color);
    border-radius: 8px;
    transition:
      transform 0.2s ease,
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .warframe-card:hover {
    border-color: color-mix(in srgb, var(--theme-color) 35%, var(--art-border-color));
    box-shadow: 0 5px 14px rgb(0 0 0 / 7%);
    transform: translateY(-2px);
  }

  .warframe-card__header,
  .warframe-card__footer {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }

  .warframe-card__title,
  .warframe-card__subtitle {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .warframe-card__title {
    font-size: 16px;
  }

  .warframe-card__subtitle {
    margin-top: 4px;
    font-size: 13px;
    color: var(--art-text-gray-600);
  }

  .warframe-card__description {
    display: -webkit-box;
    margin: 14px 0 0;
    overflow: hidden;
    font-size: 13px;
    line-height: 1.55;
    color: var(--art-text-gray-600);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .warframe-card__identity {
    display: grid;
    gap: 4px;
    margin-top: 14px;
  }

  .warframe-card__identity span {
    font-size: 12px;
    color: var(--art-text-gray-600);
  }

  .warframe-card__identity code {
    display: -webkit-box;
    overflow: hidden;
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .warframe-card__details {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    margin: 20px 0;
  }

  .warframe-card__details dt {
    font-size: 12px;
    color: var(--art-text-gray-600);
  }

  .warframe-card__details dd {
    display: -webkit-box;
    max-width: 100%;
    margin: 4px 0 0;
    overflow: hidden;
    line-height: 1.45;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .warframe-card__footer {
    min-height: 36px;
    padding-top: 12px;
    margin-top: auto;
    border-top: 1px solid var(--art-border-color);
  }

  .warframe-card__footer > span {
    overflow: hidden;
    font-size: 12px;
    color: var(--art-text-gray-600);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .warframe-pagination {
    display: flex;
    justify-content: flex-end;
    margin-top: 18px;
    overflow-x: auto;
  }

  .warframe-json {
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
    .domain-summary span {
      white-space: normal;
    }

    .warframe-search,
    .warframe-search :deep(.el-form-item),
    .warframe-search :deep(.el-form-item__content),
    .warframe-search :deep(.el-input) {
      width: 100%;
    }
  }
</style>
