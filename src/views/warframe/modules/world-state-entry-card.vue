<template>
  <ArtRecordCard class="world-entry-card">
    <div class="world-entry-header">
      <WorldItemImage
        :src="entry.imageUrl ?? entry.iconUrl"
        :layers="entry.imageLayers"
        class="world-entry-image"
      />
      <div class="world-entry-heading">
        <strong>{{ title }}</strong>
        <p v-if="subtitle" class="text-sm text-g-600">{{ subtitle }}</p>
      </div>
    </div>
    <p v-if="description" class="world-entry-description text-sm">{{ description }}</p>
    <ul v-if="syndicateMissions.length" class="world-entry-restrictions text-sm">
      <li v-for="mission in syndicateMissions" :key="String(mission.nodeKey)">
        <strong>{{ mission.node }}</strong>
        <span v-if="mission.systemName"> · {{ mission.systemName }}</span>
        <span v-if="mission.baseMissionType"> · {{ mission.baseMissionType }}</span>
      </li>
    </ul>
    <p v-if="possibleShards.length" class="world-entry-description text-sm">
      <span class="text-g-600">源力石候选：</span>{{ possibleShards.join('、') }}
      <small class="text-g-500">{{ entry.shardSelectionStatus }}</small>
    </p>
    <div
      v-if="!expanded && previewItems.length"
      class="world-entry-preview"
      :class="{ 'world-entry-preview--alert': sectionKey === 'alerts' }"
    >
      <span v-for="(product, index) in previewItems" :key="index" class="world-entry-product">
        <WorldItemImage
          :src="product.imageUrl ?? product.iconUrl"
          :layers="product.imageLayers"
          class="world-entry-product-image"
        />
        <span>{{ displayProduct(product) }}</span>
        <WorldPrices v-if="product.prices" :value="product.prices" />
      </span>
    </div>
    <div v-if="!expanded && steelPathRewards.length" class="world-entry-preview">
      <b>钢铁路径</b>
      <span v-for="(product, index) in steelPathRewards" :key="index" class="world-entry-product">
        <WorldItemImage
          :src="product.imageUrl ?? product.iconUrl"
          :layers="product.imageLayers"
          class="world-entry-product-image"
        />
        {{ displayProduct(product) }}
      </span>
    </div>
    <div v-if="personalModifierDetails.length" class="world-entry-restrictions">
      <b>个人限制条件</b>
      <p v-for="(condition, index) in personalModifierDetails" :key="index">
        <strong>{{ condition.name }}</strong>
        <span v-if="condition.description"> — {{ condition.description }}</span>
      </p>
    </div>
    <div v-if="researchMissions.length" class="world-entry-research">
      <div
        v-for="(mission, index) in researchMissions"
        :key="index"
        class="world-entry-restrictions"
      >
        <strong>{{ displayField(mission.missionType) }}</strong>
        <span v-if="mission.faction"> · {{ displayField(mission.faction) }}</span>
        <p v-if="mission.missionDescription">{{ displayField(mission.missionDescription) }}</p>
        <p v-if="mission.deviation">
          <b>{{ displayField(mission.deviation) }}</b>
          <span v-if="mission.deviationDescription">
            — {{ displayField(mission.deviationDescription) }}</span
          >
        </p>
        <div v-if="mission.risks.length">
          <p class="text-g-600">风险条件</p>
          <p v-for="(risk, riskIndex) in mission.risks" :key="riskIndex">
            <b>{{ displayField(risk.name) }}</b>
            <span v-if="risk.description"> — {{ displayField(risk.description) }}</span>
          </p>
        </div>
      </div>
    </div>
    <template v-if="!expanded">
      <p
        v-for="detail in additionalDescriptions"
        :key="detail.key"
        class="world-entry-description text-sm"
      >
        <span class="text-g-600">{{ labelForWorldData(detail.key) }}：</span>{{ detail.value }}
      </p>
    </template>
    <div v-if="expanded" class="world-entry-detail">
      <WorldDataValue :value="entry" :hidden-keys="expandedHiddenKeys" />
    </div>
    <div v-else class="world-entry-fields">
      <div v-for="[key, value] in visibleFields" :key="key">
        <span class="text-g-600">{{ labelForWorldData(key) }}</span>
        <strong class="world-entry-amount">
          <WorldItemImage
            v-if="['credits', 'rewardCredits'].includes(key)"
            :src="entry.creditsImageUrl"
            backdrop
          />
          <span>{{ displayField(value) }}</span>
        </strong>
      </div>
    </div>
    <WorldPrices v-if="!expanded && entry.prices" :value="entry.prices" />
    <footer class="world-entry-footer">
      <span v-if="expiry">剩余 <WorldCountdown :expiry="expiry" /></span>
      <span v-else class="text-g-500">当前快照</span>
      <ElButton v-if="!expanded" link type="primary" @click="detailOpen = true">查看详情</ElButton>
    </footer>
    <ElDialog
      v-if="!expanded"
      v-model="detailOpen"
      title="世界数据详情"
      width="min(960px, 94vw)"
      append-to-body
    >
      <ElScrollbar max-height="65vh">
        <WorldDataValue :value="entry" :hidden-keys="alertRewardRedundant ? ['reward'] : []" />
      </ElScrollbar>
    </ElDialog>
  </ArtRecordCard>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'
  import WorldCountdown from './world-countdown.vue'
  import WorldItemImage from './world-item-image.vue'
  import WorldDataValue from './world-data-value.vue'
  import WorldPrices from './world-prices.vue'
  import {
    formatWorldData,
    isWorldDisplayIdentifier,
    isWorldPriceAmountField,
    labelForWorldData
  } from './world-data-fields'
  import { worldExpiry } from './use-world-clock'

  defineOptions({ name: 'WorldStateEntryCard' })
  const props = defineProps<{
    entry: Record<string, unknown>
    sectionKey: string
    sectionTitle: string
    expanded?: boolean
  }>()
  const MAX_VISIBLE_FIELDS = 5
  const syndicateMissions = computed(() =>
    props.sectionKey === 'syndicate-missions' && Array.isArray(props.entry.missions)
      ? (props.entry.missions as Record<string, unknown>[])
      : []
  )
  const detailOpen = ref(false)
  const text = (key: string) =>
    typeof props.entry[key] === 'string' ? String(props.entry[key]) : ''
  const title = computed(
    () =>
      [
        'title',
        'name',
        'syndicate',
        'boss',
        'challengeName',
        'missionType',
        'mission',
        'item',
        'node',
        'upgradeType',
        'type',
        'value',
        'challenge',
        'typeKey',
        'missionTypeKey',
        'factionKey'
      ]
        .map(text)
        .find((value) => value) || props.sectionTitle
  )
  const subtitle = computed(() =>
    ['formattedValue', 'node', 'location', 'faction', 'tier']
      .map(text)
      .find((value) => value && value !== title.value)
  )
  const description = computed(() => {
    const value =
      text('description') ||
      text('typeDescription') ||
      text('challengeDescription') ||
      text('deviationDescription') ||
      text('missionTypeDescription') ||
      text('syndicateDescription') ||
      text('bossDescription') ||
      text('explanation')
    return value ? formatWorldData(value) : ''
  })
  const previewItems = computed(() => {
    const products =
      props.entry.inventory ??
      props.entry.rewardItems ??
      props.entry.countedItems ??
      props.entry.rewards
    return Array.isArray(products)
      ? products.filter(
          (item): item is Record<string, unknown> =>
            item !== null && typeof item === 'object' && !Array.isArray(item)
        )
      : []
  })
  const alertRewardRedundant = computed(() => {
    if (props.sectionTitle !== '警报') return false
    // 结构化物品没有覆盖的原始奖励路径，仍须在卡片和详情中展示供核对。
    const summary = typeof props.entry.reward === 'string' ? props.entry.reward : ''
    const references = summary.match(/\/(?:Lotus|EE)\/[^,，\s]+/g) ?? []
    const missing = references.some(
      (reference) => !previewItems.value.some((product) => product.item === reference)
    )
    return !missing && (previewItems.value.length > 0 || Number(props.entry.rewardCredits) > 0)
  })
  const steelPathRewards = computed(() => {
    const value = props.entry.steelPathRewards
    return Array.isArray(value)
      ? value.filter(
          (item): item is Record<string, unknown> =>
            item !== null && typeof item === 'object' && !Array.isArray(item)
        )
      : []
  })
  const displayProduct = (product: Record<string, unknown>) => {
    const name = product.item ?? product.displayName ?? product.reward
    const label = typeof name === 'string' && name ? formatWorldData(name) : '未知物品'
    return `${label}${typeof product.count === 'number' ? ` × ${product.count}` : ''}`
  }
  const displayField = (value: unknown) => formatWorldData(value)
  const possibleShards = computed(() => {
    if (!Array.isArray(props.entry.possibleShardVariants)) return []
    return props.entry.possibleShardVariants
      .map((variant: unknown) =>
        variant && typeof variant === 'object' && 'name' in variant ? variant.name : undefined
      )
      .filter((name): name is string => typeof name === 'string' && name.length > 0)
  })
  const personalModifierDetails = computed(() =>
    Array.isArray(props.entry.personalModifierDetails)
      ? props.entry.personalModifierDetails.filter(
          (value): value is { name: string; description?: string } =>
            value !== null &&
            typeof value === 'object' &&
            'name' in value &&
            typeof value.name === 'string'
        )
      : []
  )
  const researchMissions = computed(() => {
    if (!['deep-archimedeas', 'hex-archimedeas'].includes(props.sectionKey)) return []
    const missions = props.entry.missions
    if (!Array.isArray(missions)) return []
    return missions
      .filter(
        (mission): mission is Record<string, unknown> =>
          mission !== null && typeof mission === 'object' && !Array.isArray(mission)
      )
      .map((mission) => {
        const missionDescription = mission.missionTypeDescription || mission.description
        return {
          missionType: mission.missionType,
          faction: mission.faction,
          deviation: mission.deviation,
          deviationDescription: mission.deviationDescription,
          missionDescription:
            missionDescription === mission.deviationDescription ? null : missionDescription,
          risks: Array.isArray(mission.riskDetails)
            ? (mission.riskDetails as { name: string; description?: string }[])
            : (Array.isArray(mission.risks) ? mission.risks : []).map((name: unknown) => ({
                name,
                description: undefined
              }))
        }
      })
  })
  const expandedHiddenKeys = computed(() => [
    'imageUrl',
    'iconUrl',
    'description',
    ...(syndicateMissions.value.length || researchMissions.value.length ? ['missions'] : []),
    ...(personalModifierDetails.value.length
      ? ['personalModifiers', 'personalModifiersDescriptions', 'personalModifierDetails']
      : []),
    ...(alertRewardRedundant.value ? ['reward'] : [])
  ])
  const additionalDescriptions = computed(() => {
    const result: { key: string; value: string }[] = []
    const seen = new Set([description.value])
    const add = (key: string, value: unknown) => {
      if (typeof value === 'string' && value.length && !seen.has(value) && result.length < 3) {
        seen.add(value)
        result.push({ key, value })
      }
    }
    const visit = (value: unknown, depth: number) => {
      if (depth > 3 || result.length >= 3 || !value || typeof value !== 'object') return
      if (Array.isArray(value)) {
        value.slice(0, 4).forEach((child) => visit(child, depth + 1))
        return
      }
      const record = value as Record<string, unknown>
      for (const [key, child] of Object.entries(record)) {
        if (key.endsWith('Description') || key === 'explanation') add(key, child)
        if (
          key.endsWith('Descriptions') &&
          child &&
          typeof child === 'object' &&
          !(key === 'personalModifiersDescriptions' && personalModifierDetails.value.length)
        ) {
          Object.values(child).forEach((detail) => add(key, detail))
        }
      }
      for (const key of ['missions', 'jobs', 'challenges', 'variants']) {
        if (key === 'missions' && researchMissions.value.length) continue
        visit(record[key], depth + 1)
      }
    }
    visit(props.entry, 0)
    return result
  })
  const expiry = computed(() => worldExpiry(props.entry))
  const hidden = new Set([
    'remaining',
    'timeLeft',
    'expiryInstant',
    'activationInstant',
    'imageUrl',
    'iconUrl',
    'description',
    'syndicateDescription',
    'bossDescription',
    'explanation',
    'shardSelectionStatus',
    'challengeDescription',
    'contentDigest',
    'rawJson'
  ])
  const visibleFields = computed(() => {
    const fields = Object.entries(props.entry).filter(
      ([key, value]) =>
        !hidden.has(key) &&
        // 原始奖励摘要仅在没有结构化物品和现金奖励时展示。
        !(key === 'reward' && alertRewardRedundant.value) &&
        !key.endsWith('Description') &&
        !isWorldDisplayIdentifier(key) &&
        !isWorldPriceAmountField(key, props.entry.prices) &&
        value !== null &&
        value !== '' &&
        typeof value !== 'object' &&
        !['title', 'name', 'value'].includes(key)
    )
    if (props.sectionKey === 'flash-sales') {
      const displayOrder = ['discount', 'expiry']
      return displayOrder.flatMap((key) => fields.filter(([field]) => key === field))
    }
    if (props.sectionTitle === '警报') {
      // 现金奖励不能被通用卡片的五字段上限挤出。
      const credits = fields.find(([key]) => key === 'rewardCredits')
      if (credits)
        return [credits, ...fields.filter(([key]) => key !== 'rewardCredits')].slice(
          0,
          MAX_VISIBLE_FIELDS
        )
    }
    return fields.slice(0, MAX_VISIBLE_FIELDS)
  })
