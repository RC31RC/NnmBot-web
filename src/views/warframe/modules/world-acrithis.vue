<template>
  <section v-loading="loading">
    <ArtTableHeader :loading="loading" layout="refresh" @refresh="load">
      <template #left>
        <h2 class="m-0 text-lg font-medium">言录使周商品</h2>
        <ElTag v-if="rotation?.selected.length" effect="plain">
          {{ rotation.manual ? '人工确认' : 'Wiki 采集' }}
        </ElTag>
        <ElButton
          v-auth="'warframe:world:refresh'"
          type="primary"
          :disabled="!rotation?.options.length && !rotation?.manual"
          @click="edit"
        >
          修改商品
        </ElButton>
      </template>
    </ArtTableHeader>
    <p v-if="rotation" class="mb-4 text-sm text-g-600">
      下次轮换 {{ formatWorldTimestamp(rotation.expiry) }} · 人工确认优先，Wiki 可能有更新延迟。
    </p>
    <div class="offers">
      <div v-for="item in rotation?.selected" :key="item.key" class="offer">
        <ElImage v-if="item.imageUrl" :src="item.imageUrl" fit="contain" />
        <span>{{ item.name }}</span>
        <strong>×{{ item.count }}</strong>
      </div>
    </div>
    <ElDialog v-model="editing" title="修改言录使周商品" width="min(520px, 92vw)" append-to-body>
      <p class="mb-3">最多选择 {{ rotation?.limit }} 件。保存后整组使用人工选择，换周自动清除。</p>
      <ElSelect
        v-model="keys"
        multiple
        filterable
        :multiple-limit="rotation?.limit"
        placeholder="选择商品"
      >
        <ElOption
          v-for="item in rotation?.options"
          :key="item.key"
          :value="item.key"
          :label="`${item.name} ×${item.count}`"
        />
      </ElSelect>
      <template #footer>
        <ElButton v-if="rotation?.manual" text :disabled="saving" @click="save([])"
          >清除人工确认</ElButton
        >
        <ElButton :disabled="saving" @click="editing = false">取消</ElButton>
        <ElButton type="primary" :disabled="!keys.length" :loading="saving" @click="save(keys)"
          >保存</ElButton
        >
      </template>
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { useIntervalFn } from '@vueuse/core'
  import { queryAcrithis, confirmAcrithis, type AcrithisRotation } from '@/api/warframe-runtime'
  import { formatWorldTimestamp, useWorldClock } from './use-world-clock'

  const props = defineProps<{ active: boolean }>()
  const { active, nowMs } = useWorldClock(() => props.active)
  const rotation = ref<AcrithisRotation>()
  const keys = ref<string[]>([])
  const editing = ref(false)
  const saving = ref(false)
  const loading = ref(false)

  async function load() {
    if (!active.value || editing.value || saving.value || loading.value) return
    loading.value = true
    try {
      rotation.value = await queryAcrithis()
    } finally {
      loading.value = false
    }
  }

  watch(
    active,
    (visible) => {
      if (visible) void load()
    },
    { immediate: true }
  )
  useIntervalFn(load, 90_000)
  watch(nowMs, (now) => {
    if (rotation.value && Date.parse(rotation.value.expiry) <= now) {
      editing.value = false
      rotation.value = undefined
      void load()
    }
  })

  function edit() {
    keys.value = rotation.value?.selected.map((item) => item.key) ?? []
    editing.value = true
  }

  async function save(selected: string[]) {
    if (!rotation.value || saving.value) return
    saving.value = true
    try {
      rotation.value = await confirmAcrithis(rotation.value.expiry, selected)
      editing.value = false
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
  .offers {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
    gap: 12px;
  }

  .offer {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 12px;
    border: 1px solid var(--el-border-color-light);
    border-radius: 8px;
  }

  .offer .el-image {
    width: 56px;
    height: 56px;
  }

  .offer strong {
    margin-left: auto;
    color: var(--el-color-primary);
  }
</style>
