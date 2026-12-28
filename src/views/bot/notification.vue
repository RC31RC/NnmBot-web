<template>
  <div class="notification-editor">
    <section class="editor-section">
      <div class="editor-toolbar">
        <div>
          <h2 class="m-0 text-lg font-medium">群组通知</h2>
          <p class="mt-1 text-sm text-g-600"
            >按顺序编辑文字、Markdown 和图片，预览各平台的实际消息组合。</p
          >
        </div>
        <ElButton :disabled="sending || uploading" @click="reset">新建通知</ElButton>
      </div>
      <ElAlert
        v-if="submitted"
        title="本次内容已锁定。投递结果未知时请核对任务与群消息；重新查询沿用同一提交编号，不创建第二次发送。"
        type="warning"
        :closable="false"
        class="mb-4"
      />
      <ElForm label-position="top" :disabled="submitted || sending">
        <ElFormItem label="接收群组">
          <ElSelect
            v-model="groupIds"
            multiple
            filterable
            class="w-full"
            placeholder="选择启用且有群组绑定的逻辑群组"
          >
            <ElOption
              v-for="group in eligibleGroups"
              :key="group.id"
              :label="group.name"
              :value="group.id"
            />
          </ElSelect>
        </ElFormItem>
        <GroupMentionAll
          v-model="mentionAll"
          :groups="groups"
          :group-ids="groupIds"
          :disabled="sending || submitted"
        />
        <ElFormItem label="发送时间">
          <ElRadioGroup v-model="scheduled"
            ><ElRadio :value="false">立即提交</ElRadio
            ><ElRadio :value="true">定时提交</ElRadio></ElRadioGroup
          >
          <ElDatePicker
            v-if="scheduled"
            v-model="scheduledTime"
            type="datetime"
            placeholder="选择本地时间"
            class="ml-3"
          />
          <p v-if="scheduled" class="text-sm text-g-600 w-full"
            >内容和图片会在提交时冻结，到期重新检查发送权限和机器人状态；可在任务记录中取消。</p
          >
        </ElFormItem>
        <div class="policy-grid">
          <ElFormItem label="消息组合">
            <ElSelect v-model="content.composition" class="w-full">
              <ElOption
                v-for="option in compositionOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="交互展示">
            <ElSelect v-model="content.interaction" class="w-full">
              <ElOption label="优先原生交互，允许命令文字" value="PREFER_NATIVE" />
              <ElOption label="完整命令与链接文字" value="COMMAND_TEXT" />
              <ElOption label="关闭可选动作" value="DISABLED" />
            </ElSelect>
          </ElFormItem>
        </div>
        <div
          v-for="(message, messageIndex) in content.messages"
          :key="messageIndex"
          class="message-card"
        >
          <div class="editor-toolbar mb-3">
            <strong>逻辑消息 {{ messageIndex + 1 }}</strong>
            <div class="row-actions">
              <ElButton
                size="small"
                :disabled="messageIndex === 0"
                @click="move(content.messages, messageIndex, -1)"
                >上移</ElButton
              >
              <ElButton
                size="small"
                :disabled="messageIndex === content.messages.length - 1"
                @click="move(content.messages, messageIndex, 1)"
                >下移</ElButton
              >
              <ElButton
                size="small"
                type="danger"
                :disabled="content.messages.length === 1"
                @click="content.messages.splice(messageIndex, 1)"
                >删除</ElButton
              >
            </div>
          </div>
          <ElFormItem label="本条消息组合">
            <ElSelect
              v-model="message.composition"
              clearable
              placeholder="遵循全局策略"
              class="w-full"
            >
              <ElOption
                v-for="option in compositionOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </ElSelect>
          </ElFormItem>
          <div v-for="(block, blockIndex) in message.blocks" :key="blockIndex" class="block-editor">
            <div class="editor-toolbar mb-2">
              <ElTag effect="plain">{{
                block.type === 'IMAGE' ? '图片' : block.type === 'MARKDOWN' ? 'Markdown' : '文字'
              }}</ElTag>
              <div class="row-actions">
                <ElButton
                  link
                  :disabled="blockIndex === 0"
                  @click="move(message.blocks, blockIndex, -1)"
                  >上移</ElButton
                >
                <ElButton
                  link
                  :disabled="blockIndex === message.blocks.length - 1"
                  @click="move(message.blocks, blockIndex, 1)"
                  >下移</ElButton
                >
                <ElButton
                  link
                  type="danger"
                  :disabled="message.blocks.length === 1"
                  @click="removeBlock(message, blockIndex)"
                  >移除</ElButton
                >
              </div>
            </div>
            <template v-if="block.type !== 'IMAGE'">
              <ElInput
                v-model="block.text"
                type="textarea"
                :rows="4"
                maxlength="32768"
                :placeholder="block.type === 'MARKDOWN' ? 'Markdown 源码' : '通知文字'"
              />
              <ElInput
                v-if="block.type === 'MARKDOWN'"
                v-model="block.plainText"
                class="mt-2"
                type="textarea"
                :rows="2"
                placeholder="不支持 Markdown 时的完整文字替代（可选）"
              />
            </template>
            <template v-else>
              <img
                v-if="block.resourceId && imageUrls[block.resourceId]"
                :src="imageUrls[block.resourceId]"
                class="notification-image"
                alt="通知图片"
              />
              <p class="text-sm text-g-600">{{ block.resourceId }}</p>
            </template>
          </div>
          <div class="row-actions my-3 message-add-actions">
            <ElButton size="small" :disabled="blockCount >= 32" @click="addBlock(message, 'TEXT')"
              >添加文字</ElButton
            >
            <ElButton
              size="small"
              :disabled="blockCount >= 32"
              @click="addBlock(message, 'MARKDOWN')"
              >添加 Markdown</ElButton
            >
            <ElUpload
              :show-file-list="false"
              :auto-upload="false"
              accept="image/png,image/jpeg,image/gif"
              :disabled="submitted || uploading || blockCount >= 32"
              :on-change="(file) => uploadImage(message, file)"
            >
              <ElButton
                v-auth="'bot:notification:upload'"
                size="small"
                :loading="uploading"
                :disabled="blockCount >= 32"
                >上传图片</ElButton
              >
            </ElUpload>
            <ElButton
              size="small"
              :disabled="message.actions.length >= 10"
              @click="
                message.actions.push({ type: 'COMMAND', label: '', value: '', required: false })
              "
              >添加消息动作</ElButton
            >
          </div>
          <div
            v-for="(action, actionIndex) in message.actions"
            :key="actionIndex"
            class="action-editor"
          >
            <ElSelect v-model="action.type" aria-label="动作类型">
              <ElOption label="填入命令" value="COMMAND" /><ElOption
                label="打开链接"
                value="LINK"
              />
            </ElSelect>
            <ElInput v-model="action.label" placeholder="动作标题" maxlength="80" />
            <ElInput
              v-model="action.value"
              :placeholder="
                action.type === 'COMMAND' ? '完整命令，点击后仍需用户确认发送' : 'https://…'
              "
              maxlength="2048"
            />
            <ElCheckbox v-model="action.required">必要</ElCheckbox>
            <ElButton link type="danger" @click="message.actions.splice(actionIndex, 1)"
              >移除</ElButton
            >
          </div>
        </div>
        <ElButton
          :disabled="content.messages.length >= 8 || blockCount >= 32"
          @click="content.messages.push(newMessage())"
          >添加逻辑消息</ElButton
        >
      </ElForm>
      <div class="editor-toolbar mt-5">
        <span class="text-sm text-g-600"
          >{{ content.messages.length }}/8 条消息，{{ blockCount }}/32
          个内容块。预览不会实际发送。</span
        >
        <div class="row-actions">
          <ElButton
            v-auth="'bot:notification:preview'"
            :loading="previewing"
            :disabled="submitted || uploading || sending"
            @click="preview"
            >预览投递方案</ElButton
          >
          <ElButton
            v-auth="'bot:notification:send'"
            type="primary"
            :loading="sending"
            :disabled="uploading || (!submitted && !canSubmit)"
            @click="send"
            >{{ submitted ? '重新查询本次提交' : '发送通知' }}</ElButton
          >
        </div>
      </div>
      <ElAlert
        v-if="errorMessage"
        :title="errorMessage"
        type="error"
        :closable="false"
        class="mt-4"
      />
      <ElProgress v-if="sending || taskId" :percentage="progress" class="mt-4" />
      <p v-if="taskId" class="text-sm text-g-600">任务 {{ taskId }} · {{ progressMessage }}</p>
    </section>
    <section v-if="previews.length" class="editor-section">
      <h3 class="mb-3 font-medium">各目标的可行展示方案</h3>
      <div v-for="(target, index) in previews" :key="index" class="preview-target">
        <div class="editor-toolbar">
          <span>{{
            [target.groupName, target.platform, target.botAccountId].filter(Boolean).join(' · ')
          }}</span>
          <ElTag :type="target.feasible ? 'success' : 'warning'">{{
            target.feasible ? `${target.messages.length} 条平台消息` : target.reason
          }}</ElTag>
        </div>
        <div v-for="(message, index) in target.messages" :key="index" class="preview-message">
          <p class="text-sm text-g-600"
            >逻辑消息 {{ message.logicalMessage + 1 }} / 分片 {{ message.part + 1 }} ·
            {{
              message.blocks
                .map((block) => (block === 'MENTION_ALL' ? '@全体成员' : block))
                .join(' → ')
            }}</p
          >
          <pre v-if="message.text">{{ message.text }}</pre>
          <div v-if="message.markdown" class="markdown-preview">
            <p class="text-sm text-g-600">Markdown 正文（平台将按 Markdown 渲染）</p>
            <pre>{{ message.markdown }}</pre>
          </div>
          <p
            v-for="(action, actionIndex) in message.actions"
            :key="actionIndex"
            class="text-sm mt-2"
          >
            {{ action.label }}：{{ action.value }} ·
            {{ actionPresentationLabels[action.presentation] }}
          </p>
        </div>
      </div>
    </section>
    <ElDialog v-model="reportVisible" title="投递回执" width="min(760px, calc(100vw - 32px))">
      <template v-if="report">
        <p class="mb-3"
          >完整发送 {{ report.succeeded }}，未完整发送 {{ report.failed }}，跳过
          {{ report.skipped }}</p
        >
        <div v-for="(delivery, index) in report.deliveries" :key="index" class="preview-target">
          <div class="editor-toolbar">
            <span>{{ delivery.groupName }} · {{ delivery.platform }}</span>
            <ElTag :type="deliveryStatusView(delivery.status).type">
              {{ deliveryStatusView(delivery.status).label }}
            </ElTag>
          </div>
          <p class="mt-2">{{ delivery.message }}</p>
          <div v-for="(item, index) in delivery.report?.items" :key="index" class="text-sm mt-2">
            消息 {{ item.logicalMessage + 1 }} / 分片 {{ item.part + 1 }}：{{
              itemLabels[item.status]
            }}
            <span v-if="item.platformMessageId"> · 平台消息 {{ item.platformMessageId }}</span>
            <span v-if="item.reason"> · {{ item.reason }}</span>
          </div>
          <p v-for="(action, index) in delivery.report?.actions" :key="index" class="text-sm mt-2">
            消息 {{ action.logicalMessage + 1 }} / 分片 {{ action.part + 1 }} · {{ action.label }}：
            {{ actionPresentationLabels[action.presentation] }} · {{ itemLabels[action.status] }}
            <span v-if="action.reason"> · {{ action.reason }}</span>
          </p>
          <p v-for="reason in delivery.report?.cleanupFailures" :key="reason" class="text-sm mt-2"
            >资源清理：{{ reason }}</p
          >
        </div>
      </template>
    </ElDialog>
    <section v-if="hasAuth('bot:notification:send')" class="editor-section">
      <div class="editor-toolbar"
        ><h3>通知任务记录</h3
        ><ElButton :loading="historyLoading" @click="loadJobs">刷新记录</ElButton></div
      >
      <ElTable :data="jobs" class="mt-3">
        <ElTableColumn label="计划提交时间" min-width="180"
          ><template #default="{ row }">{{
            new Date(row.scheduledAt).toLocaleString()
          }}</template></ElTableColumn
        >
        <ElTableColumn label="状态" width="140"
          ><template #default="{ row }">{{
            jobStatusLabels[row.status as Api.BotManage.BotNotificationJobStatus]
          }}</template></ElTableColumn
        >
        <ElTableColumn label="目标群组" min-width="150"
          ><template #default="{ row }">{{
            row.groupIds.map(groupName).join('、')
          }}</template></ElTableColumn
        >
        <ElTableColumn prop="error" label="结果说明" min-width="220" show-overflow-tooltip />
        <ElTableColumn label="操作" width="180"
          ><template #default="{ row }">
            <ElButton v-if="row.report" link @click="openReport(row.report)">查看回执</ElButton>
            <ElButton
              v-if="canCancel(row.status)"
              v-auth="'bot:notification:send'"
              link
              type="danger"
              @click="cancelJob(row)"
              >取消后续发送</ElButton
            >
          </template></ElTableColumn
        >
      </ElTable>
    </section>
  </div>