</script>

<style scoped>
  .world-entry-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 210px;
    padding: 18px;
  }

  .world-entry-header {
    display: flex;
    gap: 12px;
    align-items: center;
    min-width: 0;
  }

  .world-entry-restrictions {
    padding: 8px 10px;
    background: var(--el-fill-color-light);
    border-left: 3px solid var(--el-color-primary-light-5);
  }

  .world-entry-restrictions p {
    margin: 4px 0 0;
    overflow-wrap: anywhere;
  }

  .world-entry-research {
    display: grid;
    gap: 8px;
  }

  .world-entry-preview {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .world-entry-preview:not(.world-entry-preview--alert) {
    max-height: 270px;
    overflow-y: auto;
  }

  .world-entry-product {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    max-width: 100%;
    padding: 3px 6px;
    overflow-wrap: anywhere;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
  }

  .world-entry-product-image {
    flex: 0 0 30px;
    width: 30px;
    height: 30px;
  }

  .world-entry-image {
    flex-shrink: 0;
    width: 48px;
    height: 48px;
  }

  .world-entry-heading {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .world-entry-heading strong {
    font-size: 15px;
  }

  .world-entry-heading p {
    margin: 4px 0 0;
  }

  .world-entry-description {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .world-entry-detail {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .world-entry-detail :deep(.el-descriptions__label.el-descriptions__cell) {
    width: 132px;
    text-align: center;
  }

  .world-entry-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .world-entry-fields div {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .world-entry-amount {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }

  .world-entry-fields strong span:not(.world-item-image) {
    overflow: hidden;
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .world-entry-footer {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    margin-top: auto;
  }
</style>
