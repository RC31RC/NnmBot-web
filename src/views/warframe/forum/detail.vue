<template>
  <div class="forum-detail page-content">
    <div class="forum-detail__shell">
      <div class="mb-5 flex items-center justify-between gap-3">
        <ElButton text @click="goBack">
          <ArtSvgIcon icon="ri:arrow-left-line" class="mr-1" />
          {{ t('warframe.forum.back') }}
        </ElButton>
        <ElButton v-if="article?.editable" type="primary" @click="edit">
          <ArtSvgIcon icon="ri:edit-line" class="mr-1" />
          {{ t('warframe.forum.edit') }}
        </ElButton>
      </div>

      <ElSkeleton v-if="loading" :rows="12" animated />
      <ElEmpty v-else-if="!article" :description="t('warframe.forum.notFound')" />
      <article v-else class="forum-detail__article art-card">
        <header class="forum-detail__header">
          <div class="min-w-0">
            <div class="mb-3 flex flex-wrap items-center gap-2">
              <ElTag :type="article.enabled ? 'success' : 'info'" effect="plain">
                {{ article.enabled ? t('warframe.forum.enabled') : t('warframe.forum.disabled') }}
              </ElTag>
              <ElTag v-if="article.category" effect="plain">{{ article.category }}</ElTag>
              <ElTag v-for="tag in splitTags(article.tags)" :key="tag" effect="plain" type="info">
                {{ tag }}
              </ElTag>
            </div>
            <h1>{{ article.title }}</h1>
            <p v-if="article.summary" class="forum-detail__summary">{{ article.summary }}</p>
            <a
              class="forum-detail__url"
              :href="article.pageUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ArtSvgIcon icon="ri:external-link-line" />
              <span>{{ article.pageUrl }}</span>
            </a>
          </div>
          <img
            v-if="article.coverUrl"
            class="forum-detail__cover"
            :src="article.coverUrl"
            :alt="article.title"
          />
        </header>

        <div class="forum-detail__meta">
          <span>{{ t('warframe.forum.slug') }}：{{ article.slug || '-' }}</span>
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
  import { fetchGetWarframeForumArticle } from '@/api/warframe'
  import { ElMessage } from 'element-plus'
  import { computed, ref, watch } from 'vue'
  import { useI18n } from 'vue-i18n'

  defineOptions({ name: 'WarframeForumManageDetail' })

  const route = useRoute()
  const router = useRouter()
  const { t } = useI18n()
  const article = ref<Api.Warframe.ForumArticleVO>()
  const loading = ref(true)
  const articleId = computed(() =>
    typeof route.params.id === 'string' ? route.params.id.trim() : ''
  )

  const load = async (id = articleId.value) => {
    article.value = undefined
    if (!id) {
      loading.value = false
      return
    }
    loading.value = true
    try {
      const result = await fetchGetWarframeForumArticle(id)
      if (articleId.value === id) article.value = result
    } catch {
      ElMessage.error(t('warframe.forum.loadFailed'))
    } finally {
      if (articleId.value === id) loading.value = false
    }
  }

  const goBack = () => router.push({ name: 'WarframeForum' })
  const edit = () => router.push({ name: 'WarframeForumPublish', query: { id: articleId.value } })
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

  watch(articleId, (id) => void load(id), { immediate: true })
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

  .forum-detail__url {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    max-width: 100%;
    margin-top: 16px;
    line-height: 1.6;
    color: var(--theme-color);
    text-decoration: none;
    overflow-wrap: anywhere;
  }

  .forum-detail__url span {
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
    overflow-wrap: anywhere;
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