</template>

<script setup lang="ts">
  import GroupMentionAll from './modules/group-mention-all.vue'
  import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue'
  import { ElMessage, ElMessageBox, type UploadFile } from 'element-plus'
  import {
    fetchGetBotGroupList,
    fetchGetBotNotificationJobs,
    fetchCancelBotNotificationJob,
    fetchDeleteBotNotificationResource,
    fetchPreviewBotGroupNotification,
    fetchSendBotGroupNotification,
    fetchUploadBotNotificationResource
  } from '@/api/bot-management'
  import { waitAdminTask } from '@/api/admin-task'
  import { useAuth } from '@/hooks/core/useAuth'

  const { hasAuth } = useAuth()

  const compositionOptions = [
    { value: 'PREFER_SINGLE', label: '优先同一条，必要时分片' },
    { value: 'REQUIRE_SINGLE', label: '每条逻辑消息必须同一条展示' },
    { value: 'ALLOW_SPLIT', label: '允许有序分片' }
  ] as const
  const newMessage = (): Api.BotManage.BotNotificationMessage => ({
    blocks: [{ type: 'TEXT', text: '', plainText: null, resourceId: null }],
    actions: [],
    composition: null
  })
  const newContent = (): Api.BotManage.BotNotificationContent => ({
    messages: [newMessage()],
    composition: 'PREFER_SINGLE',
    interaction: 'PREFER_NATIVE'
  })
  const groups = ref<Api.BotManage.BotGroup[]>([])
  const eligibleGroups = computed(() =>
    groups.value.filter((group) => group.enabled && group.bots.some((bot) => bot.enabled))
  )
  const scheduled = ref(false)
  const scheduledTime = ref<Date>()
  const jobs = ref<Api.BotManage.BotNotificationJob[]>([])
  const historyLoading = ref(false)
  const uploadedResourceIds = ref(new Set<string>())
  const jobStatusLabels: Record<Api.BotManage.BotNotificationJobStatus, string> = {
    SCHEDULED: '等待提交',
    SUBMITTING: '正在提交',
    RUNNING: '发送中',
    CANCEL_REQUESTED: '已请求取消',
    COMPLETED: '执行结束（查看回执）',
    CANCELLED: '已取消后续发送',
    FAILED: '未能发送',
    UNKNOWN: '结果未知，请核对'
  }
  const groupName = (id: number) =>
    groups.value.find((group) => group.id === id)?.name ?? String(id)
  const canCancel = (status: Api.BotManage.BotNotificationJobStatus) =>
    ['SCHEDULED', 'SUBMITTING', 'RUNNING'].includes(status)
  async function loadJobs() {
    if (!hasAuth('bot:notification:send')) return
    historyLoading.value = true
    try {
      jobs.value = await fetchGetBotNotificationJobs()
    } finally {
      historyLoading.value = false
    }
  }
  async function cancelJob(job: Api.BotManage.BotNotificationJob) {
    const confirmed = await ElMessageBox.confirm(
      '取消尚未开始的平台发送；已发出和结果未知的消息仍需核对。',
      '取消通知',
      { type: 'warning' }
    ).then(
      () => true,
      () => false
    )
    if (!confirmed) return
    await fetchCancelBotNotificationJob(job.id)
    await loadJobs()
  }
  const groupIds = ref<number[]>([])
  const mentionAll = ref(false)
  const content = ref(newContent())
  const submissionId = ref(crypto.randomUUID())
  const submitted = ref(false)
  const submittedRequest = ref<Api.BotManage.BotGroupNotificationRequest>()
  const previewSignature = ref('')
  const uploading = ref(false)
  const previewing = ref(false)
  const sending = ref(false)
  const errorMessage = ref('')
  const previews = ref<Api.BotManage.BotNotificationPreview[]>([])
  const report = ref<Api.BotManage.BotGroupNotificationReport>()
  const reportVisible = ref(false)
  const imageUrls = ref<Record<string, string>>({})
  const taskId = ref('')
  const progress = ref(0)
  const progressMessage = ref('')
  const blockCount = computed(() =>
    content.value.messages.reduce((total, message) => total + message.blocks.length, 0)
  )
  const canSubmit = computed(
    () =>
      (!scheduled.value ||
        Boolean(scheduledTime.value && scheduledTime.value.getTime() > Date.now())) &&
      groupIds.value.length > 0 &&
      groupIds.value.length <= 200 &&
      content.value.messages.every(
        (message) =>
          message.blocks.every((block) =>
            block.type === 'IMAGE' ? Boolean(block.resourceId) : Boolean(block.text?.trim())
          ) && message.actions.every((action) => action.label.trim() && action.value.trim())
      )
  )
  const statusLabels: Record<
    Api.BotManage.GroupDeliveryStatus,
    { label: string; type: 'success' | 'warning' | 'danger' | 'info' }
  > = {
    IN_PROGRESS: { label: '发送中', type: 'info' },
    SUCCEEDED: { label: '完整发送', type: 'success' },
    PARTIAL: { label: '部分发送', type: 'warning' },
    FAILED: { label: '明确失败', type: 'danger' },
    SKIPPED: { label: '跳过', type: 'info' },
    CANCELLED: { label: '已取消后续发送', type: 'info' },
    UNKNOWN: { label: '结果未知', type: 'warning' }
  }
  const deliveryStatusView = (status: string) =>
    statusLabels[status as Api.BotManage.GroupDeliveryStatus] ?? statusLabels.UNKNOWN
  const itemLabels = {
    ACCEPTED: '平台已接受',
    REJECTED: '平台明确拒绝',
    NOT_SENT: '未发送',
    UNKNOWN: '结果未知'
  }
  const actionPresentationLabels = {
    NATIVE: '原生交互',
    COMMAND_TEXT: '命令或链接文字',
    TEXT_FALLBACK: '原生交互不可用，降级文字',
    OMITTED_DISABLED: '策略禁用，已跳过',
    OMITTED_INFEASIBLE: '为保证正文与回复额度，已跳过'
  }
  function openReport(value: Api.BotManage.BotGroupNotificationReport | null | undefined) {
    if (!value) return
    report.value = value
    reportVisible.value = true
  }
  const request = (): Api.BotManage.BotGroupNotificationRequest => ({
    submissionId: submissionId.value,
    mentionAll: mentionAll.value,
    scheduledAt: scheduled.value && scheduledTime.value ? scheduledTime.value.toISOString() : null,
    groupIds: [...groupIds.value],
    content: {
      ...content.value,
      messages: content.value.messages.map((message) => ({
        ...message,
        composition: message.composition || null,
        blocks: message.blocks.map((block) => ({
          ...block,
          plainText: block.plainText?.trim() || null
        })),
        actions: message.actions.map((action) => ({ ...action }))
      }))
    }
  })
  const currentSignature = () =>
    JSON.stringify({
      submissionId: submissionId.value,
      groupIds: groupIds.value,
      mentionAll: mentionAll.value,
      content: content.value,
      scheduled: scheduled.value,
      scheduledTime: scheduledTime.value
    })
  function move<T>(items: T[], index: number, direction: number) {
    const next = index + direction
    if (next < 0 || next >= items.length) return
    ;[items[index], items[next]] = [items[next], items[index]]
  }
  function addBlock(message: Api.BotManage.BotNotificationMessage, type: 'TEXT' | 'MARKDOWN') {
    message.blocks.push({ type, text: '', plainText: null, resourceId: null })
  }
  async function uploadImage(message: Api.BotManage.BotNotificationMessage, file: UploadFile) {
    if (!file.raw || submitted.value || uploading.value || blockCount.value >= 32) return
    uploading.value = true
    try {
      const resource = await fetchUploadBotNotificationResource(file.raw)
      uploadedResourceIds.value.add(resource.id)
      imageUrls.value[resource.id] = URL.createObjectURL(file.raw)
      message.blocks.push({ type: 'IMAGE', text: null, plainText: null, resourceId: resource.id })
    } finally {
      uploading.value = false
    }
  }
  function removeBlock(message: Api.BotManage.BotNotificationMessage, index: number) {
    const resourceId = message.blocks[index].resourceId
    message.blocks.splice(index, 1)
    if (
      resourceId &&
      !content.value.messages.some((item) =>
        item.blocks.some((block) => block.resourceId === resourceId)
      )
    ) {
      void deleteDraftResource(resourceId)
    }
  }
  async function deleteDraftResource(id: string) {
    if (!uploadedResourceIds.value.has(id)) return
    uploadedResourceIds.value.delete(id)
    const url = imageUrls.value[id]
    if (url) {
      URL.revokeObjectURL(url)
      delete imageUrls.value[id]
    }
    try {
      await fetchDeleteBotNotificationResource(id)
    } catch {
      // TTL cleanup remains the fallback when the editor is closed offline.
    }
  }
  async function discardDraftResources() {
    const ids = [...uploadedResourceIds.value]
    await Promise.allSettled(ids.map((id) => deleteDraftResource(id)))
  }
  async function preview() {
    if (!canSubmit.value) {
      ElMessage.warning('请选择群组并填写完整内容')
      return
    }
    previewing.value = true
    try {
      const signature = currentSignature()
      const targets = await fetchPreviewBotGroupNotification(request())
      // 预览请求期间切换提醒或编辑内容，旧响应不能授权提交新草稿。
      if (signature !== currentSignature()) return
      previews.value = targets
      previewSignature.value = signature
    } finally {
      previewing.value = false
    }
  }
  async function send() {
    if (sending.value) return
    if (!submitted.value) {
      if (!canSubmit.value) return
      if (!previews.value.length || previewSignature.value !== currentSignature()) {
        ElMessage.warning('请先生成当前内容和目标对应的投递预览')
        return
      }
      const signature = currentSignature()
      if (
        mentionAll.value &&
        !scheduled.value &&
        !previews.value.some((target) => target.feasible)
      ) {
        ElMessage.warning('当前没有可发送全体提醒的群组，请检查 OneBot 绑定和在线状态')
        return
      }
      const summary = previews.value
        .map((target) =>
          target.feasible
            ? `${target.groupName} / ${target.platform} / ${target.botAccountId}：${target.messages.length} 条平台消息`
            : `${target.groupName}：不可发送，${target.reason}`
        )
        .join('\n')
      const confirmed = await ElMessageBox.confirm(
        `以下是最新可行性预览。发送前仍会重新检查目标状态。\n\n${summary}\n\n确认提交？`,
        mentionAll.value ? '确认通过 OneBot @全体成员' : '发送通知',
        {
          confirmButtonText: mentionAll.value ? '确认提醒全体' : '确认发送',
          cancelButtonText: '继续编辑',
          type: 'warning'
        }
      ).then(
        () => true,
        () => false
      )
      if (!confirmed || signature !== currentSignature()) return
      submittedRequest.value = request()
      submitted.value = true
    }
    sending.value = true
    errorMessage.value = ''
    try {
      const submission = await fetchSendBotGroupNotification(submittedRequest.value!)
      await discardDraftResources()
      taskId.value = submission.taskId ?? ''
      report.value = submission.report ?? undefined
      reportVisible.value = Boolean(report.value)
      await loadJobs()
      if (submission.status === 'SCHEDULED') {
        ElMessage.success('定时通知已保存，可在任务记录中查看或取消')
      } else if (
        submission.taskId &&
        ['SUBMITTING', 'RUNNING', 'CANCEL_REQUESTED'].includes(submission.status)
      ) {
        const event = await waitAdminTask<Api.BotManage.BotGroupNotificationReport>(
          submission.taskId,
          (event) => {
            progress.value = event.percent
            progressMessage.value = event.message
          }
        )
        report.value = event.result
        reportVisible.value = Boolean(report.value)
        await loadJobs()
      } else if (submission.error) {
        errorMessage.value = submission.error
      }
    } catch (error) {
      errorMessage.value = `${error instanceof Error ? error.message : '无法取得投递结果'}。请沿用本次提交编号查询，核对后再决定是否新建通知。`
    } finally {
      sending.value = false
    }
  }
  function releaseImages() {
    Object.values(imageUrls.value).forEach((url) => URL.revokeObjectURL(url))
    imageUrls.value = {}
  }
  async function reset() {
    await discardDraftResources()
    releaseImages()
    scheduled.value = false
    scheduledTime.value = undefined
    content.value = newContent()
    groupIds.value = []
    mentionAll.value = false
    submissionId.value = crypto.randomUUID()
    submitted.value = false
    submittedRequest.value = undefined
    previewSignature.value = ''
    report.value = undefined
    reportVisible.value = false
    previews.value = []
    errorMessage.value = ''
    taskId.value = ''
    progress.value = 0
  }
  watch(
    [content, groupIds, mentionAll, scheduled, scheduledTime],
    () => {
      previews.value = []
      previewSignature.value = ''
    },
    { deep: true }
  )
  // 从群组管理返回时刷新绑定能力，保留草稿内容，要求重新预览已变更的投递目标。
  let needsGroupRefresh = false
  const refreshGroups = async () => {
    groups.value = await fetchGetBotGroupList()
  }
  onMounted(async () => {
    await Promise.all([refreshGroups(), loadJobs()])
  })
  onDeactivated(() => {
    needsGroupRefresh = true
  })
  onActivated(async () => {
    if (!needsGroupRefresh) return
    needsGroupRefresh = false
    if (!submitted.value) {
      previews.value = []
      previewSignature.value = ''
    }
    await refreshGroups()
  })
  onBeforeUnmount(() => {
    releaseImages()
    void discardDraftResources()
  })
