<template>
  <div class="bounty-regions">
    <section v-for="(region, index) in entries" :key="String(region.id ?? index)">
      <header class="bounty-region-header">
        <ElImage
          v-if="image(region.imageUrl)"
          :src="image(region.imageUrl)"
          fit="contain"
          class="bounty-region-image"
        />
        <div>
          <strong>{{ display(region.syndicate, title) }}</strong>
          <p v-if="worldExpiry(region)" class="bounty-hint">
            距离轮换 <WorldCountdown :expiry="worldExpiry(region)!" :now-ms="nowMs" />
          </p>
        </div>
      </header>
      <template v-if="supplemental">
        <p v-if="supplementNotice(region.supplementStatus)" class="bounty-hint">
          {{ supplementNotice(region.supplementStatus) }}
        </p>
        <article v-if="records(region.supplementalJobs).length" class="bounty-cycle">
          <h3>本轮任务阶段</h3>
          <ol class="bounty-tiers">
            <li
              v-for="(job, jobIndex) in records(region.supplementalJobs)"
              :key="`${String(job.tier ?? jobIndex)}-${String(job.node ?? jobIndex)}`"
            >
              <strong>
                第 {{ String(job.tier ?? jobIndex + 1) }} 档 ·
                {{ display(job.missionType, display(job.missionTypeKey, '任务类型未解析')) }}
              </strong>
              <p class="bounty-hint"
                >节点：{{ display(job.nodeName, display(job.node, '节点未解析')) }}</p
              >
              <p class="bounty-hint">
                条件：{{ display(job.challengeName, display(job.challenge, '条件未解析')) }}
              </p>
              <p v-if="readable(job.challengeDescription)" class="bounty-hint">
                {{ formatWorldData(job.challengeDescription) }}
              </p>
              <p v-if="readable(job.allyName)" class="bounty-hint">支援：{{ job.allyName }}</p>
              <div
                v-if="records(record(job.candidateRewardPool).rewards).length"
                class="bounty-stage"
              >
                <strong>按档位关联的候选奖励</strong>
                <p class="bounty-hint">{{ record(job.candidateRewardPool).name }}</p>
                <ul class="bounty-rewards">
                  <li
                    v-for="(reward, rewardIndex) in records(
                      record(job.candidateRewardPool).rewards
                    )"
                    :key="rewardIndex"
                  >
                    <WorldItemImage
                      :src="reward.imageUrl"
                      :layers="reward.imageLayers"
                      loading="lazy"
                      class="bounty-reward-image"
                    />
                    {{ display(reward.displayName, display(reward.itemKey, '')) }}
                    <span v-if="reward.count">× {{ reward.count }}</span>
                    <span v-if="typeof reward.probability === 'number'" class="bounty-hint">
                      · 概率 {{ percentage(reward.probability) }}
                    </span>
                  </li>
                </ul>
              </div>
            </li>
          </ol>
        </article>
        <p v-else class="bounty-hint">当前没有可安全合并的补充任务。</p>
        <section v-if="records(region.staticRewardPools).length" class="bounty-pool-section">
          <h3>地区静态候选奖池</h3>
          <div class="bounty-grid">
            <article
              v-for="(pool, poolIndex) in records(region.staticRewardPools)"
              :key="String(pool.poolId ?? poolIndex)"
              class="bounty-job"
            >
              <strong>{{
                display(pool.name, display(pool.poolId, `候选奖池 ${poolIndex + 1}`))
              }}</strong>
              <ul v-if="records(pool.rewards).length" class="bounty-rewards">
                <li v-for="(reward, rewardIndex) in records(pool.rewards)" :key="rewardIndex">
                  <WorldItemImage
                    :src="reward.imageUrl"
                    :layers="reward.imageLayers"
                    loading="lazy"
                    class="bounty-reward-image"
                  />
                  {{ display(reward.displayName, display(reward.itemKey, '')) }}
                  <span v-if="reward.count">× {{ reward.count }}</span>
                  <span v-if="typeof reward.probability === 'number'" class="bounty-hint">
                    · 概率 {{ percentage(reward.probability) }}
                  </span>
                </li>
              </ul>
              <p v-else class="bounty-hint">奖池奖励尚未收录。</p>
            </article>
          </div>
          <p class="bounty-hint">尚无完整的本轮任务与奖池档位对应，候选奖励暂按地区展示。</p>
        </section>
      </template>
      <template v-else>
        <div v-if="records(region.jobs).length" class="bounty-job-list">
          <article
            v-for="(job, jobIndex) in records(region.jobs)"
            :key="jobIndex"
            class="bounty-job"
          >
            <h3>{{ display(job.type, `赏金任务 ${jobIndex + 1}`) }}</h3>
            <p v-if="readable(job.description)" class="bounty-hint">{{
              formatWorldData(job.description)
            }}</p>
            <p class="bounty-hint">
              <span v-if="job.minEnemyLevel != null">
                敌人等级 {{ job.minEnemyLevel }}–{{ job.maxEnemyLevel }}
              </span>
              <span v-if="!job.isVault && records(job.stages).length" class="bounty-stage-count">
                {{ records(job.stages).length }} 阶段
              </span>
              <span v-if="job.endless" class="bounty-stage-count">无尽赏金</span>
            </p>
            <section v-if="stageGroupsByJob.get(job)?.length" class="bounty-stage">
              <strong>{{ job.isVault ? '隔离库阶段' : '阶段候选目标' }}</strong>
              <small
                v-if="records(job.staticMissionStages).length"
                class="bounty-hint bounty-stage-order"
              >
                按赏金配置顺序
              </small>
              <dl class="bounty-stage-groups">
                <div v-for="group in stageGroupsByJob.get(job)" :key="group.index">
                  <dt>阶段 {{ group.index }}</dt>
                  <dd>{{ group.targets.join('、') }}</dd>
                </div>
              </dl>
            </section>
            <section class="bounty-stage">
              <strong>{{ job.isVault ? '本轮完成奖励' : '本轮奖励池' }}</strong>
              <ElTag
                v-if="readable(job.rewardRotation)"
                size="small"
                effect="plain"
                class="bounty-rotation"
              >
                轮换 {{ job.rewardRotation }}
              </ElTag>
              <ul v-if="records(job.rewards).length" class="bounty-rewards bounty-pool-rewards">
                <li v-for="reward in poolRewards(job.rewards)" :key="reward.key">
                  <WorldItemImage
                    :src="reward.imageUrl"
                    :layers="reward.imageLayers"
                    loading="lazy"
                    class="bounty-reward-image"
                  />
                  <div>
                    <span>{{ reward.label }}</span>
                    <span v-if="reward.count != null" class="bounty-reward-count">
                      × {{ reward.count }}
                    </span>
                    <small v-if="reward.rate" :title="reward.rateDetails" class="bounty-hint">
                      {{ reward.rate }}
                    </small>
                  </div>
                </li>
              </ul>
              <p v-else-if="!job.rewardNotice" class="bounty-hint">本轮奖池内容尚未收录。</p>
              <p v-if="readable(job.rewardNotice)" class="bounty-hint">{{ job.rewardNotice }}</p>
            </section>
          </article>
        </div>
        <p v-else class="bounty-hint">官方快照没有下发本轮赏金任务明细。</p>
        <p v-if="records(region.staticRewardPools).length" class="bounty-hint">
          另有
          {{ records(region.staticRewardPools).length }}
          组官方静态候选奖池；未确定属于本轮哪项任务，不与任务奖励混用。
        </p>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import WorldItemImage from './world-item-image.vue'
  import WorldCountdown from './world-countdown.vue'
  import { formatWorldData } from './world-data-fields'
  import { WorldStateBountySupplementStatus } from './world-data-fields'
  import { worldExpiry } from './use-world-clock'

  defineOptions({ name: 'WorldStateBountyList' })
  const props = defineProps<{
    entries: Record<string, unknown>[]
    nowMs: number
    title: string
    supplemental?: boolean
  }>()

  const records = (value: unknown): Record<string, unknown>[] =>
    Array.isArray(value)
      ? value.filter(
          (entry): entry is Record<string, unknown> =>
            entry !== null && typeof entry === 'object' && !Array.isArray(entry)
        )
      : []
  const record = (value: unknown): Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {}
  const readable = (value: unknown): value is string =>
    typeof value === 'string' && value.length > 0
  const display = (value: unknown, fallback: string) => (readable(value) ? value : fallback)
  const rewardLabel = (reward: Record<string, unknown>) =>
    display(reward.displayName, display(reward.itemKey, display(reward.item, '')))
  const image = (value: unknown) =>
    typeof value === 'string' && /^https:\/\//.test(value) ? value : undefined
  const percentage = (value: unknown) =>
    typeof value === 'number' ? `${(value * 100).toFixed(1)}%` : '-'
  const supplementNotice = (status: unknown) => {
    switch (status) {
      case WorldStateBountySupplementStatus.ExpiryMatchesOfficial:
        return '补充任务的轮次已与官方到期时间核对一致。'
      case WorldStateBountySupplementStatus.ExpiryMismatchNotMerged:
        return '补充源与官方到期时间不一致；为避免混入旧轮次，本轮任务未合并。'
      case WorldStateBountySupplementStatus.NoSupplementalJobs:
        return '补充源没有返回本轮任务。'
      case WorldStateBountySupplementStatus.Unavailable:
      case WorldStateBountySupplementStatus.InvalidResponse:
        return '补充任务源暂不可用，当前只保留官方静态资料。'
      case WorldStateBountySupplementStatus.Disabled:
        return '补充任务源已关闭。'
      default:
        return ''
    }
  }
  const stageGroups = (job: Record<string, unknown>) => {
    const configured = records(job.staticMissionStages)
    const stages = configured.length ? configured : records(job.stages)
    return stages.flatMap((stage) => {
      const index = stage.stage
      if (typeof index !== 'number') return []
      const targets = job.isVault
        ? [stage.stageLabel].filter(readable)
        : records(stage.missions)
            .map((mission) => display(mission.mission, display(mission.missionKey, '')))
            .filter(readable)
      if (!targets.length) return []
      return [
        {
          index,
          targets: [...new Set(targets)]
        }
      ]
    })
  }
  const stageGroupsByJob = computed(
    () =>
      new Map(
        props.entries.flatMap((region) =>
          records(region.jobs).map((job) => [job, stageGroups(job)] as const)
        )
      )
  )

  const poolRewards = (value: unknown) => {
    const entries = new Map<
      string,
      {
        key: string
        label: string
        imageUrl?: string
        imageLayers?: unknown
        count?: number
        rates: Set<number>
      }
    >()
    for (const reward of records(value)) {
      const label = rewardLabel(reward)
      if (!label) continue
      const count = typeof reward.count === 'number' ? reward.count : undefined
      const key = JSON.stringify([reward.itemKey ?? label, count])
      const entry = entries.get(key) ?? { key, label, count, rates: new Set<number>() }
      entry.imageUrl ??= image(reward.imageUrl)
      entry.imageLayers ??= reward.imageLayers
      if (typeof reward.probability === 'number') entry.rates.add(reward.probability)
      entries.set(key, entry)
    }
    return [...entries.values()].map(({ rates, ...reward }) => {
      const sorted = [...rates].sort((left, right) => left - right).map(percentage)
      const first = sorted[0]
      return {
        ...reward,
        rate: sorted.length > 1 ? `分组掉率 ${first}–${sorted.at(-1)}` : first,
        rateDetails: sorted.join('、')
      }
    })
  }
