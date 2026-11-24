<template>
  <ol class="world-invasion-list">
    <li
      v-for="(entry, index) in entries"
      :key="String(entry.id ?? index)"
      class="world-invasion-row"
    >
      <div class="world-invasion-heading">
        <ElImage
          v-if="image(entry)"
          :src="image(entry)"
          fit="contain"
          class="world-invasion-image"
        />
        <strong>{{ readable(entry.node, '未知节点') }}</strong>
        <span class="text-g-500">{{ readable(entry.systemName, '') }}</span>
        <ElButton link type="primary" class="world-invasion-detail" @click="selected = entry"
          >详情</ElButton
        >
      </div>
      <div class="world-invasion-opponents">
        <div class="world-invasion-side">
          <b
            >进攻方
            <small v-if="readable(entry.attackerFaction, '')" class="text-g-500">{{
              readable(entry.attackerFaction, '')
            }}</small></b
          >
          <small v-if="missions(entry.attackerMissions)" class="world-invasion-mission"
            >任务：{{ missions(entry.attackerMissions) }}</small
          >
          <span v-if="!records(entry.attackerRewards).length" class="text-g-500">奖励尚未收录</span>
          <span
            v-for="(reward, rewardIndex) in records(entry.attackerRewards)"
            :key="rewardIndex"
            class="world-invasion-reward"
          >
            <ElImage
              v-if="image(reward)"
              :src="image(reward)"
              fit="contain"
              class="world-invasion-image"
            />
            {{ readable(reward.item, '物品名称尚未收录') }} × {{ reward.count ?? 1 }}
          </span>
        </div>
        <span class="world-invasion-versus">VS</span>
        <div class="world-invasion-side world-invasion-side--defender">
          <b
            >防守方
            <small v-if="readable(entry.defenderFaction, '')" class="text-g-500">{{
              readable(entry.defenderFaction, '')
            }}</small></b
          >
          <small v-if="missions(entry.defenderMissions)" class="world-invasion-mission"
            >任务：{{ missions(entry.defenderMissions) }}</small
          >
          <span v-if="!records(entry.defenderRewards).length" class="text-g-500">奖励尚未收录</span>
          <span
            v-for="(reward, rewardIndex) in records(entry.defenderRewards)"
            :key="rewardIndex"
            class="world-invasion-reward"
          >
            <ElImage
              v-if="image(reward)"
              :src="image(reward)"
              fit="contain"
              class="world-invasion-image"
            />
            {{ readable(reward.item, '物品名称尚未收录') }} × {{ reward.count ?? 1 }}
          </span>
        </div>
      </div>
      <ElProgress
        v-if="typeof entry.completion === 'number'"
        :percentage="Math.max(0, Math.min(100, entry.completion))"
        :stroke-width="6"
      />
    </li>
  </ol>
  <ElDialog v-model="dialogOpen" title="入侵详情" width="min(960px, 94vw)" append-to-body>
    <ElScrollbar max-height="65vh"
      ><WorldDataValue v-if="selected" :value="selected" :now-ms="nowMs"
    /></ElScrollbar>
  </ElDialog>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import WorldDataValue from './world-data-value.vue'

  defineOptions({ name: 'WorldStateInvasionList' })
  defineProps<{ entries: Record<string, unknown>[]; nowMs: number }>()
  const selected = ref<Record<string, unknown>>()
  const dialogOpen = computed({
    get: () => selected.value !== undefined,
    set: (open: boolean) => {
      if (!open) selected.value = undefined
    }
  })
  const records = (value: unknown): Record<string, unknown>[] =>
    Array.isArray(value)
      ? value.filter(
          (row): row is Record<string, unknown> =>
            row !== null && typeof row === 'object' && !Array.isArray(row)
        )
      : []
  const readable = (value: unknown, fallback: string) =>
    typeof value === 'string' && value.length > 0 ? value : fallback
  const missions = (value: unknown) =>
    Array.isArray(value)
      ? value
          .filter((mission): mission is string => typeof mission === 'string' && mission.length > 0)
          .join('、')
      : ''
  const image = (row: Record<string, unknown>) =>
    typeof row.imageUrl === 'string' && /^https:\/\//.test(row.imageUrl) ? row.imageUrl : undefined
</script>

<style scoped>
  .world-invasion-list {
    display: grid;
    gap: 10px;
    padding: 0;
    margin: 4px 0 16px;
    list-style: none;
  }

  .world-invasion-row {
    padding: 14px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
  }

  .world-invasion-heading,
  .world-invasion-reward {
    display: flex;
    gap: 8px;
    align-items: center;
    min-width: 0;
  }

  .world-invasion-heading {
    margin-bottom: 10px;
  }

  .world-invasion-image {
    flex: 0 0 30px;
    width: 30px;
    height: 30px;
  }

  .world-invasion-detail {
    margin-left: auto;
  }

  .world-invasion-opponents {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 12px;
    align-items: center;
    margin-bottom: 10px;
  }

  .world-invasion-side {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .world-invasion-side--defender {
    align-items: flex-end;
    text-align: right;
  }

  .world-invasion-mission {
    line-height: 1.4;
    color: var(--el-text-color-secondary);
  }

  .world-invasion-versus {
    font-weight: 700;
    color: var(--el-color-danger);
  }

  @media (width <= 640px) {
    .world-invasion-opponents {
      gap: 6px;
    }

    .world-invasion-heading {
      flex-wrap: wrap;
    }
  }
</style>
