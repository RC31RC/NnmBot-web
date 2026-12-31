<template>
  <section class="shop">
    <header>
      <div>
        <div class="heading">
          <h2>{{ title }}</h2>
          <span class="total">{{ rows.length }}{{ limit ? ' / ' + limit : '' }} 件</span>
          <ElTag v-if="source && rows.length" size="small" type="info" effect="plain">{{
            source
          }}</ElTag>
        </div>
        <div v-if="expiry" class="timing">
          <ArtSvgIcon icon="ri:time-line" />
          <span>下次轮换 {{ formatWorldTimestamp(expiry) }}</span>
          <span class="left">剩余 <WorldCountdown :expiry="expiry" /></span>
        </div>
      </div>
      <div class="actions">
        <slot />
        <ElButton :loading="loading" :disabled="busy || !!draft" @click="emit('reload')">
          <ArtSvgIcon v-if="!loading" icon="ri:refresh-line" class="mr-1" />刷新
        </ElButton>
      </div>
    </header>
    <ElSkeleton v-if="loading && !expiry" :rows="5" animated />
    <ElEmpty v-else-if="!rows.length" description="本周商品待确认" />
    <div v-else class="list" :class="{ stock: !limit }">
      <div class="row labels">
        <span>本周商品</span><span>每份数量</span> <span v-if="!limit">可兑份数</span
        ><span>每份所需材料</span>
      </div>
      <article v-for="item in rows" :key="item.key" class="row">
        <div class="name">
          <div class="icon">
            <WorldItemImage v-if="item.imageUrl" :src="item.imageUrl" />
            <ArtSvgIcon v-else icon="ri:box-3-line" />
          </div>
          <strong>{{ item.name }}</strong>
        </div>
        <span class="quantity"><small>每份</small>{{ amount(item.count) }}</span>
        <span v-if="!limit" class="quantity"
          ><small>可兑份数</small>{{ amount(item.multiplier) }}</span
        >
        <div class="costs">
          <small>每份所需材料</small>
          <div
            v-for="price in item.prices"
            :key="price.currencyKey"
            class="cost"
            :class="{ corrected: price.manualPrice }"
          >
            <WorldPrices :value="[price]" :backdrop="false" />
            <ElButton
              v-if="item.editablePrice"
              v-auth="'warframe:world:refresh'"
              link
              type="primary"
              size="small"
              :disabled="loading || busy || !expiry"
              :aria-label="'编辑' + item.name + '的' + price.displayText"
              @click="edit(item, price)"
              >修改</ElButton
            >
          </div>
          <span v-if="!item.prices.length" class="pending">材料待补</span>
        </div>
      </article>
    </div>
    <ElDialog
      v-model="visible"
      title="修改兑换数量"
      width="min(420px, 94vw)"
      append-to-body
      destroy-on-close
      :close-on-click-modal="false"
      :close-on-press-escape="!saving"
      :show-close="!saving"
    >
      <div v-if="draft" class="price-form">
        <strong>{{ draft.name }}</strong>
        <WorldPrices :value="[draft.price]" :backdrop="false" />
        <label
          >每份所需数量
          <ElInputNumber
            v-model="amountInput"
            :min="1"
            :max="2147483647"
            :precision="0"
            :disabled="saving"
            controls-position="right"
          />
        </label>
        <span>仅修改本周这件商品的该项材料，换周后自动失效。</span>
      </div>
      <template #footer>
        <div class="price-footer">
          <ElButton v-if="draft?.price.manualPrice" link :disabled="saving" @click="save(null)"
            >恢复原价</ElButton
          >
          <ElButton :disabled="saving" @click="visible = false">取消</ElButton>
          <ElButton
            type="primary"
            :loading="saving"
            :disabled="!amountInput"
            @click="save(amountInput)"
            >保存数量</ElButton
          >
        </div>
      </template>
    </ElDialog>
  </section>
