<template>
  <div class="art-full-height">
    <div class="art-table-card art-card p-5" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="columnChecks"
        :loading="loading"
        :layout="tableHeaderLayout"
        @refresh="() => load(true)"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">{{ t('menus.warframe.forum') }}</h2>
            <p class="m-0 mt-1 text-sm text-g-600">{{ t('warframe.forum.description') }}</p>
          </div>
        </template>
        <template #right>
          <div class="flex items-center gap-2">
            <ElButton v-if="hasAuth('warframe:forum:create')" type="primary" @click="openCreate">
              <ArtSvgIcon icon="ri:add-line" class="mr-1" />
              {{ t('warframe.forum.create') }}
            </ElButton>
            <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
          </div>
        </template>
      </ArtTableHeader>

      <ElForm class="forum-search mt-5" inline @submit.prevent="search">
        <ElFormItem :label="t('warframe.forum.keyword')">
          <ElInput
            v-model="searchForm.keyword"
            clearable
            :placeholder="t('warframe.forum.keywordPlaceholder')"
            @keyup.enter="search"
          />
        </ElFormItem>
        <ElFormItem :label="t('warframe.forum.category')">
          <ElSelect
            v-model="searchForm.category"
            clearable
            filterable
            :placeholder="t('warframe.forum.categoryPlaceholder')"
            class="w-[180px]"
          >
            <ElOption
              v-for="category in categoryOptions"
              :key="category"
              :label="category"
              :value="category"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem :label="t('warframe.forum.tags')">
          <ElSelect
            v-model="searchForm.tags"
            multiple
            clearable
            filterable
            collapse-tags
            collapse-tags-tooltip
            :placeholder="t('warframe.forum.tagsPlaceholder')"
            class="w-[180px]"
          >
            <ElOption v-for="tag in tagOptions" :key="tag" :label="tag" :value="tag" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem :label="t('warframe.forum.status')">
          <ElSelect
            v-model="searchForm.enabled"
            clearable
            :placeholder="t('warframe.forum.statusPlaceholder')"
            class="w-[150px]"
          >
            <ElOption :label="t('warframe.forum.enabled')" :value="true" />
            <ElOption :label="t('warframe.forum.disabled')" :value="false" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" @click="search">
            <ArtSvgIcon icon="ri:search-line" class="mr-1" />
            {{ t('warframe.forum.search') }}
          </ElButton>
          <ElButton @click="resetSearch">{{ t('warframe.forum.reset') }}</ElButton>
        </ElFormItem>
      </ElForm>

      <div v-if="effectiveView === 'card'" class="mt-5">
        <div v-if="loading && articles.length === 0" class="forum-card-grid">
          <article v-for="index in 6" :key="index" class="forum-card art-card">
            <ElSkeleton :rows="6" animated />
          </article>
        </div>
        <ElEmpty
          v-else-if="!loading && articles.length === 0"
          :description="t('warframe.forum.empty')"
        />
        <div v-else class="forum-card-grid">
          <article v-for="article in articles" :key="article.id" class="forum-card art-card">
            <div v-if="article.coverUrl" class="forum-card__cover">
              <img :src="article.coverUrl" :alt="article.title" loading="lazy" />
            </div>
            <header class="forum-card__header">
              <div class="min-w-0">
                <ElTooltip :content="article.title" placement="top" :show-after="400">
                  <h3 class="forum-card__title">{{ article.title }}</h3>
                </ElTooltip>
                <p v-if="article.slug" class="forum-card__slug">{{ article.slug }}</p>
              </div>
              <ElTag :type="article.enabled ? 'success' : 'info'" effect="plain">
                {{ article.enabled ? t('warframe.forum.enabled') : t('warframe.forum.disabled') }}
              </ElTag>
            </header>

            <p v-if="article.summary" class="forum-card__summary">{{ article.summary }}</p>

            <div class="forum-card__meta">
              <div>
                <span class="forum-card__label">{{ t('warframe.forum.category') }}</span>
                <span>{{ article.category || '-' }}</span>
              </div>
              <div>
                <span class="forum-card__label">{{ t('warframe.forum.sortOrder') }}</span>
                <span>{{ article.sortOrder }}</span>
              </div>
            </div>

            <div v-if="article.tags" class="forum-card__tags">
              <ElTag v-for="tag in splitTags(article.tags)" :key="tag" size="small" effect="plain">
                {{ tag }}
              </ElTag>
            </div>

            <ElTooltip :content="article.pageUrl" placement="top" :show-after="400">
              <a
                class="forum-card__url"
                :href="article.pageUrl"
                target="_blank"
                rel="noopener noreferrer"
                @click.stop
              >
                <ArtSvgIcon icon="ri:external-link-line" />
                <span>{{ article.pageUrl }}</span>
              </a>
            </ElTooltip>

            <footer class="forum-card__footer">
              <span class="text-xs text-g-600">
                {{ t('warframe.forum.updatedAt') }} {{ formatDateTime(article.updatedAt) }}
              </span>
              <div class="flex shrink-0 items-center gap-1">
                <ArtButtonTable
                  v-if="hasAuth('warframe:forum:view')"
                  type="view"
                  :title="t('warframe.forum.view')"
                  @click="openDetail(article)"
                />
                <ArtButtonTable
                  v-if="article.editable"
                  type="edit"
                  :title="t('warframe.forum.edit')"
                  @click="openEdit(article)"
                />
                <ArtButtonTable
                  v-if="article.deletable"
                  type="delete"
                  :title="t('warframe.forum.delete')"
                  :loading="deletingId === article.id"
                  @click="remove(article)"
                />
              </div>
            </footer>
          </article>
        </div>

        <div v-if="pagination.total > 0" class="forum-pagination">
          <ElPagination
            v-model:current-page="pagination.current"
            v-model:page-size="pagination.size"
            :total="pagination.total"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
            @size-change="changeSize"
            @current-change="changePage"
          />
        </div>
      </div>

      <ArtTable
        v-else
        :mobile-card="false"
        :loading="loading && articles.length === 0"
        loading-mode="skeleton"
        :data="articles"
        :columns="columns"
        :pagination="pagination"
        row-key="id"
        class="mt-5"
        @pagination:size-change="changeSize"
        @pagination:current-change="changePage"
      >
        <template #operation="{ row }">
          <div class="flex items-center gap-1">
            <ArtButtonTable
              v-if="hasAuth('warframe:forum:view')"
              type="view"
              :title="t('warframe.forum.view')"
              @click="openDetail(row)"
            />
            <ArtButtonTable
              v-if="row.editable"
              type="edit"
              :title="t('warframe.forum.edit')"
              @click="openEdit(row)"
            />
            <ArtButtonTable
              v-if="row.deletable"
              type="delete"
              :title="t('warframe.forum.delete')"
              :loading="deletingId === row.id"
              @click="remove(row)"
            />
          </div>
        </template>
      </ArtTable>
    </div>
  </div>
