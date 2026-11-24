<template>
  <ElDialog
    v-model="visible"
    append-to-body
    title="发现机器人群组"
    :width="viewportWidth <= 960 ? 'calc(100vw - 24px)' : '920px'"
  >
    <ElAlert
      title="请选择创建并绑定，或绑定到已有逻辑群组。"
      type="info"
      :closable="false"
      class="mb-4"
    />
    <ElSkeleton v-if="loading" :rows="5" animated />
    <ElEmpty v-else-if="!discoveries.length" description="暂无机器人发现结果" />
    <ElCollapse v-else v-model="expandedInstances">
      <ElCollapseItem
        v-for="bot in discoveries"
        :key="bot.botInstanceId"
        :name="String(bot.botInstanceId)"
      >
        <template #title>
          <div class="flex w-full items-center justify-between pr-4">
            <span>
              <span class="font-medium">{{ bot.displayName }}</span>
              <span class="ml-2 text-xs text-g-600">{{ bot.instanceId }}</span>
            </span>
            <ElTag v-if="bot.supported" type="success" effect="plain">
              {{ bot.scopes.length }} 个群组
            </ElTag>
            <ElTag v-else type="info" effect="plain">暂不支持</ElTag>
          </div>
        </template>
        <ElAlert
          v-if="bot.message || !bot.supported"
          :title="bot.message || '该渠道暂不支持群组发现'"
          type="info"
          :closable="false"
          class="mb-3"
        />
        <div v-if="bot.scopes.length" class="discovery-scopes">
          <ArtRecordCard v-for="scope in bot.scopes" :key="scope.scopeKey" class="discovery-scope">
            <div class="discovery-scope-main">
              <strong>{{ scope.displayName || '未命名群组' }}</strong>
              <div class="break-all font-mono text-xs text-g-600">
                {{ bot.platform === 'ONEBOT' ? 'QQ群号' : '群 OpenID' }} {{ scope.scopeKey }}
              </div>
              <div class="flex flex-wrap gap-x-4 text-xs text-g-600">
                <span v-if="scope.memberCount != null">{{ scope.memberCount }} 个成员</span>
                <span v-if="scope.membersComplete || scope.members.length">
                  {{ administratorCount(scope) }} 位群主或管理员
                </span>
                <span v-if="!scope.membersComplete">成员列表未完整获取</span>
              </div>
              <details v-if="scope.members.length" class="discovery-members">
                <summary>已获取成员（{{ scope.members.length }}）</summary>
                <ul>
                  <li v-for="member in scope.members" :key="member.platformUserId">
                    {{ member.displayName || member.platformUserId }}
                    <span v-if="member.memberRole"> · {{ roleLabel[member.memberRole] }}</span>
                  </li>
                </ul>
              </details>
            </div>
            <ElTag v-if="scope.added" type="success" effect="plain">已绑定</ElTag>
            <div v-else class="discovery-actions">
              <ElButton
                v-auth="'bot:group:update'"
                link
                type="primary"
                @click="emit('bind', bot, scope)"
              >
                <ArtSvgIcon icon="ri:link" class="mr-1" />
                绑定到已有逻辑群组
              </ElButton>
              <ElButton
                v-if="scope.scopeId == null"
                v-auth="'bot:group:update'"
                link
                type="primary"
                @click="emit('create', bot, scope)"
              >
                <ArtSvgIcon icon="ri:add-line" class="mr-1" />
                创建并绑定
              </ElButton>
            </div>
          </ArtRecordCard>
        </div>
        <ElEmpty v-if="bot.supported && bot.scopes.length === 0" description="未发现群组" />
      </ElCollapseItem>
    </ElCollapse>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { useWindowSize } from '@vueuse/core'
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'

  type Discovery = Api.BotManage.BotScopeDiscovery
  type Scope = Api.BotManage.BotScopeDiscoveryScope

  const visible = defineModel<boolean>({ required: true })
  const props = defineProps<{ loading: boolean; discoveries: Discovery[] }>()
  const emit = defineEmits<{
    bind: [bot: Discovery, scope: Scope]
    create: [bot: Discovery, scope: Scope]
  }>()
  const { width: viewportWidth } = useWindowSize()
  const expandedInstances = ref<string[]>([])
  watch(
    () => props.discoveries,
    (bots) => {
      expandedInstances.value = bots.map((bot) => String(bot.botInstanceId))
    },
    { immediate: true }
  )
  const roleLabel = { OWNER: '群主', ADMIN: '管理员', MEMBER: '成员' }
  const administratorCount = (scope: Scope) =>
    scope.members.filter((member) => member.memberRole === 'OWNER' || member.memberRole === 'ADMIN')
      .length
</script>

<style scoped>
  .discovery-scopes {
    display: grid;
    gap: 8px;
    padding-block: 4px;
  }

  .discovery-scope {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: flex-start;
    justify-content: space-between;
    padding: 12px;
  }

  .discovery-scope-main {
    min-width: 0;
  }

  .discovery-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
  }

  .discovery-actions :deep(.el-button + .el-button) {
    margin-inline-start: 0;
  }

  .discovery-members {
    margin-top: 4px;
    overflow-wrap: anywhere;
  }

  .discovery-members summary {
    cursor: pointer;
  }

  .discovery-members ul {
    max-height: 12rem;
    padding-left: 16px;
    margin: 4px 0;
    overflow-y: auto;
  }
</style>
