<template>
  <div class="art-full-height">
    <div class="art-table-card art-card p-5" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="columnChecks"
        :loading="loading"
        :layout="tableHeaderLayout"
        @refresh="loadRecords"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">
              Warframe {{ supplemental ? '补充数据' : '社区数据' }}
            </h2>
          </div>
        </template>
        <template #right>
          <div class="flex items-center gap-2">
            <ElButton
              v-if="!supplemental"
              v-auth="'warframe:community:sync'"
              :loading="batchRefreshing"
              :disabled="refreshing || batchRefreshing"
              @click="refreshAll"
            >
              <ArtSvgIcon icon="ri:loop-right-line" class="mr-1" />
              批量刷新
            </ElButton>
            <ElButton
              v-if="!supplemental && canManageDataset"
              v-auth="'warframe:community:update'"
              @click="chooseUpload"
            >
              <ArtSvgIcon icon="ri:upload-2-line" class="mr-1" />
              上传 JSON
            </ElButton>
            <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
            <input
              ref="fileInput"
              type="file"
              accept=".json,application/json"
              class="hidden"
              @change="handleUpload"
            />
          </div>
        </template>
      </ArtTableHeader>

      <div v-if="refreshTask.active" class="dataset-refresh-progress mt-4">
        <span>{{ refreshTask.message }}</span>
        <ElProgress :percentage="refreshTask.percent" :stroke-width="8" />
      </div>

      <div class="dataset-selector mt-4">
        <span class="dataset-selector__label">数据表</span>
        <ElSelect
          v-model="activeDataset"
          class="dataset-selector__select"
          filterable
          :teleported="false"
          @change="changeDataset"
        >
          <ElOption
            v-for="dataset in datasets"
            :key="dataset.code"
            :value="dataset.code"
            :label="`${dataset.label} (${dataset.enabledCount})`"
          >
            <span class="dataset-option">
              <span>{{ dataset.label }}</span>
              <small>{{ dataset.enabledCount }} 条</small>
            </span>
          </ElOption>
        </ElSelect>
      </div>

      <div class="dataset-summary">
        <div>
          <strong>{{ activeDefinition.label }}</strong>
          <span>{{ activeDatasetInfo?.description || activeDefinition.description }}</span>
        </div>
        <ElTag effect="plain">{{ pagination.total }} 条</ElTag>
      </div>
      <div class="dataset-meta">
        <span>
          <strong>数据表</strong>
          <code>{{ activeDatasetInfo?.tableName || '未登记' }}</code>
        </span>
        <span v-if="!supplemental">
          <strong>来源</strong>
          <ElTag :type="datasetSourceTagType" effect="plain">{{ datasetSourceLabel }}</ElTag>
        </span>
        <span v-if="!supplemental" class="dataset-meta__wide">
          <strong>来源文件</strong>
          <span>{{ activeDatasetInfo?.sourceDescription || '未登记' }}</span>
        </span>
        <span v-if="!supplemental">
          <strong>来源代号</strong>
          <code>{{ activeDatasetInfo?.sourceCode || '未登记' }}</code>
        </span>
        <span v-if="!supplemental">
          <strong>最后导入</strong>
          <span>{{ formatDateTime(activeDatasetInfo?.lastImportedAt) }}</span>
        </span>
        <span class="dataset-meta__wide">
          <strong>使用命令</strong>
          <span>{{ activeDatasetInfo?.consumerCommands || '未登记' }}</span>
        </span>
        <ElTag v-if="!supplemental" effect="plain">
          {{ activeDatasetInfo?.refreshable === false ? '离线导入' : '支持远程刷新' }}
        </ElTag>
      </div>

      <ElForm inline class="dataset-search mt-4" @submit.prevent="search">
        <ElFormItem label="关键词">
          <ElInput
            v-model="keyword"
            clearable
            :placeholder="activeDefinition.placeholder"
            @keyup.enter="search"
          />
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" @click="search">
            <ArtSvgIcon icon="ri:search-line" class="mr-1" />
            查询
          </ElButton>
          <ElButton @click="resetSearch">重置</ElButton>
          <ElButton
            v-if="!supplemental"
            v-auth="'warframe:community:sync'"
            :loading="refreshing"
            :disabled="batchRefreshing || !canRefreshDataset"
            @click="refreshCurrent"
          >
            <ArtSvgIcon icon="ri:refresh-line" class="mr-1" />
            刷新当前数据
          </ElButton>
          <ElButton
            v-auth="'warframe:community:update'"
            :disabled="!canManageDataset"
            @click="openCreator"
          >
            <ArtSvgIcon icon="ri:add-line" class="mr-1" />
            {{ supplemental ? '新增数据' : '新增自维护数据' }}
          </ElButton>
        </ElFormItem>
      </ElForm>

      <div v-if="effectiveView === 'card'" class="mt-3">
        <div v-if="loading && records.length === 0" class="dataset-card-grid">
          <article v-for="index in 6" :key="index" class="dataset-card">
            <ElSkeleton :rows="5" animated />
          </article>
        </div>
        <ElEmpty
          v-else-if="!loading && records.length === 0"
          :description="`暂无${activeDefinition.label}数据`"
        />
        <div v-else class="dataset-card-grid">
          <article v-for="record in records" :key="recordIdentity(record)" class="dataset-card">
            <header class="dataset-card__header">
              <div class="min-w-0">
                <strong class="dataset-card__title">{{ cardTitle(record) }}</strong>
                <span class="dataset-card__subtitle" :title="cardSubtitle(record)">
                  {{ cardSubtitle(record) }}
                </span>
              </div>
              <div v-if="!supplemental" class="dataset-card__tags">
                <ElTag v-if="record.locale" effect="plain">{{ record.locale }}</ElTag>
                <ElTag :type="sourceTagType(record)" effect="plain">
                  {{ sourceLabel(record) }}
                </ElTag>
              </div>
            </header>

            <dl class="dataset-card__details">
              <div v-for="field in activeDefinition.fields" :key="field.key">
                <dt>{{ field.label }}</dt>
                <dd :title="fieldValue(record, field)">{{ fieldValue(record, field) }}</dd>
              </div>
            </dl>

            <footer class="dataset-card__footer">
              <code :title="record.recordKey">{{ record.recordKey }}</code>
              <div class="flex shrink-0 items-center">
                <ElTooltip content="查看记录详情" placement="top">
                  <ElButton
                    text
                    type="primary"
                    circle
                    aria-label="查看记录详情"
                    @click="openJson(record)"
                  >
                    <ArtSvgIcon icon="ri:code-s-slash-line" />
                  </ElButton>
                </ElTooltip>
                <ElTooltip
                  v-if="
                    activeDefinition.managed !== false &&
                    record.recordSource === 'SELF_MAINTAINED' &&
                    hasAuth('warframe:community:update') &&
                    record.id !== undefined
                  "
                  content="编辑当前 JSON"
                  placement="top"
                >
                  <ElButton
                    text
                    type="primary"
                    circle
                    aria-label="编辑当前 JSON"
                    @click="openEditor(record)"
                  >
                    <ArtSvgIcon icon="ri:edit-line" />
                  </ElButton>
                </ElTooltip>
                <ElTooltip
                  v-if="
                    activeDefinition.managed !== false &&
                    hasAuth('warframe:community:delete') &&
                    record.id !== undefined
                  "
                  content="删除记录"
                  placement="top"
                >
                  <ElButton
                    text
                    type="danger"
                    circle
                    aria-label="删除记录"
                    @click="deleteRecord(record)"
                  >
                    <ArtSvgIcon icon="ri:delete-bin-line" />
                  </ElButton>
                </ElTooltip>
              </div>
            </footer>
          </article>
        </div>

        <div v-if="pagination.total > 0" class="dataset-pagination">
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
        :loading="loading && records.length === 0"
        loading-mode="skeleton"
        :data="records"
        :columns="datasetColumns"
        :pagination="pagination"
        row-key="identityKey"
        class="mt-3"
        @pagination:size-change="changeSize"
        @pagination:current-change="changePage"
      />
    </div>

    <ElDialog v-model="previewVisible" title="社区数据预览" width="min(980px, calc(100vw - 32px))">
      <template v-if="preview">
        <ElAlert
          :title="`${preview.recordCount} 条上游记录，新增 ${preview.addedCount} 条，修改 ${preview.changedCount} 条，删除 ${preview.removedCount} 条`"
          type="info"
          :closable="false"
          class="mb-4"
        />
        <div class="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-g-500">
          <span>预览创建：{{ formatDateTime(preview.createdAt) }}</span>
          <span>预览过期：{{ formatDateTime(preview.expiresAt) }}</span>
        </div>
        <ElTable v-if="preview.sources?.length" :data="preview.sources" border class="mb-4">
          <ElTableColumn prop="sourceCode" label="来源" min-width="240" show-overflow-tooltip />
          <ElTableColumn label="结果" width="95">
            <template #default="{ row }">
              <ElTag :type="row.status === 'FAILED' ? 'danger' : 'success'" effect="plain">
                {{ row.status === 'FAILED' ? '失败' : row.operationCount ? '有差异' : '无变化' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="recordCount" label="上游记录" width="95" />
          <ElTableColumn prop="operationCount" label="差异" width="80" />
          <ElTableColumn label="耗时" width="90">
            <template #default="{ row }">{{ (row.elapsedMs / 1000).toFixed(1) }}s</template>
          </ElTableColumn>
          <ElTableColumn label="详情" min-width="180">
            <template #default="{ row }">
              <span v-if="row.status === 'FAILED'" class="break-all text-red-500">
                {{ row.errorMessage || '来源处理失败，保留原数据' }}
              </span>
              <ElButton
                v-else-if="row.operationCount > 0"
                link
                type="primary"
                :disabled="previewLoading || previewExpired"
                @click="showSourcePreview(row)"
              >
                查看差异
              </ElButton>
              <span v-else class="text-g-500">无差异</span>
            </template>
          </ElTableColumn>
        </ElTable>
        <ElAlert
          v-if="previewExpired"
          title="该预览已过期，不能应用，请重新生成预览。"
          type="error"
          :closable="false"
          class="mb-4"
        />
        <div class="mb-3 flex flex-wrap items-center gap-3">
          <ElCheckbox
            aria-label="采用全部操作"
            :model-value="operationIdsSelected(previewOperationIds)"
            :indeterminate="operationIdsPartiallySelected(previewOperationIds)"
            :disabled="previewLoading || previewExpired || merging"
            @change="(value) => setOperationIdsSelected(previewOperationIds, Boolean(value))"
          >
            采用全部操作
          </ElCheckbox>
          <span class="text-sm text-g-500">已勾选 {{ selectedOperationCount }} 条</span>
        </div>
        <ElCollapse v-model="previewSourceCollapse" class="mb-4">
          <ElCollapseItem
            v-for="sourceGroup in preview.groups"
            :key="sourceGroup.sourceCode"
            :name="sourceGroup.sourceCode"
          >
            <template #title>
              <div class="flex min-w-0 items-center gap-3">
                <ElCheckbox
                  :model-value="operationIdsSelected(sourceOperationIds(sourceGroup))"
                  :indeterminate="operationIdsPartiallySelected(sourceOperationIds(sourceGroup))"
                  :disabled="previewLoading || previewExpired || merging"
                  :aria-label="`采用来源 ${sourceGroup.sourceCode} 的全部操作`"
                  @click.stop
                  @change="
                    (value) =>
                      setOperationIdsSelected(sourceOperationIds(sourceGroup), Boolean(value))
                  "
                />
                <span class="truncate">{{ sourceGroup.sourceCode }}</span>
                <ElTag effect="plain">{{ sourceOperationIds(sourceGroup).length }} 条</ElTag>
              </div>
            </template>
            <ElCollapse v-model="previewChangeCollapse">
              <ElCollapseItem
                v-for="changeGroup in sourceGroup.changeGroups"
                :key="previewGroupKey(sourceGroup.sourceCode, changeGroup.changeType)"
                :name="previewGroupKey(sourceGroup.sourceCode, changeGroup.changeType)"
              >
                <template #title>
                  <div class="flex min-w-0 items-center gap-3">
                    <ElCheckbox
                      :model-value="operationIdsSelected(changeGroup.operationIds)"
                      :indeterminate="operationIdsPartiallySelected(changeGroup.operationIds)"
                      :disabled="previewLoading || previewExpired || merging"
                      :aria-label="`采用 ${sourceGroup.sourceCode} 的全部${changeTypeLabel(changeGroup.changeType)}操作`"
                      @click.stop
                      @change="
                        (value) => setOperationIdsSelected(changeGroup.operationIds, Boolean(value))
                      "
                    />
                    <span>{{ changeTypeLabel(changeGroup.changeType) }}</span>
                    <ElTag effect="plain">{{ changeGroup.operationIds.length }} 条</ElTag>
                  </div>
                </template>
                <div
                  v-if="previewGroupPage(sourceGroup.sourceCode, changeGroup.changeType).error"
                  class="mb-3 flex items-center gap-3"
                >
                  <ElAlert
                    :title="previewGroupPage(sourceGroup.sourceCode, changeGroup.changeType).error"
                    type="error"
                    :closable="false"
                    class="min-w-0 flex-1"
                  />
                  <ElButton
                    :disabled="previewExpired || merging"
                    @click="loadPreviewGroupPage(sourceGroup.sourceCode, changeGroup.changeType)"
                  >
                    重试
                  </ElButton>
                </div>
                <ElTable
                  v-loading="
                    previewGroupPage(sourceGroup.sourceCode, changeGroup.changeType).loading
                  "
                  :data="previewGroupPage(sourceGroup.sourceCode, changeGroup.changeType).records"
                  border
                  max-height="330"
                >
                  <ElTableColumn type="expand">
                    <template #default="{ row }">
                      <div class="grid gap-4 p-4 md:grid-cols-2">
                        <div class="min-w-0">
                          <strong>修改前</strong>
                          <pre class="max-h-72 overflow-auto whitespace-pre-wrap break-all">{{
                            row.changeType === 'ADDED' ? '-' : row.originalJson
                          }}</pre>
                        </div>
                        <div class="min-w-0">
                          <strong>修改后</strong>
                          <pre class="max-h-72 overflow-auto whitespace-pre-wrap break-all">{{
                            row.changeType === 'REMOVED' ? '-' : row.currentJson
                          }}</pre>
                        </div>
                      </div>
                    </template>
                  </ElTableColumn>
                  <ElTableColumn label="采用" width="70">
                    <template #header>
                      <ElCheckbox
                        aria-label="采用本页本分组操作"
                        :model-value="
                          operationIdsSelected(
                            previewGroupPageOperationIds(
                              sourceGroup.sourceCode,
                              changeGroup.changeType
                            )
                          )
                        "
                        :indeterminate="
                          operationIdsPartiallySelected(
                            previewGroupPageOperationIds(
                              sourceGroup.sourceCode,
                              changeGroup.changeType
                            )
                          )
                        "
                        :disabled="
                          previewExpired ||
                          merging ||
                          previewGroupPage(sourceGroup.sourceCode, changeGroup.changeType).loading
                        "
                        @change="
                          (value) =>
                            setOperationIdsSelected(
                              previewGroupPageOperationIds(
                                sourceGroup.sourceCode,
                                changeGroup.changeType
                              ),
                              Boolean(value)
                            )
                        "
                      />
                    </template>
                    <template #default="{ row }">
                      <ElCheckbox
                        :model-value="selectedOperationIds[row.operationId || ''] === true"
                        :disabled="previewExpired || merging"
                        @change="(value) => setOperationSelected(row.operationId, value)"
                      />
                    </template>
                  </ElTableColumn>
                  <ElTableColumn
                    v-if="
                      previewGroupPage(sourceGroup.sourceCode, changeGroup.changeType).records.some(
                        (record) => record.locale
                      )
                    "
                    prop="locale"
                    label="语言"
                    width="90"
                  />
                  <ElTableColumn
                    prop="recordKey"
                    label="记录键"
                    min-width="210"
                    show-overflow-tooltip
                  />
                  <ElTableColumn label="上游存在" width="100">
                    <template #default="{ row }">{{ row.upstreamPresent ? '是' : '否' }}</template>
                  </ElTableColumn>
                  <ElTableColumn label="操作 ID" width="180" show-overflow-tooltip>
                    <template #default="{ row }">
                      <code>{{ row.operationId }}</code>
                    </template>
                  </ElTableColumn>
                </ElTable>
                <div class="preview-group-pagination mt-3">
                  <ElPagination
                    :current-page="
                      previewGroupPage(sourceGroup.sourceCode, changeGroup.changeType).current
                    "
                    :page-size="
                      previewGroupPage(sourceGroup.sourceCode, changeGroup.changeType).size
                    "
                    :total="changeGroup.operationIds.length"
                    :page-sizes="[10, 20, 50, 100]"
                    :disabled="
                      previewExpired ||
                      merging ||
                      previewGroupPage(sourceGroup.sourceCode, changeGroup.changeType).loading
                    "
                    layout="total, sizes, prev, pager, next"
                    @current-change="
                      (current) =>
                        loadPreviewGroupPage(
                          sourceGroup.sourceCode,
                          changeGroup.changeType,
                          current
                        )
                    "
                    @size-change="
                      (size) =>
                        loadPreviewGroupPage(
                          sourceGroup.sourceCode,
                          changeGroup.changeType,
                          1,
                          size
                        )
                    "
                  />
                </div>
              </ElCollapseItem>
            </ElCollapse>
          </ElCollapseItem>
        </ElCollapse>
      </template>
      <template v-else>
        <ElAlert
          v-if="previewError"
          :title="previewError"
          type="error"
          :closable="false"
          class="mb-4"
        />
        <ElSkeleton v-else :rows="8" animated />
      </template>
      <template #footer>
        <ElButton @click="previewVisible = false">关闭</ElButton>
        <ElButton
          v-if="preview"
          v-auth="'warframe:community:apply'"
          type="primary"
          :loading="merging"
          :disabled="previewExpired || previewLoading || selectedOperationCount === 0"
          @click="applyPreview"
        >
          应用已勾选操作
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog v-model="batchPreviewVisible" title="批量刷新预览" width="860px">
      <ElTable :data="batchPreviews" border>
        <ElTableColumn prop="label" label="数据集" min-width="180" />
        <ElTableColumn prop="recordCount" label="上游记录" width="100" />
        <ElTableColumn prop="addedCount" label="新增" width="80" />
        <ElTableColumn prop="changedCount" label="变化" width="80" />
        <ElTableColumn label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <ElButton link type="primary" @click="openBatchPreview(row)">查看预览</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
      <template #footer>
        <ElButton @click="batchPreviewVisible = false">关闭</ElButton>
      </template>
    </ElDialog>

    <ElDialog v-model="jsonVisible" title="记录详情" width="min(1080px, calc(100vw - 32px))">
      <ElTabs v-if="selectedRecord" v-model="jsonTab">
        <ElTabPane v-if="selectedRecord.dataset === 'reward_pool'" label="奖励明细" name="rewards">
          <div class="mb-4 break-all">
            <strong>奖励池键</strong>
            <code class="ml-2">{{ selectedRecord.recordKey }}</code>
          </div>
          <ElTable :data="selectedRewards" border max-height="520">
            <ElTableColumn prop="stage" label="阶段" width="70" />
            <ElTableColumn
              prop="itemKey"
              label="完整物品键"
              min-width="300"
              show-overflow-tooltip
            />
            <ElTableColumn
              prop="displayName"
              label="显示名称"
              min-width="200"
              show-overflow-tooltip
            />
            <ElTableColumn prop="count" label="数量" width="80" />
            <ElTableColumn label="概率" width="100">
              <template #default="{ row }">{{ formatProbability(row.probability) }}</template>
            </ElTableColumn>
            <ElTableColumn label="稀有度" width="130">
              <template #default="{ row }">{{ row.rarity ?? '-' }}</template>
            </ElTableColumn>
          </ElTable>
        </ElTabPane>
        <ElTabPane label="当前生效" name="current">
          <pre class="dataset-json">{{ formatJson(selectedRecord.currentJson) }}</pre>
        </ElTabPane>
        <ElTabPane label="最新上游" name="upstream">
          <pre class="dataset-json">{{ formatJson(selectedRecord.upstreamJson) }}</pre>
        </ElTabPane>
        <ElTabPane label="首次原始" name="original">
          <pre class="dataset-json">{{ formatJson(selectedRecord.originalJson) }}</pre>
        </ElTabPane>
      </ElTabs>
    </ElDialog>

    <ElDialog
      v-model="editorVisible"
      :title="editorRecord ? `编辑 ${editorRecord.recordKey}` : '编辑记录 JSON'"
      width="min(860px, calc(100vw - 32px))"
    >
      <ElAlert
        title="保存后将作为人工修改参与后续社区数据合并；与最新上游值相同的字段不会记录为人工修改。"
        type="warning"
        :closable="false"
        class="mb-4"
      />
      <ElForm v-if="isRivenAlias" label-width="90px">
        <ElFormItem label="别名" required>
          <ElInput v-model="editorAlias.name" maxlength="200" />
        </ElFormItem>
        <ElFormItem label="属性" required>
          <ElSelect
            v-model="editorAlias.codes"
            multiple
            filterable
            :multiple-limit="3"
            :loading="attributeLoading"
            class="w-full"
          >
            <ElOption
              v-for="option in attributeOptions"
              :key="option.code"
              :label="option.label"
              :value="option.code"
            />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <ElInput
        v-else
        v-model="editorJson"
        type="textarea"
        :rows="24"
        resize="vertical"
        spellcheck="false"
        class="dataset-json-editor"
      />
      <template #footer>
        <ElButton @click="editorVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="editorSaving" @click="saveEditor">保存</ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="creatorVisible"
      :title="`新增${activeDefinition.label}自维护数据`"
      width="min(860px, calc(100vw - 32px))"
    >
      <ElForm v-if="isRivenAlias" label-width="90px">
        <ElFormItem label="别名" required>
          <ElInput v-model="creatorAlias.name" maxlength="200" />
        </ElFormItem>
        <ElFormItem label="属性" required>
          <ElSelect
            v-model="creatorAlias.codes"
            multiple
            filterable
            :multiple-limit="3"
            :loading="attributeLoading"
            class="w-full"
          >
            <ElOption
              v-for="option in attributeOptions"
              :key="option.code"
              :label="option.label"
              :value="option.code"
            />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <ElInput
        v-else
        v-model="creatorJson"
        type="textarea"
        :rows="24"
        resize="vertical"
        spellcheck="false"
        class="dataset-json-editor"
      />
      <template #footer>
        <ElButton @click="resetCreatorTemplate">
          <ArtSvgIcon icon="ri:restart-line" class="mr-1" />
          恢复模板
        </ElButton>
        <ElButton @click="creatorVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="creatorSaving" @click="saveCreator">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { fetchAdminTask, waitAdminTask, type AdminTaskEvent } from '@/api/admin-task'
  import {
    fetchCreateSelfMaintainedWarframeCommunityDatasetRecord,
    fetchDeleteWarframeCommunityDatasetRecord,
    fetchMergeWarframeCommunityDataset,
    fetchPreviewWarframeCommunityDatasetUpload,
    fetchRefreshWarframeCommunityDataset,
    fetchRefreshWarframeCommunityDatasets,
    fetchUpdateWarframeCommunityDatasetRecord,
    fetchWarframeCommunityDatasetPreview,
    fetchWarframeCommunityDatasetRecords,
    fetchWarframeCommunityDatasets
  } from '@/api/warframe'
  import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import { useAuth } from '@/hooks/core/useAuth'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import type { ColumnOption } from '@/types/component'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'
  import { ElMessage, ElMessageBox, ElTag } from 'element-plus'
  import type { TabPaneName } from 'element-plus'
  import { computed, h, reactive, ref, watch } from 'vue'
  import { useRouter } from 'vue-router'

  defineOptions({ name: 'WarframeCommunityDatasets' })
  const props = withDefaults(defineProps<{ supplemental?: boolean }>(), {
    supplemental: false
  })
  const supplementalDatasetCodes = new Set(['market_component'])

  type Dataset = Api.Warframe.CommunityDatasetInfo
  type Item = Api.Warframe.CommunityDatasetItem
  type Preview = Api.Warframe.CommunityDatasetPreviewPage
  type ChangeType = Api.Warframe.CommunityRecordChangeType
  type PreviewGroupPage = {
    records: Item[]
    current: number
    size: number
    loading: boolean
    error: string
    requestSequence: number
  }
  type DatasetCode = string
  type DatasetField = {
    key: string
    label: string
    minWidth?: number
    format?: (value: unknown, item: Item) => string
  }
  type DatasetDefinition = Pick<Dataset, 'code' | 'fileName' | 'label'> & {
    code: DatasetCode
    description: string
    placeholder: string
    titleKey: string
    subtitleKey: string
    fields: DatasetField[]
    createTemplate: Record<string, unknown>
    managed?: boolean
    refreshable?: boolean
    readOnly?: boolean
  }

  const text = (value: unknown) => {
    if (value === null || value === undefined || value === '') return '-'
    if (typeof value === 'boolean') return value ? '是' : '否'
    if (typeof value === 'object') return JSON.stringify(value)
    return String(value)
  }

  const yesNo = (value: unknown) => (value === true || value === 1 || value === '1' ? '是' : '否')
  const rewards = (value: unknown) => {
    if (!Array.isArray(value)) return text(value)
    return value
      .map((item) => {
        if (!item || typeof item !== 'object') return text(item)
        const reward = item as Record<string, unknown>
        return `${text(reward.displayName ?? reward.itemKey)} x${text(reward.count)}`
      })
      .join('、')
  }
  const exclusiveTargets = (value: unknown) => {
    if (!Array.isArray(value)) return text(value)
    return value
      .map((item) => {
        if (!item || typeof item !== 'object') return text(item)
        const target = item as Record<string, unknown>
        return text(target.name ?? target.uniqueName ?? target.type)
      })
      .join('、')
  }

  // 模板使用社区源的原始字段名，保证人工新增和上游刷新经过同一套结构化投影。
  const datasetDefinitions: DatasetDefinition[] = [
    {
      code: 'translation',
      fileName: 'dict.zh.json / dict.en.json',
      label: '完整键双语翻译',
      description: 'plus 中英文字典与自维护翻译，按完整键及语言分别保存',
      placeholder: '显示名称或完整翻译键',
      titleKey: 'displayName',
      subtitleKey: 'locale',
      fields: [
        { key: 'displayName', label: '显示名称', minWidth: 220 },
        { key: 'primeItem', label: 'Prime', format: yesNo },
        { key: 'setItem', label: '套装', format: yesNo }
      ],
      createTemplate: {
        recordKey: '',
        locale: 'zh',
        displayName: ''
      }
    },
    {
      code: 'alias',
      fileName: 'alias.json',
      label: '社区别名',
      description: '玩家输入别名到标准物品名称的映射，不用于路径翻译或命令别名',
      placeholder: '别名、目标名称或记录编号',
      titleKey: 'aliasName',
      subtitleKey: 'targetName',
      fields: [
        { key: 'sourceId', label: '来源编号' },
        { key: 'aliasName', label: '社区别名', minWidth: 180 },
        { key: 'targetName', label: '目标名称', minWidth: 200 }
      ],
      createTemplate: {
        id: 0,
        cn: '',
        en: ''
      }
    },
    {
      code: 'nodes',
      fileName: 'nodes.json',
      label: '节点',
      description: '社区星图节点、星系、任务类型与敌人等级结构',
      placeholder: '节点名称、星系或内部 uniqueName',
      titleKey: 'displayName',
      subtitleKey: 'uniqueName',
      fields: [
        { key: 'uniqueName', label: '内部 uniqueName', minWidth: 300 },
        { key: 'displayName', label: '节点名称', minWidth: 180 },
        { key: 'systemName', label: '星系' },
        { key: 'systemIndex', label: '星系编号' },
        { key: 'nodeType', label: '节点类型' },
        { key: 'masteryReq', label: '段位要求' },
        { key: 'missionIndex', label: '任务编号' },
        { key: 'factionIndex', label: '阵营编号' },
        { key: 'minEnemyLevel', label: '最低等级' },
        { key: 'maxEnemyLevel', label: '最高等级' }
      ],
      createTemplate: {
        uniqueName: '',
        name: '',
        systemIndex: 0,
        systemName: '',
        nodeType: 0,
        masteryReq: 0,
        missionIndex: 0,
        factionIndex: 0,
        minEnemyLevel: 0,
        maxEnemyLevel: 0
      }
    },
    {
      code: 'reward_pool',
      fileName: 'reward_pool.json',
      label: '完整奖励池',
      description: 'plus、KingPrimes、info-api 奖励池，按完整池键选择整条来源记录',
      placeholder: '完整奖励池键',
      titleKey: 'poolKey',
      subtitleKey: 'poolKey',
      fields: [
        { key: 'poolKey', label: '完整奖励池键', minWidth: 300 },
        { key: 'rewards', label: '奖励内容', minWidth: 180, format: rewards }
      ],
      createTemplate: {
        poolKey: '',
        rewards: [
          {
            stage: 1,
            itemKey: '',
            count: 1,
            probability: null,
            rarity: null
          }
        ]
      }
    },
    {
      code: 'state_translation',
      fileName: 'state_translation.json',
      label: '状态翻译',
      description: '动态世界状态使用的内部标识、显示名称与说明',
      placeholder: '状态名称、说明或内部 uniqueName',
      titleKey: 'displayName',
      subtitleKey: 'uniqueName',
      fields: [
        { key: 'uniqueName', label: '内部 uniqueName', minWidth: 300 },
        { key: 'displayName', label: '显示名称', minWidth: 180 },
        { key: 'description', label: '说明', minWidth: 260 }
      ],
      createTemplate: {
        uniqueName: '',
        name: '',
        description: ''
      }
    },
    {
      code: 'market_element',
      fileName: 'market_element.json',
      label: 'Market 物品',
      description: 'Warframe Market 元素代码与社区中文显示名称',
      placeholder: '中文名称、元素代码或记录编号',
      titleKey: 'displayName',
      subtitleKey: 'elementCode',
      fields: [
        { key: 'sourceId', label: '来源编号' },
        { key: 'elementCode', label: '元素代码', minWidth: 180 },
        { key: 'displayName', label: '显示名称', minWidth: 180 }
      ],
      createTemplate: {
        id: 0,
        en: '',
        cn: ''
      }
    },
    {
      code: 'market_component',
      fileName: 'market_component.json',
      label: 'Market 组件映射',
      description: 'NnmBot 自维护的中文组件后缀到 Warframe Market 英文后缀映射，不属于社区物品别名',
      placeholder: '中文组件后缀或英文 Market 后缀',
      titleKey: 'inputAlias',
      subtitleKey: 'marketSuffix',
      fields: [
        { key: 'inputAlias', label: '输入后缀', minWidth: 180 },
        { key: 'marketSuffix', label: 'Market 英文后缀', minWidth: 220 }
      ],
      createTemplate: {
        input_alias: '',
        market_suffix: ''
      },
      managed: true,
      refreshable: false
    },
    {
      code: 'market_riven_tion',
      fileName: 'market_riven_tion.json',
      label: 'Riven 词条',
      description: 'Riven 属性效果、前后缀、单位及适用武器类型',
      placeholder: '词条效果、URL 名称、分组或前后缀',
      titleKey: 'effect',
      subtitleKey: 'urlName',
      fields: [
        { key: 'sourceId', label: '来源编号' },
        { key: 'effect', label: '词条效果', minWidth: 220 },
        { key: 'attributeGroup', label: '属性分组' },
        { key: 'prefix', label: '前缀' },
        { key: 'suffix', label: '后缀' },
        { key: 'units', label: '单位' },
        { key: 'urlName', label: 'URL 名称', minWidth: 180 },
        { key: 'negativeOnly', label: '仅负面', format: yesNo },
        { key: 'positiveIsNegative', label: '正值视为负面', format: yesNo },
        { key: 'searchOnly', label: '仅搜索', format: yesNo },
        { key: 'exclusiveToJson', label: '适用范围', minWidth: 180, format: exclusiveTargets }
      ],
      createTemplate: {
        ids: 0,
        effect: '',
        group: 'default',
        negative_only: '0',
        positive_is_negative: '0',
        prefix: '',
        search_only: '0',
        suffix: '',
        units: 'percent',
        url_name: '',
        exclusive_to: '[]'
      }
    },
    {
      code: 'market_riven_tion_alias',
      fileName: 'market_riven_tion_alias.json',
      label: 'Riven 词条别名',
      description: 'Riven 单属性与组合属性别名',
      placeholder: '中文别名、属性代码或记录编号',
      titleKey: 'aliasName',
      subtitleKey: 'attributeCode',
      fields: [
        { key: 'sourceId', label: '来源编号' },
        { key: 'attributeCode', label: '属性代码', minWidth: 180 },
        { key: 'aliasName', label: '中文别名', minWidth: 180 }
      ],
      createTemplate: {
        en: '',
        cn: ''
      }
    },
    {
      code: 'riven_analyse_trend',
      fileName: 'riven_analyse_trend.json',
      label: 'Riven 分析趋势',
      description: '不同武器类别的 Riven 分析趋势系数',
      placeholder: '趋势名称、前缀、后缀或记录编号',
      titleKey: 'displayName',
      subtitleKey: 'sourceId',
      fields: [
        { key: 'sourceId', label: '来源编号' },
        { key: 'displayName', label: '趋势名称', minWidth: 180 },
        { key: 'prefix', label: '前缀' },
        { key: 'suffix', label: '后缀' },
        { key: 'archwing', label: 'Archwing' },
        { key: 'meleeValue', label: '近战' },
        { key: 'pistol', label: '手枪' },
        { key: 'rifle', label: '步枪' },
        { key: 'shotgun', label: '霰弹枪' }
      ],
      createTemplate: {
        id: 0,
        name: '',
        prefix: '',
        suffix: '',
        archwing: 0,
        melle: 0,
        pistol: 0,
        rifle: 0,
        shotgun: 0
      }
    },
    {
      code: 'riven_trend',
      fileName: 'riven_trend.json',
      label: 'Riven 趋势',
      description: 'Riven 倾向变化时间、变化前后数值与武器类型',
      placeholder: '趋势名称、武器类型、时间或记录编号',
      titleKey: 'trendName',
      subtitleKey: 'weaponType',
      fields: [
        { key: 'sourceId', label: '来源编号' },
        { key: 'trendName', label: '趋势名称', minWidth: 200 },
        { key: 'weaponType', label: '武器类型' },
        { key: 'trendTime', label: '趋势时间', minWidth: 150 },
        { key: 'oldDot', label: '旧倾向点位' },
        { key: 'oldNum', label: '旧倾向值' },
        { key: 'newDot', label: '新倾向点位' },
        { key: 'newNum', label: '新倾向值' }
      ],
      createTemplate: {
        id: 0,
        isDate: '',
        new_dot: '',
        new_num: 0,
        old_dot: '',
        old_num: 0,
        trend_name: '',
        type: ''
      }
    },
    {
      code: 'term',
      fileName: 'term.json',
      label: '社区术语词库',
      description: '术语、阵营与玩法词汇，不用于完整路径翻译或命令输入解析',
      placeholder: '中文术语、英文术语或分组',
      titleKey: 'chineseText',
      subtitleKey: 'englishText',
      fields: [
        { key: 'termGroup', label: '术语分组' },
        { key: 'englishText', label: '英文术语', minWidth: 200 },
        { key: 'chineseText', label: '中文术语', minWidth: 180 }
      ],
      createTemplate: { group: 'EXTRA', en: '', zh: '' }
    },
    {
      code: 'arbitration_essence',
      fileName: 'arbitration_essence.json',
      label: '仲裁精华规则',
      description: '按仲裁节点匹配精华数量的长期规则',
      placeholder: '节点名称或精华数量',
      titleKey: 'nodeName',
      subtitleKey: 'essenceAmount',
      fields: [
        { key: 'nodeName', label: '节点名称', minWidth: 200 },
        { key: 'essenceAmount', label: '精华数量' }
      ],
      createTemplate: { node: '', essence: 0 }
    }
  ]

  const definitionByCode = new Map<string, DatasetDefinition>(
    datasetDefinitions.map((definition) => [definition.code, definition])
  )
  const genericDefinition = (dataset: Dataset): DatasetDefinition => ({
    code: dataset.code,
    fileName: dataset.fileName,
    label: dataset.label,
    description: '参考项目社区静态数据，当前以原始 JSON 结构展示',
    placeholder: '记录键',
    titleKey: 'recordKey',
    subtitleKey: 'recordKey',
    fields: [{ key: 'currentJson', label: '当前 JSON', minWidth: 360 }],
    createTemplate: {},
    managed: false
  })
  const { hasAuth } = useAuth()
  const router = useRouter()
  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const datasets = ref<Dataset[]>([])
  const activeDataset = ref<DatasetCode>(props.supplemental ? 'market_component' : 'translation')
  const records = ref<Item[]>([])
  const keyword = ref('')
  const loading = ref(false)
  const refreshing = ref(false)
  const batchRefreshing = ref(false)
  const batchPreviewVisible = ref(false)
  const batchPreviews = ref<Api.Warframe.CommunityDatasetRefreshSummary[]>([])
  const merging = ref(false)
  const previewVisible = ref(false)
  const preview = ref<Preview>()
  const previewLoading = ref(false)
  const previewError = ref('')
  let previewRequestSequence = 0
  const selectedRecord = ref<Item>()
  const jsonVisible = ref(false)
  const jsonTab = ref('current')
  const editorVisible = ref(false)
  const editorSaving = ref(false)
  const editorRecord = ref<Item>()
  const editorJson = ref('')
  const creatorVisible = ref(false)
  const creatorSaving = ref(false)
  const creatorJson = ref('{}')
  const isRivenAlias = computed(() => activeDataset.value === 'market_riven_tion_alias')
  const editorAlias = reactive({ name: '', codes: [] as string[] })
  const creatorAlias = reactive({ name: '', codes: [] as string[] })
  const attributeOptions = ref<{ code: string; label: string }[]>([])
  const attributeLoading = ref(false)
  const fileInput = ref<HTMLInputElement>()
  const pagination = reactive({ current: 1, size: 20, total: 0 })
  const selectedOperationIds = reactive<Record<string, boolean>>({})
  const previewSourceCollapse = ref<string[]>([])
  const previewChangeCollapse = ref<string[]>([])
  const previewGroupPages = reactive<Record<string, PreviewGroupPage>>({})
  const selectedOperationCount = computed(
    () => Object.values(selectedOperationIds).filter(Boolean).length
  )
  const previewOperationIds = computed(() =>
    (preview.value?.groups ?? []).flatMap(sourceOperationIds)
  )
  const previewExpired = computed(() => {
    const expiresAt = preview.value?.expiresAt
    return !expiresAt || Date.parse(expiresAt) <= Date.now()
  })
  const showSourcePreview = (source: Api.Warframe.CommunitySourceSummary) => {
    const group = preview.value?.groups.find((group) => group.sourceCode === source.sourceCode)
    if (!group) return
    if (!previewSourceCollapse.value.includes(source.sourceCode)) {
      previewSourceCollapse.value.push(source.sourceCode)
    }
    for (const change of group.changeGroups) {
      const key = previewGroupKey(source.sourceCode, change.changeType)
      if (!previewChangeCollapse.value.includes(key)) previewChangeCollapse.value.push(key)
    }
  }
  const recordIdentity = (record: Item) => record.identityKey || record.recordKey
  const activeDefinition = computed(
    () => definitionByCode.get(activeDataset.value) ?? datasetDefinitions[0]
  )
  const activeDatasetInfo = computed(() =>
    datasets.value.find((dataset) => dataset.code === activeDataset.value)
  )
  const canManageDataset = computed(
    () => activeDatasetInfo.value?.manageable === true && !activeDatasetInfo.value.readOnly
  )
  const canRefreshDataset = computed(() => activeDatasetInfo.value?.refreshable === true)
  const datasetSourceLabel = computed(() => {
    const source = activeDatasetInfo.value?.sourceType
    if (source === 'SELF_MAINTAINED') return '本地自维护'
    return '社区数据'
  })
  const datasetSourceTagType = computed(() => {
    const source = activeDatasetInfo.value?.sourceType
    return source === 'SELF_MAINTAINED' ? 'warning' : 'success'
  })
  const refreshTaskEvents = reactive(new Map<string, AdminTaskEvent>())
  const refreshTask = computed(() => {
    const event = Array.from(refreshTaskEvents.values()).at(-1)
    return {
      active: !!event,
      message: event?.message ?? '',
      percent: event?.percent ?? 0
    }
  })

  const detailValue = (item: Item, key: string): unknown =>
    (item.details as Record<string, unknown>)[key]
  const formatDateTime = (value?: string) => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
  }
  const fieldValue = (item: Item, field: DatasetField) => {
    const value = detailValue(item, field.key)
    return field.format ? field.format(value, item) : text(value)
  }
  const cardTitle = (item: Item) => {
    const value = text(detailValue(item, activeDefinition.value.titleKey))
    return value === '-' ? item.recordKey : value
  }
  const cardSubtitle = (item: Item) => {
    const value = text(detailValue(item, activeDefinition.value.subtitleKey))
    return value === '-' ? item.recordKey : value
  }
  const sourceLabel = (record: Item) =>
    record.recordSource === 'SELF_MAINTAINED' ? '自维护数据' : '社区来源'
  const sourceTagType = (record: Item) =>
    record.recordSource === 'SELF_MAINTAINED' ? 'primary' : 'success'

  const operationColumn = (): ColumnOption<Item> => ({
    prop: 'operation',
    label: '操作',
    width: 110,
    fixed: 'right',
    formatter: (row) => {
      const actions = [
        h(ArtButtonTable, {
          icon: 'ri:code-s-slash-line',
          title: '查看 JSON',
          onClick: () => openJson(row)
        })
      ]
      if (
        activeDefinition.value.managed !== false &&
        row.recordSource === 'SELF_MAINTAINED' &&
        hasAuth('warframe:community:update') &&
        row.id !== undefined
      ) {
        actions.push(
          h(ArtButtonTable, {
            type: 'edit',
            title: '编辑当前 JSON',
            onClick: () => openEditor(row)
          })
        )
      }
      if (
        activeDefinition.value.managed !== false &&
        row.recordSource === 'SELF_MAINTAINED' &&
        hasAuth('warframe:community:delete') &&
        row.id !== undefined
      ) {
        actions.push(
          h(ArtButtonTable, {
            icon: 'ri:delete-bin-line',
            title: '删除记录',
            onClick: () => deleteRecord(row)
          })
        )
      }
      return h('div', { class: 'flex' }, actions)
    }
  })
  const buildColumns = (definition: DatasetDefinition): ColumnOption<Item>[] => [
    {
      prop: 'recordKey',
      label: '记录键',
      minWidth: 220,
      showOverflowTooltip: true
    },
    ...(definition.code === 'translation' || definition.code.startsWith('worldstate_')
      ? [{ prop: 'locale', label: '语言', width: 90 }]
      : []),
    ...definition.fields.map((field) => ({
      prop: `details.${field.key}`,
      label: field.label,
      minWidth: field.minWidth ?? 120,
      showOverflowTooltip: true,
      formatter: (row: Item) => fieldValue(row, field)
    })),
    ...(!props.supplemental
      ? [
          {
            prop: 'recordSource',
            label: '维护类型',
            width: 120,
            formatter: (row: Item) =>
              h(ElTag, { type: sourceTagType(row), effect: 'plain' }, () => sourceLabel(row))
          },
          { prop: 'sourceCode', label: '来源文件', minWidth: 230, showOverflowTooltip: true }
        ]
      : []),
    {
      prop: 'enabled',
      label: '状态',
      width: 90,
      formatter: (row) =>
        h(ElTag, { type: row.enabled ? 'success' : 'info', effect: 'plain' }, () =>
          row.enabled ? '启用' : '停用'
        )
    },
    operationColumn()
  ]

  const columnChecks = ref<ColumnOption<Item>[]>(buildColumns(activeDefinition.value))
  const datasetColumns = computed(() =>
    columnChecks.value.filter((column) => column.visible ?? column.checked ?? true)
  )

  const loadDatasets = async () => {
    const serverDatasets = await fetchWarframeCommunityDatasets()
    serverDatasets.forEach((dataset) => {
      if (!definitionByCode.has(dataset.code)) {
        const definition = genericDefinition(dataset)
        definitionByCode.set(dataset.code, definition)
      }
      const definition = definitionByCode.get(dataset.code)!
      definition.managed = dataset.manageable
      definition.refreshable = dataset.refreshable
      definition.readOnly = dataset.readOnly
    })
    datasets.value = serverDatasets.filter((dataset) =>
      props.supplemental
        ? supplementalDatasetCodes.has(dataset.code)
        : !supplementalDatasetCodes.has(dataset.code)
    )
    if (!datasets.value.some((dataset) => dataset.code === activeDataset.value)) {
      activeDataset.value = datasets.value[0]?.code ?? ''
    }
    columnChecks.value = buildColumns(activeDefinition.value)
  }

  const loadRecords = async () => {
    if (!activeDataset.value) {
      records.value = []
      pagination.total = 0
      return
    }
    loading.value = true
    try {
      const result = await fetchWarframeCommunityDatasetRecords(activeDataset.value, {
        current: pagination.current,
        size: pagination.size,
        keyword: keyword.value.trim() || undefined
      })
      mergeReactiveList(records.value, result.records, 'identityKey')
      pagination.current = result.current
      pagination.size = result.size
      pagination.total = result.total
    } finally {
      loading.value = false
    }
  }

  const search = async () => {
    pagination.current = 1
    await loadRecords()
  }
  const resetSearch = async () => {
    keyword.value = ''
    await search()
  }
  const changePage = (current: number) => {
    pagination.current = current
    void loadRecords()
  }
  const changeSize = (size: number) => {
    pagination.current = 1
    pagination.size = size
    void loadRecords()
  }
  const changeDataset = (name: TabPaneName) => {
    const code = String(name) as DatasetCode
    const definition = definitionByCode.get(code)
    if (!definition) return
    activeDataset.value = code
    pagination.current = 1
    records.value = []
    columnChecks.value = buildColumns(definition)
    void loadRecords()
  }

  const beginPreviewLoading = () => {
    previewRequestSequence++
    previewLoading.value = true
    previewError.value = ''
    preview.value = undefined
    Object.keys(selectedOperationIds).forEach((key) => delete selectedOperationIds[key])
    Object.keys(previewGroupPages).forEach((key) => delete previewGroupPages[key])
    previewVisible.value = true
  }
  const handlePreview = (value: Preview) => {
    previewRequestSequence++
    previewLoading.value = false
    previewError.value = ''
    Object.keys(selectedOperationIds).forEach((key) => delete selectedOperationIds[key])
    Object.keys(previewGroupPages).forEach((key) => delete previewGroupPages[key])
    for (const source of value.groups) {
      for (const change of source.changeGroups) {
        previewGroupPages[previewGroupKey(source.sourceCode, change.changeType)] = {
          records: [],
          current: 1,
          size: 20,
          loading: false,
          error: '',
          requestSequence: 0
        }
      }
    }
    preview.value = value
    previewSourceCollapse.value = value.groups.map((group) => group.sourceCode)
    previewChangeCollapse.value = value.groups.flatMap((group) =>
      group.changeGroups.map((changeGroup) =>
        previewGroupKey(group.sourceCode, changeGroup.changeType)
      )
    )
    previewVisible.value = true
    for (const source of value.groups) {
      for (const change of source.changeGroups) {
        void loadPreviewGroupPage(source.sourceCode, change.changeType)
      }
    }
  }
  const requestPreview = async (dataset: string, previewId: string) => {
    const sequence = previewRequestSequence
    previewLoading.value = true
    try {
      const result = await fetchWarframeCommunityDatasetPreview(dataset, previewId)
      if (sequence === previewRequestSequence) handlePreview(result)
    } catch (error) {
      if (sequence === previewRequestSequence) {
        previewLoading.value = false
        previewError.value = error instanceof Error ? error.message : '预览数据加载失败'
      }
      throw error
    }
  }
  const previewGroupKey = (sourceCode: string, changeType: ChangeType) =>
    JSON.stringify([sourceCode, changeType])
  const previewGroupPage = (sourceCode: string, changeType: ChangeType) =>
    previewGroupPages[previewGroupKey(sourceCode, changeType)]
  const loadPreviewGroupPage = async (
    sourceCode: string,
    changeType: ChangeType,
    current?: number,
    size?: number
  ) => {
    const batch = preview.value
    const state = previewGroupPage(sourceCode, changeType)
    if (!batch || !state) return
    const generation = previewRequestSequence
    const sequence = ++state.requestSequence
    state.current = current ?? state.current
    state.size = size ?? state.size
    state.loading = true
    state.error = ''
    state.records = []
    // 预览批次和各分组分别校验请求代次，互不取消或覆盖其他分组。
    const isCurrentRequest = () =>
      generation === previewRequestSequence && sequence === state.requestSequence
    try {
      const result = await fetchWarframeCommunityDatasetPreview(
        batch.dataset,
        batch.previewId,
        state.current,
        state.size,
        sourceCode,
        changeType
      )
      if (isCurrentRequest()) {
        state.records = result.operations.records
        state.current = result.operations.current
        state.size = result.operations.size
      }
    } catch (error) {
      if (isCurrentRequest()) {
        state.error = error instanceof Error ? error.message : '分组数据加载失败'
      }
    } finally {
      if (isCurrentRequest()) state.loading = false
    }
  }
  const sourceOperationIds = (group: Api.Warframe.CommunityDatasetPreviewGroup) =>
    group.changeGroups.flatMap((changeGroup) => changeGroup.operationIds)
  const operationIdsSelected = (operationIds: string[]) =>
    operationIds.length > 0 &&
    operationIds.every((operationId) => selectedOperationIds[operationId])
  const operationIdsPartiallySelected = (operationIds: string[]) => {
    const selectedCount = operationIds.filter(
      (operationId) => selectedOperationIds[operationId]
    ).length
    return selectedCount > 0 && selectedCount < operationIds.length
  }
  const setOperationIdsSelected = (operationIds: string[], selected: boolean) => {
    operationIds.forEach((operationId) => {
      selectedOperationIds[operationId] = selected
    })
  }
  const previewGroupPageOperationIds = (sourceCode: string, changeType: ChangeType) =>
    previewGroupPage(sourceCode, changeType)
      .records.map((record) => record.operationId)
      .filter((operationId): operationId is string => Boolean(operationId))
  const deleteRecord = async (record: Item) => {
    if (record.id === undefined) return
    try {
      await ElMessageBox.confirm(`确认删除 ${record.recordKey}？`, '删除记录', {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await fetchDeleteWarframeCommunityDatasetRecord(activeDataset.value, record.id)
    ElMessage.success('已删除')
    await loadDatasets()
    await loadRecords()
  }
  const updateRefreshProgress = (event: AdminTaskEvent) => {
    refreshTaskEvents.delete(event.taskId)
    if (event.status === 'QUEUED' || event.status === 'RUNNING') {
      refreshTaskEvents.set(event.taskId, event)
    }
  }
  const observedRefreshTasks = new Set<string>()
  const trackRefreshTask = (taskId: string) => {
    if (observedRefreshTasks.has(taskId)) {
      ElMessage.info('同类刷新任务正在运行')
      return
    }
    observedRefreshTasks.add(taskId)
    void waitAdminTask(taskId, updateRefreshProgress)
      .then(() => ElMessage.success('刷新预览已生成'))
      .catch((error: unknown) => {
        ElMessage.error(error instanceof Error ? error.message : '刷新任务状态获取失败')
      })
      .finally(() => {
        observedRefreshTasks.delete(taskId)
        refreshTaskEvents.delete(taskId)
      })
  }
  const refreshCurrent = async () => {
    refreshing.value = true
    try {
      const submission = await fetchRefreshWarframeCommunityDataset(activeDataset.value)
      trackRefreshTask(submission.taskId)
    } finally {
      refreshing.value = false
    }
  }
  const refreshAll = async () => {
    batchRefreshing.value = true
    try {
      const submission = await fetchRefreshWarframeCommunityDatasets()
      trackRefreshTask(submission.taskId)
    } finally {
      batchRefreshing.value = false
    }
  }
  const chooseUpload = () => fileInput.value?.click()
  const handleUpload = async (event: Event) => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)
    const result = await fetchPreviewWarframeCommunityDatasetUpload(activeDataset.value, formData)
    handlePreview(result)
  }

  const changeTypeLabel = (value?: Api.Warframe.CommunityRecordChangeType) => {
    switch (value) {
      case 'ADDED':
        return '新增'
      case 'CHANGED':
        return '修改'
      case 'REMOVED':
        return '上游删除'
      case 'SELF_MAINTAINED':
        return '自维护'
      case 'UNCHANGED':
        return '无变化'
      default:
        return '-'
    }
  }
  const setOperationSelected = (
    operationId: string | undefined,
    value: string | number | boolean
  ) => {
    if (operationId) selectedOperationIds[operationId] = Boolean(value)
  }
  const applyPreview = async () => {
    if (!preview.value) return
    merging.value = true
    try {
      await fetchMergeWarframeCommunityDataset(preview.value.dataset, {
        previewId: preview.value.previewId,
        selectedOperationIds: Object.entries(selectedOperationIds)
          .filter(([, selected]) => selected)
          .map(([operationId]) => operationId)
      })
      previewVisible.value = false
      ElMessage.success('社区数据已应用')
      await loadDatasets()
      await loadRecords()
    } finally {
      merging.value = false
    }
  }
  const openBatchPreview = async (summary: Api.Warframe.CommunityDatasetRefreshSummary) => {
    batchPreviewVisible.value = false
    beginPreviewLoading()
    try {
      await requestPreview(summary.dataset, summary.previewId)
    } catch {
      // API 层已经提示请求错误，弹窗保留错误状态便于用户关闭。
    }
  }

  const openJson = (record: Item) => {
    selectedRecord.value = record
    jsonTab.value = record.dataset === 'reward_pool' ? 'rewards' : 'current'
    jsonVisible.value = true
  }
  const selectedRewards = computed(() => {
    const details = selectedRecord.value?.details
    return details && 'rewards' in details ? details.rewards : []
  })
  const formatProbability = (value: number | null) =>
    value === null ? '-' : `${Number((value * 100).toFixed(4))}%`
  const openEditor = (record: Item) => {
    if (record.id === undefined) return
    editorRecord.value = record
    editorJson.value = formatJson(record.currentJson)
    if (isRivenAlias.value) {
      const json = JSON.parse(record.currentJson)
      editorAlias.name = json.cn ?? ''
      editorAlias.codes = String(json.en ?? '')
        .split(',')
        .map((code) => code.trim())
        .filter(Boolean)
      void loadAttributeOptions()
    }
    editorVisible.value = true
  }
  const resetCreatorTemplate = () => {
    creatorJson.value = JSON.stringify(activeDefinition.value.createTemplate, null, 2)
    creatorAlias.name = ''
    creatorAlias.codes = []
  }
  const openCreator = () => {
    resetCreatorTemplate()
    if (isRivenAlias.value) void loadAttributeOptions()
    creatorVisible.value = true
  }
  const parseRecordJson = (value: string) => {
    let parsed: unknown
    try {
      parsed = JSON.parse(value)
    } catch {
      ElMessage.error('JSON 格式无效，请检查后再保存')
      return
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      ElMessage.error('记录 JSON 必须是对象')
      return
    }
    return parsed
  }
  const loadAttributeOptions = async () => {
    attributeLoading.value = true
    try {
      const options: { code: string; label: string }[] = []
      let current = 1
      let total = 0
      do {
        const page = await fetchWarframeCommunityDatasetRecords('market_riven_tion', {
          current,
          size: 200
        })
        total = page.total
        for (const record of page.records) {
          const json = JSON.parse(record.currentJson)
          if (
            record.enabled &&
            json.url_name &&
            !['1', 'true'].includes(String(json.search_only)) &&
            !['has', 'none'].includes(json.url_name)
          ) {
            options.push({ code: json.url_name, label: json.effect || json.url_name })
          }
        }
        current++
      } while ((current - 1) * 200 < total)
      attributeOptions.value = options
    } finally {
      attributeLoading.value = false
    }
  }
  const aliasRecordJson = (base: string, alias: { name: string; codes: string[] }) => {
    if (!alias.name.trim() || !alias.codes.length || alias.codes.length > 3) {
      ElMessage.error('请填写别名并选择一到三个属性')
      return
    }
    const parsed = parseRecordJson(base)
    if (!parsed) return
    return { ...parsed, cn: alias.name.trim(), en: alias.codes.join(',') }
  }
  const saveCreator = async () => {
    const parsed = isRivenAlias.value
      ? aliasRecordJson(creatorJson.value, creatorAlias)
      : parseRecordJson(creatorJson.value)
    if (!parsed) return
    creatorSaving.value = true
    try {
      await fetchCreateSelfMaintainedWarframeCommunityDatasetRecord(
        activeDataset.value,
        JSON.stringify(parsed)
      )
      creatorVisible.value = false
      ElMessage.success('自维护数据已新增')
      await loadDatasets()
      await loadRecords()
    } finally {
      creatorSaving.value = false
    }
  }
  const saveEditor = async () => {
    const record = editorRecord.value
    if (!record?.id) return
    const parsed = isRivenAlias.value
      ? aliasRecordJson(editorJson.value, editorAlias)
      : parseRecordJson(editorJson.value)
    if (!parsed) return
    editorSaving.value = true
    try {
      await fetchUpdateWarframeCommunityDatasetRecord(
        activeDataset.value,
        record.id,
        JSON.stringify(parsed)
      )
      editorVisible.value = false
      ElMessage.success('记录已保存')
      await loadDatasets()
      await loadRecords()
    } finally {
      editorSaving.value = false
    }
  }
  const formatJson = (value: string) => {
    try {
      return JSON.stringify(JSON.parse(value), null, 2)
    } catch {
      return value
    }
  }

  const { route } = useRouteDataLoader(async () => {
    await loadDatasets()
    await loadRecords()
  })

  const reviewRefreshTask = async (taskId: string) => {
    if (route.path === '/warframe/community' && route.query.reviewTask === taskId) {
      beginPreviewLoading()
    }
    try {
      const event = await fetchAdminTask<
        | Api.Warframe.CommunityDatasetRefreshSummary
        | Api.Warframe.CommunityDatasetBatchRefreshResult
      >(taskId)
      if (route.path !== '/warframe/community' || route.query.reviewTask !== taskId) return
      if (event.status !== 'COMPLETED' || !event.result) {
        ElMessage.warning(event.error || '刷新任务尚未完成')
        return
      }
      if (event.taskType === 'WARFRAME_COMMUNITY_DATASETS_REFRESH_ALL') {
        if (!('datasets' in event.result)) return
        previewVisible.value = false
        batchPreviews.value = event.result.datasets
        batchPreviewVisible.value = true
      } else if (
        event.taskType.startsWith('WARFRAME_COMMUNITY_DATASET_REFRESH_') &&
        'previewId' in event.result
      ) {
        const summary = event.result
        try {
          await requestPreview(summary.dataset, summary.previewId)
        } catch {
          // API 层已经提示请求错误，弹窗保留错误状态便于用户关闭。
        }
      }
    } catch {
      // API 层统一显示预览过期、权限或网络错误。
    } finally {
      if (route.path === '/warframe/community' && route.query.reviewTask === taskId) {
        const query = { ...route.query }
        delete query.reviewTask
        delete query.reviewAt
        await router.replace({ query })
      }
    }
  }
  watch(
    () =>
      !props.supplemental &&
      route.path === '/warframe/community' &&
      typeof route.query.reviewTask === 'string'
        ? `${route.query.reviewTask}:${route.query.reviewAt || ''}`
        : '',
    (reviewKey) => {
      const taskId = reviewKey.split(':', 1)[0].trim()
      if (taskId) void reviewRefreshTask(taskId)
    },
    { immediate: true }
  )
</script>

<style scoped>
  .dataset-selector {
    display: flex;
    gap: 12px;
    align-items: center;
    min-height: 40px;
  }

  .dataset-selector__label {
    flex: 0 0 auto;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .dataset-selector__select {
    width: min(100%, 420px);
  }

  .dataset-option {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }

  .dataset-option small {
    color: var(--el-text-color-secondary);
  }

  .dataset-summary {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    min-height: 50px;
    padding: 10px 14px;
    background: var(--art-main-bg-color);
    border-left: 3px solid var(--theme-color);
  }

  .dataset-refresh-progress {
    display: grid;
    grid-template-columns: minmax(180px, auto) minmax(220px, 1fr);
    gap: 16px;
    align-items: center;
    font-size: 13px;
    color: var(--art-text-gray-600);
  }

  .dataset-summary div {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .dataset-summary span {
    overflow: hidden;
    font-size: 13px;
    color: var(--art-text-gray-600);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dataset-search {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
  }

  .dataset-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    align-items: center;
    margin-top: 10px;
    font-size: 12px;
    color: var(--art-text-gray-600);
  }

  .dataset-meta > span {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }

  .dataset-meta__wide {
    flex: 1 1 420px;
    min-width: min(100%, 420px);
  }

  .dataset-meta code {
    color: var(--art-text-gray-800);
  }

  .dataset-search :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  .dataset-search :deep(.el-input) {
    width: 320px;
  }

  .preview-group-pagination {
    max-width: 100%;
    padding-bottom: 2px;
    overflow-x: auto;
  }

  .preview-group-pagination :deep(.el-pagination) {
    width: max-content;
    min-width: 100%;
  }

  .dataset-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
    gap: 14px;
  }

  .dataset-card {
    display: flex;
    flex-direction: column;
    min-height: 260px;
    padding: 18px;
    overflow: hidden;
    background: var(--art-main-bg-color);
    border: 1px solid var(--art-border-color);
    border-radius: 8px;
    transition:
      transform 0.2s ease,
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .dataset-card:hover {
    border-color: color-mix(in srgb, var(--theme-color) 35%, var(--art-border-color));
    box-shadow: 0 5px 14px rgb(0 0 0 / 7%);
    transform: translateY(-2px);
  }

  .dataset-card__header,
  .dataset-card__footer {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }

  .dataset-card__title,
  .dataset-card__subtitle {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dataset-card__title {
    font-size: 16px;
  }

  .dataset-card__subtitle {
    margin-top: 4px;
    font-size: 13px;
    color: var(--art-text-gray-600);
  }

  .dataset-card__tags {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: 5px;
    align-items: flex-end;
  }

  .dataset-card__details {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 16px;
    margin: 18px 0;
  }

  .dataset-card__details div {
    min-width: 0;
  }

  .dataset-card__details dt {
    font-size: 12px;
    color: var(--art-text-gray-600);
  }

  .dataset-card__details dd {
    margin: 3px 0 0;
    overflow: hidden;
    font-size: 13px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dataset-card__footer {
    padding-top: 12px;
    margin-top: auto;
    border-top: 1px solid var(--art-border-color);
  }

  .dataset-card__footer code {
    min-width: 0;
    overflow: hidden;
    font-size: 11px;
    color: var(--art-text-gray-600);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dataset-pagination {
    display: flex;
    justify-content: flex-end;
    margin-top: 20px;
    overflow-x: auto;
  }

  .dataset-json {
    max-height: 560px;
    padding: 16px;
    overflow: auto;
    font: 12px/1.6 var(--el-font-family);
    word-break: normal;
    white-space: pre;
    background: var(--el-fill-color-light);
  }

  .dataset-json-editor :deep(textarea) {
    font: 12px/1.6 var(--el-font-family);
    font-family: var(--el-font-family-mono, monospace);
  }

  @media (width <= 768px) {
    .dataset-selector {
      flex-direction: column;
      gap: 6px;
      align-items: stretch;
    }

    .dataset-selector__select {
      width: 100%;
    }

    .dataset-summary {
      align-items: flex-start;
    }

    .dataset-summary span {
      white-space: normal;
    }

    .dataset-search,
    .dataset-search :deep(.el-form-item),
    .dataset-search :deep(.el-input) {
      width: 100%;
    }

    .dataset-card__details {
      grid-template-columns: 1fr;
    }
  }
</style>
