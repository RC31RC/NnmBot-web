<template>
  <ElDialog
    v-model="visible"
    :title="`${member?.displayName || member?.qqId || '成员'}的 Warframe 订阅`"
    width="920px"
  >
    <ElAlert
      type="info"
      :closable="false"
      title="订阅由机器人命令创建；这里可以暂停规则、暂停通知或删除订阅。"
      class="mb-4"
    />
    <ElTable v-loading="loading" :data="subscriptions" row-key="id">
      <ElTableColumn prop="watchType" label="类型" width="130" />
      <ElTableColumn prop="watchKey" label="匹配字段" width="130" />
      <ElTableColumn prop="watchValue" label="条件" min-width="180" show-overflow-tooltip />
      <ElTableColumn label="规则启用" width="100">
        <template #default="{ row }">
          <ElSwitch
            :model-value="row.enabled"
            :disabled="!hasAuth('bot:group:update')"
            :loading="savingId === row.id"
            @change="(value) => update(row, Boolean(value), row.notifyEnabled)"
          />
        </template>
      </ElTableColumn>
      <ElTableColumn label="发送通知" width="100">
        <template #default="{ row }">
          <ElSwitch
            :model-value="row.notifyEnabled"
            :disabled="!hasAuth('bot:group:update')"
            :loading="savingId === row.id"
            @change="(value) => update(row, row.enabled, Boolean(value))"
          />
        </template>
      </ElTableColumn>
      <ElTableColumn label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <ElButton
            v-auth="'bot:group:update'"
            type="danger"
            link
            :loading="savingId === row.id"
            @click="remove(row)"
            >删除</ElButton
          >
        </template>
      </ElTableColumn>
    </ElTable>
    <template #footer><ElButton @click="visible = false">关闭</ElButton></template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useAuth } from '@/hooks/core/useAuth'
  import {
    fetchMemberSubscriptions,
    fetchUpdateMemberSubscription,
    fetchDeleteMemberSubscription
  } from '@/api/warframe'

  const visible = defineModel<boolean>({ required: true })
  const props = defineProps<{ groupId?: number; member?: Api.BotManage.BotGroupMember }>()
  const { hasAuth } = useAuth()
  const loading = ref(false)
  const savingId = ref<number>()
  const subscriptions = ref<Api.Warframe.MemberSubscriptionVO[]>([])
  let loadSequence = 0

  watch(
    () => [visible.value, props.groupId, props.member?.id],
    async () => {
      const sequence = ++loadSequence
      subscriptions.value = []
      if (!visible.value || !props.groupId || !props.member) return
      loading.value = true
      try {
        const result = await fetchMemberSubscriptions(props.groupId, props.member.id)
        if (sequence === loadSequence) subscriptions.value = result
      } finally {
        if (sequence === loadSequence) loading.value = false
      }
    }
  )

  const update = async (
    row: Api.Warframe.MemberSubscriptionVO,
    enabled: boolean,
    notifyEnabled: boolean
  ) => {
    if (!props.groupId || !props.member) return
    savingId.value = row.id
    try {
      await fetchUpdateMemberSubscription(props.groupId, props.member.id, row.id, {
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
    if (!props.groupId || !props.member) return
    try {
      await ElMessageBox.confirm('删除后需要通过机器人命令重新订阅，确认删除？', '删除订阅', {
        type: 'warning'
      })
    } catch {
      return
    }
    savingId.value = row.id
    try {
      await fetchDeleteMemberSubscription(props.groupId, props.member.id, row.id)
      subscriptions.value = subscriptions.value.filter((item) => item.id !== row.id)
      ElMessage.success('订阅已删除')
    } finally {
      savingId.value = undefined
    }
  }
</script>
