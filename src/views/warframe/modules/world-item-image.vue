<template>
  <span
    v-if="images.length"
    class="world-item-image"
    :class="{ 'is-stacked': images.length > 1, 'has-backdrop': backdrop && images.length === 1 }"
  >
    <ElImage
      v-for="(url, index) in images"
      :key="index"
      :src="url"
      fit="contain"
      alt=""
      :loading="loading"
    >
      <template #error><span /></template>
    </ElImage>
  </span>
</template>

<script setup lang="ts">
  import { computed } from 'vue'

  const props = defineProps<{
    src?: unknown
    layers?: unknown
    loading?: 'eager' | 'lazy'
    backdrop?: boolean
  }>()
  const isImageUrl = (url: unknown): url is string =>
    typeof url === 'string' && /^https:\/\//i.test(url)
  const images = computed(() => {
    const layers = Array.isArray(props.layers) ? props.layers.filter(isImageUrl).slice(0, 2) : []
    return layers.length ? layers : isImageUrl(props.src) ? [props.src] : []
  })
</script>

<style scoped>
  .world-item-image {
    position: relative;
    display: inline-block;
    flex-shrink: 0;
    width: 1em;
    height: 1em;
    vertical-align: middle;
  }

  .world-item-image--currency {
    display: inline-flex;
    width: 32px;
    height: 32px;
  }

  .el-image {
    width: 100%;
    height: 100%;
  }

  .has-backdrop {
    min-width: 20px;
    min-height: 20px;
  }

  .has-backdrop :deep(.el-image__inner) {
    box-sizing: border-box;
    padding: 2px;
    background-color: #64748b;
    border-radius: 5px;
  }

  .is-stacked .el-image {
    position: absolute;
    inset: 0 auto auto 0;
    width: 73%;
    height: 83%;
  }

  .is-stacked .el-image + .el-image {
    inset: auto 0 0 auto;
  }
</style>
