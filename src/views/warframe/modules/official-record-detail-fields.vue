<template>
  <div class="official-detail-fields">
    <ArtFormField
      v-for="field in presentFields"
      :key="field.key"
      :label="field.label"
      :field-key="field.key"
    >
      <ElTag v-if="modelValue[field.key] === null" type="info">null</ElTag>
      <div v-else-if="Array.isArray(modelValue[field.key])" class="official-detail-collection">
        <ElEmpty
          v-if="!asArray(modelValue[field.key]).length"
          description="空列表"
          :image-size="48"
        />
        <ElCollapse v-else>
          <ElCollapseItem
            v-for="(item, index) in asArray(modelValue[field.key])"
            :key="index"
            :title="`第 ${index + 1} 项`"
          >
            <OfficialRecordDetailFields
              v-if="field.item"
              :fields="[field.item]"
              :model-value="{ [field.item.key]: item }"
            />
            <ElInput v-else :model-value="display(item)" readonly />
          </ElCollapseItem>
        </ElCollapse>
      </div>
      <div v-else-if="isRecord(modelValue[field.key])" class="official-detail-collection">
        <OfficialRecordDetailFields
          v-if="field.kind === 'object' || field.kind === 'stage'"
          :fields="field.fields"
          :model-value="asRecord(modelValue[field.key])"
        />
        <ElCollapse v-else>
          <ElCollapseItem
            v-for="[key, value] in Object.entries(asRecord(modelValue[field.key]))"
            :key="key"
            :title="key"
          >
            <OfficialRecordDetailFields
              v-if="field.item"
              :fields="[field.item]"
              :model-value="{ [field.item.key]: value }"
            />
            <ElInput v-else :model-value="display(value)" readonly />
          </ElCollapseItem>
        </ElCollapse>
      </div>
      <ElInput v-else :model-value="display(modelValue[field.key])" readonly />
    </ArtFormField>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import ArtFormField from '@/components/core/forms/art-form-field/index.vue'

  defineOptions({ name: 'OfficialRecordDetailFields' })
  const props = defineProps<{
    fields: Api.Warframe.OfficialFormFieldVO[]
    modelValue: Record<string, unknown>
  }>()
  const presentFields = computed(() =>
    props.fields.filter((field) =>
      Object.prototype.hasOwnProperty.call(props.modelValue, field.key)
    )
  )
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
  const asRecord = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {})
  const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
  const display = (value: unknown): string => {
    if (value === true) return '是'
    if (value === false) return '否'
    if (value === null) return 'null'
    if (value === undefined) return '-'
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
  }
</script>

<style scoped>
  .official-detail-fields {
    width: 100%;
    min-width: 0;
  }

  .official-detail-collection {
    width: 100%;
    min-width: 0;
    padding: 8px 12px;
    border: 1px solid var(--art-card-border, var(--default-border));
    border-radius: 6px;
  }

  .official-detail-collection :deep(.el-collapse) {
    border: 0;
  }

  .official-detail-collection :deep(.el-collapse-item__header) {
    overflow-wrap: anywhere;
  }
</style>