</template>

<script setup lang="ts">
  import {
    fetchDeleteWarframeForumArticle,
    fetchGetWarframeForumArticleOptions,
    fetchGetWarframeForumArticles
  } from '@/api/warframe'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import { useAuth } from '@/hooks/core/useAuth'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import { ElMessage, ElMessageBox, ElTag, ElTooltip } from 'element-plus'
  import { h, reactive, ref } from 'vue'
  import { useI18n } from 'vue-i18n'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'

  defineOptions({ name: 'WarframeForumManagement' })

  type Article = Api.Warframe.ForumArticleVO
  const { t } = useI18n()
  const { hasAuth } = useAuth()
  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const loading = ref(true)
  const deletingId = ref<string>()
  const articles = ref<Article[]>([])
  const categoryOptions = ref<string[]>([])
  const tagOptions = ref<string[]>([])
  const optionsLoaded = ref(false)
  const searchForm = reactive<Api.Warframe.ForumArticleQuery>({
    current: 1,
    size: 20,
    keyword: '',
    category: '',
    tags: [],
    enabled: undefined
  })
  const pagination = reactive({ current: 1, size: 20, total: 0 })

  const { columnChecks, columns } = useTableColumns<Article>(() => [
    { prop: 'id', label: 'ID', width: 80 },
    { prop: 'title', label: t('warframe.forum.title'), minWidth: 220, showOverflowTooltip: true },
    { prop: 'slug', label: t('warframe.forum.slug'), minWidth: 180, showOverflowTooltip: true },
    { prop: 'category', label: t('warframe.forum.category'), width: 140 },
    { prop: 'tags', label: t('warframe.forum.tags'), minWidth: 200, showOverflowTooltip: true },
    {
      prop: 'pageUrl',
      label: t('warframe.forum.url'),
      minWidth: 260,
      showOverflowTooltip: true
    },
    {
      prop: 'enabled',
      label: t('warframe.forum.status'),
      width: 100,
      formatter: (row) =>
        h(ElTag, { type: row.enabled ? 'success' : 'info' }, () =>
          row.enabled ? t('warframe.forum.enabled') : t('warframe.forum.disabled')
        )
    },
    { prop: 'sortOrder', label: t('warframe.forum.sortOrder'), width: 100 },
    {
      prop: 'updatedAt',
      label: t('warframe.forum.updatedAt'),
      width: 180,
      formatter: (row) => formatDateTime(row.updatedAt)
    },
    {
      prop: 'operation',
      label: t('warframe.forum.operation'),
      width: 180,
      fixed: 'right',
      useSlot: true,
      disabled: true
    }
  ])

  let loadingPromise: Promise<void> | undefined
  const loadOptions = async () => {
    if (optionsLoaded.value) return
    const result = await fetchGetWarframeForumArticleOptions()
    categoryOptions.value = result.categories
    tagOptions.value = result.tags
    optionsLoaded.value = true
  }

  const load = (force = false): Promise<void> => {
    if (loadingPromise) return loadingPromise
    if (!force && articles.value.length > 0) return Promise.resolve()

    loadingPromise = (async () => {
      loading.value = true
      try {
        await loadOptions()
        const result = await fetchGetWarframeForumArticles({
          current: pagination.current,
          size: pagination.size,
          keyword: searchForm.keyword?.trim() || undefined,
          category: searchForm.category?.trim() || undefined,
          tags: searchForm.tags?.length ? searchForm.tags : undefined,
          enabled: searchForm.enabled
        })
        mergeReactiveList(articles.value, result.records, 'id')
        pagination.current = result.current
        pagination.size = result.size
        pagination.total = result.total
      } finally {
        loading.value = false
      }
    })()

    const currentPromise = loadingPromise
    void currentPromise.finally(() => {
      if (loadingPromise === currentPromise) loadingPromise = undefined
    })
    return currentPromise
  }

  const router = useRouter()
  const search = async () => {
    pagination.current = 1
    await load(true)
  }
  const resetSearch = async () => {
    searchForm.keyword = ''
    searchForm.category = ''
    searchForm.tags = []
    searchForm.enabled = undefined
    await search()
  }
  const changePage = async (current: number) => {
    pagination.current = current
    await load(true)
  }
  const changeSize = async (size: number) => {
    pagination.current = 1
    pagination.size = size
    await load(true)
  }
  const openCreate = () => router.push({ name: 'WarframeForumPublish' })
  const openDetail = (article: Article) =>
    router.push({ name: 'WarframeForumManageDetail', params: { id: article.id } })
  const openEdit = (article: Article) =>
    router.push({ name: 'WarframeForumPublish', query: { id: article.id } })

  const remove = async (article: Article) => {
    await ElMessageBox.confirm(
      t('warframe.forum.deleteConfirm', { title: article.title }),
      t('warframe.forum.delete'),
      {
        type: 'warning',
        confirmButtonText: t('warframe.forum.delete'),
        cancelButtonText: t('warframe.forum.cancel')
      }
    )
    deletingId.value = article.id
    try {
      await fetchDeleteWarframeForumArticle(article.id)
      ElMessage.success(t('warframe.forum.deleteSuccess'))
      await load(true)
    } finally {
      deletingId.value = undefined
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

  useRouteDataLoader(load)
</script>

<style scoped>
  .forum-search {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
  }

  .forum-search :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  .forum-search :deep(.el-input) {
    width: 240px;
  }

  .forum-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
    gap: 14px;
  }

  .forum-card {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 300px;
    overflow: hidden;
    background: var(--art-main-bg-color);
    border: 1px solid var(--art-border-color);
    border-radius: 8px;
    transition:
      transform 0.2s ease,
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .forum-card:hover {
    box-shadow: 0 4px 12px rgb(0 0 0 / 6%);
    transform: translateY(-2px);
  }

  .forum-card__cover {
    height: 150px;
    overflow: hidden;
    background: var(--art-gray-100);
  }

  .forum-card__cover img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .forum-card__header,
  .forum-card__footer {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    justify-content: space-between;
    min-width: 0;
    padding: 18px 18px 0;
  }

  .forum-card__footer {
    align-items: center;
    padding-top: 14px;
    padding-bottom: 18px;
    margin-top: auto;
    border-top: 1px solid var(--art-border-color);
  }

  .forum-card__title {
    display: -webkit-box;
    margin: 0;
    overflow: hidden;
    font-size: 16px;
    font-weight: 600;
    line-height: 1.5;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .forum-card__slug {
    margin: 4px 0 0;
    font-family: var(--art-font-family-mono, monospace);
    font-size: 12px;
    color: var(--art-text-gray-600);
    overflow-wrap: anywhere;
  }

  .forum-card__summary {
    display: -webkit-box;
    margin: 14px 18px 0;
    overflow: hidden;
    font-size: 13px;
    line-height: 1.6;
    color: var(--art-text-gray-600);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
  }

  .forum-card__meta {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin: 16px 18px 0;
    font-size: 13px;
  }

  .forum-card__meta > div {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .forum-card__label {
    font-size: 12px;
    color: var(--art-text-gray-600);
  }

  .forum-card__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 14px 18px 0;
  }

  .forum-card__url {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    min-width: 0;
    margin: 14px 18px 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--theme-color);
    text-decoration: none;
    overflow-wrap: anywhere;
  }

  .forum-card__url span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .forum-pagination {
    display: flex;
    justify-content: flex-end;
    margin-top: 18px;
    overflow-x: auto;
  }

  @media (width <= 768px) {
    .forum-search,
    .forum-search :deep(.el-form-item),
    .forum-search :deep(.el-form-item__content),
    .forum-search :deep(.el-input) {
      width: 100%;
    }
  }
</style>