</script>

<style scoped lang="scss">
  .notification-editor {
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding-bottom: 20px;
  }

  .editor-section {
    padding: 20px 0;
    border-bottom: 1px solid var(--el-border-color-light);
  }

  .editor-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }

  .row-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .row-actions :deep(.el-button + .el-button) {
    margin-left: 0;
  }

  .message-add-actions {
    justify-content: flex-start;
  }

  .policy-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }

  .message-card,
  .preview-target {
    padding: 16px;
    margin: 16px 0;
    border: 1px solid var(--el-border-color-light);
    border-radius: 8px;
  }

  .block-editor,
  .preview-message {
    padding: 12px;
    margin: 12px 0;
    background: var(--el-fill-color-light);
    border-radius: 6px;
  }

  .markdown-preview {
    padding: 10px;
    margin-top: 10px;
    background: var(--el-fill-color-lighter);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
  }

  .action-editor {
    display: grid;
    grid-template-columns: 120px 150px minmax(180px, 1fr) auto auto;
    gap: 8px;
    align-items: center;
    margin: 12px 0;
  }

  .notification-image {
    max-width: 100%;
    max-height: 240px;
    object-fit: contain;
  }

  pre {
    font: inherit;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  @media (width <= 768px) {
    .policy-grid,
    .action-editor {
      grid-template-columns: 1fr;
    }
  }
</style>