</script>

<style scoped>
  .bounty-regions {
    display: grid;
    gap: 18px;
  }

  .bounty-region-header {
    display: flex;
    gap: 14px;
    align-items: center;
    margin-bottom: 14px;
  }

  .bounty-region-image {
    flex-shrink: 0;
    width: 54px;
    height: 54px;
  }

  .bounty-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
    gap: 14px;
  }

  .bounty-job-list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }

  .bounty-job {
    padding: 16px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
  }

  .bounty-job h3 {
    margin: 0 0 10px;
    font-size: 16px;
  }

  .bounty-cycle {
    padding: 12px 14px;
    margin-bottom: 18px;
    border: 1px solid var(--el-border-color-light);
    border-radius: 6px;
  }

  .bounty-cycle > h3 {
    margin: 0 0 10px;
  }

  .bounty-tiers {
    display: grid;
    gap: 10px;
    padding-left: 24px;
    margin: 0;
  }

  .bounty-tiers li + li {
    padding-top: 10px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .bounty-tiers p {
    margin: 5px 0 0;
  }

  .bounty-pool-section {
    margin-top: 18px;
  }

  .bounty-pool-section > h3 {
    margin: 0 0 10px;
    font-size: 15px;
  }

  .bounty-hint {
    margin: 5px 0;
    color: var(--el-text-color-secondary);
    overflow-wrap: anywhere;
  }

  .bounty-stage {
    padding-top: 10px;
    margin-top: 14px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .bounty-stage-groups {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
    gap: 6px 16px;
    margin: 6px 0 0;
  }

  .bounty-stage-order {
    margin-inline-start: 8px;
  }

  .bounty-stage-groups dt {
    font-weight: 500;
  }

  .bounty-stage-groups dd {
    margin: 2px 0 0;
    color: var(--el-text-color-secondary);
    overflow-wrap: anywhere;
  }

  .bounty-rewards {
    padding-left: 1.3rem;
    margin: 6px 0 0;
  }

  .bounty-stage-count,
  .bounty-rotation,
  .bounty-reward-count {
    margin-inline-start: 8px;
  }

  .bounty-pool-rewards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 188px), 1fr));
    gap: 8px;
    padding: 0;
    list-style: none;
  }

  .bounty-pool-rewards li {
    min-width: 0;
    padding: 7px 9px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
  }

  .bounty-pool-rewards small {
    display: block;
    margin: 2px 0 0;
  }

  .bounty-reward-image {
    flex: 0 0 25px;
    width: 25px;
    height: 25px;
  }

  .bounty-rewards li {
    display: flex;
    gap: 5px;
    align-items: center;
    margin: 3px 0;
    overflow-wrap: anywhere;
  }
</style>
