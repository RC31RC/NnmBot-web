<template>
  <div v-if="!bindings.length" class="binding-empty">绑定并启用机器人后，此群聊才会接收命令</div>
  <div v-else class="group-bindings">
    <ArtRecordCard v-for="binding in bindings" :key="binding.id" class="group-binding">
      <div class="binding-heading">
        <span class="binding-name">{{ binding.displayName }}</span>
        <ElTag effect="plain" size="small">{{
          binding.platform === 'QQ_OFFICIAL' ? 'QQ 官方' : 'OneBot'
        }}</ElTag>
        <ElTooltip :content="binding.lastError" :disabled="!binding.lastError">
          <ElTag
            :type="binding.runtimeStatus === 'CONNECTED' ? 'success' : 'info'"
            effect="plain"
            size="small"
          >
            {{ runtimeLabels[binding.runtimeStatus ?? ''] || '状态未知' }}
          </ElTag>
        </ElTooltip>
      </div>
      <div class="binding-controls">
        <label>
          <span>回复优先级</span>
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
          <span>启用绑定</span>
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
    container-type: inline-size;
  }

  .group-binding {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px 20px;
    align-items: center;
    min-width: 0;
    padding: 12px 16px;
    font-size: var(--el-font-size-base);
    line-height: 1.5;
  }

  .binding-empty {
    padding: 16px;
    font-size: var(--el-font-size-base);
    color: var(--art-gray-600);
    text-align: center;
    border: 1px dashed var(--art-card-border, var(--default-border));
    border-radius: var(--custom-radius);
  }

  .binding-heading,
  .binding-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    align-items: center;
  }

  .binding-heading {
    overflow-wrap: anywhere;
  }

  .binding-name {
    min-width: 0;
    font-weight: 500;
    color: var(--art-gray-800);
  }

  .binding-controls {
    column-gap: 16px;
  }

  .binding-controls label {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    color: var(--art-gray-600);
  }

  @container (width <= 680px) {
    .group-binding {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