</template>
<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import type { WeeklyVendorPrice } from '@/api/warframe-runtime'
  import WorldPrices from './world-prices.vue'
  import WorldItemImage from './world-item-image.vue'
  import WorldCountdown from './world-countdown.vue'
  import { formatWorldTimestamp } from './use-world-clock'

  type Price = Api.Warframe.WorldPriceVO & { manualPrice?: boolean }
  interface ShopRow {
    key: string
    name: string
    imageUrl?: string
    count: number | null
    multiplier?: number | null
    prices: Price[]
    editablePrice: boolean
  }
  const props = defineProps<{
    title: string
    expiry?: string
    source?: string
    limit?: number
    busy?: boolean
    loading: boolean
    rows: ShopRow[]
    savePrice: (price: WeeklyVendorPrice) => Promise<void>
  }>()
  const emit = defineEmits<{ reload: []; priceEditing: [editing: boolean] }>()
  const saving = ref(false)
  const draft = ref<{ expiry: string; offerKey: string; name: string; price: Price }>()
  const amountInput = ref<number>()
  const visible = computed({
    get: () => !!draft.value,
    set(open) {
      if (!open) draft.value = undefined
    }
  })
  watch(visible, (open) => emit('priceEditing', open))
  // 跨周时关闭旧表单，不能把上周的价格提交给新一轮商品。
  watch(
    () => props.expiry,
    () => {
      draft.value = undefined
    }
  )
  function edit(item: ShopRow, price: Price) {
    if (!props.expiry || saving.value) return
    draft.value = { expiry: props.expiry, offerKey: item.key, name: item.name, price }
    amountInput.value = price.amount
  }
  async function save(quantity?: number | null) {
    if (!draft.value || saving.value || quantity === undefined) return
    const { expiry, offerKey, price } = draft.value
    saving.value = true
    try {
      await props.savePrice({ expiry, offerKey, currencyKey: price.currencyKey, amount: quantity })
      draft.value = undefined
    } finally {
      saving.value = false
    }
  }
  const amount = (n?: number | null) => (n == null ? '待补' : n.toLocaleString('zh-CN'))
</script>
<style scoped>
  .shop {
    container-type: inline-size;
    color: var(--el-text-color-regular);
  }

  header,
  .heading,
  .timing,
  .actions,
  .name {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  header {
    flex-wrap: wrap;
    gap: 14px;
    justify-content: space-between;
    margin: 6px 0 20px;
  }

  .heading,
  .timing {
    flex-wrap: wrap;
  }

  h2 {
    margin: 0;
    font-size: 19px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  .total {
    padding: 3px 10px;
    font-size: 13px;
    font-weight: 500;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: 14px;
  }

  .timing {
    gap: 6px;
    margin-top: 7px;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .left {
    padding-left: 12px;
    margin-left: 5px;
    border-left: 1px solid var(--el-border-color);
  }

  .actions :deep(.el-button) {
    margin: 0;
  }

  .list {
    overflow: hidden;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
  }

  .row {
    display: grid;
    grid-template-columns: minmax(0, 1.5fr) minmax(90px, 0.65fr) minmax(0, 1.35fr);
    gap: 16px;
    align-items: center;
    min-height: 76px;
    padding: 12px 22px;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }

  .stock .row {
    grid-template-columns: minmax(0, 1.25fr) minmax(82px, 0.5fr) minmax(82px, 0.5fr) minmax(
        0,
        1.8fr
      );
  }

  .row + .row {
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .row:hover {
    background: var(--el-fill-color-extra-light);
  }

  .row.labels {
    min-height: 42px;
    font-size: 13px;
    color: var(--el-text-color-regular);
    background: var(--el-fill-color-light);
  }

  .labels span:first-child {
    text-align: left;
  }

  .name {
    gap: 14px;
    color: var(--el-text-color-primary);
    text-align: left;
    overflow-wrap: anywhere;
  }

  .icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 52px;
    height: 52px;
    font-size: 21px;
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-light);
    border-radius: 9px;
  }

  .icon .world-item-image {
    width: 44px;
    height: 44px;
  }

  .costs,
  .cost,
  .price-footer,
  .price-form label {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: center;
  }

  .cost {
    padding: 4px 9px;
    font-size: 13px;
    overflow-wrap: anywhere;
    background: var(--el-fill-color-light);
    border-radius: 7px;
  }

  .cost.corrected {
    background: var(--el-color-primary-light-9);
  }

  .price-form {
    display: grid;
    gap: 14px;
    line-height: 1.6;
  }

  .price-form strong {
    font-size: 16px;
    color: var(--el-text-color-primary);
  }

  .price-form label {
    justify-content: space-between;
  }

  .price-form > span {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .price-footer {
    justify-content: flex-end;
  }

  .price-footer .el-button + .el-button {
    margin: 0;
  }

  .price-footer .is-link {
    margin-right: auto;
  }

  .pending {
    color: var(--el-text-color-secondary);
  }

  small {
    display: none;
  }

  @container (max-width: 740px) {
    .list .row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px 18px;
      justify-content: flex-start;
      padding: 14px 12px;
    }

    .list .labels {
      display: none;
    }

    .name {
      flex: 1 1 60%;
      gap: 10px;
    }

    .stock .name {
      flex-basis: 100%;
    }

    .quantity,
    .costs {
      display: flex;
      gap: 8px;
      align-items: center;
      order: 2;
    }

    .costs {
      flex-basis: 100%;
      flex-wrap: wrap;
      justify-content: flex-start;
      text-align: left;
    }

    small {
      display: inline;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }

    .icon {
      width: 42px;
      height: 42px;
    }

    .icon .world-item-image {
      width: 36px;
      height: 36px;
    }
  }
</style>
