<template>
  <ElEmpty v-if="!bindings.length" description="尚未绑定机器人群组" />
  <div v-else class="group-bindings">
    <ArtRecordCard v-for="binding in bindings" :key="binding.id" class="group-binding">
      <div class="binding-heading">
        <strong>{{ binding.displayName }}</strong>
        <ElTag effect="plain">{{
          binding.platform === 'QQ_OFFICIAL' ? 'QQ 官方' : 'OneBot'
        }}</ElTag>
        <ElTooltip :content="binding.lastError" :disabled="!binding.lastError">
          <ElTag :type="binding.runtimeStatus === 'CONNECTED' ? 'success' : 'info'" effect="plain">
            {{ runtimeLabels[binding.runtimeStatus ?? ''] || '状态未知' }}
          </ElTag>
        </ElTooltip>
      </div>
      <span class="break-all text-xs text-g-600">
        实例 {{ binding.instanceId }}（{{ binding.botInstanceId }}） · 绑定 {{ binding.id }}
      </span>
      <div class="binding-controls">
        <label>
          回复优先级
          <ElInputNumber
            :model-value="binding.replyPriority"
            :min="0"
            :max="10000"
            :precision="0"
            size="small"
            controls-position="right"
            :disabled="!canUpdate || savingIds.has(binding.id)"
            @change="(value) => emit('update', binding, { replyPriority: value ?? 100 })"
          />
        </label>
        <label>
          启用绑定
          <ElSwitch
            :model-value="binding.enabled"
            :disabled="!canUpdate || savingIds.has(binding.id)"
            :loading="savingIds.has(binding.id)"
            @change="(value) => emit('update', binding, { enabled: Boolean(value) })"
          />
        </label>
        <ElButton
          v-if="canUpdate"
          link
          type="danger"
          :loading="unbindingId === binding.id"
          @click="emit('unbind', binding)"
          >解绑</ElButton
        >
      </div>
    </ArtRecordCard>
  </div>
</template>

<script setup lang="ts">
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'

  type Binding = Api.BotManage.BotGroupBot
  type BindingChanges = Partial<Api.BotManage.BotGroupBotUpdateRequest>
  defineProps<{
    bindings: Binding[]
    canUpdate: boolean
    savingIds: Set<number>
    unbindingId?: number
  }>()
  const emit = defineEmits<{
    update: [binding: Binding, changes: BindingChanges]
    unbind: [binding: Binding]
  }>()
  const runtimeLabels: Partial<Record<Api.BotManage.RuntimeStatus | '', string>> = {
    CONNECTED: '已连接',
    CONNECTING: '连接中',
    DISCONNECTED: '已断开',
    ERROR: '异常',
    STOPPED: '已停止',
    DISABLED: '已禁用',
    START_FAILED: '启动失败',
    STOPPING: '停止中'
  }
</script>

<style scoped>
  .group-bindings {
    display: grid;
    gap: 8px;
    padding-block: 4px;
  }

  .group-binding {
    display: grid;
    gap: 6px;
    min-width: 0;
    padding: 12px;
  }

  .binding-heading,
  .binding-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    align-items: center;
  }

  .binding-controls label {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }
</style>
