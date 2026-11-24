<template>
  <div class="forum-publish page-content">
    <div class="forum-publish__shell">
      <div class="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 class="m-0 text-xl font-medium">
            {{ editing ? t('menus.warframe.forumDetail') : t('menus.warframe.forumPublish') }}
          </h2>
          <p class="m-0 mt-1 text-sm text-g-600">{{ t('warframe.forum.formDescription') }}</p>
        </div>
        <ElButton text @click="goBack">
          <ArtSvgIcon icon="ri:arrow-left-line" class="mr-1" />
          {{ t('warframe.forum.back') }}
        </ElButton>
      </div>

      <ElSkeleton v-if="loading" :rows="12" animated />
      <ElForm
        v-else
        ref="formRef"
        :model="form"
        :rules="rules"
        :disabled="editing && !articleEditable"
        label-width="110px"
        class="forum-publish__form art-card"
        @submit.prevent="submit"
      >
        <ElAlert
          v-if="editing && !articleEditable"
          :title="t('warframe.forum.operationDenied')"
          type="warning"
          show-icon
          :closable="false"
          class="mb-5"
        />
        <ElFormItem :label="t('warframe.forum.title')" prop="title">
          <ElInput
            v-model.trim="form.title"
            maxlength="200"
            show-word-limit
            :placeholder="t('warframe.forum.titlePlaceholder')"
          />
        </ElFormItem>
        <ElFormItem :label="t('warframe.forum.slug')" prop="slug">
          <ElInput
            v-model.trim="form.slug"
            maxlength="160"
            :placeholder="t('warframe.forum.slugPlaceholder')"
          />
        </ElFormItem>
        <ElRow :gutter="18">
          <ElCol :xs="24" :sm="12">
            <ElFormItem :label="t('warframe.forum.category')">
              <ElSelect
                v-model="form.category"
                clearable
                filterable
                :allow-create="metadataInitializationAllowed"
                :placeholder="t('warframe.forum.categoryPlaceholder')"
                class="w-full"
              >
                <ElOption
                  v-for="category in categoryOptions"
                  :key="category"
                  :label="category"
                  :value="category"
                />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol :xs="24" :sm="12">
            <ElFormItem :label="t('warframe.forum.sortOrder')">
              <ElInputNumber
                v-model="form.sortOrder"
                :min="0"
                :max="999999"
                controls-position="right"
                class="w-full"
              />
            </ElFormItem>
          </ElCol>
        </ElRow>
        <ElFormItem :label="t('warframe.forum.tags')">
          <ElSelect
            v-model="form.tags"
            multiple
            filterable
            :allow-create="metadataInitializationAllowed"
            clearable
            collapse-tags
            collapse-tags-tooltip
            :placeholder="t('warframe.forum.tagsPlaceholder')"
            class="w-full"
          >
            <ElOption v-for="tag in tagOptions" :key="tag" :label="tag" :value="tag" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem :label="t('warframe.forum.summary')">
          <ElInput
            v-model="form.summary"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            resize="vertical"
          />
        </ElFormItem>
        <ElFormItem :label="t('warframe.forum.coverUrl')">
          <div class="forum-publish__cover-field">
            <div class="forum-publish__cover-actions">
              <ElInput
                v-model.trim="form.coverUrl"
                maxlength="1000"
                :placeholder="t('warframe.forum.coverUrlPlaceholder')"
              />
              <ElUpload
                accept="image/*"
                :show-file-list="false"
                :http-request="uploadCover"
                :disabled="uploadingCover"
              >
                <ElButton :loading="uploadingCover">
                  <ArtSvgIcon icon="ri:image-add-line" class="mr-1" />
                  {{ t('warframe.forum.uploadCover') }}
                </ElButton>
              </ElUpload>
              <ElButton
                v-if="form.coverUrl"
                circle
                :title="t('warframe.forum.removeCover')"
                @click="form.coverUrl = ''"
              >
                <ArtSvgIcon icon="ri:delete-bin-line" />
              </ElButton>
            </div>
            <ElImage
              v-if="form.coverUrl"
              :src="form.coverUrl"
              fit="cover"
              class="forum-publish__cover-preview"
              :preview-src-list="[form.coverUrl]"
              preview-teleported
            />
          </div>
        </ElFormItem>
        <ElFormItem :label="t('warframe.forum.content')" prop="contentHtml">
          <ArtWangEditor
            v-model="form.contentHtml"
            height="520px"
            :upload-config="editorUploadConfig"
          />
        </ElFormItem>
        <ElFormItem :label="t('warframe.forum.attachments')">
          <div class="forum-publish__attachments">
            <ElUpload
              :show-file-list="false"
              :http-request="uploadAttachment"
              :disabled="uploadingAttachment"
            >
              <ElButton :loading="uploadingAttachment">
                <ArtSvgIcon icon="ri:attachment-2" class="mr-1" />
                {{ t('warframe.forum.uploadAttachment') }}
              </ElButton>
            </ElUpload>
            <span class="text-sm text-g-600">{{ t('warframe.forum.attachmentHint') }}</span>
          </div>
        </ElFormItem>
        <ElFormItem :label="t('warframe.forum.status')">
          <ElSwitch
            v-model="form.enabled"
            :active-text="t('warframe.forum.enabled')"
            :inactive-text="t('warframe.forum.disabled')"
          />
        </ElFormItem>
        <div class="flex justify-end gap-2">
          <ElButton @click="goBack">{{ t('warframe.forum.cancel') }}</ElButton>
          <ElButton v-if="canSave" type="primary" :loading="saving" @click="submit">
            <ArtSvgIcon icon="ri:save-line" class="mr-1" />
            {{ t('warframe.forum.save') }}
          </ElButton>
        </div>
      </ElForm>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ADMIN_API_PREFIX } from '@/utils/http'
  import {
    fetchCreateWarframeForumArticle,
    fetchGetWarframeForumArticle,
    fetchGetWarframeForumArticleOptions,
    fetchUpdateWarframeForumArticle,
    fetchUploadWarframeForumFile
  } from '@/api/warframe'
  import { useAuth } from '@/hooks/core/useAuth'
  import { ElMessage } from 'element-plus'
  import type { FormInstance, FormRules, UploadRequestOptions } from 'element-plus'
  import { computed, reactive, ref, watch } from 'vue'
  import { useI18n } from 'vue-i18n'

  defineOptions({ name: 'WarframeForumPublish' })

  type Form = Omit<Api.Warframe.ForumArticleSaveDTO, 'tags'> & {
    tags: string[]
  }
  const route = useRoute()
  const router = useRouter()
  const { t } = useI18n()
  const { hasAuth } = useAuth()
  const formRef = ref<FormInstance>()
  const saving = ref(false)
  const loading = ref(false)
  const uploadingAttachment = ref(false)
  const uploadingCover = ref(false)
  const articleEditable = ref(true)
  const categoryOptions = ref<string[]>([])
  const tagOptions = ref<string[]>([])
  const metadataInitializationAllowed = ref(false)
  const editorUploadConfig = {
    server: `${ADMIN_API_PREFIX}/warframe/forum/files/upload`,
    isCustomUpload: true,
    maxFileSize: 50 * 1024 * 1024,
    maxNumberOfFiles: 10
  }
  const editingId = computed(() => {
    const rawId = route.query.id
    return typeof rawId === 'string' && rawId.trim() ? rawId.trim() : undefined
  })
  const editing = computed(() => Boolean(editingId.value))
  const canSave = computed(() =>
    editing.value ? articleEditable.value : hasAuth('warframe:forum:create')
  )
  const form = reactive<Form>(createEmptyForm())

  const rules: FormRules<Form> = {
    title: [{ required: true, message: t('warframe.forum.titleRequired'), trigger: 'blur' }],
    slug: [{ required: true, message: t('warframe.forum.slugRequired'), trigger: 'blur' }],
    contentHtml: [
      { required: true, message: t('warframe.forum.contentRequired'), trigger: 'change' }
    ]
  }

  function createEmptyForm(): Form {
    return {
      slug: '',
      title: '',
      summary: '',
      tags: [],
      category: '',
      coverUrl: '',
      contentHtml: '',
      contentMarkdown: '',
      enabled: true,
      sortOrder: 0
    }
  }

  const resetForm = () => {
    Object.assign(form, createEmptyForm())
    articleEditable.value = true
    formRef.value?.clearValidate()
  }

  const load = async (id = editingId.value) => {
    if (!id) {
      loading.value = false
      return
    }
    loading.value = true
    try {
      const article = await fetchGetWarframeForumArticle(id)
      if (editingId.value !== id) return
      articleEditable.value = article.editable
      Object.assign(form, {
        slug: article.slug,
        title: article.title,
        summary: article.summary || '',
        tags: splitTags(article.tags),
        category: article.category || '',
        coverUrl: article.coverUrl || '',
        contentHtml: article.contentHtml || '',
        contentMarkdown: article.contentMarkdown || '',
        enabled: article.enabled,
        sortOrder: article.sortOrder
      })
    } catch {
      ElMessage.error(t('warframe.forum.loadFailed'))
    } finally {
      if (editingId.value === id) loading.value = false
    }
  }

  const loadOptions = async () => {
    const options = await fetchGetWarframeForumArticleOptions()
    categoryOptions.value = options.categories
    tagOptions.value = options.tags
    metadataInitializationAllowed.value = options.metadataInitializationAllowed
  }

  const goBack = () => router.push({ name: 'WarframeForum' })

  const uploadAttachment = async ({ file }: UploadRequestOptions) => {
    uploadingAttachment.value = true
    try {
      const uploaded = await fetchUploadWarframeForumFile(file)
      const name = escapeHtml(uploaded.name)
      const url = escapeHtml(uploaded.url)
      form.contentHtml = `${form.contentHtml}<p><a href="${url}" target="_blank" rel="noopener noreferrer">${name}</a></p>`
      ElMessage.success(t('warframe.forum.attachmentUploaded'))
    } finally {
      uploadingAttachment.value = false
    }
  }

  const uploadCover = async ({ file }: UploadRequestOptions) => {
    if (!file.type.startsWith('image/')) {
      ElMessage.error(t('warframe.forum.coverImageOnly'))
      return
    }
    uploadingCover.value = true
    try {
      const uploaded = await fetchUploadWarframeForumFile(file)
      form.coverUrl = uploaded.url
      ElMessage.success(t('warframe.forum.coverUploaded'))
    } finally {
      uploadingCover.value = false
    }
  }

  const escapeHtml = (value: string) =>
    value.replace(
      /[&<>"']/g,
      (character) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        })[character] || character
    )

  const submit = async () => {
    if (!formRef.value) return
    const valid = await formRef.value.validate().catch(() => false)
    if (!valid) return

    saving.value = true
    try {
      const payload = {
        ...form,
        slug: form.slug.trim(),
        title: form.title.trim(),
        tags: form.tags.join(', '),
        contentHtml: form.contentHtml.trim()
      }
      if (editingId.value) {
        await fetchUpdateWarframeForumArticle(editingId.value, payload)
        ElMessage.success(t('warframe.forum.updateSuccess'))
      } else {
        await fetchCreateWarframeForumArticle(payload)
        ElMessage.success(t('warframe.forum.createSuccess'))
      }
      goBack()
    } finally {
      saving.value = false
    }
  }

  watch(
    editingId,
    () => {
      resetForm()
      void loadOptions()
      void load()
    },
    { immediate: true }
  )

  const splitTags = (tags?: string) =>
    (tags || '')
      .split(/[,，、\s]+/)
      .map((tag) => tag.trim())
      .filter(Boolean)
</script>

<style scoped>
  .forum-publish__shell {
    max-width: 1080px;
    margin: 0 auto;
  }

  .forum-publish__form {
    padding: 24px;
  }

  .forum-publish__attachments {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .forum-publish__cover-field {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    min-width: 0;
  }

  .forum-publish__cover-actions {
    display: flex;
    gap: 8px;
    align-items: center;
    width: 100%;
    min-width: 0;
  }

  .forum-publish__cover-actions :deep(.el-input) {
    flex: 1;
  }

  .forum-publish__cover-preview {
    width: min(100%, 360px);
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border: 1px solid var(--art-border-color);
    border-radius: 6px;
  }

  @media (width <= 768px) {
    .forum-publish__form {
      padding: 16px;
    }

    .forum-publish__cover-actions {
      flex-wrap: wrap;
    }
  }
</style>
