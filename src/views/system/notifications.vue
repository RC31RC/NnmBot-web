<template>
  <div class="p-5">
    <ElCard header="发布管理通知" class="max-w-3xl">
      <ElAlert
        title="仅超级管理员可发布，消息会发送给当前已启用的后台管理员。每条通知独立设置有效期。"
        type="info"
        :closable="false"
        class="mb-5"
      />
      <ElForm label-width="90px" :model="form" @submit.prevent>
        <ElFormItem label="标题" required>
          <ElInput v-model="form.title" maxlength="200" show-word-limit placeholder="通知标题" />
        </ElFormItem>
        <ElFormItem label="内容" required>
          <ElInput
            v-model="form.content"
            type="textarea"
            :rows="5"
            maxlength="4000"
            show-word-limit
            placeholder="通知正文"
          />
        </ElFormItem>
        <ElFormItem label="有效期至" required>
          <ElDatePicker v-model="form.expiresAt" type="datetime" placeholder="选择失效时间" />
        </ElFormItem>
        <ElFormItem>
          <ElButton
            v-auth="'system:notification:publish'"
            type="primary"
            :loading="publishing"
            @click="publish"
            >发布通知</ElButton
          >
        </ElFormItem>
      </ElForm>
    </ElCard>
    <ElCard header="我收到的通知" class="max-w-3xl mt-5">
      <ElButton class="mb-3" @click="reload">刷新列表</ElButton>
      <ElTable :data="notices" :loading="loading" row-key="id">
        <ElTableColumn prop="title" label="标题" min-width="200" />
        <ElTableColumn prop="content" label="内容" min-width="250" show-overflow-tooltip />
        <ElTableColumn label="有效期至" width="190">
          <template #default="{ row }">{{ new Date(row.expiresAt).toLocaleString() }}</template>
        </ElTableColumn>
      </ElTable>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import { onMounted, reactive, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import { mittBus } from '@/utils/sys'
  import { fetchAdminNoticeHistory, publishAdminNotice, type AdminNotice } from '@/api/admin-notice'

  const form = reactive({
    title: '',
    content: '',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
  })
  const notices = ref<AdminNotice[]>([])
  const loading = ref(false)
  const publishing = ref(false)
  const reload = async () => {
    loading.value = true
    try {
      notices.value = (await fetchAdminNoticeHistory('NOTICE', 1, 100)).records
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '读取通知失败')
    } finally {
      loading.value = false
    }
  }
  const publish = async () => {
    if (
      !form.title.trim() ||
      !form.content.trim() ||
      !form.expiresAt ||
      form.expiresAt.getTime() <= Date.now()
    ) {
      ElMessage.warning('请填写标题、正文及未来的到期时间')
      return
    }
    publishing.value = true
    try {
      await publishAdminNotice(form.title.trim(), form.content.trim(), form.expiresAt.toISOString())
      mittBus.emit('adminNoticePublished')
      ElMessage.success('通知已发布')
      form.title = ''
      form.content = ''
      await reload()
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '发布通知失败')
    } finally {
      publishing.value = false
    }
  }
  onMounted(() => {
    void reload()
  })
</script>
