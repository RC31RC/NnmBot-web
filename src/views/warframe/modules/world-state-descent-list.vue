<template>
  <section v-for="(week, weekIndex) in entries" :key="String(week.seed ?? weekIndex)">
    <div class="descent-week-heading">
      <strong>本周沉沦之地</strong>
      <span v-if="worldExpiry(week)">剩余 <WorldCountdown :expiry="worldExpiry(week)!" /></span>
    </div>
    <p class="descent-reward">
      {{ readable(week.rewardStatus, '本周实际奖励未下发') }}
      <a
        v-if="officialSource(week.rewardSource)"
        :href="officialSource(week.rewardSource)!"
        target="_blank"
        rel="noopener noreferrer"
        >查看楼层奖池来源</a
      >
    </p>
    <div class="descent-challenges">
      <article
        v-for="(entry, index) in records(week.challenges)"
        :key="index"
        class="descent-challenge"
      >
        <ElTag size="small" effect="plain">第 {{ entry.index ?? index + 1 }} 层</ElTag>
        <div class="descent-challenge-content">
          <strong>{{ readable(entry.challenge, '挑战名称尚未收录') }}</strong>
          <p v-if="readable(entry.challengeDescription, '')">{{
            formatWorldData(entry.challengeDescription)
          }}</p>
          <p>{{ readableMode(entry.type) }}</p>
          <p v-if="readable(entry.typeDescription, '')">{{
            formatWorldData(entry.typeDescription)
          }}</p>
          <div class="descent-rewards-scroll">
            <div
              v-for="difficulty in rewardDifficulties(entry)"
              :key="difficulty.name"
              class="descent-floor-rewards"
            >
              <strong
                >{{ difficulty.name }} · {{ difficulty.label }}（{{
                  difficulty.guaranteed ? '固定' : '候选'
                }}）</strong
              >
              <div class="descent-reward-options">
                <button
                  v-for="option in difficulty.options"
                  :key="option.key ?? option.name"
                  type="button"
                  class="descent-reward-option"
                  :class="{
                    'descent-reward-option--selected': selected(
                      week,
                      entry,
                      difficulty.code,
                      option
                    )
                  }"
                  :aria-pressed="selected(week, entry, difficulty.code, option)"
                  :disabled="
                    difficulty.guaranteed ||
                    !week.weekKey ||
                    !option.key ||
                    !hasAuth('warframe:world:refresh') ||
                    pending.has(selectionKey(week, entry, difficulty.code))
                  "
                  @click="choose(week, entry, difficulty.code, option)"
                >
                  <img v-if="option.imageUrl" :src="option.imageUrl" alt="" loading="lazy" />
                  <ElTag size="small" effect="plain"
                    >{{ option.reported ? '社区上报 · ' : '' }}{{ option.name
                    }}<template v-if="option.count && option.count !== 1">
                      ×{{ option.count }}</template
                    ><template v-if="option.chancePercent !== null">
                      · {{ option.chancePercent }}%</template
                    ></ElTag
                  >
                  <span v-if="selected(week, entry, difficulty.code, option)" aria-label="已确认"
                    >✓</span
                  >
                </button>
              </div>
              <p v-if="difficulty.note" class="descent-hint">{{ difficulty.note }}</p>
            </div>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
  import { reactive, watch } from 'vue'
  import { confirmDescendiaReward, type DescendiaRewardSelection } from '@/api/warframe-runtime'
  import { useAuth } from '@/hooks/core/useAuth'
  import WorldCountdown from './world-countdown.vue'
  import { formatWorldData } from './world-data-fields'
  import { worldExpiry } from './use-world-clock'

  defineOptions({ name: 'WorldStateDescentList' })
  const props = defineProps<{ entries: Record<string, unknown>[] }>()
  const { hasAuth } = useAuth()
  type Difficulty = DescendiaRewardSelection['difficulty']
  const pending = reactive(new Set<string>())
  const confirmations = reactive(new Map<string, string | null>())
  watch(
    () => props.entries,
    () => confirmations.clear()
  )
  const selectionKey = (
    week: Record<string, unknown>,
    floor: Record<string, unknown>,
    difficulty: Difficulty
  ) => `${week.weekKey}/${floor.index}/${difficulty}`
  const selected = (
    week: Record<string, unknown>,
    floor: Record<string, unknown>,
    difficulty: Difficulty,
    option: { key?: string; confirmed: boolean }
  ) => {
    const override = confirmations.get(selectionKey(week, floor, difficulty))
    return override === undefined ? option.confirmed : override === option.key
  }
  const choose = async (
    week: Record<string, unknown>,
    floor: Record<string, unknown>,
    difficulty: Difficulty,
    option: { key?: string; confirmed: boolean }
  ) => {
    if (typeof week.weekKey !== 'string' || typeof floor.index !== 'number' || !option.key) return
    const key = selectionKey(week, floor, difficulty)
    const optionKey = selected(week, floor, difficulty, option) ? null : option.key
    pending.add(key)
    try {
      await confirmDescendiaReward({
        week: week.weekKey,
        floor: floor.index,
        difficulty,
        optionKey
      })
      confirmations.set(key, optionKey)
    } catch {
      // API 拒绝跨周或不可用选项时保留现有标记。
    } finally {
      pending.delete(key)
    }
  }
  const records = (value: unknown): Record<string, unknown>[] =>
    Array.isArray(value)
      ? value.filter(
          (row): row is Record<string, unknown> =>
            row !== null && typeof row === 'object' && !Array.isArray(row)
        )
      : []
  const readable = (value: unknown, fallback: string) =>
    typeof value === 'string' && value ? formatWorldData(value) : fallback
  const readableMode = (value: unknown) => readable(value, '未知模式')
  const officialSource = (value: unknown) =>
    typeof value === 'string' && value.startsWith('https://www.warframe.com/') ? value : null
  const rewardDifficulties = (entry: Record<string, unknown>) =>
    (['normalReward', 'steelPathReward'] as const).flatMap((key) => {
      const reward = entry[key]
      if (!reward || typeof reward !== 'object' || Array.isArray(reward)) return []
      const group = reward as Record<string, unknown>
      return [
        {
          name: key === 'normalReward' ? '普通' : '钢铁',
          code: (key === 'normalReward' ? 'normal' : 'steelPath') as Difficulty,
          guaranteed: group.guaranteed === true,
          label: typeof group.label === 'string' ? group.label : '奖励',
          options: Array.isArray(group.options)
            ? group.options.flatMap((x: unknown) => {
                if (x && typeof x === 'object' && !Array.isArray(x)) {
                  const row = x as Record<string, unknown>
                  return typeof row.name === 'string'
                    ? [
                        {
                          name: row.name,
                          key: typeof row.optionKey === 'string' ? row.optionKey : undefined,
                          confirmed: row.confirmed === true,
                          reported: row.reported === true,
                          imageUrl: typeof row.imageUrl === 'string' ? row.imageUrl : '',
                          count: typeof row.count === 'number' ? row.count : null,
                          chancePercent:
                            typeof row.chancePercent === 'number' ? row.chancePercent : null
                        }
                      ]
                    : []
                }
                return []
              })
            : [],
          note: typeof group.note === 'string' ? group.note : ''
        }
      ]
    })
