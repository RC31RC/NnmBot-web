<template>
  <div class="art-full-height bot-group-page">
    <div class="art-table-card art-card group-page-shell p-5" style="margin-top: 0">
      <ArtTableHeader
        :loading="loading"
        :layout="tableHeaderLayout"
        @refresh="() => loadGroups(true)"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">群组管理</h2>
            <p class="m-0 mt-1 text-sm text-g-600">
              每个逻辑群组对应一个真实 QQ 群，可授权多个机器人服务
            </p>
          </div>
        </template>
        <template #right>
          <ElButton v-auth="'bot:group:update'" type="primary" @click="openCreate">
            <ArtSvgIcon icon="ri:add-line" class="mr-1" />
            新增群组
          </ElButton>
          <ElButton
            v-auth="'bot:notification:send'"
            class="ml-2"
            @click="notificationVisible = true"
          >
            <ArtSvgIcon icon="ri:notification-3-line" class="mr-1" />
            文字通知
          </ElButton>
          <ElButton
            v-auth="'bot:notification:preview'"
            class="ml-2"
            @click="$router.push('/bot-management/notification')"
          >
            <ArtSvgIcon icon="ri:edit-box-line" class="mr-1" />
            编辑组合通知
          </ElButton>
          <ElButton
            v-auth="'bot:group:update'"
            class="ml-2"
            :loading="discoveryLoading"
            @click="openDiscovery"
          >
            <ArtSvgIcon icon="ri:radar-line" class="mr-1" />
            发现群组
          </ElButton>
          <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
        </template>
      </ArtTableHeader>

      <div v-if="effectiveView === 'card'" class="group-list mt-5">
        <div v-if="loading && groups.length === 0" class="group-loading-list">
          <div v-for="index in 4" :key="index" class="group-loading-card">
            <ElSkeleton :rows="2" animated />
          </div>
        </div>

        <ElEmpty v-else-if="!loading && groups.length === 0" description="暂无逻辑群组" />

        <div v-else class="group-card-list">
          <article
            v-for="group in groups"
            :key="group.id"
            class="group-panel art-card"
            :class="{ 'is-expanded': isGroupExpanded(group.id) }"
            tabindex="0"
            @click="toggleGroup(group.id)"
            @keydown.enter.prevent="toggleGroup(group.id)"
            @keydown.space.prevent="toggleGroup(group.id)"
          >
            <div class="group-panel-header">
              <div class="group-panel-main">
                <div class="group-panel-title">
                  <span class="text-base font-medium">{{ group.name }}</span>
                  <span class="group-code font-mono">{{ group.code }}</span>
                  <ElTag :type="group.enabled ? 'success' : 'info'" effect="plain" size="small">
                    {{ group.enabled ? '启用' : '停用' }}
                  </ElTag>
                </div>
                <div class="group-panel-summary">
                  已绑定 {{ group.bots.length }} 个机器人，成员 {{ group.memberCount }} 人
                  <span v-if="group.description">，{{ group.description }}</span>
                </div>
                <div v-if="group.oneBotGroupId" class="text-xs text-g-600">
                  QQ群号 {{ group.oneBotGroupId }}
                </div>
              </div>

              <div class="group-panel-statistics">
                <div class="group-stat">
                  <span>机器人</span>
                  <strong>{{ group.bots.length }}</strong>
                </div>
                <div class="group-stat">
                  <span>成员</span>
                  <strong>{{ group.memberCount }}</strong>
                </div>
                <ArtSvgIcon
                  icon="ri:arrow-down-s-line"
                  class="group-expand-icon"
                  :class="{ 'is-expanded': isGroupExpanded(group.id) }"
                />
              </div>
            </div>

            <div
              class="group-panel-content-transition"
              :class="{ 'is-expanded': isGroupExpanded(group.id) }"
            >
              <div class="group-panel-content" @click.stop>
                <div class="group-panel-toolbar">
                  <span class="font-medium">机器人绑定</span>
                  <div class="group-panel-actions">
                    <ElButton
                      v-auth="'bot:group:view'"
                      link
                      type="primary"
                      @click.stop="showMembers(group)"
                    >
                      <ArtSvgIcon icon="ri:group-line" class="mr-1" />
                      成员
                    </ElButton>
                    <ElButton
                      v-auth="'bot:group:update'"
                      link
                      type="primary"
                      :loading="refreshingGroupId === group.id"
                      @click.stop="refreshMembers(group)"
                    >
                      <ArtSvgIcon icon="ri:refresh-line" class="mr-1" />
                      刷新成员
                    </ElButton>
                    <ElButton
                      v-auth="'bot:group:update'"
                      link
                      type="primary"
                      @click.stop="openEdit(group)"
                    >
                      <ArtSvgIcon icon="ri:edit-line" class="mr-1" />
                      编辑
                    </ElButton>
                    <ElButton
                      v-auth="'bot:group:update'"
                      link
                      type="primary"
                      @click.stop="openBind(group)"
                    >
                      <ArtSvgIcon icon="ri:add-line" class="mr-1" />
                      绑定机器人
                    </ElButton>
                    <ElButton
                      v-auth="'bot:group:delete'"
                      link
                      type="danger"
                      :loading="deletingGroupId === group.id"
                      @click.stop="remove(group)"
                    >
                      <ArtSvgIcon icon="ri:delete-bin-line" class="mr-1" />
                      删除
                    </ElButton>
                  </div>
                </div>

                <GroupBindingList
                  :bindings="group.bots"
                  :can-update="hasAuth('bot:group:update')"
                  :saving-ids="bindingSavingIds"
                  :unbinding-id="unbindingId"
                  @update="(binding, changes) => updateBinding(group, binding, changes)"
                  @unbind="(binding) => unbind(group, binding)"
                />
              </div>
            </div>

            <div v-if="!isGroupExpanded(group.id)" class="group-panel-footer">
              <ElSwitch
                v-model="group.enabled"
                :disabled="!hasAuth('bot:group:update')"
                :loading="updatingGroupId === group.id"
                @click.stop
                @change="updateGroup(group)"
              />
              <span class="text-sm text-g-600">群组{{ group.enabled ? '已启用' : '已停用' }}</span>
              <ElButton
                v-auth="'bot:group:view'"
                link
                type="primary"
                class="ml-auto"
                @click.stop="showMembers(group)"
              >
                查看成员
              </ElButton>
              <ElButton link type="primary" @click.stop="routingGroupId = group.id"
                >查看绑定</ElButton
              >
            </div>
          </article>
        </div>
      </div>

      <ArtTable
        v-else
        :mobile-card="false"
        :loading="loading"
        loading-mode="skeleton"
        :data="groups"
        :columns="groupColumns"
        row-key="id"
      >
        <template #enabled="{ row }">
          <ElSwitch
            v-model="row.enabled"
            :disabled="!hasAuth('bot:group:update')"
            :loading="updatingGroupId === row.id"
            @change="updateGroup(row)"
          />
        </template>
        <template #bots="{ row }">
          <ElButton link type="primary" @click="routingGroupId = row.id">
            {{ row.bots.length }} 条绑定
          </ElButton>
        </template>
        <template #memberCount="{ row }">
          <span>{{ row.memberCount }}</span>
        </template>
        <template #operation="{ row }">
          <div class="flex">
            <ArtButtonTable
              v-if="hasAuth('bot:group:view')"
              icon="ri:settings-3-line"
              title="查看绑定"
              @click="routingGroupId = row.id"
            />
            <ArtButtonTable
              v-if="hasAuth('bot:group:view')"
              icon="ri:group-line"
              title="查看成员"
              @click="showMembers(row)"
            />
            <ArtButtonTable
              v-if="hasAuth('bot:group:update')"
              icon="ri:refresh-line"
              title="刷新成员"
              :loading="refreshingGroupId === row.id"
              @click="refreshMembers(row)"
            />
            <ArtButtonTable
              v-if="hasAuth('bot:group:update')"
              type="edit"
              title="编辑群组"
              @click="openEdit(row)"
            />
            <ArtButtonTable
              v-if="hasAuth('bot:group:delete')"
              type="delete"
              title="删除群组"
              :loading="deletingGroupId === row.id"
              @click="remove(row)"
            />
          </div>
        </template>
      </ArtTable>
    </div>

    <ElDialog
      :model-value="routingGroupId !== undefined"
      append-to-body
      :title="`${routingGroup?.name || '群组'}的机器人绑定`"
      :width="viewportWidth <= 784 ? 'calc(100vw - 24px)' : '760px'"
      @close="routingGroupId = undefined"
    >
      <div v-if="routingGroup" class="mb-3 space-y-1 text-sm">
        <div>QQ群号 {{ routingGroup.oneBotGroupId || '未登记' }}</div>
        <div class="break-all">群 OpenID {{ routingGroup.qqOfficialGroupOpenid || '未登记' }}</div>
      </div>
      <GroupBindingList
        v-if="routingGroup"
        :bindings="routingGroup.bots"
        :can-update="hasAuth('bot:group:update')"
        :saving-ids="bindingSavingIds"
        :unbinding-id="unbindingId"
        @update="
          (binding, changes) => routingGroup && updateBinding(routingGroup, binding, changes)
        "
        @unbind="(binding) => routingGroup && unbind(routingGroup, binding)"
      />
      <template #footer>
        <ElButton
          v-if="routingGroup && hasAuth('bot:group:update')"
          type="primary"
          @click="openBind(routingGroup)"
        >
          添加绑定
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="groupDialogVisible"
      append-to-body
      :title="editing ? '编辑逻辑群组' : pendingBinding ? '创建并绑定' : '新增逻辑群组'"
      :width="viewportWidth <= 504 ? 'calc(100vw - 24px)' : '480px'"
    >
      <ElForm v-if="groupForm" label-width="120px">
        <ElFormItem label="群组编码">
          <ElInput v-model="groupForm.code" :disabled="Boolean(editing)" maxlength="64" />
        </ElFormItem>
        <ElFormItem label="群组名称">
          <ElInput v-model="groupForm.name" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="说明">
          <ElInput v-model="groupForm.description" maxlength="255" />
        </ElFormItem>
        <ElFormItem label="QQ群号">
          <ElInput
            v-model="groupForm.oneBotGroupId"
            :disabled="hasBinding(editing, 'ONEBOT')"
            inputmode="numeric"
            placeholder="供 OneBot 识别的真实 QQ 群号"
          />
        </ElFormItem>
        <ElFormItem label="OpenID 所属实例">
          <ElSelect
            v-model="groupForm.qqOfficialBotInstanceId"
            class="w-full"
            clearable
            :disabled="hasBinding(editing, 'QQ_OFFICIAL')"
            placeholder="选择取得群 OpenID 的 QQ 官方实例"
            @change="groupForm.qqOfficialGroupOpenid = undefined"
          >
            <ElOption
              v-for="instance in officialInstances"
              :key="instance.id"
              :label="instance.displayName"
              :value="instance.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="群 OpenID">
          <ElInput
            v-model="groupForm.qqOfficialGroupOpenid"
            :disabled="!groupForm.qqOfficialBotInstanceId || hasBinding(editing, 'QQ_OFFICIAL')"
            maxlength="160"
            placeholder="同一个真实 QQ 群在该实例收到的 OpenID"
          />
        </ElFormItem>
        <ElFormItem label="启用">
          <ElSwitch v-model="groupForm.enabled" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="groupDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" @click="saveGroup">保存</ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="bindDialogVisible"
      append-to-body
      title="添加机器人绑定"
      :width="viewportWidth <= 544 ? 'calc(100vw - 24px)' : '520px'"
    >
      <ElForm v-if="bindForm" label-width="100px">
        <ElFormItem label="逻辑群组">
          <span class="font-medium">{{ bindingGroup?.name }}</span>
        </ElFormItem>
        <ElFormItem label="机器人实例">
          <ElSelect
            v-model="bindForm.botInstanceId"
            class="w-full"
            placeholder="选择机器人实例"
            no-data-text="暂无可绑定的实例"
          >
            <ElOption
              v-for="instance in availableInstances"
              :key="instance.id"
              :label="`${instance.displayName} · ${platformLabel(instance.platform)}`"
              :value="instance.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem v-if="bindInstance" label="真实群聊">
          <span class="break-all">
            {{ bindInstance.platform === 'ONEBOT' ? 'QQ群号' : '群 OpenID' }}
            {{ conversationKey(bindingGroup, bindInstance.platform, bindInstance.id) }}
          </span>
        </ElFormItem>
        <ElAlert
          v-if="!availableInstances.length"
          title="请先在群组编辑中登记真实群聊，或检查对应实例是否已绑定。"
          type="info"
          :closable="false"
          class="mb-4"
        />
        <ElFormItem label="同步成员">
          <ElSwitch v-model="bindForm.syncMembers" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="bindDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" :disabled="!bindInstance" @click="saveBinding"
          >绑定</ElButton
        >
      </template>
    </ElDialog>

    <GroupDiscoveryDialog
      v-model="discoveryVisible"
      :loading="discoveryLoading"
      :discoveries="discoveries"
      @create="createFromDiscovery"
      @bind="openBindExisting"
    />

    <ElDialog
      v-model="existingBindingVisible"
      append-to-body
      title="绑定到已有逻辑群组"
      :width="viewportWidth <= 600 ? 'calc(100vw - 24px)' : '520px'"
      :close-on-click-modal="!existingBindingSaving"
      :close-on-press-escape="!existingBindingSaving"
      :show-close="!existingBindingSaving"
    >
      <ElForm v-if="existingBinding" label-width="100px">
        <ElFormItem label="机器人实例">
          <ElText truncated :title="existingBinding.bot.instanceId">
            {{ existingBinding.bot.displayName }}（{{ existingBinding.bot.instanceId }}）
          </ElText>
        </ElFormItem>
        <ElFormItem label="平台群组">
          <div class="min-w-0">
            <div>{{ existingBinding.scope.displayName || '未命名群组' }}</div>
            <div class="break-all font-mono text-xs text-g-600">
              {{ existingBinding.scope.scopeKey }}
            </div>
          </div>
        </ElFormItem>
        <ElFormItem label="逻辑群组" required>
          <ElSelect
            v-model="existingBindingGroupId"
            filterable
            class="w-full"
            placeholder="请选择此真实 QQ 群对应的逻辑群组"
            no-data-text="暂无可登记此会话的逻辑群组"
            :disabled="existingBindingSaving"
          >
            <ElOption
              v-for="group in discoveredGroupCandidates"
              :key="group.id"
              :value="group.id"
              :label="`${group.name}（${group.code}）${group.enabled ? '' : ' · 已停用'}`"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem v-if="existingGroupReady" label="同步成员">
          <ElSwitch v-model="existingBindingSyncMembers" :disabled="existingBindingSaving" />
        </ElFormItem>
        <ElAlert
          v-if="existingBindingGroupId && !existingGroupReady"
          title="此群还未登记该平台的群聊。确认是同一个真实 QQ 群后，先保存群聊标识。"
          type="info"
          :closable="false"
        />
      </ElForm>
      <template #footer>
        <ElButton :disabled="existingBindingSaving" @click="existingBindingVisible = false">
          取消
        </ElButton>
        <ElButton
          v-if="existingBindingGroupId && !existingGroupReady"
          type="primary"
          @click="registerDiscoveredConversation"
          >登记群聊</ElButton
        >
        <ElButton
          v-else
          type="primary"
          :disabled="!existingBindingGroupId"
          :loading="existingBindingSaving"
          @click="bindToExistingGroup"
        >
          绑定
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="membersVisible"
      append-to-body
      class="member-dialog"
      :title="`${memberGroup?.name || '群组'}成员`"
      :width="memberDialogWidth"
    >
      <div class="group-member-toolbar">
        <ElButton
          v-if="memberGroup && hasAuth('bot:group:update')"
          :loading="refreshingGroupId === memberGroup.id"
          @click="refreshMembers(memberGroup)"
        >
          <ArtSvgIcon icon="ri:refresh-line" class="mr-1" />
          刷新成员
        </ElButton>
      </div>
      <ElAlert
        v-if="memberGroup && memberRefreshResults[memberGroup.id]"
        :title="memberRefreshDescription(memberRefreshResults[memberGroup.id])"
        type="info"
        :closable="false"
        class="mb-2"
      />
      <ArtTable
        :loading="membersLoading"
        loading-mode="skeleton"
        v-if="membersLoading || members.length"
        :data="members"
        :columns="memberColumns"
        height="min(58vh, 620px)"
        row-key="id"
        class="member-table"
      >
        <template #qqId="{ row }">
          <span class="font-mono">{{ row.qqId || '-' }}</span>
        </template>
        <template #memberOpenid="{ row }">
          <ElText truncated :title="row.memberOpenid || '-'">
            {{ row.memberOpenid || '-' }}
          </ElText>
        </template>
        <template #kookId="{ row }">
          <ElText truncated :title="row.kookId || '-'">
            {{ row.kookId || '-' }}
          </ElText>
        </template>
        <template #qqBoundAt="{ row }">{{ formatDateTime(row.qqBoundAt) }}</template>
        <template #points="{ row }">
          <ElInputNumber
            v-model="row.points"
            class="member-points-input"
            :min="0"
            :precision="0"
            controls-position="right"
            size="small"
            :disabled="!hasAuth('bot:group:update') || memberPointsSavingId === row.id"
            @change="updateMemberPoints(row)"
          />
        </template>
        <template #memberRole="{ row }">
          <ElSelect
            v-model="row.memberRole"
            class="member-role-select"
            size="small"
            :disabled="!hasAuth('bot:group:update')"
            :loading="memberSavingId === row.id"
            @change="updateMember(row)"
          >
            <ElOption label="群主" value="OWNER" />
            <ElOption label="管理员" value="ADMIN" />
            <ElOption label="成员" value="MEMBER" />
          </ElSelect>
        </template>
        <template #enabled="{ row }">
          <ElSwitch
            v-model="row.enabled"
            :disabled="!hasAuth('bot:group:update')"
            :loading="memberSavingId === row.id"
            @change="updateMember(row)"
          />
        </template>
        <template #subscriptions="{ row }">
          <ElButton v-auth="'bot:group:view'" type="primary" link @click="openSubscriptions(row)"
            >订阅管理</ElButton
          >
        </template>
      </ArtTable>
      <ElEmpty v-if="!membersLoading && members.length === 0" description="暂无成员记录" />
    </ElDialog>
    <MemberSubscriptionsDialog
      v-model="subscriptionsVisible"
      :group-id="memberGroup?.id"
      :member="subscriptionMember"
    />
    <GroupNotificationDialog v-model="notificationVisible" :groups="groups" />
  </div>
