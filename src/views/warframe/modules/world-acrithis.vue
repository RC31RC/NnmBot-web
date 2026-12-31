<template>
  <WorldWeeklyShop
    title="言录使"
    :loading="loading"
    :save-price="savePrice"
    @price-editing="priceEditing = $event"
    :limit="rotation?.limit"
    :source="rotation?.source"
    :rows="rows"
    :expiry="rotation?.expiry"
    :busy="editing || saving"
    @reload="load"
  >
    <ElButton
      v-auth="'warframe:world:refresh'"
      type="primary"
      :disabled="
        priceEditing || loading || (!rotation?.options.length && !rotation?.manualKeys.length)
      "
      @click="edit"
    >
      <ArtSvgIcon icon="ri:edit-line" class="mr-1" />编辑本周商品
    </ElButton>
  </WorldWeeklyShop>
  <ElDialog
    v-model="editing"
    title="编辑言录使商品"
    width="min(680px, 94vw)"
    append-to-body
    destroy-on-close
  >
    <p class="explain"
      >仅勾选需要人工确认的商品，其余由本周 Wiki
      采集补齐。参考价来自官方材料池，以游戏内实际价格为准。</p
    >
    <div class="filters">
      <ElInput v-model="filter" placeholder="搜索商品名称" clearable />
      <span>已选 {{ keys.length }} / {{ rotation?.limit }}</span>
    </div>
    <ElCheckboxGroup v-model="keys" class="choices" :max="rotation?.limit" :disabled="saving">
      <ElCheckbox v-for="item in options" :key="item.key" :value="item.key" border>
        <WorldItemImage v-if="item.imageUrl" :src="item.imageUrl" />
        <ArtSvgIcon v-else icon="ri:box-3-line" class="missing-art" />
        <div>
          <strong>{{ item.name }} ×{{ item.count.toLocaleString('zh-CN') }}</strong>
          <WorldPrices v-if="item.prices.length" :value="item.prices" />
          <span v-else>材料待补</span>
        </div>
      </ElCheckbox>
    </ElCheckboxGroup>
    <ElEmpty v-if="!options.length" :image-size="48" description="没有匹配的商品" />
    <template #footer>
      <div class="footer-actions">
        <ElButton
          v-if="rotation?.manualKeys.length"
          type="danger"
          link
          :disabled="saving"
          @click="save([])"
          >清除人工确认</ElButton
        >
        <div>
          <ElButton :disabled="saving" @click="editing = false">取消</ElButton>
          <ElButton type="primary" :disabled="!keys.length" :loading="saving" @click="save(keys)"
            >保存选择</ElButton
          >
        </div>
      </div>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useIntervalFn } from '@vueuse/core'
  import {
    changeAcrithisPrice,
    type WeeklyVendorPrice,
    queryAcrithis,
    confirmAcrithis,
    type AcrithisRotation
  } from '@/api/warframe-runtime'
  import WorldWeeklyShop from './world-weekly-shop.vue'
  import WorldItemImage from './world-item-image.vue'
  import WorldPrices from './world-prices.vue'
  import { useWorldClock } from './use-world-clock'

  const props = defineProps<{ active: boolean }>()
  const { active, nowMs } = useWorldClock(() => props.active)
  const rotation = ref<AcrithisRotation>()
  const keys = ref<string[]>([])
  const editing = ref(false)
  const saving = ref(false)
  const loading = ref(false)
  const priceEditing = ref(false)

  const rows = computed(() =>
    (rotation.value?.selected ?? []).map((item) => ({
      ...item,
      prices: item.prices.map((price) => ({
        ...price,
        manualPrice: item.manualPriceKeys.includes(price.currencyKey)
      }))
    }))
  )
  const filter = ref('')
  const options = computed(() =>
    (rotation.value?.options ?? []).filter((item) =>
      item.name.toLowerCase().includes(filter.value.trim().toLowerCase())
    )
  )
  async function savePrice(price: WeeklyVendorPrice) {
    const result = await changeAcrithisPrice(price)
    if (rotation.value?.expiry === price.expiry) rotation.value = result
  }

  async function load() {
    if (!active.value || priceEditing.value || editing.value || saving.value || loading.value)
      return
    loading.value = true
    try {
      rotation.value = await queryAcrithis()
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
  useIntervalFn(load, 90_000)
  watch(nowMs, (now) => {
    if (rotation.value && Date.parse(rotation.value.expiry) <= now) {
      editing.value = false
      rotation.value = undefined
      void load()
    }
  })

  function edit() {
    filter.value = ''
    keys.value = [...(rotation.value?.manualKeys ?? [])]
    editing.value = true
  }

  async function save(selected: string[]) {
    if (!rotation.value || saving.value) return
    saving.value = true
    try {
      rotation.value = await confirmAcrithis(rotation.value.expiry, selected)
      editing.value = false
    } finally {
      saving.value = false
    }
  }
</script>
<style scoped>
  .explain {
    margin: 0 0 14px;
    line-height: 1.65;
  }

  .filters,
  .footer-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .filters {
    margin-bottom: 14px;
    color: var(--el-text-color-secondary);
  }

  .filters .el-input {
    flex: 1;
    min-width: 120px;
  }

  .footer-actions div {
    margin-left: auto;
  }

  .choices {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(255px, 100%), 1fr));
    gap: 10px;
    max-height: 49vh;
    overflow: auto;
  }

  .choices .el-checkbox {
    height: auto;
    min-height: 75px;
    padding: 10px 12px;
    margin: 0;
    white-space: normal;
    border-radius: 8px;
  }

  .choices .is-checked {
    background: var(--el-color-primary-light-9);
  }

  .choices :deep(.el-checkbox__label) {
    display: flex;
    gap: 10px;
    align-items: center;
    font-size: 13px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .choices .missing-art {
    flex-shrink: 0;
    width: 36px;
    font-size: 20px;
    color: var(--el-text-color-secondary);
  }

  .choices .world-item-image {
    width: 36px;
    height: 36px;
  }

  .choices .world-prices {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .choices :deep(.world-price__icon) {
    width: 17px;
    height: 17px;
  }
</style>
