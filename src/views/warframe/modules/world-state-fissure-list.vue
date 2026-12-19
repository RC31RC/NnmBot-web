<template>
  <ol class="world-fissure-list">
    <li
      v-for="(entry, index) in entries"
      :key="String(entry.id ?? index)"
      class="world-fissure-row"
      :class="{
        'world-fissure-row--without-image': !image(entry),
        'world-fissure-row--without-tier': !text(entry.tier)
      }"
    >
      <ElImage v-if="image(entry)" :src="image(entry)" fit="contain" class="world-fissure-image" />
      <ElTag v-if="text(entry.tier)" effect="plain" class="world-fissure-tier">
        {{ text(entry.tier) }}
      </ElTag>
      <div class="world-fissure-content">
        <strong>{{ text(entry.node) || '未知节点' }}</strong>
        <span class="world-fissure-meta">
          {{ text(entry.missionType) || text(entry.baseMissionType) || '任务待补充' }}
        </span>
        <span v-if="text(entry.systemName)" class="world-fissure-meta text-g-500">
          {{ text(entry.systemName) }}
        </span>
        <span
          v-if="text(entry.faction) || text(entry.baseFaction)"
          class="world-fissure-meta text-g-500"
        >
          {{ text(entry.faction) || text(entry.baseFaction) }}
        </span>
        <span v-if="text(entry.nodeLevel)" class="world-fissure-meta text-g-500">
          节点基础等级 {{ entry.nodeLevel }}
        </span>
        <p v-if="description(entry)" class="world-fissure-description">{{ description(entry) }}</p>
      </div>
      <div class="world-fissure-actions">
        <WorldCountdown v-if="worldExpiry(entry)" :expiry="worldExpiry(entry)" />
        <ElButton link type="primary" @click="selected = entry">详情</ElButton>
      </div>
    </li>
  </ol>
  <ElDialog v-model="dialogOpen" title="裂隙详情" width="min(960px, 94vw)" append-to-body>
    <ElScrollbar max-height="65vh">
      <WorldDataValue v-if="selected" :value="selected" />
    </ElScrollbar>
  </ElDialog>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import WorldCountdown from './world-countdown.vue'
  import WorldDataValue from './world-data-value.vue'
  import { formatWorldData } from './world-data-fields'
  import { worldExpiry } from './use-world-clock'

  defineOptions({ name: 'WorldStateFissureList' })
  defineProps<{ entries: Record<string, unknown>[] }>()
  const selected = ref<Record<string, unknown>>()
  const dialogOpen = computed({
    get: () => selected.value !== undefined,
    set: (open: boolean) => {
      if (!open) selected.value = undefined
    }
  })
  const text = (value: unknown) =>
    typeof value === 'string' && value ? formatWorldData(value) : ''
  const image = (entry: Record<string, unknown>) =>
    typeof entry.imageUrl === 'string' && /^https:\/\//.test(entry.imageUrl)
      ? entry.imageUrl
      : undefined
  const description = (entry: Record<string, unknown>) =>
    text(entry.description) || text(entry.missionTypeDescription) || text(entry.modifierDescription)
</script>

<style scoped>
  .world-fissure-list {
    display: grid;
    gap: 10px;
    padding: 0;
    margin: 4px 0 16px;
    list-style: none;
  }

  .world-fissure-row {
    display: grid;
    grid-template-columns: 38px auto minmax(0, 1fr) auto;
    gap: 10px;
    align-items: center;
    padding: 10px 14px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
  }

  .world-fissure-image {
    flex: 0 0 38px;
    width: 38px;
    height: 38px;
  }

  .world-fissure-tier {
    flex-shrink: 0;
  }

  .world-fissure-row--without-image {
    grid-template-columns: auto minmax(0, 1fr) auto;
  }

  .world-fissure-row--without-tier {
    grid-template-columns: 38px minmax(0, 1fr) auto;
  }

  .world-fissure-row--without-image.world-fissure-row--without-tier {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .world-fissure-content {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    align-items: center;
    justify-content: space-between;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .world-fissure-content strong {
    min-width: 0;
  }

  .world-fissure-description {
    flex-basis: 100%;
    width: 100%;
    margin: 0;
    color: var(--el-text-color-secondary);
  }

  .world-fissure-actions {
    display: flex;
    flex-shrink: 0;
    gap: 8px;
    align-items: center;
  }

  @media (width <= 820px) {
    .world-fissure-row {
      grid-template-columns: 38px auto minmax(0, 1fr);
      gap: 8px;
    }

    .world-fissure-row--without-image {
      grid-template-columns: auto minmax(0, 1fr);
    }

    .world-fissure-row--without-tier {
      grid-template-columns: 38px minmax(0, 1fr);
    }

    .world-fissure-row--without-image.world-fissure-row--without-tier {
      grid-template-columns: minmax(0, 1fr);
    }

    .world-fissure-actions {
      grid-column: 1 / -1;
      justify-content: flex-end;
    }
  }
</style>
