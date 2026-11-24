<template>
  <ArtRecordCard class="warframe-card">
    <ElSkeleton v-if="loading" :rows="5" animated />
    <template v-else>
      <header class="warframe-card__header">
        <ElImage v-if="image" :src="image" fit="contain" class="warframe-card__image">
          <template #error><span class="text-xs text-g-500">暂无图片</span></template>
        </ElImage>
        <div class="min-w-0 flex-1">
          <strong class="warframe-card__title">{{ title }}</strong>
          <span v-if="subtitle" class="warframe-card__subtitle">{{ subtitle }}</span>
        </div>
        <ElTag v-if="status" :type="statusType" effect="plain">{{ status }}</ElTag>
      </header>

      <p v-if="description" class="warframe-card__description">{{ description }}</p>

      <div v-if="identity" class="warframe-card__identity">
        <span>{{ identityLabel }}</span>
        <code :title="identity">{{ identity }}</code>
      </div>

      <dl class="warframe-card__details">
        <div v-for="field in details" :key="field.key">
          <dt>{{ field.label }}</dt>
          <dd :title="field.value">{{ field.value }}</dd>
        </div>
      </dl>

      <footer class="warframe-card__footer">
        <span :title="footer">{{ footer }}</span>
        <div class="warframe-card__actions"><slot name="actions" /></div>
      </footer>
    </template>
  </ArtRecordCard>
</template>

<script setup lang="ts">
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'

  defineOptions({ name: 'WarframeRecordCard' })

  withDefaults(
    defineProps<{
      loading?: boolean
      image?: string
      title?: string
      subtitle?: string
      status?: string
      statusType?: 'success' | 'info' | 'warning' | 'danger' | 'primary'
      description?: string | null
      identity?: string
      identityLabel?: string
      details?: { key: string; label: string; value: string }[]
      footer?: string
    }>(),
    { title: '', details: () => [], footer: '', statusType: 'info', identityLabel: '业务键' }
  )
</script>

<style scoped>
  .warframe-card {
    display: flex;
    flex-direction: column;
    min-height: 270px;
    padding: 18px;
  }

  .warframe-card__header,
  .warframe-card__footer {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }

  .warframe-card__image {
    flex-shrink: 0;
    width: 48px;
    height: 48px;
  }

  .warframe-card__title,
  .warframe-card__subtitle {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .warframe-card__title {
    font-size: 16px;
  }

  .warframe-card__subtitle {
    margin-top: 4px;
    font-size: 13px;
    color: var(--art-text-gray-600);
  }

  .warframe-card__description {
    display: -webkit-box;
    margin: 14px 0 0;
    overflow: hidden;
    font-size: 13px;
    line-height: 1.55;
    color: var(--art-text-gray-600);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .warframe-card__identity {
    display: grid;
    gap: 4px;
    margin-top: 14px;
  }

  .warframe-card__identity span {
    font-size: 12px;
    color: var(--art-text-gray-600);
  }

  .warframe-card__identity code {
    display: -webkit-box;
    overflow: hidden;
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .warframe-card__details {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    margin: 20px 0;
  }

  .warframe-card__details dt {
    font-size: 12px;
    color: var(--art-text-gray-600);
  }

  .warframe-card__details dd {
    display: -webkit-box;
    max-width: 100%;
    margin: 4px 0 0;
    overflow: hidden;
    line-height: 1.45;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .warframe-card__footer {
    min-height: 36px;
    padding-top: 12px;
    margin-top: auto;
    border-top: 1px solid var(--art-border-color);
  }

  .warframe-card__footer > span {
    overflow: hidden;
    font-size: 12px;
    color: var(--art-text-gray-600);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .warframe-card__actions {
    display: flex;
    flex: none;
    gap: 6px;
    align-items: center;
  }
</style>