</template>

<script setup lang="ts">
  import MemberSubscriptionsDialog from './modules/member-subscriptions-dialog.vue'
  import GroupNotificationDialog from './modules/group-notification-dialog.vue'
  import GroupDiscoveryDialog from './modules/group-discovery-dialog.vue'
  import GroupBindingList from './modules/group-binding-list.vue'
  import { waitAdminTask } from '@/api/admin-task'
  import {
    fetchBindBotGroupBot,
    fetchCreateBotGroup,
    fetchDeleteBotGroup,
    fetchDiscoverBotGroups,
    fetchGetBotGroupList,
    fetchGetBotGroupMembers,
    fetchGetBotInstanceList,
    fetchRefreshBotGroupMembers,
    fetchPreviewBotGroupBinding,
    fetchPreviewBotGroupBindingUpdate,
    fetchPreviewBotGroupUpdate,
    fetchUnbindBotGroupBot,
    fetchUpdateBotGroup,
    fetchUpdateBotGroupBot,
    fetchUpdateBotGroupMember,
    fetchUpdateBotGroupMemberPoints
  } from '@/api/bot-management'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import { useAuth } from '@/hooks/core/useAuth'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { computed, h, ref } from 'vue'
  import type { ColumnOption } from '@/types'
  import { useWindowSize } from '@vueuse/core'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'

  defineOptions({ name: 'BotGroupManagement' })
  const notificationVisible = ref(false)
  const subscriptionsVisible = ref(false)
  const subscriptionMember = ref<Api.BotManage.BotGroupMember>()
  const openSubscriptions = (member: Api.BotManage.BotGroupMember) => {
    subscriptionMember.value = member
    subscriptionsVisible.value = true
  }

  type BotGroup = Api.BotManage.BotGroup
  type BotInstance = Api.BotManage.BotInstance
  type BotDiscovery = Api.BotManage.BotScopeDiscovery
  type BotDiscoveryScope = Api.BotManage.BotScopeDiscoveryScope
  type BotGroupMember = Api.BotManage.BotGroupMember
  type Platform = Api.BotManage.BotPlatform

  const { hasAuth } = useAuth()
  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card', {
    tableHeaderLayout: 'refresh,fullscreen,settings'
  })
  const { width: viewportWidth } = useWindowSize()
  const loading = ref(true)
  const saving = ref(false)
  const updatingGroupId = ref<number>()
  const deletingGroupId = ref<number>()
  const refreshingGroupId = ref<number>()
  const memberRefreshResults = ref<Record<number, Api.BotManage.BotGroupMemberRefresh>>({})
  const unbindingId = ref<number>()
  const bindingSavingIds = ref(new Set<number>())
  const routingGroupId = ref<number>()
  const memberSavingId = ref<number>()
  const memberPointsSavingId = ref<number>()
  const groups = ref<BotGroup[]>([])
  const routingGroup = computed(() =>
    groups.value.find((group) => group.id === routingGroupId.value)
  )
  const instances = ref<BotInstance[]>([])
  const editing = ref<BotGroup>()
  const groupForm = ref<Api.BotManage.BotGroupCreateRequest>()
  const groupDialogVisible = ref(false)
  const bindingGroup = ref<BotGroup>()
  const pendingBinding = ref<Api.BotManage.BotGroupBotSaveRequest>()
  const bindForm = ref<Api.BotManage.BotGroupBotSaveRequest>()
  const bindDialogVisible = ref(false)
  const discoveryVisible = ref(false)
  const discoveryLoading = ref(false)
  const discoveries = ref<BotDiscovery[]>([])
  const existingBinding = ref<{ bot: BotDiscovery; scope: BotDiscoveryScope }>()
  const existingBindingGroupId = ref<number>()
  const existingBindingSyncMembers = ref(true)
  const existingBindingVisible = ref(false)
  const existingBindingSaving = ref(false)
  const memberGroup = ref<BotGroup>()
  const members = ref<BotGroupMember[]>([])
  const membersVisible = ref(false)
  const membersLoading = ref(false)
  const expandedGroupIds = ref<number[]>([])
  const memberDialogWidth = computed(() => {
    if (viewportWidth.value <= 768) return 'calc(100vw - 24px)'
    if (viewportWidth.value <= 0) return 'calc(100vw - 32px)'
    return `${Math.max(320, Math.min(1500, viewportWidth.value - 64))}px`
  })
  const groupColumns: ColumnOption[] = [
    { prop: 'id', label: 'ID', width: 80 },
    { prop: 'code', label: '群组编码', minWidth: 170 },
    { prop: 'name', label: '群组名称', minWidth: 180 },
    { prop: 'description', label: '说明', minWidth: 220, showOverflowTooltip: true },
    { prop: 'bots', label: '机器人绑定', width: 120, useSlot: true },
    { prop: 'memberCount', label: '成员数', width: 100, useSlot: true },
    { prop: 'enabled', label: '状态', width: 100, useSlot: true },
    { prop: 'operation', label: '操作', width: 190, fixed: 'right', useSlot: true }
  ]
  const memberColumns: ColumnOption[] = [
    { prop: 'id', label: 'ID', width: 72 },
    { prop: 'qqId', label: 'QQ 号', width: 96, useSlot: true },
    { prop: 'memberOpenid', label: 'QQ 官方成员 OpenID', width: 180, useSlot: true },
    { prop: 'kookId', label: 'KOOK 用户 ID', width: 160, useSlot: true },
    { prop: 'qqBoundAt', label: '绑定时间', width: 170, useSlot: true },
    { prop: 'displayName', label: '昵称', width: 130, showOverflowTooltip: true },
    { prop: 'points', label: '当前积分', width: 120, useSlot: true },
    { prop: 'totalEarned', label: '累计获得', width: 92 },
    { prop: 'totalSpent', label: '累计消费', width: 92 },
    { prop: 'memberRole', label: '群组角色', width: 115, useSlot: true },
    { prop: 'enabled', label: '启用', width: 72, useSlot: true },
    { prop: 'subscriptions', label: '订阅', width: 100, fixed: 'right', useSlot: true }
  ]

  const officialInstances = computed(() =>
    instances.value.filter((instance) => instance.platform === 'QQ_OFFICIAL')
  )
  const hasBinding = (group: BotGroup | undefined, platform: Platform) =>
    group?.bots.some((binding) => binding.platform === platform) ?? false

  const conversationKey = (group: BotGroup | undefined, platform: Platform, instanceId: number) =>
    platform === 'ONEBOT'
      ? group?.oneBotGroupId
      : group?.qqOfficialBotInstanceId === instanceId
        ? group.qqOfficialGroupOpenid
        : undefined

  const canBind = (group: BotGroup | undefined, platform: Platform, instanceId: number) =>
    Boolean(conversationKey(group, platform, instanceId)) &&
    !group?.bots.some((binding) => binding.botInstanceId === instanceId) &&
    (platform !== 'QQ_OFFICIAL' || !hasBinding(group, platform))

  const availableInstances = computed(() =>
    instances.value.filter((instance) =>
      canBind(bindingGroup.value, instance.platform, instance.id)
    )
  )
  const bindInstance = computed(() =>
    availableInstances.value.find((instance) => instance.id === bindForm.value?.botInstanceId)
  )
  const discoveredGroupCandidates = computed(() => {
    const discovery = existingBinding.value
    if (!discovery) return []
    const { bot, scope } = discovery
    return groups.value.filter((group) => {
      if (scope.scopeId != null && scope.scopeId !== group.id) return false
      if (conversationKey(group, bot.platform, bot.botInstanceId) === scope.scopeKey) {
        return canBind(group, bot.platform, bot.botInstanceId)
      }
      return bot.platform === 'ONEBOT' ? !group.oneBotGroupId : !group.qqOfficialGroupOpenid
    })
  })
  const selectedDiscoveredGroup = computed(() =>
    discoveredGroupCandidates.value.find((group) => group.id === existingBindingGroupId.value)
  )
  const existingGroupReady = computed(() => {
    const discovery = existingBinding.value
    return Boolean(
      discovery &&
        conversationKey(
          selectedDiscoveredGroup.value,
          discovery.bot.platform,
          discovery.bot.botInstanceId
        ) === discovery.scope.scopeKey
    )
  })

  const platformLabel = (platform: Platform) => (platform === 'QQ_OFFICIAL' ? 'QQ 官方' : 'OneBot')

  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
  }

  let loadingPromise: Promise<void> | undefined

  const loadGroups = (force = false): Promise<void> => {
    if (loadingPromise) return loadingPromise
    if (!force && groups.value.length > 0 && instances.value.length > 0) return Promise.resolve()

    loadingPromise = (async () => {
      loading.value = true
      try {
        const [groupList, instanceList] = await Promise.all([
          fetchGetBotGroupList(),
          fetchGetBotInstanceList()
        ])
        mergeReactiveList(groups.value, groupList, 'id')
        mergeReactiveList(instances.value, instanceList, 'id')
        discoveries.value.forEach((bot) => {
          bot.scopes.forEach((scope) => {
            const registered = groupList.find(
              (group) => conversationKey(group, bot.platform, bot.botInstanceId) === scope.scopeKey
            )
            scope.added =
              registered?.bots.some((binding) => binding.botInstanceId === bot.botInstanceId) ??
              false
            scope.scopeId = registered?.id
          })
        })
      } finally {
        loading.value = false
      }
    })().finally(() => {
      loadingPromise = undefined
    })
    return loadingPromise
  }

  const openCreate = () => {
    editing.value = undefined
    pendingBinding.value = undefined
    groupForm.value = { code: '', name: '', description: '', enabled: true }
    groupDialogVisible.value = true
  }

  const openEdit = (group: BotGroup) => {
    editing.value = group
    pendingBinding.value = undefined
    groupForm.value = {
      code: group.code,
      name: group.name,
      description: group.description,
      enabled: group.enabled,
      ...conversationFields(group)
    }
    groupDialogVisible.value = true
  }

  const conversationFields = (value: Api.BotManage.BotGroupConversation) => ({
    oneBotGroupId: value.oneBotGroupId,
    qqOfficialGroupOpenid: value.qqOfficialGroupOpenid,
    qqOfficialBotInstanceId: value.qqOfficialBotInstanceId
  })

  const saveGroup = async () => {
    if (!groupForm.value?.name.trim() || (!editing.value && !groupForm.value.code.trim())) {
      ElMessage.warning('请填写群组编码和名称')
      return
    }
    saving.value = true
    try {
      if (editing.value) {
        const saved = await saveGroupUpdate(editing.value.id, {
          name: groupForm.value.name,
          description: groupForm.value.description,
          enabled: groupForm.value.enabled,
          ...conversationFields(groupForm.value)
        })
        if (!saved) return
      } else {
        await fetchCreateBotGroup({
          ...groupForm.value,
          code: groupForm.value.code.trim().toLowerCase(),
          binding: pendingBinding.value
        })
      }
      pendingBinding.value = undefined
      groupDialogVisible.value = false
      ElMessage.success('群组已保存')
      await loadGroups(true)
    } finally {
      saving.value = false
    }
  }

  const updateGroup = async (group: BotGroup) => {
    updatingGroupId.value = group.id
    try {
      const saved = await saveGroupUpdate(group.id, {
        name: group.name,
        description: group.description,
        enabled: group.enabled,
        ...conversationFields(group)
      })
      if (!saved) {
        group.enabled = !group.enabled
        return
      }
      ElMessage.success('群组状态已更新')
      await loadGroups(true)
    } catch (error) {
      // 开关是乐观更新，请求失败时恢复页面状态。
      group.enabled = !group.enabled
      throw error
    } finally {
      updatingGroupId.value = undefined
    }
  }

  const remove = async (group: BotGroup) => {
    await ElMessageBox.confirm(
      `确定删除逻辑群组“${group.name}”及其机器人绑定、成员、积分记录和订阅吗？`,
      '删除群组',
      {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消'
      }
    )
    deletingGroupId.value = group.id
    try {
      await fetchDeleteBotGroup(group.id)
      ElMessage.success('群组已删除')
      await loadGroups(true)
    } finally {
      deletingGroupId.value = undefined
    }
  }

  const openBind = (group: BotGroup) => {
    bindingGroup.value = group
    pendingBinding.value = undefined
    const first = availableInstances.value[0]
    bindForm.value = { botInstanceId: first?.id || 0, enabled: true, syncMembers: true }
    bindDialogVisible.value = true
  }

  const confirmPlacement = async (preview: Api.BotManage.BotGroupBindingPreview) => {
    if (!preview.requiresConfirmation) return true
    const message = h('div', [
      h('p', '本次操作需要迁移以下机器人连接，迁移期间连接会短暂中断：'),
      ...preview.moves.map((move) => {
        const instance = instances.value.find((item) => item.instanceId === move.instanceId)
        return h(
          'p',
          `${instance?.displayName || move.instanceId}：${move.fromNode} → ${move.toNode}`
        )
      }),
      h('p', '确认后保存绑定并进行迁移；取消则不保存本次操作。')
    ])
    return ElMessageBox.confirm(message, '确认迁移机器人连接', {
      type: 'warning',
      confirmButtonText: '确认迁移并保存',
      cancelButtonText: '取消本次操作',
      closeOnClickModal: false
    }).then(
      () => true,
      (action: unknown) => {
        if (action === 'cancel' || action === 'close') return false
        throw action
      }
    )
  }

  const saveGroupUpdate = async (id: number, request: Api.BotManage.BotGroupUpdateRequest) => {
    const preview = await fetchPreviewBotGroupUpdate(id, request)
    if (!(await confirmPlacement(preview))) return false
    await fetchUpdateBotGroup(id, {
      ...request,
      confirmationToken: preview.requiresConfirmation ? preview.confirmationToken : undefined
    })
    return true
  }

  const saveGroupBinding = async (id: number, request: Api.BotManage.BotGroupBotSaveRequest) => {
    const preview = await fetchPreviewBotGroupBinding(id, request)
    if (!(await confirmPlacement(preview))) return false
    await fetchBindBotGroupBot(id, {
      ...request,
      confirmationToken: preview.requiresConfirmation ? preview.confirmationToken : undefined
    })
    return true
  }

  const saveBinding = async () => {
    if (!bindingGroup.value || !bindForm.value || !bindInstance.value) return
    saving.value = true
    try {
      const saved = await saveGroupBinding(bindingGroup.value.id, bindForm.value)
      if (!saved) return
      bindDialogVisible.value = false
      ElMessage.success('机器人已绑定')
      await loadGroups(true)
    } finally {
      saving.value = false
    }
  }

  const unbind = async (group: BotGroup, binding: BotGroup['bots'][number]) => {
    await ElMessageBox.confirm(`确定解绑“${binding.displayName}”吗？`, '解绑机器人', {
      type: 'warning',
      confirmButtonText: '解绑',
      cancelButtonText: '取消'
    })
    unbindingId.value = binding.id
    try {
      await fetchUnbindBotGroupBot(group.id, binding.id)
      ElMessage.success('机器人已解绑')
      await loadGroups(true)
    } finally {
      unbindingId.value = undefined
    }
  }

  const updateBinding = async (
    group: BotGroup,
    binding: BotGroup['bots'][number],
    changes: Partial<Api.BotManage.BotGroupBotUpdateRequest>
  ) => {
    if (bindingSavingIds.value.has(binding.id)) return
    bindingSavingIds.value.add(binding.id)
    try {
      const request = {
        enabled: binding.enabled,
        replyPriority: binding.replyPriority,
        ...changes
      }
      const preview = await fetchPreviewBotGroupBindingUpdate(group.id, binding.id, request)
      if (!(await confirmPlacement(preview))) return
      await fetchUpdateBotGroupBot(group.id, binding.id, {
        ...request,
        confirmationToken: preview.requiresConfirmation ? preview.confirmationToken : undefined
      })
      ElMessage.success('回复设置已保存')
      await loadGroups(true)
    } finally {
      bindingSavingIds.value.delete(binding.id)
    }
  }

  const memberRefreshDescription = (result: Api.BotManage.BotGroupMemberRefresh) => {
    if (!result.completeBindings && !result.partialBindings && !result.unavailableBindings)
      return '当前群组没有启用的机器人群绑定'
    if (!result.completeBindings && !result.partialBindings)
      return '渠道暂未返回成员名单。QQ 官方群可通过群消息观察或使用「绑定 QQ号」登记成员。'
    return `已同步 ${result.observedMembers} 条平台成员记录 · 完整 ${result.completeBindings}、部分 ${result.partialBindings}、不可用 ${result.unavailableBindings} 个绑定`
  }

  const refreshMembers = async (group: BotGroup) => {
    if (refreshingGroupId.value === group.id) return
    refreshingGroupId.value = group.id
    try {
      const submission = await fetchRefreshBotGroupMembers(group.id)
      const { result } = await waitAdminTask<Api.BotManage.BotGroupMemberRefresh>(
        submission.taskId,
        () => {}
      )
      if (result) {
        memberRefreshResults.value[group.id] = result
        const message = memberRefreshDescription(result)
        if (!result.completeBindings || result.partialBindings || result.unavailableBindings)
          ElMessage.warning(message)
        else ElMessage.success(message)
      }
      await loadGroups(true)
      if (membersVisible.value && memberGroup.value?.id === group.id) {
        memberGroup.value = groups.value.find((item) => item.id === group.id) || group
        members.value = await fetchGetBotGroupMembers(group.id)
      }
    } finally {
      refreshingGroupId.value = undefined
    }
  }

  const openDiscovery = () => {
    discoveryVisible.value = true
    return refreshDiscoveries()
  }

  const refreshDiscoveries = async () => {
    if (discoveryLoading.value) return
    discoveryLoading.value = true
    try {
      const submission = await fetchDiscoverBotGroups()
      const event = await waitAdminTask<BotDiscovery[]>(submission.taskId, () => {})
      discoveries.value = event.result || []
      await loadGroups(true)
      if (membersVisible.value && memberGroup.value) {
        const groupId = memberGroup.value.id
        memberGroup.value = groups.value.find((item) => item.id === groupId) || memberGroup.value
        members.value = await fetchGetBotGroupMembers(groupId)
      }
    } finally {
      discoveryLoading.value = false
    }
  }

  const createFromDiscovery = (bot: BotDiscovery, scope: BotDiscoveryScope) => {
    const suffix = scope.scopeKey
      .replace(/[^a-zA-Z0-9]+/g, '')
      .toLowerCase()
      .slice(-12)
    const code = `${bot.platform.toLowerCase()}_${suffix || Date.now()}`.slice(0, 64)
    const name = scope.displayName || `${platformLabel(bot.platform)} ${scope.scopeKey}`
    editing.value = undefined
    groupForm.value = {
      code,
      name,
      enabled: true,
      ...(bot.platform === 'ONEBOT'
        ? { oneBotGroupId: scope.scopeKey }
        : { qqOfficialGroupOpenid: scope.scopeKey, qqOfficialBotInstanceId: bot.botInstanceId })
    }
    bindingGroup.value = undefined
    pendingBinding.value = discoveryBinding(bot)
    groupDialogVisible.value = true
  }

  const discoveryBinding = (bot: BotDiscovery): Api.BotManage.BotGroupBotSaveRequest => ({
    botInstanceId: bot.botInstanceId,
    enabled: true,
    syncMembers: bot.platform === 'ONEBOT'
  })

  const openBindExisting = (bot: BotDiscovery, scope: BotDiscoveryScope) => {
    existingBinding.value = { bot, scope }
    existingBindingGroupId.value = scope.scopeId ?? undefined
    existingBindingSyncMembers.value = bot.platform === 'ONEBOT'
    existingBindingVisible.value = true
  }

  const registerDiscoveredConversation = () => {
    const group = selectedDiscoveredGroup.value
    const discovery = existingBinding.value
    if (!group || !discovery) return
    existingBindingVisible.value = false
    openEdit(group)
    if (!groupForm.value) return
    if (discovery.bot.platform === 'ONEBOT') {
      groupForm.value.oneBotGroupId = discovery.scope.scopeKey
    } else {
      groupForm.value.qqOfficialBotInstanceId = discovery.bot.botInstanceId
      groupForm.value.qqOfficialGroupOpenid = discovery.scope.scopeKey
    }
  }

  const bindToExistingGroup = async () => {
    if (
      !existingBinding.value ||
      !existingBindingGroupId.value ||
      !existingGroupReady.value ||
      existingBindingSaving.value
    ) {
      return
    }
    existingBindingSaving.value = true
    try {
      const { bot, scope } = existingBinding.value
      const groupId = existingBindingGroupId.value
      const saved = await saveGroupBinding(groupId, {
        ...discoveryBinding(bot),
        syncMembers: existingBindingSyncMembers.value
      })
      if (!saved) return
      scope.added = true
      scope.scopeId = groupId
      existingBindingVisible.value = false
      ElMessage.success('机器人已绑定')
      await loadGroups(true)
    } finally {
      existingBindingSaving.value = false
    }
  }

  const isGroupExpanded = (groupId: number) => expandedGroupIds.value.includes(groupId)

  const toggleGroup = (groupId: number) => {
    expandedGroupIds.value = isGroupExpanded(groupId)
      ? expandedGroupIds.value.filter((id) => id !== groupId)
      : [...expandedGroupIds.value, groupId]
  }

  const showMembers = async (group: BotGroup) => {
    memberGroup.value = group
    membersVisible.value = true
    membersLoading.value = true
    try {
      members.value = await fetchGetBotGroupMembers(group.id)
    } finally {
      membersLoading.value = false
    }
  }

  const updateMember = async (member: BotGroupMember) => {
    if (!memberGroup.value) return
    memberSavingId.value = member.id
    try {
      await fetchUpdateBotGroupMember(memberGroup.value.id, member.id, {
        displayName: member.displayName,
        memberRole: member.memberRole,
        enabled: member.enabled
      })
      ElMessage.success('成员配置已更新')
      members.value = await fetchGetBotGroupMembers(memberGroup.value.id)
      await loadGroups(true)
    } finally {
      memberSavingId.value = undefined
    }
  }

  const updateMemberPoints = async (member: BotGroupMember) => {
    if (!memberGroup.value || member.points < 0) return
    memberPointsSavingId.value = member.id
    try {
      await fetchUpdateBotGroupMemberPoints(memberGroup.value.id, member.id, {
        points: member.points
      })
      ElMessage.success('成员积分已更新')
      members.value = await fetchGetBotGroupMembers(memberGroup.value.id)
    } catch (error) {
      members.value = await fetchGetBotGroupMembers(memberGroup.value.id)
      throw error
    } finally {
      memberPointsSavingId.value = undefined
    }
  }

  useRouteDataLoader(loadGroups)
