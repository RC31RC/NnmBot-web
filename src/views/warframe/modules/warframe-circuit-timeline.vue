<template>
  <section v-loading="loading" class="art-card circuit-rotation">
    <header class="circuit-heading">
      <div>
        <h2>每周轮换</h2>
        <p v-if="currentWeek">本周为第 {{ currentWeek.weekNumber }} 周</p>
        <p v-else-if="weeks.length">等待官方本周候选与社区轮换对齐</p>
      </div>
      <ElButton :disabled="loading" @click="load">刷新</ElButton>
    </header>

    <ElTabs v-model="track">
      <ElTabPane label="普通回廊 · 战甲" name="NORMAL" />
      <ElTabPane label="钢铁之路 · 灵化适配器" name="HARD" />
    </ElTabs>
    <p class="circuit-intro">{{ circuitDescriptions[track] }}</p>
    <ElAlert v-if="loadError" :title="loadError" type="error" :closable="false" show-icon />
    <ElEmpty v-else-if="!loading && weeks.length === 0" description="暂无轮换周次" />

    <ol v-if="weeks.length" class="circuit-weeks" role="list">
      <li
        v-for="week in weeks"
        :key="week.weekNumber"
        class="circuit-week-entry"
        :class="{ 'is-current': week.current }"
      >
        <time v-if="week.expectedStart" :datetime="week.expectedStart" class="circuit-week-date">
          {{ weekDate(week.expectedStart, week.current) }}
        </time>
        <article class="circuit-week">
          <div class="circuit-week-heading">
            <h3>第 {{ week.weekNumber }} 周</h3>
            <ElTag v-if="week.current" effect="dark" size="small">进行中</ElTag>
            <ElTag v-else-if="week === nextWeek" effect="plain" size="small">下周预计</ElTag>
          </div>
          <div class="circuit-choices">
            <div v-for="choice in week.choices" :key="choice.key" class="circuit-choice">
              <WorldItemImage :src="choice.imageUrl" class="circuit-choice-image" loading="lazy" />
              <span>{{ choice.name }}</span>
            </div>
            <ElButton
              v-auth="'warframe:community:update'"
              :disabled="loading || Boolean(loadError)"
              size="small"
              plain
              @click="openEditor(week)"
            >
              ＋ {{ itemLabel }}
            </ElButton>
          </div>
        </article>
      </li>
    </ol>
    <ElButton
      v-if="!loading && !loadError"
      v-auth="'warframe:community:update'"
      plain
      type="primary"
      @click="openEditor()"
    >
      ＋ 新增第 {{ nextWeekNumber }} 周
    </ElButton>

    <ElDialog
      v-model="editorVisible"
      :title="`第 ${draft?.weekNumber ?? 1} 周 · ${itemLabel}`"
      width="min(540px, 94vw)"
      :close-on-click-modal="!saving"
    >
      <template v-if="draft">
        <ElSelect
          v-model="selected"
          :placeholder="draftChoices.length >= 12 ? '本周已添加 12 项' : `搜索并选择${itemLabel}`"
          :disabled="draftChoices.length >= 12"
          filterable
          remote
          clearable
          reserve-keyword
          :remote-method="searchChoices"
          :loading="choiceLoading"
          class="w-full"
          @change="addChoice"
        >
          <ElOption
            v-for="option in availableChoices"
            :key="option.key"
            :value="option.key"
            :label="optionLabel(option)"
          />
        </ElSelect>
        <ol class="editor-choices">
          <li v-for="(choice, index) in draftChoices" :key="choice.key">
            <span>{{ choice.name }}</span>
            <ElButton text size="small" :disabled="index === 0" @click="moveChoice(index, -1)">
              上移
            </ElButton>
            <ElButton
              text
              size="small"
              :disabled="index === draftChoices.length - 1"
              @click="moveChoice(index, 1)"
            >
              下移
            </ElButton>
            <ElButton text type="danger" size="small" @click="draftChoices.splice(index, 1)">
              移除
            </ElButton>
          </li>
        </ol>
      </template>
      <template #footer>
        <ElButton :disabled="saving" @click="editorVisible = false">取消</ElButton>
        <ElButton
          v-auth="'warframe:community:update'"
          type="primary"
          :loading="saving"
          :disabled="draftChoices.length === 0"
          @click="save"
        >
          保存顺序
        </ElButton>
      </template>
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getCircuitChoices, getCircuitRotation, saveCircuitWeek } from '@/api/warframe-community'
  import { isHttpError } from '@/utils/http/error'
  import { ApiStatus } from '@/utils/http/status'
  import WorldItemImage from './world-item-image.vue'
  import { circuitDescriptions } from './world-circuit-labels'
  import type {
    CircuitChoiceVO,
    CircuitTrack,
    CircuitWeekDTO,
    CircuitWeekVO
  } from '@/api/warframe-community'

  const track = ref<CircuitTrack>('NORMAL')
  const timeline = ref<CircuitWeekVO[]>([])
  const loading = ref(false)
  const loadError = ref('')
  const editorVisible = ref(false)
  const draft = ref<CircuitWeekDTO>()
  const draftChoices = ref<CircuitChoiceVO[]>([])
  const selected = ref('')
  const options = ref<CircuitChoiceVO[]>([])
  const choiceLoading = ref(false)
  const saving = ref(false)
  let choiceRequest = 0

  const trackWeeks = computed(() => timeline.value.filter((week) => week.track === track.value))
  const weeks = computed(() =>
    [...trackWeeks.value].sort((left, right) =>
      left.expectedStart && right.expectedStart
        ? left.expectedStart.localeCompare(right.expectedStart)
        : left.weekNumber - right.weekNumber
    )
  )
  const currentWeek = computed(() => weeks.value.find((week) => week.current))
  const nextWeek = computed(() => weeks.value.find((week) => !week.current && week.expectedStart))
  const nextWeekNumber = computed(
    () => Math.max(0, ...trackWeeks.value.map((week) => week.weekNumber)) + 1
  )
  const itemLabel = computed(() => (track.value === 'NORMAL' ? '战甲' : '灵化武器'))
  const availableChoices = computed(() => {
    const chosen = new Set(draftChoices.value.map((choice) => choice.key))
    return options.value.filter((option) => !chosen.has(option.key))
  })
  const formatter = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  })

  function weekDate(start: string, current: boolean) {
    return `${current ? '本轮开始' : '预计'} ${formatter.format(new Date(start))}`
  }

  function optionLabel(option: CircuitChoiceVO) {
    return option.englishName && option.englishName !== option.name
      ? `${option.name} · ${option.englishName}`
      : option.name
  }

  async function load() {
    if (loading.value) return
    loading.value = true
    loadError.value = ''
    try {
      timeline.value = await getCircuitRotation()
    } catch (error) {
      loadError.value =
        isHttpError(error) &&
        (error.code === ApiStatus.notFound || error.code === ApiStatus.methodNotAllowed)
          ? '当前后端未提供回廊轮换接口，请更新后端后重试'
          : '回廊轮换加载失败，请点击刷新重试'
    } finally {
      loading.value = false
    }
  }

  function openEditor(week?: CircuitWeekVO) {
    draft.value = {
      track: track.value,
      weekNumber: week?.weekNumber ?? nextWeekNumber.value,
      version: week?.version ?? null,
      itemKeys: []
    }
    draftChoices.value = [...(week?.choices ?? [])]
    options.value = []
    selected.value = ''
    editorVisible.value = true
    void searchChoices('')
  }

  async function searchChoices(keyword: string) {
    if (!draft.value) return
    const request = ++choiceRequest
    choiceLoading.value = true
    try {
      const result = await getCircuitChoices(draft.value.track, keyword)
      if (request === choiceRequest) options.value = result
    } finally {
      if (request === choiceRequest) choiceLoading.value = false
    }
  }

  function addChoice(key?: string) {
    const choice = availableChoices.value.find((option) => option.key === key)
    if (choice && draftChoices.value.length < 12) draftChoices.value.push(choice)
    selected.value = ''
  }

  function moveChoice(index: number, offset: number) {
    const [choice] = draftChoices.value.splice(index, 1)
    draftChoices.value.splice(index + offset, 0, choice)
  }

  async function save() {
    if (!draft.value || !draftChoices.value.length) return
    saving.value = true
    try {
      await saveCircuitWeek({
        ...draft.value,
        itemKeys: draftChoices.value.map((choice) => choice.key)
      })
      ElMessage.success('轮换已保存')
      editorVisible.value = false
      await load()
    } finally {
      saving.value = false
    }
  }

  onMounted(load)
