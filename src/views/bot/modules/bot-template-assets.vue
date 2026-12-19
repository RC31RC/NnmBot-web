<template>
  <section v-loading="loading" class="template-assets">
    <div class="template-assets__toolbar">
      <ElUpload
        v-auth="'bot:command:update'"
        accept="image/png,image/jpeg"
        :show-file-list="false"
        :disabled="loading || uploading"
        :http-request="upload"
      >
        <ElButton type="primary" :loading="uploading">
          <ArtSvgIcon icon="ri:image-add-line" class="mr-1" />上传图片
        </ElButton>
      </ElUpload>
      <span class="text-xs text-g-600">PNG / JPEG，最大 256 KB，长边 1024 px</span>
      <ElButton class="ml-auto" :loading="loading" @click="load">刷新</ElButton>
    </div>
    <ul v-if="images.length" class="template-assets__list" aria-label="主题素材">
      <li v-for="asset in images" :key="asset.uri" class="template-assets__row">
        <ElImage
          class="template-assets__image"
          :src="asset.uri"
          :preview-src-list="[asset.uri]"
          fit="contain"
          loading="lazy"
          alt="模板素材预览"
          preview-teleported
          hide-on-click-modal
        >
          <template #error>
            <ArtSvgIcon
              class="template-assets__image-error"
              icon="ri:image-line"
              aria-label="图片无法加载"
            />
          </template>
        </ElImage>
        <div class="min-w-0">
          <ElInput :model-value="asset.uri" aria-label="图片 URI" readonly />
          <p class="m-0 mt-1 text-xs text-g-600">
            {{ asset.upload ? `${(asset.upload.size / 1024).toFixed(1)} KB` : '内置图片' }}
          </p>
        </div>
        <div class="template-assets__actions">
          <ElButton plain @click="copyUri(asset.uri)">复制 URI</ElButton>
          <ElButton
            v-if="asset.upload"
            v-auth="'bot:command:update'"
            type="danger"
            plain
            circle
            title="删除图片"
            aria-label="删除图片"
            :loading="deletingAssetId === asset.upload.id"
            :disabled="loading || deletingAssetId != null"
            @click="deleteAsset(asset.upload)"
          >
            <ArtSvgIcon icon="ri:delete-bin-5-line" aria-hidden="true" />
          </ElButton>
        </div>
      </li>
    </ul>
    <ElEmpty v-else-if="!loading" description="暂无素材" :image-size="68" />
  </section>
</template>

<script setup lang="ts">
  import {
    fetchDeleteBotTemplateAsset,
    fetchGetBotTemplateAssets,
    fetchUploadBotTemplateAsset
  } from '@/api/bot-management'
  import { useClipboard } from '@vueuse/core'
  import type { UploadRequestOptions } from 'element-plus'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { computed, onMounted, ref } from 'vue'

  const props = defineProps<{ themeId: number; builtInUris: string[] }>()
  type Asset = Api.BotManage.BotTemplateAsset
  const assets = ref<Asset[]>([])
  const images = computed(() => [
    ...assets.value.map((upload) => ({ uri: upload.uri, upload })),
    ...props.builtInUris.map((uri) => ({ uri, upload: undefined }))
  ])
  const loading = ref(false)
  const uploading = ref(false)
  const deletingAssetId = ref<string>()
  const { copy } = useClipboard({ legacy: true })

  async function load() {
    if (loading.value || uploading.value || deletingAssetId.value) return
    loading.value = true
    try {
      assets.value = await fetchGetBotTemplateAssets(props.themeId)
    } finally {
      loading.value = false
    }
  }

  async function upload({ file }: UploadRequestOptions) {
    uploading.value = true
    try {
      const asset = await fetchUploadBotTemplateAsset(props.themeId, file)
      assets.value = [asset, ...assets.value.filter((entry) => entry.id !== asset.id)]
      return asset
    } finally {
      uploading.value = false
    }
  }

  async function copyUri(uri: string) {
    await copy(uri)
    ElMessage.success('已复制图片 URI')
  }

  async function deleteAsset(asset: Asset) {
    deletingAssetId.value = asset.id
    try {
      const confirmed = await ElMessageBox.confirm(
        '删除后，使用此 URI 的模板将无法加载这张图片。',
        '删除素材',
        { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
      ).then(
        () => true,
        () => false
      )
      if (!confirmed) return
      await fetchDeleteBotTemplateAsset(props.themeId, asset.id)
      assets.value = assets.value.filter((entry) => entry.id !== asset.id)
      ElMessage.success('已删除图片')
    } finally {
      deletingAssetId.value = undefined
    }
  }

  onMounted(load)
</script>

<style scoped lang="scss">
  .template-assets__toolbar,
  .template-assets__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .template-assets__list {
    max-height: min(56dvh, 540px);
    padding: 0 4px 0 0;
    margin: 12px 0 0;
    overflow-y: auto;
    list-style: none;
  }

  .template-assets__row {
    display: grid;
    grid-template-columns: 62px minmax(0, 1fr) auto;
    gap: 12px;
    align-items: center;
    padding-block: 10px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .template-assets__image {
    display: grid;
    place-items: center;
    width: 62px;
    height: 62px;
    padding: 4px;
    overflow: hidden;
    background: var(--el-fill-color-light);
    border-radius: 8px;
  }

  .template-assets__image-error {
    font-size: 24px;
    color: var(--el-text-color-placeholder);
  }

  .template-assets__actions :deep(.el-button + .el-button) {
    margin-left: 0;
  }

  @media (width <= 550px) {
    .template-assets__row {
      grid-template-columns: 62px minmax(0, 1fr);
    }

    .template-assets__actions {
      grid-column: 2;
    }
  }
</style>
