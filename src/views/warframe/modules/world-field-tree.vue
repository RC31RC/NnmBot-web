<template>
  <div class="field-tree" :style="{ '--field-indent': Math.min(level, 6) * 10 + 'px' }">
    <div v-if="!path" class="field-tree-header">
      <strong>字段</strong>
      <strong>{{ comparison ? '原始值' : '业务值' }}</strong>
      <strong v-if="comparison">解析后</strong>
      <strong v-if="comparison">状态</strong>
    </div>
    <div v-for="row in rows" :key="row.key" class="field-node">
      <div
        class="field-row"
        :class="{ 'field-row--review': row.issues.length, 'field-row--single': !comparison }"
      >
        <div class="field-name" :title="row.path">
          <button
            v-if="row.branch"
            type="button"
            class="field-toggle"
            :aria-expanded="isOpen(row)"
            @click="toggle(row)"
          >
            <span aria-hidden="true">{{ isOpen(row) ? '▾' : '▸' }}</span>
            <span>{{ row.label }}</span>
          </button>
          <code v-else>{{ row.label }}</code>
          <small>{{
            typeLabel(
              row.shown === undefined ? (row.raw === undefined ? row.parsed : row.raw) : row.shown
            )
          }}</small>
        </div>
        <code class="field-value">{{ formatValue(comparison ? row.raw : row.parsed) }}</code>
        <code v-if="comparison" class="field-value">{{ formatValue(row.shown) }}</code>
        <div v-if="comparison" class="field-status">
          <ElTag v-if="row.issues.length" type="warning" size="small" effect="plain">
            {{ row.issues[0].status }}
          </ElTag>
          <ElTag v-else-if="row.branch && row.pending" type="warning" effect="plain" size="small">
            {{ row.pending }} 项待核对
          </ElTag>
          <span v-else-if="!row.branch">{{ row.status }}</span>
        </div>
      </div>
      <div
        v-if="row.issues.length || row.matchedKey || (!row.branch && row.showIntermediate)"
        class="field-detail"
      >
        <div v-if="row.matchedKey" class="field-diagnostic">
          <span>命中身份</span> <code>{{ row.matchedKey }}</code>
        </div>
        <div v-for="(issue, index) in row.issues" :key="index" class="field-diagnostic">
          <span v-if="index">{{ issue.status }} · {{ issue.reference }}</span>
          <div v-if="issue.candidates?.length">
            <span>候选</span>
            <code v-for="candidate in issue.candidates" :key="candidate">{{ candidate }}</code>
          </div>
        </div>
        <details v-if="!row.branch && row.showIntermediate">
          <summary>业务中间值</summary>
          <code>{{ formatValue(row.parsed) }}</code>
        </details>
      </div>
      <WorldFieldTree
        v-if="row.branch && isOpen(row)"
        :sources="row.sources"
        :path="row.path"
        :level="level + 1"
        :comparison="comparison"
        :resolutions="resolutions"
      />
    </div>
    <p v-if="!path && !rows.length" class="field-empty">此分区暂无可检查字段</p>
  </div>
</template>

<script setup lang="ts">
  import { computed, reactive } from 'vue'
  import {
    buildFieldRows,
    formatValue,
    typeLabel,
    type WorldFieldSource,
    type WorldFieldRow
  } from './world-field-rows'

  defineOptions({ name: 'WorldFieldTree' })

  const props = withDefaults(
    defineProps<{
      sources: WorldFieldSource[]
      path?: string
      comparison?: boolean
      level?: number
      resolutions?: Api.Warframe.WorldStateResolutionVO[]
    }>(),
    { path: '', comparison: false, level: 0, resolutions: () => [] }
  )
  const rows = computed(() => buildFieldRows(props.sources, props.path, props.resolutions))
  const expansion = reactive(new Map<string, boolean>())
  const isOpen = (row: WorldFieldRow) =>
    expansion.get(row.key) ??
    (row.pending > 0 || (!props.path && (!props.comparison || row.key === 'items')))
  const toggle = (row: WorldFieldRow) => expansion.set(row.key, !isOpen(row))
</script>

<style scoped>
  .field-tree {
    min-width: 0;

    --field-columns: minmax(145px, 1.1fr) minmax(0, 1.55fr) minmax(0, 1.55fr) minmax(96px, 0.65fr);
  }

  .field-tree-header,
  .field-row {
    display: grid;
    grid-template-columns: var(--field-columns);
    gap: 10px;
    align-items: start;
    padding: 8px 10px;
  }

  .field-tree-header {
    font-size: 12px;
    background: var(--el-fill-color-light);
    border-bottom: 1px solid var(--el-border-color);
  }

  .field-tree-header:has(> :nth-child(2):last-child),
  .field-row--single {
    grid-template-columns: minmax(145px, 1fr) minmax(0, 3fr);
  }

  .field-row {
    min-width: 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .field-row--review,
  .field-detail:has(.field-diagnostic > div) {
    background: var(--el-color-warning-light-9);
  }

  .field-name {
    display: flex;
    flex-direction: column;
    gap: 2px;
    align-items: flex-start;
    min-width: 0;
    padding-inline-start: var(--field-indent);
    overflow-wrap: anywhere;
  }

  .field-name small,
  .field-status,
  .field-detail,
  .field-empty {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .field-toggle {
    display: inline-flex;
    gap: 6px;
    min-width: 0;
    font-family: var(--el-font-family);
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .field-value,
  .field-detail code {
    min-width: 0;
    font-size: 12px;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .field-detail {
    padding: 3px 10px 7px;
  }

  .field-diagnostic code {
    display: inline-block;
    margin: 2px 7px;
  }

  .field-empty {
    padding: 12px;
  }

  @media (width <= 680px) {
    .field-tree {
      --field-columns: minmax(82px, 1fr) minmax(0, 1fr) minmax(0, 1fr);
    }

    .field-tree-header > :nth-child(4) {
      display: none;
    }

    .field-status {
      grid-column: 1 / -1;
    }

    .field-name {
      padding-inline-start: min(var(--field-indent), 24px);
    }
  }
</style>
