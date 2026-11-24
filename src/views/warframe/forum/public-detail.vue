<template>
  <div class="forum-detail page-content">
    <div class="forum-detail__shell">
      <ElSkeleton v-if="loading" :rows="12" animated />
      <ElEmpty v-else-if="!article" :description="t('warframe.forum.notFound')" />
      <article v-else class="forum-detail__article art-card">
        <header class="forum-detail__header">
          <div class="min-w-0">
            <div class="mb-3 flex flex-wrap items-center gap-2">
              <ElTag v-if="article.category" effect="plain">{{ article.category }}</ElTag>
              <ElTag v-for="tag in splitTags(article.tags)" :key="tag" effect="plain" type="info">
                {{ tag }}
              </ElTag>
            </div>
            <h1>{{ article.title }}</h1>
            <p v-if="article.summary" class="forum-detail__summary">{{ article.summary }}</p>
          </div>
          <img
            v-if="article.coverUrl"
            class="forum-detail__cover"
            :src="article.coverUrl"
            :alt="article.title"
          />
        </header>

        <div class="forum-detail__meta">
          <span>{{ t('warframe.forum.updatedAt') }}：{{ formatDateTime(article.updatedAt) }}</span>
        </div>
        <div class="forum-detail__content markdown-body" v-html="article.contentHtml"></div>
      </article>
    </div>
    <ArtBackToTop />
  </div>
</template>

<script setup lang="ts">
  import '@/assets/styles/core/md.scss'
  import { fetchGetPublicWarframeForumArticle } from '@/api/warframe'
  import { ref } from 'vue'
  import { useI18n } from 'vue-i18n'

  defineOptions({ name: 'WarframeForumPublicDetail' })

  const route = useRoute()
  const { t } = useI18n()
  const article = ref<Api.Warframe.ForumArticlePublicVO>()
  const loading = ref(true)
  const articleId = typeof route.params.id === 'string' ? route.params.id : ''

  const load = async () => {
    if (!articleId.trim()) {
      loading.value = false
      return
    }
    try {
      article.value = await fetchGetPublicWarframeForumArticle(articleId)
    } finally {
      loading.value = false
    }
  }

  const splitTags = (tags?: string) =>
    (tags || '')
      .split(/[,，、]/)
      .map((tag) => tag.trim())
      .filter(Boolean)
  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, { hour12: false })
  }

  onMounted(load)
</script>

<style scoped>
  .forum-detail__shell {
    max-width: 1080px;
    margin: 0 auto;
  }

  .forum-detail__article {
    padding: 28px;
  }

  .forum-detail__header {
    display: flex;
    gap: 28px;
    justify-content: space-between;
    min-width: 0;
  }

  .forum-detail__header h1 {
    margin: 0;
    font-size: 30px;
    font-weight: 600;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .forum-detail__summary {
    margin: 16px 0 0;
    line-height: 1.7;
    color: var(--art-text-gray-600);
    overflow-wrap: anywhere;
  }

  .forum-detail__cover {
    flex: 0 0 auto;
    width: 240px;
    max-height: 160px;
    object-fit: cover;
    border-radius: 6px;
  }

  .forum-detail__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    padding-top: 16px;
    margin-top: 24px;
    font-size: 12px;
    color: var(--art-text-gray-600);
    border-top: 1px solid var(--art-border-color);
  }

  .forum-detail__content {
    margin-top: 28px;
    overflow-wrap: anywhere;
  }

  @media (width <= 768px) {
    .forum-detail__article {
      padding: 18px;
    }

    .forum-detail__header {
      flex-direction: column;
    }

    .forum-detail__header h1 {
      font-size: 24px;
    }

    .forum-detail__cover {
      width: 100%;
      max-height: 220px;
    }
  }
</style>
