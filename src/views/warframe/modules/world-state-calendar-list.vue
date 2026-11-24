<template>
  <div class="world-calendar-list">
    <article
      v-for="(day, index) in entries"
      :key="`${day.season ?? 'season'}-${day.date ?? index}`"
      class="world-calendar-day"
    >
      <strong>{{ readable(day.date, '未知日期') }}</strong>
      <section v-if="records(day.challenges).length">
        <b>当日挑战</b>
        <div v-for="(challenge, challengeIndex) in records(day.challenges)" :key="challengeIndex">
          {{ readable(challenge.title ?? challenge.challenge, '挑战名称尚未收录') }}
          <p v-if="readable(challenge.description, '')" class="world-calendar-description">{{
            formatWorldData(challenge.description)
          }}</p>
        </div>
      </section>
      <section v-if="records(day.rewards).length">
        <b>可选奖励{{ records(day.rewards).length > 1 ? '（完成后选择一项）' : '' }}</b>
        <div class="world-calendar-rewards">
          <div
            v-for="(reward, rewardIndex) in records(day.rewards)"
            :key="rewardIndex"
            class="world-calendar-reward"
          >
            <WorldItemImage
              :src="reward.imageUrl"
              :layers="reward.imageLayers"
              class="world-calendar-image"
            />
            <div
              >{{ readable(reward.item, '奖励名称尚未收录') }}
              <p v-if="readable(reward.description, '')" class="world-calendar-description">{{
                formatWorldData(reward.description)
              }}</p>
            </div>
          </div>
        </div>
      </section>
    </article>
  </div>
</template>

<script setup lang="ts">
  import { formatWorldData } from './world-data-fields'
  import WorldItemImage from './world-item-image.vue'
  defineOptions({ name: 'WorldStateCalendarList' })
  defineProps<{ entries: Record<string, unknown>[] }>()
  const records = (value: unknown): Record<string, unknown>[] =>
    Array.isArray(value)
      ? value.filter(
          (row): row is Record<string, unknown> =>
            row !== null && typeof row === 'object' && !Array.isArray(row)
        )
      : []
  const readable = (value: unknown, fallback: string) =>
    typeof value === 'string' && value ? formatWorldData(value) : fallback
</script>

<style scoped>
  .world-calendar-list {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
    gap: 12px;
  }

  .world-calendar-day {
    padding: 16px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
  }

  .world-calendar-day section {
    margin-top: 12px;
  }

  .world-calendar-day b {
    display: block;
    margin-bottom: 7px;
  }

  .world-calendar-rewards {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .world-calendar-reward {
    display: inline-flex;
    flex: 1 1 145px;
    gap: 8px;
    align-items: center;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .world-calendar-image {
    flex: 0 0 38px;
    width: 38px;
    height: 38px;
  }

  .world-calendar-description {
    margin: 4px 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }
</style>