</script>

<style scoped lang="scss">
  .circuit-rotation {
    padding: 18px 20px;
    overflow-y: auto;
  }

  .circuit-heading,
  .circuit-week-heading {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .circuit-heading {
    justify-content: space-between;
    margin-bottom: 6px;
  }

  h2,
  h3,
  p {
    margin: 0;
  }

  h2 {
    font-size: 20px;
  }

  h3 {
    font-size: 16px;
  }

  .circuit-heading p,
  .circuit-intro {
    margin-top: 4px;
    color: var(--el-text-color-secondary);
  }

  .circuit-weeks {
    padding-left: 8px;
    margin: 12px 0;
    list-style: none;
  }

  .circuit-week-entry {
    position: relative;
    padding: 0 0 14px 18px;
    border-left: 2px solid var(--el-border-color-light);
  }

  .circuit-week-entry:last-child {
    padding-bottom: 0;
    border-color: transparent;
  }

  .circuit-week-entry::before {
    position: absolute;
    top: 6px;
    left: -6px;
    width: 10px;
    height: 10px;
    content: '';
    background: var(--el-bg-color);
    border: 2px solid var(--el-border-color);
    border-radius: 50%;
  }

  .circuit-week-entry.is-current::before {
    background: var(--el-color-primary);
    border-color: var(--el-color-primary);
  }

  .circuit-week-date {
    display: block;
    margin-bottom: 4px;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .circuit-week {
    padding: 12px 14px;
    background: var(--el-fill-color-light);
    border-radius: 10px;
  }

  .circuit-week-entry.is-current .circuit-week {
    background: var(--el-color-primary-light-9);
  }

  .circuit-choices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    margin-top: 8px;
  }

  .circuit-choice {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 4px 9px;
    overflow-wrap: anywhere;
    background: var(--el-bg-color);
    border-radius: 8px;
  }

  .circuit-choice-image {
    width: 40px;
    height: 40px;
  }

  .editor-choices {
    padding-left: 24px;
  }

  .editor-choices li {
    padding: 4px 0;
  }

  .editor-choices span {
    display: inline-block;
    min-width: 8em;
  }
</style>
