<template>
  <ElTable :data="rows" border max-height="540" class="w-full" empty-text="当前没有符合条件的数据">
    <slot name="columns">
      <ElTableColumn
        v-for="column in visibleColumns"
        :key="column"
        :label="labelForWorldData(column)"
        min-width="150"
        show-overflow-tooltip
      >
        <template #default="{ row }">{{ formatWorldData(row[column]).slice(0, 180) }}</template>
      </ElTableColumn>
    </slot>
    <ElTableColumn label="操作" width="90" fixed="right">
      <template #default="{ row }"
        ><ElButton link type="primary" @click="selected = row">详情</ElButton></template
      >
    </ElTableColumn>
  </ElTable>
  <ElDialog
    :model-value="selected !== undefined"
    title="解析数据详情"
    width="min(960px, 94vw)"
    append-to-body
    @close="selected = undefined"
  >
    <ElScrollbar max-height="65vh">
      <ElDescriptions v-if="selected" :column="1" border>
        <ElDescriptionsItem v-for="(value, key) in visibleDetails" :key="key">
          <template #label>
            <span>{{ labelForWorldData(String(key)) }}</span>
            <small class="block text-g-500">{{ key }}</small>
          </template>
          <WorldDataValue :value="value" />
        </ElDescriptionsItem>
      </ElDescriptions>
    </ElScrollbar>
  </ElDialog>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import WorldDataValue from './world-data-value.vue'
  import { formatWorldData, isWorldDisplayIdentifier, labelForWorldData } from './world-data-fields'
  const props = defineProps<{ rows: Record<string, unknown>[]; columns?: string[] }>()
  const selected = ref<Record<string, unknown>>()
  const visibleDetails = computed(() =>
    Object.fromEntries(
      Object.entries(selected.value ?? {}).filter(([key]) => !isWorldDisplayIdentifier(key))
    )
  )
  const visibleColumns = computed(() =>
    (props.columns ?? [...new Set(props.rows.flatMap((row) => Object.keys(row)))]).filter(
      (key) => !isWorldDisplayIdentifier(key)
    )
  )
</script>
