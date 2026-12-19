<template>
  <div class="weapon-vendors">
    <ArtTableHeader
      :loading="loading"
      layout="refresh"
      :show-mobile-controls="true"
      @refresh="load"
    >
      <template #left>
        <div>
          <h2 class="m-0 text-lg font-medium">玄骸武器</h2>
          <p class="m-0 mt-1 text-sm text-g-600"
            >优先显示本轮人工确认的加成，清除后显示 Wiki 采集值，可能有更新延迟。</p
          >
        </div>
      </template>
    </ArtTableHeader>
    <ElSkeleton v-if="loading && !rotation" :rows="5" animated />
    <template v-for="vendor in rotation?.vendors" :key="vendor.code">
      <section class="vendor-section">
        <h3>
          {{ vendor.label }}
          <ElTag v-if="vendor.batch" effect="plain">{{ vendor.batch }} 批 · 按周期计算</ElTag>
        </h3>
        <p class="vendor-window">
          <span>下次轮换 {{ formatWorldTimestamp(vendor.expiry) }}</span>
          <span>剩余 <WorldCountdown :expiry="vendor.expiry" /></span>
        </p>
        <ElEmpty v-if="!vendor.weapons.length" description="请先采纳对应的官方 Vendor 资料" />
        <div v-else class="vendor-weapons">
          <article v-for="weapon in vendor.weapons" :key="weapon.key" class="vendor-weapon">
            <ElImage v-if="weapon.imageUrl" :src="weapon.imageUrl" fit="contain" loading="lazy" />
            <div>
              <strong>{{ weapon.name }}</strong>
              <WorldPrices :value="weapon.prices" :backdrop="false" />
              <ElTag
                v-if="weapon.element && weapon.bonusPercent != null"
                type="success"
                effect="plain"
              >
                {{ elementLabel(weapon.element) }} {{ weapon.bonusPercent }}% ·
                {{ weapon.bonusSource }}
              </ElTag>
              <p v-else class="vendor-muted">元素及加成待填写</p>
            </div>
            <ElButton
              v-auth="'warframe:world:refresh'"
              text
              type="primary"
              @click="edit(vendor.code, vendor.round, weapon)"
            >
              {{ weapon.bonusSource === '人工确认' ? '修改' : '填写' }}
            </ElButton>
          </article>
        </div>
      </section>
    </template>

    <ElDialog v-model="editorVisible" :title="selected?.name" width="min(440px, 95vw)">
      <ElForm label-position="top">
        <ElFormItem label="元素">
          <ElSelect v-model="element" placeholder="请选择">
            <ElOption
              v-for="option in rotation?.elements"
              :key="option.code"
              :label="option.label"
              :value="option.code"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="加成百分比">
          <ElInputNumber v-model="percent" :min="25" :max="60" :precision="2" :step="0.1" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton
          v-if="selected?.bonusSource === '人工确认'"
          text
          :disabled="saving"
          @click="save(true)"
          >清除人工确认</ElButton
        >
        <ElButton @click="editorVisible = false">取消</ElButton>
        <ElButton
          type="primary"
          :loading="saving"
          :disabled="!element || percent == null"
          @click="save(false)"
        >
          保存
        </ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { useIntervalFn } from '@vueuse/core'
  import {
    observeVendorWeapon,
    queryWeaponVendors,
    type VendorWeapon,
    type WeaponVendorRotation
  } from '@/api/warframe-runtime'
  import WorldCountdown from './world-countdown.vue'
  import WorldPrices from './world-prices.vue'
  import { formatWorldTimestamp, useWorldClock } from './use-world-clock'

  const props = defineProps<{ active: boolean }>()
  const { active, nowMs } = useWorldClock(() => props.active)
  const rotation = ref<WeaponVendorRotation>()
  const loading = ref(false)
  const saving = ref(false)
  const editorVisible = ref(false)
  const selected = ref<VendorWeapon>()
  const selectedVendor = ref('')
  const selectedRound = ref('')
  const element = ref<string>()
  const percent = ref<number>()

  const load = async () => {
    if (loading.value || saving.value) return
    loading.value = true
    try {
      rotation.value = await queryWeaponVendors()
    } finally {
      loading.value = false
    }
  }
  const { pause, resume } = useIntervalFn(() => void load().catch(() => undefined), 90_000, {
    immediate: false
  })
  watch(
    active,
    (isActive) => {
      if (isActive) {
        void load().catch(() => undefined)
        resume()
      } else pause()
    },
    { immediate: true }
  )

  watch(nowMs, (now, previous) => {
    const expired = rotation.value?.vendors.some(({ expiry }) => {
      const deadline = Date.parse(expiry)
      return previous < deadline && deadline <= now
    })
    if (active.value && expired) void load().catch(() => undefined)
  })

  const elementLabel = (code: string) =>
    rotation.value?.elements.find((entry) => entry.code === code)?.label ?? code

  const edit = (vendor: string, round: string, weapon: VendorWeapon) => {
    selected.value = weapon
    selectedVendor.value = vendor
    selectedRound.value = round
    element.value = weapon.element
    percent.value = weapon.bonusPercent
    editorVisible.value = true
  }

  const save = async (clear: boolean) => {
    if (!selected.value || saving.value || !selectedRound.value) return
    saving.value = true
    try {
      rotation.value = await observeVendorWeapon({
        vendor: selectedVendor.value,
        round: selectedRound.value,
        weaponKey: selected.value.key,
        element: clear ? null : (element.value ?? null),
        bonusPercent: clear ? null : (percent.value ?? null)
      })
      editorVisible.value = false
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
  .weapon-vendors {
    display: grid;
    gap: 14px;
  }

  .vendor-window {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
  }

  .vendor-window,
  .vendor-muted {
    color: var(--el-text-color-secondary);
  }

  .vendor-section h3 {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    margin-bottom: 12px;
  }

  .vendor-weapons {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: 12px;
  }

  .vendor-weapon {
    display: flex;
    gap: 12px;
    align-items: center;
    min-height: 100px;
    padding: 12px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
  }

  .vendor-weapon > .el-image {
    flex: 0 0 56px;
    width: 56px;
    height: 56px;
  }

  .vendor-weapon > div:not(.el-image) {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .vendor-weapon p {
    margin: 4px 0;
  }
</style>
