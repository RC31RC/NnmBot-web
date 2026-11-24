<template>
  <div class="art-table-view-switcher">
    <ElTooltip content="卡片视图" placement="top">
      <button
        type="button"
        class="art-table-view-switcher__button"
        :class="{ 'is-active': effectiveView === 'card' }"
        aria-label="卡片视图"
        @click="setView('card')"
      >
        <ArtSvgIcon icon="ri:layout-grid-line" />
      </button>
    </ElTooltip>
    <ElTooltip content="表格视图" placement="top">
      <button
        type="button"
        class="art-table-view-switcher__button"
        :class="{ 'is-active': effectiveView === 'table' }"
        aria-label="表格视图"
        @click="setView('table')"
      >
        <ArtSvgIcon icon="ri:list-check-2" />
      </button>
    </ElTooltip>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import type { TableViewMode } from '@/hooks/core/useTableViewMode'

  defineOptions({ name: 'ArtTableViewSwitcher' })

  const props = withDefaults(
    defineProps<{
      modelValue?: TableViewMode
      effectiveView?: TableViewMode
    }>(),
    {
      modelValue: 'table'
    }
  )

  const emit = defineEmits<{
    (event: 'update:modelValue', value: TableViewMode): void
  }>()

  const effectiveView = computed(() => props.effectiveView ?? props.modelValue)

  const setView = (mode: TableViewMode) => {
    emit('update:modelValue', mode)
  }
</script>

<style scoped lang="scss">
  .art-table-view-switcher {
    display: flex;
    gap: 2px;
    align-items: center;
    padding-left: 8px;
    margin-left: 8px;
    border-left: 1px solid var(--art-gray-300);
  }

  .art-table-view-switcher__button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    color: var(--art-gray-600);
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: calc(var(--custom-radius) / 2);
    transition:
      color 0.15s ease,
      background-color 0.15s ease;

    &:hover {
      background: var(--art-gray-200);
    }

    &.is-active {
      color: #fff;
      background: var(--theme-color);
    }
  }
</style>
