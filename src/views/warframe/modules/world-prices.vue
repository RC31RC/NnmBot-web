<template>
  <div class="world-prices">
    <span
      v-for="(price, index) in prices"
      :key="`${price.currencyKey}-${index}`"
      class="world-price"
    >
      <WorldItemImage
        v-if="price.iconUrl"
        :src="price.iconUrl"
        :backdrop="backdrop && isPaleCurrency(price.currencyKey)"
        class="world-price__icon"
      />
      {{ price.displayText }}
    </span>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import WorldItemImage from './world-item-image.vue'

  const props = withDefaults(defineProps<{ value: unknown; backdrop?: boolean }>(), {
    backdrop: true
  })
  const isPaleCurrency = (key: string) =>
    ['credits', 'platinum', 'ducats', 'aya', 'regal-aya'].includes(key)
  const prices = computed(() =>
    Array.isArray(props.value) ? (props.value as Api.Warframe.WorldPriceVO[]) : []
  )
</script>

<style scoped>
  .world-prices {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
  }

  .world-price {
    display: inline-flex;
    gap: 5px;
    align-items: center;
  }

  .world-price__icon {
    width: 24px;
    height: 24px;
  }
</style>