</script>

<style scoped>
  .descent-week-heading {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .descent-reward {
    margin: 10px 0 18px;
    color: var(--el-text-color-secondary);
  }

  .descent-reward a {
    margin-left: 12px;
  }

  .descent-floor-rewards {
    margin-top: 12px;
  }

  .descent-floor-rewards > strong {
    font-size: 13px;
  }

  .descent-reward-options {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 6px;
  }

  .descent-reward-option {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    max-width: 100%;
    padding: 2px 4px;
    text-align: left;
    border: 1px solid transparent;
    border-radius: 5px;
  }

  .descent-reward-option:enabled:hover {
    border-color: var(--el-color-primary);
  }

  .descent-reward-option--selected {
    color: var(--el-color-success);
    border-color: var(--el-color-success);
  }

  .descent-reward-option img {
    width: 25px;
    height: 25px;
    object-fit: contain;
  }

  .descent-reward-options :deep(.el-tag) {
    height: auto;
    min-height: 22px;
    white-space: normal;
  }

  .descent-challenges {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
    gap: 12px;
  }

  .descent-challenge {
    display: flex;
    gap: 10px;
    min-width: 0;
    height: 260px;
    padding: 16px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
  }

  .descent-challenge-content {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .descent-rewards-scroll {
    min-height: 0;
    overflow: auto;
    scrollbar-gutter: stable;
  }

  .descent-challenge-content p {
    margin: 6px 0 0;
  }

  .descent-hint {
    color: var(--el-color-warning);
  }
</style>
