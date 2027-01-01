<template>
  <div class="w-full">
    <ElSelect
      v-if="domains.length > 1"
      v-model="domain"
      filterable
      class="mb-2"
      @change="changeDomain"
    >
      <ElOption
        v-for="source in domains"
        :key="source.code"
        :value="source.code"
        :label="source.label"
      />
    </ElSelect>
    <ElSelect
      :key="domain"
      :model-value="value || undefined"
      filterable
      remote
      :allow-create="
        scope === 'worldstate-image' && keyword.startsWith('/api/bot-template-assets/built-in/')
      "
      clearable
      :reserve-keyword="false"
      :remote-method="search"
      :loading="loading"
      placeholder="搜索中文名、英文名或完整业务键"
      no-data-text="没有匹配的启用记录，请换一个关键词"
      @visible-change="open"
      @update:model-value="select"
    >
      <ElOption
        v-for="option in options"
        :key="option.bkey"
        :value="option.bkey"
        :label="label(option)"
      />
      <template v-if="hasMore" #footer>
        <ElButton text :loading="loading" @click="load(page + 1)">加载更多</ElButton>
      </template>
    </ElSelect>
    <div v-if="value" class="text-sm text-g-600 break-all">{{ value }}</div>
  </div>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import {
    queryCommunityTargets,
    type TargetDomainVO,
    type OfficialTargetVO
  } from '@/api/warframe-community'

  type Item = OfficialTargetVO
  const props = defineProps<{ scope: string; value: string; domains: TargetDomainVO[] }>()
  const emit = defineEmits<{ select: [value: string] }>()
  const domain = ref(props.domains[0].code)
  const options = ref<Item[]>([])
  const loading = ref(false)
  const hasMore = ref(false)
  const page = ref(0)
  const keyword = ref('')
  let revision = 0
  function label(record: Item) {
    const names = [
      ...new Set([record.localizedName, record.officialName, record.bkey].filter(Boolean))
    ]
    if (props.scope === 'alias' && domain.value !== 'MARKET_ITEM') {
      names.splice(
        names.length - 1,
        0,
        record.marketSlugs.length ? 'WM ' + record.marketSlugs.join('、') : '无直接 WM 商品'
      )
    }
    return names.join(' · ')
  }

  async function load(current: number) {
    const request = ++revision
    loading.value = true
    try {
      const response = await queryCommunityTargets({
        domain: domain.value,
        keyword: keyword.value,
        current,
        size: 30,
        group: domain.value === 'BOUNTY' ? 'rewardPools' : undefined
      })
      if (revision !== request) return
      options.value = current === 1 ? response.records : [...options.value, ...response.records]
      page.value = response.current
      hasMore.value = response.current * response.size < response.total
    } finally {
      if (revision === request) loading.value = false
    }
  }
  function search(text: string) {
    keyword.value = text.trim()
    options.value = []
    hasMore.value = false
    void load(1)
  }
  function open(visible: boolean) {
    if (visible) search('')
  }
  function select(key?: string) {
    emit('select', key ?? '')
  }
  function changeDomain() {
    revision++
    loading.value = false
    options.value = []
    hasMore.value = false
    select('')
  }
</script>
