<template>
  <div class="world-resolution-notes" role="status" aria-label="待确认解析">
    <strong>待确认解析 · {{ entries.length }} 项</strong>
    <p class="world-resolution-hint"
      >其余字段已按当前数据展示；以下字段保留解析结果与原始值供核对。</p
    >
    <div
      v-for="(entry, index) in entries"
      :key="`${entry.fieldPath}-${entry.reference}-${index}`"
      class="world-resolution-row"
    >
      <span class="world-resolution-path">{{ entry.fieldPath }}</span>
      <ElTag size="small" type="warning" effect="plain">{{ entry.status }}</ElTag>
      <span v-if="entry.resolvedValue">已解析：{{ entry.resolvedValue }}</span>
      <span>原始值：{{ entry.reference }}</span>
      <span v-if="entry.candidates?.length">候选：{{ entry.candidates.join('、') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
  defineOptions({ name: 'WorldStateResolutionNotes' })
  defineProps<{ entries: Api.Warframe.WorldStateResolutionVO[] }>()
</script>

<style scoped>
  .world-resolution-notes {
    display: grid;
    gap: 8px;
    padding: 12px;
    margin: 14px 0;
    overflow-wrap: anywhere;
    background: var(--el-color-warning-light-9);
    border: 1px solid var(--el-color-warning-light-5);
    border-radius: 8px;
  }

  .world-resolution-hint {
    margin: 0;
    color: var(--el-text-color-secondary);
  }

  .world-resolution-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    align-items: center;
  }

  .world-resolution-row + .world-resolution-row {
    padding-top: 8px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .world-resolution-path {
    font-weight: 600;
  }
</style>
