<template>
  <div class="art-table-actions">
    <slot />
  </div>
</template>

<style scoped>
  .art-table-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
  }

  .art-table-actions :deep(.art-button-table) {
    box-sizing: border-box;
    flex: 0 0 32px;
    width: 32px;
    height: 32px;
    padding: 0;
    margin: 0;
  }
</style>
