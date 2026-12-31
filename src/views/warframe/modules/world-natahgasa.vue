<template>
  <WorldWeeklyShop
    title="娜塔喀萨"
    :loading="loading"
    :save-price="savePrice"
    @price-editing="priceEditing = $event"
    :rows="rows"
    :source="rotation?.status"
    :expiry="rotation?.expiryInstant"
    @reload="load"
  />
</template>
<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useIntervalFn } from '@vueuse/core'
  import {
    changeNatahgasaPrice,
    type WeeklyVendorPrice,
    queryNatahgasa,
    type NatahgasaRotation
  } from '@/api/warframe-runtime'
  import { useWorldClock } from './use-world-clock'
  import WorldWeeklyShop from './world-weekly-shop.vue'

  const props = defineProps<{ active: boolean }>()
  const { active, nowMs } = useWorldClock(() => props.active)
  const loading = ref(false)
  const priceEditing = ref(false)
  const rotation = ref<NatahgasaRotation>()
  const rows = computed(() =>
    (rotation.value?.offers ?? []).map((offer) => ({
      ...offer,
      editablePrice: true,
      prices: offer.costs.map((cost) => ({
        currencyKey: cost.key,
        manualPrice: cost.manualPrice,
        amount: cost.count,
        displayText: cost.count.toLocaleString('zh-CN') + ' ' + cost.name,
        iconUrl: cost.imageUrl
      }))
    }))
  )

  async function savePrice(price: WeeklyVendorPrice) {
    const result = await changeNatahgasaPrice(price)
    if (rotation.value?.expiryInstant === price.expiry) rotation.value = result
  }

  async function load() {
    if (!active.value || priceEditing.value || loading.value) return
    loading.value = true
    try {
      rotation.value = await queryNatahgasa()
    } finally {
      loading.value = false
    }
  }
  watch(
    active,
    (visible) => {
      if (visible) void load()
    },
    { immediate: true }
  )
  useIntervalFn(load, 90000)
  watch(nowMs, (now) => {
    if (rotation.value && Date.parse(rotation.value.expiryInstant) <= now) {
      rotation.value = undefined
      void load()
    }
  })
</script>
