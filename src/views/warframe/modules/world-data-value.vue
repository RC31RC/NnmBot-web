<template>
  <ElDescriptions v-if="isObject(value)" :column="1" border size="small">
    <ElDescriptionsItem v-if="expiry && !hasRemaining" label="剩余时间">
      <WorldCountdown :expiry="expiry" />
    </ElDescriptionsItem>
    <ElDescriptionsItem
      v-for="(entry, key) in visibleEntries"
      :key="key"
      :label="labelForWorldData(String(key))"
    >
      <WorldPrices v-if="key === 'prices' && Array.isArray(entry)" :value="entry" />
      <span v-else-if="String(key) === itemLabel && itemImage" class="world-value-product">
        <WorldItemImage :src="itemImage" :layers="value.imageLayers" class="world-value-image" />
        <span>{{ displayValue(entry) }}</span>
      </span>
      <span v-else-if="currencyImage(value, String(key))" class="world-value-product">
        <WorldItemImage
          :src="currencyImage(value, String(key))"
          backdrop
          :class="{ 'world-item-image--currency': key === 'ayaPrice' || key === 'regalAyaPrice' }"
        />
        <span>{{ displayValue(entry) }}</span>
      </span>
      <WorldItemImage
        v-else-if="(String(key) === 'imageUrl' || String(key) === 'iconUrl') && isImageUrl(entry)"
        :src="entry"
        :layers="value.imageLayers"
        class="world-value-image"
      />
      <WorldCountdown
        v-else-if="['remaining', 'timeLeft'].includes(String(key)) && expiry"
        :expiry="expiry"
      />
      <WorldDataValue v-else :value="entry" />
    </ElDescriptionsItem>
  </ElDescriptions>
  <ol v-else-if="Array.isArray(value) && value.length" class="world-value-list">
    <li v-for="(entry, index) in value" :key="index">
      <WorldDataValue :value="entry" />
    </li>
  </ol>
  <span v-else class="world-value-text">{{ displayValue(value) }}</span>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import WorldCountdown from './world-countdown.vue'
  import WorldItemImage from './world-item-image.vue'
  import WorldPrices from './world-prices.vue'
  import { worldExpiry } from './use-world-clock'
  import {
    formatWorldData,
    isWorldDisplayIdentifier,
    isWorldPriceAmountField,
    labelForWorldData
  } from './world-data-fields'
  const props = withDefaults(
    defineProps<{
      value: unknown
      hiddenKeys?: string[]
    }>(),
    {
      hiddenKeys: () => []
    }
  )
  const itemLabel = computed(() => {
    const value = props.value
    return isObject(value) ? ['item', 'displayName'].find((key) => key in value) : undefined
  })
  const itemImage = computed(() => {
    if (!isObject(props.value) || !itemLabel.value) return undefined
    const url = props.value.imageUrl ?? props.value.iconUrl
    return isImageUrl(url) ? url : undefined
  })
  const visibleEntries = computed(() =>
    isObject(props.value)
      ? Object.fromEntries(
          Object.entries(props.value).filter(
            ([key]) =>
              !props.hiddenKeys.includes(key) &&
              !isWorldDisplayIdentifier(key) &&
              !isWorldPriceAmountField(key, (props.value as Record<string, unknown>).prices) &&
              !(itemImage.value && ['imageUrl', 'iconUrl'].includes(key))
          )
        )
      : {}
  )
  const expiry = computed(() => (isObject(props.value) ? worldExpiry(props.value) : undefined))
  const hasRemaining = computed(
    () => isObject(props.value) && ('remaining' in props.value || 'timeLeft' in props.value)
  )
  const currencyImageFields: Partial<Record<string, string>> = {
    credits: 'creditsImageUrl',
    rewardCredits: 'creditsImageUrl',
    ayaPrice: 'ayaImageUrl',
    regalAyaPrice: 'regalAyaImageUrl'
  }
  const currencyImage = (row: Record<string, unknown>, key: string) => {
    const field = currencyImageFields[key]
    return field && isImageUrl(row[field]) ? row[field] : undefined
  }
  const displayValue = (value: unknown) => formatWorldData(value)
  const isImageUrl = (value: unknown): value is string =>
    typeof value === 'string' && /^https?:\/\//i.test(value)
  const isObject = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
</script>

<style scoped>
  :deep(.el-descriptions__label.el-descriptions__cell) {
    width: 132px;
    text-align: center;
  }

  .world-value-product {
    display: inline-flex;
    gap: 10px;
    align-items: center;
  }

  .world-value-image {
    flex-shrink: 0;
    width: 56px;
    height: 56px;
  }

  .world-value-list {
    padding-left: 1.25rem;
    margin: 0;
  }

  .world-value-list > li + li {
    margin-top: 0.5rem;
  }

  .world-value-text {
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
</style>
