<template>
  <ElDialog
    v-model="visible"
    title="发送群组通知"
    width="760px"
    :close-on-click-modal="!sending"
    :close-on-press-escape="!sending"
    :show-close="!sending"
  >
    <ElAlert
      title="向所选逻辑群组绑定的平台群组发送文字。同一平台群组只发送一次；QQ 官方渠道需要平台允许主动消息。"
      type="info"
      :closable="false"
      class="mb-4"
    />
    <ElAlert
      v-if="errorMessage"
      :title="errorMessage"
      type="error"
      :closable="false"
      class="mb-4"
    />
    <ElForm label-position="top">
      <ElFormItem label="通知内容" required>
        <ElInput
          v-model="text"
          type="textarea"
          :rows="5"
          :maxlength="2000"
          show-word-limit
          placeholder="请输入要发送的文字通知"
          :disabled="sending || submitted"
        />
      </ElFormItem>
      <ElFormItem label="接收群组" required>
        <div class="w-full">
          <div class="mb-2 flex items-center justify-between">
            <ElCheckbox
              :model-value="allSelected"
              :indeterminate="groupIds.length > 0 && !allSelected"
              :disabled="sending || submitted || eligible.length === 0"
              @change="selectAll"
              >全选当前可发送群组</ElCheckbox
            >
            <span class="text-sm text-g-600"
              >已选择 {{ groupIds.length }} / {{ eligible.length }} 个</span
            >
          </div>
          <ElCheckboxGroup
            v-model="groupIds"
            :disabled="sending || submitted"
            class="notification-groups"
          >
            <ElCheckbox
              v-for="group in groups"
              :key="group.id"
              :value="group.id"
              :disabled="!canSend(group)"
            >
              {{ group.name }}
              <template v-if="group.oneBotGroupId"> · {{ group.oneBotGroupId }}</template>
              <span class="text-g-500"
                >（{{
                  group.enabled
                    ? `${group.bots.filter((bot) => bot.enabled).length} 个绑定`
                    : '已停用'
                }}）</span
              >
            </ElCheckbox>
          </ElCheckboxGroup>
        </div>
      </ElFormItem>
      <GroupMentionAll
        v-model="mentionAll"
        :groups="groups"
        :group-ids="groupIds"
        :disabled="sending || submitted"
      />
    </ElForm>
    <div v-if="sending" class="mb-4">
      <ElProgress :percentage="progress" :stroke-width="8" />
      <p class="mt-2 text-sm text-g-600">{{ progressMessage }}</p>
    </div>
    <template v-if="report">
      <ElAlert
        :type="report.failed > 0 ? 'warning' : 'success'"
        :title="`发送成功 ${report.succeeded}，失败或未确认 ${report.failed}，跳过 ${report.skipped}`"
        :closable="false"
        class="mb-4"
      />
      <ArtTable :data="report.deliveries" :columns="resultColumns" max-height="260" />
    </template>
    <template #footer>
      <ElButton :disabled="sending" @click="visible = false">{{
        submitted ? '关闭' : '取消'
      }}</ElButton>
      <ElButton
        v-if="!report && !errorMessageAfterSubmission"
        type="primary"
        :loading="sending"
        :disabled="groupIds.length === 0 || !text.trim()"
        @click="send"
      >
        发送通知
      </ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import GroupMentionAll from './group-mention-all.vue'
  import { computed, h, ref, watch } from 'vue'
  import { ElMessage, ElMessageBox, ElTag } from 'element-plus'
  import { fetchSendBotGroupNotification } from '@/api/bot-management'
  import { waitAdminTask } from '@/api/admin-task'
  import type { ColumnOption } from '@/types'

  const visible = defineModel<boolean>({ required: true })
  const props = defineProps<{ groups: Api.BotManage.BotGroup[] }>()
  const submissionId = ref(crypto.randomUUID())
  const text = ref('')
  const groupIds = ref<number[]>([])
  const mentionAll = ref(false)
  const sending = ref(false)
  const progress = ref(0)
  const progressMessage = ref('正在提交通知')
  const report = ref<Api.BotManage.BotGroupNotificationReport>()
  const submitted = ref(false)
  const errorMessage = ref('')
  const errorMessageAfterSubmission = computed(() => submitted.value && Boolean(errorMessage.value))
  const canSend = (group: Api.BotManage.BotGroup) =>
    group.enabled && group.bots.some((bot) => bot.enabled)
  const eligible = computed(() => props.groups.filter(canSend))
  const allSelected = computed(
    () => eligible.value.length > 0 && groupIds.value.length === eligible.value.length
  )
  const deliveryStatus: Record<
    Api.BotManage.GroupDeliveryStatus,
    { label: string; type: 'success' | 'warning' | 'danger' | 'info' }
  > = {
    IN_PROGRESS: { label: '发送中', type: 'info' },
    SUCCEEDED: { label: '已发送', type: 'success' },
    PARTIAL: { label: '部分已发送', type: 'warning' },
    FAILED: { label: '明确失败', type: 'danger' },
    SKIPPED: { label: '已跳过', type: 'info' },
    CANCELLED: { label: '已取消', type: 'info' },
    UNKNOWN: { label: '结果未知', type: 'warning' }
  }
  const selectAll = (checked: unknown) => {
    groupIds.value = checked ? eligible.value.map((group) => group.id) : []
  }
  const resultColumns: ColumnOption[] = [
    { prop: 'groupName', label: '群组', minWidth: 140 },
    { prop: 'platform', label: '渠道', width: 110 },
    {
      prop: 'status',
      label: '状态',
      width: 110,
      formatter: (row) => {
        const status =
          deliveryStatus[row.status as Api.BotManage.GroupDeliveryStatus] ?? deliveryStatus.UNKNOWN
        return h(ElTag, { type: status.type, effect: 'plain' }, () => status.label)
      }
    },
    { prop: 'message', label: '发送结果', minWidth: 260, showOverflowTooltip: true }
  ]

  watch(visible, (open) => {
    if (!open) return
    submissionId.value = crypto.randomUUID()
    text.value = ''
    groupIds.value = []
    mentionAll.value = false
    report.value = undefined
    submitted.value = false
    errorMessage.value = ''
    progress.value = 0
  })

  const send = async () => {
    if (sending.value || !text.value.trim() || !groupIds.value.length) return
    if (groupIds.value.length > 200) {
      ElMessage.warning('每次最多选择 200 个群组')
      return
    }
    const requestGroups = [...groupIds.value]
    const remindEveryone = mentionAll.value
    const message = text.value.trim()
    const recipients = eligible.value.filter(
      (group) => requestGroups.includes(group.id) && group.bots.some((bot) => bot.canMentionAll)
    )
    if (remindEveryone && !recipients.length) {
      ElMessage.warning('所选群组暂无支持全体提醒的绑定，请检查 OneBot 实例')
      return
    }
    try {
      await ElMessageBox.confirm(
        remindEveryone
          ? `将仅通过 OneBot @全体成员。所选 ${requestGroups.length} 个群中，当前 ${recipients.length} 个群具备对应绑定。确认发送？`
          : `确认向所选的 ${requestGroups.length} 个群组发送这条文字通知？`,
        '发送通知',
        {
          confirmButtonText: remindEveryone ? '确认提醒全体' : '确认发送',
          cancelButtonText: '继续编辑',
          type: 'warning'
        }
      )
    } catch {
      return
    }
    submitted.value = true
    sending.value = true
    progressMessage.value = '正在提交通知'
    errorMessage.value = ''
    try {
      const submission = await fetchSendBotGroupNotification({
        groupIds: requestGroups,
        mentionAll: remindEveryone,
        scheduledAt: null,
        submissionId: submissionId.value,
        content: {
          composition: 'PREFER_SINGLE',
          interaction: 'COMMAND_TEXT',
          messages: [
            {
              blocks: [{ type: 'TEXT', text: message, resourceId: null, plainText: null }],
              actions: [],
              composition: null
            }
          ]
        }
      })
      submitted.value = true
      if (submission.report) {
        report.value = submission.report
        return
      }
      if (!submission.taskId) {
        errorMessage.value = submission.error || '任务已保存，请到组合通知页面查看任务记录'
        return
      }
      const event = await waitAdminTask<Api.BotManage.BotGroupNotificationReport>(
        submission.taskId,
        (event) => {
          progress.value = event.percent
          progressMessage.value = event.message
        }
      )
      report.value = event.result
    } catch (error) {
      const reason = error instanceof Error ? error.message : '通知任务执行失败'
      errorMessage.value = submitted.value
        ? `${reason}。任务已提交，请核对群消息和任务结果后再决定是否重新发送。`
        : reason
    } finally {
      sending.value = false
    }
  }
</script>

<style scoped lang="scss">
  .notification-groups {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 260px;
    padding: 12px 16px;
    overflow: auto;
    border: 1px solid var(--el-border-color-light);
    border-radius: 8px;

    :deep(.el-checkbox) {
      margin-right: 0;
      white-space: normal;
    }
  }
</style>
