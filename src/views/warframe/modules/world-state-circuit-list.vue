<template>
  <div class="circuit-rewards">
    <p>{{ circuitDescriptions[track] }}</p>
    <section v-for="period in periods" :key="period.title" class="circuit-reward-period">
      <header>
        <h3>{{ period.title }}</h3>
        <span v-if="period.date">{{ period.date }}</span>
      </header>
      <p v-if="!period.rewards.length" class="circuit-reward-empty">{{ period.empty }}</p>
      <ul v-else class="circuit-reward-grid">
        <li v-for="(reward, index) in period.rewards" :key="index" class="circuit-reward-item">
          <WorldItemImage
            :src="reward.imageUrl"
            :layers="reward.imageLayers"
            class="circuit-reward-image"
            loading="lazy"
          />
          <span>{{ reward.item }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import type { CircuitTrack } from '@/api/warframe-community'
  import WorldItemImage from './world-item-image.vue'
  import { circuitDescriptions } from './world-circuit-labels'

  const props = defineProps<{ track: CircuitTrack; entries: Record<string, unknown>[] }>()
  const periods = computed(() => {
    const current = props.entries.filter((reward) => reward.next !== true)
    const next = props.entries.filter((reward) => reward.next === true)
    return [
      {
        title: '本周可选',
        rewards: current,
        date: current[0]?.expiry ? `截止 ${current[0].expiry}` : '',
        empty: '本周奖励暂不可用'
      },
      {
        title: next[0]?.estimated === true ? '下周预计' : '下周可选',
        rewards: next,
        date: next[0]?.activation ? `开始 ${next[0].activation}` : '',
        empty: '下周奖励暂未确认'
      }
    ]
  })
</script>

<style scoped>
  .circuit-rewards {
    display: grid;
    gap: 12px;
  }

  .circuit-rewards p {
    margin: 0;
    color: var(--el-text-color-secondary);
  }

  .circuit-reward-period {
    padding: 14px;
    background: var(--el-fill-color-light);
    border-radius: 12px;
  }

  .circuit-reward-period header {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: baseline;
    margin-bottom: 10px;
  }

  .circuit-reward-period h3 {
    margin: 0;
    font-size: 17px;
  }

  .circuit-reward-period header span {
    color: var(--el-text-color-secondary);
  }

  .circuit-reward-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
    gap: 8px;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .circuit-reward-item {
    display: flex;
    gap: 8px;
    align-items: center;
    min-width: 0;
    padding: 6px 8px;
    font-weight: 600;
    overflow-wrap: anywhere;
    background: var(--el-bg-color);
    border-radius: 8px;
  }

  .circuit-reward-image {
    width: 48px;
    height: 48px;
  }
</style>
