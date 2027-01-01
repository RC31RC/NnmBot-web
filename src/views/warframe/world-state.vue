<template>
  <div class="art-full-height">
    <div class="art-table-card art-card p-5 world-data-card">
      <ElTabs v-model="activeDataset">
        <ElTabPane label="世界状态" name="world-state" lazy>
          <WorldStatePanel v-model:view-mode="viewMode" :active="activeDataset === 'world-state'" />
        </ElTabPane>
        <ElTabPane label="仲裁排期" name="arbitration" lazy>
          <WorldRuntimeSnapshotPanel
            v-model:view-mode="viewMode"
            kind="arbitration"
            :active="activeDataset === 'arbitration'"
          />
        </ElTabPane>
        <ElTabPane label="赤毒任务" name="kuva-missions" lazy>
          <WorldRuntimeSnapshotPanel
            kind="kuva-missions"
            v-model:view-mode="viewMode"
            :active="activeDataset === 'kuva-missions'"
          />
        </ElTabPane>
        <ElTabPane label="钢铁侵袭" name="steel-incursions" lazy>
          <WorldRuntimeSnapshotPanel
            kind="steel-incursions"
            v-model:view-mode="viewMode"
            :active="activeDataset === 'steel-incursions'"
          />
        </ElTabPane>
        <ElTabPane label="紫卡周成交" name="riven-weekly" lazy>
          <WorldRuntimeSnapshotPanel
            kind="riven-weekly"
            v-model:view-mode="viewMode"
            :active="activeDataset === 'riven-weekly'"
          />
        </ElTabPane>
        <ElTabPane v-if="hasAuth('warframe:community:view')" label="回廊轮换" name="circuit" lazy>
          <WarframeCircuitTimeline />
        </ElTabPane>
        <ElTabPane label="言录使" name="acrithis" lazy>
          <WorldAcrithis :active="activeDataset === 'acrithis'" />
        </ElTabPane>
        <ElTabPane label="娜塔喀萨" name="natahgasa" lazy>
          <WorldNatahgasa :active="activeDataset === 'natahgasa'" />
        </ElTabPane>
        <ElTabPane label="玄骸武器" name="weapon-vendors" lazy>
          <WorldWeaponVendors :active="activeDataset === 'weapon-vendors'" />
        </ElTabPane>
      </ElTabs>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { defineAsyncComponent, h, ref } from 'vue'
  import { useAuth } from '@/hooks/core/useAuth'
  import WorldStatePanel from './modules/world-state-panel.vue'
  import WorldAcrithis from './modules/world-acrithis.vue'
  import WorldNatahgasa from './modules/world-natahgasa.vue'
  import WorldWeaponVendors from './modules/world-weapon-vendors.vue'
  import WorldRuntimeSnapshotPanel from './modules/world-runtime-snapshot-panel.vue'
  defineOptions({ name: 'WarframeWorldState' })
  const { hasAuth } = useAuth()
  const WarframeCircuitTimeline = defineAsyncComponent({
    loader: () => import('./modules/warframe-circuit-timeline.vue'),
    errorComponent: () =>
      h(
        'p',
        { role: 'alert', class: 'rounded-md bg-red-50 p-3 text-red-700' },
        '回廊轮换组件加载失败，请刷新页面后重试'
      )
  })
  const activeDataset = ref('world-state')
  const viewMode = ref<'visualization' | 'fields'>('visualization')
</script>

<style scoped>
  .world-data-card {
    min-height: 0;
    margin-top: 0;
    overflow: auto;
  }
</style>
