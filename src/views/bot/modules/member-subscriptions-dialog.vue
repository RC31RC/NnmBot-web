<template>
  <ElDialog
    v-model="visible"
    :title="`${member?.qqId || member?.memberOpenid || '成员'}的 Warframe 订阅`"
    width="920px"
  >
    <ElForm v-if="hasAuth('bot:group:update')" class="mb-4" @submit.prevent="create">
      <div class="flex flex-wrap items-start gap-3">
        <ElSelect
          v-model="topicType"
          aria-label="订阅主题"
          placeholder="选择订阅主题"
          style="width: 180px"
          :loading="loading"
          @change="condition = ''"
        >
          <ElOption
            v-for="topic in topics"
            :key="topic.type"
            :label="topic.label"
            :value="topic.type"
          />
        </ElSelect>
        <ElInput
          v-if="selectedTopic?.filterable"
          v-model="condition"
          :placeholder="conditionPlaceholder"
          aria-label="订阅筛选条件"
          maxlength="500"
          class="min-w-48 flex-1"
        />
        <ElButton
          type="primary"
          native-type="submit"
          :disabled="!canCreate || busy"
          :loading="creating"
        >
          添加订阅
        </ElButton>
      </div>
      <p
        v-if="selectedTopic?.filterable"
        class="mt-2 text-sm text-[var(--el-text-color-secondary)]"
      >
        <span v-if="hasAlternative" class="text-[var(--el-color-danger)]">
          每条订阅只能指定一个目标，请分别添加。
        </span>
        <template v-else>
          一条订阅须同时满足全部条件，不同目标请分别添加。
          <span v-if="conditionPreview">条件预览 · {{ conditionPreview }}</span>
        </template>
      </p>
    </ElForm>
    <ElTable v-loading="loading" :data="subscriptions" row-key="id">
      <ElTableColumn label="主题" width="130">
        <template #default="{ row }">
          {{ topics.find((topic) => topic.type === row.watchType)?.label || row.watchType }}
        </template>
      </ElTableColumn>
      <ElTableColumn label="条件" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">{{ displayCondition(row) }}</template>
      </ElTableColumn>
      <ElTableColumn label="规则启用" width="100">
        <template #default="{ row }">
          <ElSwitch
            :model-value="row.enabled"
            :disabled="!hasAuth('bot:group:update') || busy"
            :loading="savingId === row.id"
            @change="(value) => update(row, Boolean(value), row.notifyEnabled)"
          />
        </template>
      </ElTableColumn>
      <ElTableColumn label="发送通知" width="100">
        <template #default="{ row }">
          <ElSwitch
            :model-value="row.notifyEnabled"
            :disabled="!hasAuth('bot:group:update') || busy"
            :loading="savingId === row.id"
            @change="(value) => update(row, row.enabled, Boolean(value))"
          />
        </template>
      </ElTableColumn>
      <ElTableColumn v-if="hasAuth('bot:group:update')" label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <ElButton
            v-auth="'bot:group:update'"
            type="danger"
            link
            :disabled="busy"
            :loading="savingId === row.id"
            @click="remove(row)"
            >删除</ElButton
          >
        </template>
      </ElTableColumn>
    </ElTable>
    <ElText v-if="hasAuth('bot:group:update')" type="info" size="small">
      关闭「发送通知」会保留订阅。删除后，成员需要重新订阅。
    </ElText>
    <template #footer><ElButton @click="visible = false">关闭</ElButton></template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useAuth } from '@/hooks/core/useAuth'
  import {
    fetchMemberSubscriptions,
    fetchMemberSubscriptionTopics,
    fetchCreateMemberSubscription,
    fetchUpdateMemberSubscription,
    fetchDeleteMemberSubscription
  } from '@/api/warframe'

  const visible = defineModel<boolean>({ required: true })
  const props = defineProps<{ groupId?: number; member?: Api.BotManage.BotGroupMember }>()
  const { hasAuth } = useAuth()
  const loading = ref(false)
  const savingId = ref<number>()
  const creating = ref(false)
  const busy = computed(() => loading.value || creating.value || savingId.value !== undefined)
  const topics = ref<Api.Warframe.MemberSubscriptionTopicVO[]>([])
  const topicType = ref('')
  const condition = ref('')
  const selectedTopic = computed(() => topics.value.find((topic) => topic.type === topicType.value))
  const hasAlternative = computed(() => /[|｜、或]|\bor\b/i.test(condition.value))
  const canCreate = computed(
    () =>
      !!selectedTopic.value &&
      !hasAlternative.value &&
      (!selectedTopic.value.conditionRequired || !!condition.value.trim())
  )
  const conditionPlaceholder = computed(() => {
    const topic = selectedTopic.value
    if (topic?.defaultBonus) return `最低加成，默认 ${topic.defaultBonus}%，可在数值后填写武器名`
    if (topic?.bounty)
      return topic.type === 'holdfasts'
        ? '例如 歼灭 休眠的天使，留空使用默认条件'
        : '输入本地区的任务或目标关键词，留空使用默认条件'
    switch (topic?.type) {
      case 'invasions':
        return '奖励关键词用空格连接，在同一次入侵中匹配。留空提醒特殊奖励'
      case 'arbitration':
        return '可组合评级、任务、地点，例如 B级及以上 拦截 木星'
      case 'fissures':
        return '如 钢铁 后纪 捕获 虚空。古纪、安魂、全能各自独立'
      default:
        return topic?.conditionRequired ? '输入具体任务名称' : '输入任务或节点，留空使用默认条件'
    }
  })
  const subscriptions = ref<Api.Warframe.MemberSubscriptionVO[]>([])
  let loadSequence = 0

  watch(
    () => [visible.value, props.groupId, props.member?.id],
    async () => {
      const sequence = ++loadSequence
      subscriptions.value = []
      if (!visible.value || !props.groupId || !props.member) {
        loading.value = false
        return
      }
      topicType.value = ''
      condition.value = ''
      loading.value = true
      try {
        const [result, choices] = await Promise.all([
          fetchMemberSubscriptions(props.groupId, props.member.id),
          fetchMemberSubscriptionTopics(props.groupId, props.member.id)
        ])
        if (sequence === loadSequence) {
          subscriptions.value = result
          topics.value = choices
        }
      } finally {
        if (sequence === loadSequence) loading.value = false
      }
    }
  )

  // 只解释各输入项的关系，任务与地点能否组合由服务端核验。
  const conditionPreview = computed(() => {
    const value = condition.value.trim()
    if (!value || value === '*' || selectedTopic.value?.defaultBonus) return ''
    const terms = value.split(/\s*[&＆+＋]\s*|\s+/)
    if (terms.some((term) => !term)) return '缺少条件'
    return [...new Set(terms)].join(' · ')
  })

  const displayCondition = (row: Api.Warframe.MemberSubscriptionVO) => {
    if (
      row.watchType === 'arbitration' &&
      ['efficiencyGrade', 'minimumEfficiencyGrade'].includes(row.watchKey)
    ) {
      const [grade, mission] = row.watchValue.split('&')
      const suffix = row.watchKey === 'minimumEfficiencyGrade' ? '级及以上' : '级'
      return [grade + suffix, mission].filter(Boolean).join(' · ')
    }
    if (row.watchKey === 'bonusPercent') {
      const [percent, weapon] = row.watchValue.split('|')
      return weapon ? `≥ ${percent}% · ${weapon}` : `≥ ${percent}%`
    }
    if (row.watchValue === '*') return '默认条件'
    if (/[|｜]/.test(row.watchValue)) return '多选条件已失效，请删除后分别添加'
    return row.watchValue.split('&').join(' · ')
  }

  const create = async () => {
    const groupId = props.groupId
    const memberId = props.member?.id
    if (!groupId || !memberId || !canCreate.value || busy.value) return
    const sequence = loadSequence
    creating.value = true
    try {
      await fetchCreateMemberSubscription(groupId, memberId, {
        type: topicType.value,
        condition: condition.value.trim() || undefined
      })
      const result = await fetchMemberSubscriptions(groupId, memberId)
      if (sequence === loadSequence) {
        subscriptions.value = result
        condition.value = ''
      }
      ElMessage.success('订阅已保存')
    } finally {
      creating.value = false
    }
  }

  const update = async (
    row: Api.Warframe.MemberSubscriptionVO,
    enabled: boolean,
    notifyEnabled: boolean
  ) => {
    const groupId = props.groupId
    const memberId = props.member?.id
    if (!visible.value || !groupId || !memberId || busy.value) return
    savingId.value = row.id
    try {
      await fetchUpdateMemberSubscription(groupId, memberId, row.id, {
        enabled,
        notifyEnabled
      })
      row.enabled = enabled
      row.notifyEnabled = notifyEnabled
      ElMessage.success('订阅设置已保存')
    } finally {
      savingId.value = undefined
    }
  }
  const remove = async (row: Api.Warframe.MemberSubscriptionVO) => {
    const groupId = props.groupId
    const memberId = props.member?.id
    if (!visible.value || !groupId || !memberId || busy.value) return
    const sequence = loadSequence
    const topic = topics.value.find((item) => item.type === row.watchType)?.label || row.watchType
    try {
      await ElMessageBox.confirm(
        `确定删除该成员的「${topic} · ${displayCondition(row)}」订阅？`,
        '删除订阅',
        {
          type: 'warning',
          confirmButtonText: '删除',
          cancelButtonText: '取消'
        }
      )
    } catch {
      return
    }
    if (sequence !== loadSequence || !visible.value || busy.value) return
    savingId.value = row.id
    try {
      await fetchDeleteMemberSubscription(groupId, memberId, row.id)
      if (sequence === loadSequence) {
        subscriptions.value = subscriptions.value.filter((item) => item.id !== row.id)
      }
      ElMessage.success('订阅已删除')
    } finally {
      savingId.value = undefined
    }
  }
</script>
