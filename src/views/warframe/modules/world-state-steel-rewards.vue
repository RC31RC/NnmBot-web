<template>
  <div class="steel-reward-list">
    <div class="steel-reward-grid">
      <ArtRecordCard
        v-for="(entry, index) in entries"
        :key="String(entry.itemKey ?? entry.id ?? index)"
        class="steel-reward-card"
      >
        <header class="steel-reward-header">
          <WorldItemImage
            :src="entry.imageUrl"
            :layers="entry.imageLayers"
            class="steel-reward-image"
          />
          <div>
            <p v-if="text(entry.offeringStatus)" class="steel-reward-meta">
              {{ text(entry.offeringStatus) }}
            </p>
            <h3>{{ rewardName(entry) }}</h3>
            <p v-if="text(entry.node)" class="steel-reward-meta">{{ text(entry.node) }}</p>
          </div>
        </header>
        <div v-if="records(entry.prices).length" class="steel-prices">
          <span class="steel-reward-meta">兑换价格</span>
          <span
            v-for="(price, priceIndex) in records(entry.prices)"
            :key="String(price.itemKey ?? priceIndex)"
            class="steel-price"
          >
            <WorldItemImage :src="price.imageUrl" class="steel-currency-image" />
            {{ price.count }} {{ text(price.name) }}
          </span>
        </div>
        <p v-else-if="text(entry.price)" class="steel-reward-meta">
          兑换价格 {{ text(entry.price) }}
        </p>
        <p
          v-if="positive(entry.count) > 1 || positive(entry.purchaseLimit)"
          class="steel-reward-meta steel-quantity"
        >
          <span v-if="positive(entry.count) > 1">每次兑换 {{ entry.count }} 件</span>
          <span v-if="positive(entry.purchaseLimit)">每周限购 {{ entry.purchaseLimit }} 次</span>
        </p>
        <footer v-if="worldExpiry(entry)" class="steel-reward-footer">
          <span>结束 {{ formatWorldTimestamp(worldExpiry(entry)) }}</span>
          <span>剩余 <WorldCountdown :expiry="worldExpiry(entry)" :now-ms="nowMs" /></span>
        </footer>
      </ArtRecordCard>
    </div>
    <section v-if="rotation.length" class="steel-rotation">
      <h3>轮换顺序</h3>
      <ol>
        <li
          v-for="item in rotation"
          :key="String(item.rotationIndex)"
          :aria-current="item.rotationIndex === currentIndex ? 'true' : undefined"
        >
          <span>{{ item.rotationIndex }}.</span>
          <WorldItemImage
            :src="item.imageUrl"
            :layers="item.imageLayers"
            class="steel-rotation-image"
          />
          <div class="steel-rotation-content">
            <div class="steel-rotation-name">
              <strong>{{ rewardName(item) }}</strong>
              <ElTag v-if="item.rotationIndex === currentIndex" size="small" effect="light">
                本周
              </ElTag>
            </div>
            <div class="steel-rotation-prices">
              <span
                v-for="(price, index) in records(item.prices)"
                :key="String(price.itemKey ?? index)"
                class="steel-price steel-reward-meta"
              >
                <WorldItemImage :src="price.imageUrl" class="steel-currency-image" />
                {{ price.count }} {{ text(price.name) }}
              </span>
              <span v-if="positive(item.count) > 1" class="steel-reward-meta">
                每次兑换 {{ item.count }} 件
              </span>
            </div>
          </div>
        </li>
      </ol>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'
  import WorldCountdown from './world-countdown.vue'
  import WorldItemImage from './world-item-image.vue'
  import { formatWorldTimestamp, worldExpiry } from './use-world-clock'

  defineOptions({ name: 'WorldStateSteelRewards' })
  const props = defineProps<{ entries: Record<string, unknown>[]; nowMs: number }>()
  const records = (value: unknown) =>
    Array.isArray(value)
      ? value.filter(
          (entry): entry is Record<string, unknown> =>
            entry !== null && typeof entry === 'object' && !Array.isArray(entry)
        )
      : []
  const text = (value: unknown) => (typeof value === 'string' ? value : '')
  const rewardName = (entry: Record<string, unknown>) =>
    text(entry.reward) || text(entry.item) || '钢铁奖励'
  const positive = (value: unknown) => (typeof value === 'number' && value > 0 ? value : 0)
  const current = computed(() => props.entries.find((entry) => Array.isArray(entry.rotation)))
  const currentIndex = computed(() => current.value?.rotationIndex)
  const rotation = computed(() => records(current.value?.rotation))
</script>

<style scoped>
  .steel-reward-list,
  .steel-reward-grid,
  .steel-rotation ol {
    display: grid;
    gap: 12px;
  }

  .steel-reward-grid {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 286px), 1fr));
  }

  .steel-reward-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px;
  }

  .steel-reward-header,
  .steel-reward-footer,
  .steel-quantity,
  .steel-prices,
  .steel-price {
    display: flex;
    gap: 8px 12px;
    align-items: center;
  }

  .steel-reward-footer,
  .steel-quantity,
  .steel-prices {
    flex-wrap: wrap;
  }

  .steel-reward-header h3,
  .steel-rotation h3,
  .steel-reward-meta {
    margin: 0;
  }

  .steel-reward-meta,
  .steel-reward-footer {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .steel-reward-footer {
    margin-top: auto;
  }

  .steel-reward-image {
    flex: 0 0 48px;
    width: 48px;
    height: 48px;
  }

  .steel-currency-image {
    flex: 0 0 22px;
    width: 22px;
    height: 22px;
  }

  .steel-rotation ol {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 218px), 1fr));
    padding: 0;
    margin: 8px 0 0;
    list-style: none;
  }

  .steel-rotation li {
    display: flex;
    gap: 6px;
    align-items: center;
    padding: 6px 9px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
  }

  .steel-rotation-image {
    width: 36px;
    height: 36px;
  }

  .steel-rotation-content {
    display: grid;
    gap: 3px;
    min-width: 0;
  }

  .steel-rotation-prices,
  .steel-rotation-name {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    align-items: center;
    overflow-wrap: anywhere;
  }

  .steel-rotation li[aria-current='true'] {
    border-color: var(--el-color-primary-light-5);
  }
</style>
