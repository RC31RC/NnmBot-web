<template>
  <ElDialog
    v-model="visible"
    class="official-edit-dialog"
    top="5vh"
    :title="`${label} · 数据集概览`"
    width="min(900px, calc(100vw - 24px))"
  >
    <div v-loading="loading">
      <template v-if="overview">
        <ElDescriptions :column="1" border>
          <ElDescriptionsItem label="所属 JSON">{{ overview.productPath }}</ElDescriptionsItem>
          <ElDescriptionsItem label="业务记录数">{{
            overview.officialCount + overview.selfMaintainedCount
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="官方记录">{{ overview.officialCount }}</ElDescriptionsItem>
          <ElDescriptionsItem label="自维护记录">{{
            overview.selfMaintainedCount
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="已采纳版本">{{
            overview.sourceRef || '尚未采纳'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="构建标识">{{
            overview.buildId || '未提供'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="采纳时间">{{
            overview.adoptedAt || '尚未采纳'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="文件 SHA-256"
            ><span class="break-all">{{
              overview.adoptedSha256 || '未提供'
            }}</span></ElDescriptionsItem
          >
        </ElDescriptions>
        <ElCollapse class="mt-4">
          <ElCollapseItem title="文件级信息与质量统计" name="metadata">
            <ElEmpty
              v-if="!Object.keys(overview.metadata).length"
              description="此文件没有包头信息"
              :image-size="60"
            />
            <ElForm v-else label-position="top">
              <OfficialRecordDetailFields :fields="schema" :model-value="overview.metadata" />
            </ElForm>
          </ElCollapseItem>
        </ElCollapse>
      </template>
    </div>
    <template #footer><ElButton @click="visible = false">关闭</ElButton></template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { fetchWarframeOfficialOverview, fetchWarframeOfficialFormSchema } from '@/api/warframe'
  import OfficialRecordDetailFields from './official-record-detail-fields.vue'

  const visible = defineModel<boolean>({ default: false })
  const props = defineProps<{ domain: Api.Warframe.OfficialDataDomain; label: string }>()
  const loading = ref(false)
  const overview = ref<Api.Warframe.OfficialDatasetOverviewVO>()
  const schema = ref<Api.Warframe.OfficialFormFieldVO[]>([])
  let requestId = 0
  watch([visible, () => props.domain], async ([open, domain]) => {
    const current = ++requestId
    if (!open) return
    overview.value = undefined
    loading.value = true
    try {
      const [data, fields] = await Promise.all([
        fetchWarframeOfficialOverview(domain),
        fetchWarframeOfficialFormSchema(domain)
      ])
      // 切换分类或关闭后，旧请求不能覆盖当前文件的概览。
      if (current === requestId) {
        overview.value = data
        schema.value = fields
      }
    } finally {
      if (current === requestId) loading.value = false
    }
  })
</script>
