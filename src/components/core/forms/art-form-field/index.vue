<template>
  <ElFormItem :label="label" class="art-form-field">
    <template #label>
      <span class="art-form-field__label">
        <span>{{ label }}</span>
        <small v-if="fieldKey" :title="fieldKey">{{ fieldKey }}</small>
      </span>
    </template>
    <slot />
  </ElFormItem>
</template>

<script setup lang="ts">
  defineOptions({ name: 'ArtFormField' })
  defineProps<{ label: string; fieldKey?: string }>()
</script>

<style scoped lang="scss">
  .art-form-field {
    width: 100%;
  }

  .art-form-field :deep(.el-form-item__label) {
    height: auto;
    line-height: 1.5;
  }

  .art-form-field :deep(.el-form-item__content) {
    min-width: 0;
  }

  .art-form-field__label {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    align-items: center;
    min-height: 28px;

    > span {
      font-weight: 500;
    }

    small {
      font-size: 11px;
      font-weight: normal;
      color: var(--art-gray-500);
      overflow-wrap: anywhere;
    }
  }
</style>
