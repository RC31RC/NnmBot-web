<template>
  <div class="official-field-list">
    <div
      v-for="field in fields"
      :key="field.key"
      class="official-field"
      :class="{ 'official-field--wide': ['object', 'array', 'map', 'stage'].includes(field.kind) }"
    >
      <ArtFormField :label="field.label" :field-key="field.key" class="official-field__row">
        <template
          v-if="
            field.kind !== 'null' &&
            Object.prototype.hasOwnProperty.call(value, field.key) &&
            value[field.key] === null
          "
        >
          <ElTag type="info">明确的 null</ElTag>
          <ElButton text type="primary" @click="set(field.key, defaultValue(field))"
            >改为{{
              field.kind === 'object' ? '对象' : field.kind === 'array' ? '列表' : '具体值'
            }}</ElButton
          >
        </template>
        <template v-else-if="field.kind === 'object'">
          <div v-if="isObject(value[field.key])" class="official-field__group">
            <OfficialRecordFormFields
              :fields="field.fields"
              :model-value="value[field.key] as Record<string, unknown>"
              @update:model-value="set(field.key, $event)"
            />
          </div>
          <ElButton v-else text type="primary" @click="set(field.key, {})">添加对象字段</ElButton>
        </template>

        <template v-else-if="field.kind === 'array'">
          <div class="official-field__collection">
            <div
              v-for="(item, index) in arrayValue(field.key)"
              :key="index"
              class="official-field__item"
            >
              <span class="official-field__index">第 {{ index + 1 }} 项</span>
              <OfficialRecordFormFields
                v-if="field.item"
                :fields="[field.item]"
                :model-value="{ [field.item.key]: item }"
                @update:model-value="updateArrayItem(field.key, index, $event[field.item!.key])"
              />
              <ElButton
                text
                type="danger"
                :aria-label="`删除第 ${index + 1} 项`"
                @click="removeArrayItem(field.key, index)"
              >
                <ArtSvgIcon icon="ri:delete-bin-line" />
              </ElButton>
            </div>
            <ElButton text type="primary" @click="addArrayItem(field)"
              >添加{{ field.label }}项</ElButton
            >
          </div>
        </template>

        <template v-else-if="field.kind === 'map'">
          <div class="official-field__collection">
            <div
              v-for="([entryKey, entryValue], index) in mapEntries(field.key)"
              :key="`${field.key}-${index}`"
              class="official-field__item"
            >
              <ElInput
                :model-value="entryKey"
                placeholder="键名"
                @change="renameMapKey(field.key, entryKey, $event)"
              />
              <OfficialRecordFormFields
                v-if="field.item"
                :fields="[field.item]"
                :model-value="{ [field.item.key]: entryValue }"
                @update:model-value="setMapValue(field.key, entryKey, $event[field.item!.key])"
              />
              <ElButton
                text
                type="danger"
                :aria-label="`删除键 ${entryKey}`"
                @click="removeMapEntry(field.key, entryKey)"
              >
                <ArtSvgIcon icon="ri:delete-bin-line" />
              </ElButton>
            </div>
            <ElButton text type="primary" @click="addMapEntry(field)">添加键值项</ElButton>
          </div>
        </template>

        <template v-else-if="field.kind === 'stage'">
          <div class="official-field__collection">
            <ElSelect
              :model-value="Array.isArray(value[field.key]) ? 'references' : 'pool'"
              @change="set(field.key, $event === 'references' ? [] : {})"
            >
              <ElOption label="奖励池对象" value="pool" />
              <ElOption label="旧版引用列表" value="references" />
            </ElSelect>
            <OfficialRecordFormFields
              v-if="Array.isArray(value[field.key])"
              :fields="[
                {
                  key: 'references',
                  label: '阶段引用',
                  kind: 'array',
                  fields: [],
                  item: { key: 'item', label: '引用', kind: 'text', fields: [] }
                }
              ]"
              :model-value="{ references: value[field.key] }"
              @update:model-value="set(field.key, $event.references)"
            />
            <OfficialRecordFormFields
              v-else
              :fields="field.fields"
              :model-value="asObject(value[field.key])"
              @update:model-value="set(field.key, $event)"
            />
          </div>
        </template>
        <span v-else-if="field.kind === 'null'" class="text-g-500">此字段仅允许 null</span>
        <ElInput
          v-else-if="field.kind === 'text'"
          :model-value="asText(value[field.key])"
          clearable
          @update:model-value="set(field.key, $event)"
        />
        <ElInputNumber
          v-else-if="field.kind === 'number'"
          :model-value="asNumber(value[field.key])"
          controls-position="right"
          class="w-full"
          @update:model-value="set(field.key, $event)"
        />
        <ElSelect
          v-else-if="field.kind === 'boolean'"
          :model-value="
            value[field.key] === true ? true : value[field.key] === false ? false : null
          "
          placeholder="未设置"
          clearable
          @change="set(field.key, $event === true ? true : $event === false ? false : null)"
        >
          <ElOption label="是" :value="true" />
          <ElOption label="否" :value="false" />
        </ElSelect>
        <div
          v-if="field.kind !== 'null' && Object.prototype.hasOwnProperty.call(value, field.key)"
          class="official-field__actions"
        >
          <ElButton v-if="value[field.key] !== null" text size="small" @click="set(field.key, null)"
            >设为 null</ElButton
          >
          <ElButton text size="small" @click="remove(field.key)">移除字段</ElButton>
        </div>
        <ElButton
          v-else-if="
            field.kind === 'null' && !Object.prototype.hasOwnProperty.call(value, field.key)
          "
          text
          type="primary"
          @click="set(field.key, null)"
          >添加 null 字段</ElButton
        >
        <ElButton v-else-if="field.kind === 'null'" text @click="remove(field.key)"
          >移除字段</ElButton
        >
      </ArtFormField>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import ArtFormField from '@/components/core/forms/art-form-field/index.vue'
  import { ElMessage } from 'element-plus'
  import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'

  defineOptions({ name: 'OfficialRecordFormFields' })
  const props = defineProps<{
    fields: Api.Warframe.OfficialFormFieldVO[]
    modelValue: Record<string, unknown>
  }>()
  const emit = defineEmits<{
    (event: 'update:modelValue', value: Record<string, unknown>): void
  }>()
  const value = computed(() => props.modelValue ?? {})
  const isObject = (item: unknown): item is Record<string, unknown> =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
  const asObject = (item: unknown) => (isObject(item) ? item : {})
  const asText = (item: unknown) => (item == null ? '' : String(item))
  const asNumber = (item: unknown) => (typeof item === 'number' ? item : null)
  const arrayValue = (key: string) =>
    Array.isArray(value.value[key]) ? (value.value[key] as unknown[]) : []
  const mapEntries = (key: string) => Object.entries(asObject(value.value[key]))
  const set = (key: string, item: unknown) =>
    emit('update:modelValue', { ...value.value, [key]: item })
  const remove = (key: string) => {
    const next = { ...value.value }
    delete next[key]
    emit('update:modelValue', next)
  }
  const setMapValue = (key: string, entryKey: string, item: unknown) =>
    set(key, { ...asObject(value.value[key]), [entryKey]: item })
  const renameMapKey = (key: string, oldKey: string, nextKey: string) => {
    const entries = { ...asObject(value.value[key]) }
    const name = nextKey.trim()
    if (!name || (name !== oldKey && name in entries)) {
      ElMessage.warning('键名不能为空或与现有键重复')
      return
    }
    if (name === oldKey) return
    const item = entries[oldKey]
    delete entries[oldKey]
    entries[name] = item
    set(key, entries)
  }
  const removeMapEntry = (key: string, entryKey: string) => {
    const entries = { ...asObject(value.value[key]) }
    delete entries[entryKey]
    set(key, entries)
  }
  const updateArrayItem = (key: string, index: number, item: unknown) => {
    const items = [...arrayValue(key)]
    items[index] = item
    set(key, items)
  }
  const removeArrayItem = (key: string, index: number) =>
    set(
      key,
      arrayValue(key).filter((_, current) => current !== index)
    )
  const addArrayItem = (field: Api.Warframe.OfficialFormFieldVO) =>
    set(field.key, [...arrayValue(field.key), defaultValue(field.item)])
  const addMapEntry = (field: Api.Warframe.OfficialFormFieldVO) => {
    let index = 1
    while (`key${index}` in asObject(value.value[field.key])) index++
    setMapValue(field.key, `key${index}`, defaultValue(field.item))
  }
  const defaultValue = (field?: Api.Warframe.OfficialFormFieldVO): unknown => {
    if (field?.kind === 'object' || field?.kind === 'map' || field?.kind === 'stage') return {}
    if (field?.kind === 'array') return []
    if (field?.kind === 'boolean') return false
    if (field?.kind === 'number') return 0
    if (field?.kind === 'null') return null
    return ''
  }
</script>

<style scoped>
  .official-field-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 20px;
    width: 100%;
  }

  .official-field {
    min-width: 0;
  }

  .official-field--wide {
    grid-column: 1 / -1;
  }

  .official-field__row {
    width: 100%;
  }

  .official-field__row :deep(.el-form-item__content) {
    min-width: 0;
  }

  .official-field__row :deep(.el-form-item__label) {
    height: auto;
    line-height: 1.3;
    white-space: normal;
  }

  .official-field__group,
  .official-field__collection {
    display: grid;
    gap: 8px;
    width: 100%;
    min-width: 0;
  }

  .official-field__group {
    padding: 12px;
    border: 1px solid var(--art-gray-300);
    border-radius: 6px;
  }

  .official-field__item {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    align-items: start;
    min-width: 0;
    padding: 8px;
    border: 1px solid var(--art-gray-300);
    border-radius: 6px;
  }

  .official-field__item > .official-field-list {
    grid-column: 1;
  }

  .official-field__item > .el-input {
    grid-column: 1 / -1;
  }

  .official-field__index {
    grid-column: 1 / -1;
    font-size: 12px;
    color: var(--art-gray-500);
  }

  .official-field__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  @media (width <= 768px) {
    .official-field-list {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