</script>

<style scoped lang="scss">
  .bot-group-page {
    .group-page-shell {
      border-radius: calc(var(--custom-radius) + 2px) !important;
    }

    .group-card-list,
    .group-loading-list {
      display: grid;
      gap: 12px;
    }

    .group-loading-card {
      min-height: 132px;
      padding: 20px;
      background: var(--default-box-color);
      border: 1px solid var(--art-card-border, var(--default-border));
      border-radius: calc(var(--custom-radius) + 2px);
    }

    .group-panel {
      overflow: hidden;
      cursor: pointer;
      background: var(--default-box-color);
      border: 1px solid var(--art-card-border, var(--default-border));
      border-radius: calc(var(--custom-radius) + 2px) !important;
      transition:
        transform 0.2s ease,
        border-color 0.15s ease,
        box-shadow 0.15s ease;

      &:hover,
      &:focus-visible,
      &.is-expanded {
        border-color: var(--theme-color);
        outline: none;
        box-shadow: 0 2px 8px rgb(0 0 0 / 5%);
        transform: translateY(-2px);
      }
    }

    .group-panel-header {
      display: flex;
      gap: 24px;
      align-items: center;
      justify-content: space-between;
      min-height: 132px;
      padding: 24px 28px;
    }

    .group-panel-main {
      min-width: 0;
    }

    .group-panel-title {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 10px;
      align-items: center;
    }

    .group-code {
      font-size: 12px;
      color: var(--art-gray-600);
    }

    .group-panel-summary {
      margin-top: 24px;
      font-size: 13px;
      color: var(--art-gray-600);
      overflow-wrap: anywhere;
    }

    .group-panel-statistics {
      display: flex;
      flex-shrink: 0;
      gap: 26px;
      align-items: center;
    }

    .group-stat {
      display: flex;
      flex-direction: column;
      gap: 4px;
      align-items: center;
      min-width: 72px;
      font-size: 12px;
      color: var(--art-gray-600);

      strong {
        font-size: 18px;
        font-weight: 600;
        color: var(--art-gray-800);
      }
    }

    .group-expand-icon {
      font-size: 20px;
      color: var(--art-gray-500);
      transition: transform 0.2s ease;

      &.is-expanded {
        transform: rotate(180deg);
      }
    }

    .group-panel-content {
      box-sizing: border-box;
      padding: 0 28px 22px;
      cursor: default;
      border-top: 1px solid var(--art-card-border, var(--default-border));
    }

    .group-panel-content-transition {
      display: grid;
      grid-template-rows: 0fr;
      opacity: 0;
      transition:
        grid-template-rows 0.26s cubic-bezier(0.4, 0, 0.2, 1),
        opacity 0.18s ease;

      .group-panel-content {
        min-height: 0;
        overflow: hidden;
      }

      &.is-expanded {
        grid-template-rows: 1fr;
        opacity: 1;
      }
    }

    .group-panel-toolbar {
      display: flex;
      gap: 16px;
      align-items: center;
      justify-content: space-between;
      padding: 16px 0 10px;
    }

    .group-panel-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      justify-content: flex-end;
    }

    .group-panel-footer {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 0 28px 18px;
    }
  }

  .group-member-toolbar {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 8px;
  }

  :global(.el-dialog.member-dialog) {
    box-sizing: border-box;
    max-width: calc(100vw - 24px) !important;
  }

  :global(.el-dialog.member-dialog .el-dialog__body) {
    padding-top: 8px;
    overflow-x: auto;
  }

  :global(.el-dialog.member-dialog .member-table .el-table) {
    flex: 0 0 auto;
    min-width: 1320px;
  }

  :global(.el-dialog.member-dialog .member-points-input) {
    width: 112px;
  }

  :global(.el-dialog.member-dialog .member-role-select) {
    width: 104px;
  }

  :global(.el-dialog.member-dialog .el-input-number),
  :global(.el-dialog.member-dialog .el-select) {
    max-width: 100%;
  }

  @media (width <= 768px) {
    .bot-group-page {
      .group-panel-header {
        flex-direction: column;
        align-items: flex-start;
        min-height: 0;
        padding: 18px;
      }

      .group-panel-statistics {
        justify-content: space-between;
        width: 100%;
      }

      .group-panel-content {
        padding: 0 14px 16px;
      }

      .group-panel-toolbar {
        flex-direction: column;
        align-items: flex-start;
      }

      .group-panel-actions {
        justify-content: flex-start;
        width: 100%;
      }

      .group-panel-footer {
        padding: 0 18px 16px;
      }
    }
  }
</style>
