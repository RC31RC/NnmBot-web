<template>
  <article class="art-card art-record-card"><slot /></article>
</template>

<script setup lang="ts">
  defineOptions({ name: 'ArtRecordCard' })
</script>

<style scoped lang="scss">
  .art-record-card {
    min-width: 0;
    overflow: hidden;
    transition:
      transform 0.2s ease,
      box-shadow 0.15s ease;

    &:hover {
      transform: translateY(-2px);
    }
  }
</style>
