<template>
  <div
    v-if="items.length"
    class="art-scroll-tag-list"
    role="region"
    tabindex="0"
    :aria-label="label"
  >
    <ElTag v-for="item in items" :key="item.key" effect="plain" :title="item.label">
      {{ item.label }}
    </ElTag>
  </div>
  <span v-else class="text-g-600">{{ emptyText }}</span>
</template>

<script setup lang="ts">
  withDefaults(
    defineProps<{
      items: readonly { key: string | number; label: string }[]
      label: string
      emptyText?: string
    }>(),
    { emptyText: '-' }
  )
</script>

<style scoped>
  .art-scroll-tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-content: flex-start;
    max-height: 80px;
    overflow: auto;
    scrollbar-gutter: stable;
  }

  .art-scroll-tag-list :deep(.el-tag) {
    max-width: 100%;
  }

  .art-scroll-tag-list :deep(.el-tag__content) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
