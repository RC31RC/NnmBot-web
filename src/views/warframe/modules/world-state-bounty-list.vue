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
          <p v-if="isFornax(region) && typeof region.seed === 'number'" class="bounty-hint">
            官方轮次种子 {{ region.seed }}
          </p>
          <p v-if="worldExpiry(region)" class="bounty-hint">
            距离轮换 <WorldCountdown :expiry="worldExpiry(region)!" />
          </p>
        </div>
      </header>
      <template v-if="supplemental">
        <article v-if="records(region.siteBounties).length" class="bounty-cycle">
          <p v-if="supplementNotice(region.supplementStatus)" class="bounty-hint">
            {{ supplementNotice(region.supplementStatus) }}
          </p>
          <section v-for="site in records(region.siteBounties)" :key="String(site.key)">
            <h3>{{ site.name }}</h3>
            <ol class="bounty-site-jobs">
              <li v-for="job in records(site.jobs)" :key="String(job.tier)">
                <div class="bounty-site-task">
                  <strong>{{ job.tier }} · {{ job.missionType }}</strong>
                  <span>{{ job.challengeDescription }}</span>
                </div>
                <span v-if="difficulty(job.normal)">普通 {{ difficulty(job.normal) }}</span>
                <span v-if="difficulty(job.steelPath)">钢铁 {{ difficulty(job.steelPath) }}</span>
                <small v-if="readable(job.node)" class="bounty-hint">{{ job.node }}</small>
              </li>
            </ol>
          </section>
          <small class="bounty-hint">任务来源 · worldstate.wf.wiki</small>
        </article>
        <p v-else-if="supplementNotice(region.supplementStatus)" class="bounty-hint">
          {{ supplementNotice(region.supplementStatus) }}
        </p>
        <article v-if="records(region.supplementalJobs).length" class="bounty-cycle">
          <h3>本轮任务阶段</h3>
          <ol class="bounty-tiers">
            <li
              v-for="(job, jobIndex) in records(region.supplementalJobs)"
              :key="`${String(job.tier ?? jobIndex)}-${String(job.node ?? jobIndex)}`"
            >
              <div class="bounty-tier-heading">
                <strong>
                  第 {{ String(job.tier ?? jobIndex + 1) }} 档 ·
                  {{ display(job.missionType, display(job.missionTypeKey, '任务类型未解析')) }}
                </strong>
                <div
                  v-if="difficulty(job.normal) || difficulty(job.steelPath)"
                  class="bounty-tier-difficulties"
                >
                  <span v-if="difficulty(job.normal)">普通 {{ difficulty(job.normal) }}</span>
                  <span v-if="difficulty(job.steelPath)">钢铁 {{ difficulty(job.steelPath) }}</span>
                </div>
              </div>
              <p class="bounty-hint"
                >节点：{{ display(job.nodeName, display(job.node, '节点未解析')) }}</p
              >
              <p class="bounty-hint">
                条件：{{ display(job.challengeName, display(job.challenge, '条件未解析')) }}
              </p>
              <p v-if="readable(job.challengeDescription)" class="bounty-hint">
                {{ formatWorldData(job.challengeDescription) }}
              </p>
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
                    {{ rewardLabel(reward) }}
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
        <p
          v-else-if="
            !records(region.siteBounties).length &&
            !records(region.jobs).length &&
            !supplementNotice(region.supplementStatus)
          "
          class="bounty-hint"
        >
          当前没有可安全合并的补充任务。
        </p>
      </template>
      <template v-if="!supplemental || records(region.jobs).length">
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
              <span v-if="enemyLevels(job.minEnemyLevel, job.maxEnemyLevel)">
                敌人{{ enemyLevels(job.minEnemyLevel, job.maxEnemyLevel) }}
              </span>
              <span v-if="!job.isVault && records(job.stages).length" class="bounty-stage-count">
                {{ records(job.stages).length }} 阶段
              </span>
              <span v-if="job.endless" class="bounty-stage-count">无尽赏金</span>
              <ElTag
                v-if="readable(job.rewardRotation)"
                size="small"
                effect="plain"
                class="bounty-rotation"
              >
                轮换 {{ job.rewardRotation }}
              </ElTag>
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
              <strong v-if="job.isVault">完成奖励</strong>
              <ul v-if="rewardsByJob.get(job)?.length" class="bounty-rewards bounty-pool-rewards">
                <li v-for="reward in rewardsByJob.get(job)" :key="reward.key">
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
              <p v-else-if="!job.rewardNotice" class="bounty-hint">
                {{ job.rotationOnly ? '本轮仅有固定奖励' : '本轮掉落资料尚未收录。' }}
              </p>
              <p v-if="readable(job.rewardNotice)" class="bounty-hint">{{ job.rewardNotice }}</p>
            </section>
          </article>
        </div>
        <p v-else class="bounty-hint">官方快照没有下发本轮赏金任务明细。</p>
        <div v-if="records(region.campBounties).length" class="bounty-grid bounty-camps">
          <article
            v-for="camp in records(region.campBounties)"
            :key="String(camp.label)"
            class="bounty-job"
          >
            <h3>{{ camp.label }}</h3>
            <p>{{ (Array.isArray(camp.missions) ? camp.missions : []).join('、') }}</p>
          </article>
        </div>
        <p v-if="!supplemental && records(region.staticRewardPools).length" class="bounty-hint">
          另有
          {{ records(region.staticRewardPools).length }}
          组候选掉落尚未匹配到本轮任务。
        </p>
      </template>
      <section
        v-if="supplemental && !isFornax(region) && records(region.staticRewardPools).length"
        class="bounty-pool-section"
      >
        <h3>候选掉落</h3>
        <div class="bounty-grid">
          <details
            v-for="(pool, poolIndex) in records(region.staticRewardPools)"
            :key="String(pool.poolId ?? poolIndex)"
            class="bounty-job"
            :open="
              region.supplementStatus !== WorldStateBountySupplementStatus.OfficialRotationOnly
            "
          >
            <summary>
              {{ display(pool.name, display(pool.poolId, `候选掉落 ${poolIndex + 1}`)) }}
              <small v-if="difficulty(pool)" class="bounty-hint">{{ difficulty(pool) }}</small>
            </summary>
            <ul v-if="records(pool.rewards).length" class="bounty-rewards">
              <li v-for="(reward, rewardIndex) in records(pool.rewards)" :key="rewardIndex">
                <WorldItemImage
                  :src="reward.imageUrl"
                  :layers="reward.imageLayers"
                  loading="lazy"
                  class="bounty-reward-image"
                />
                {{ rewardLabel(reward) }}
                <span v-if="reward.count">× {{ reward.count }}</span>
                <span v-if="typeof reward.probability === 'number'" class="bounty-hint">
                  · 概率 {{ percentage(reward.probability) }}
                </span>
              </li>
            </ul>
            <p v-else class="bounty-hint">掉落资料尚未收录。</p>
          </details>
        </div>
        <p class="bounty-hint">本轮任务档位尚未匹配完整，候选掉落暂按地区展示。</p>
      </section>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import WorldItemImage from './world-item-image.vue'
  import WorldCountdown from './world-countdown.vue'
  import { formatWorldData, WorldStateBountySupplementStatus } from './world-data-fields'
  import { worldExpiry } from './use-world-clock'

  defineOptions({ name: 'WorldStateBountyList' })
  const props = defineProps<{
    entries: Record<string, unknown>[]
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
  const enemyLevels = (minimum: unknown, maximum: unknown) => {
    if (typeof minimum !== 'number' || typeof maximum !== 'number') return ''
    return minimum === maximum ? `等级 ${minimum}` : `等级 ${minimum}–${maximum}`
  }
  const difficulty = (value: unknown) => {
    const { minEnemyLevel, maxEnemyLevel, standing } = record(value)
    const levels = enemyLevels(minEnemyLevel, maxEnemyLevel)
    return levels && typeof standing === 'number' ? `${levels} · ${standing} 声望` : levels
  }
  const isFornax = (region: Record<string, unknown>) => region.syndicateKey === 'TauFornaxSyndicate'
  const rewardLabel = (reward: Record<string, unknown>) =>
    display(reward.displayName, display(reward.itemKey, display(reward.item, '')))
  const image = (value: unknown) =>
    typeof value === 'string' && /^https:\/\//.test(value) ? value : undefined
  const percentage = (value: unknown) =>
    typeof value === 'number' ? `${(value * 100).toFixed(1)}%` : '-'
  const supplementNotice = (status: unknown) => {
    switch (status) {
      case WorldStateBountySupplementStatus.FornaxWiki:
        return 'Wiki 条件仅供参考，普通与钢铁之路共用。'
      case WorldStateBountySupplementStatus.OfficialRotationOnly:
        return '已同步官方轮换时间，本轮任务明细暂未公布。'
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

  const poolRewards = (job: Record<string, unknown>) => {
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
    for (const reward of records(job.rewards)) {
      if (job.rotationOnly && reward.fixedAcrossRotations) continue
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
  const rewardsByJob = computed(
    () =>
      new Map(
        props.entries.flatMap((region) =>
          records(region.jobs).map((job) => [job, poolRewards(job)] as const)
        )
      )
  )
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

  .bounty-job > summary,
  .bounty-stage > summary {
    font-weight: 600;
    cursor: pointer;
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

  .bounty-tier-heading,
  .bounty-tier-difficulties {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    align-items: baseline;
  }

  .bounty-tier-difficulties {
    justify-content: flex-end;
    margin-inline-start: auto;
    color: var(--el-text-color-secondary);
  }

  .bounty-tier-difficulties > span {
    white-space: nowrap;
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

  .bounty-camps {
    margin-top: 8px;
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

  .bounty-site-jobs {
    display: grid;
    gap: 4px;
    padding: 0;
    margin: 6px 0 14px;
    list-style: none;
  }

  .bounty-site-jobs li {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    align-items: baseline;
    padding: 6px 10px;
    overflow-wrap: anywhere;
    background: var(--el-fill-color-light);
    border-radius: 6px;
  }

  .bounty-site-task {
    display: flex;
    flex: 1 1 280px;
    flex-wrap: wrap;
    gap: 4px 8px;
    align-items: baseline;
  }

  .bounty-site-jobs small {
    flex: 1 0 100%;
  }
</style>
