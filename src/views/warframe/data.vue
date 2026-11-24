<template>
  <div class="art-full-height warframe-data-page">
    <div class="art-table-card art-card p-5 warframe-data-panel" style="margin-top: 0">
      <ArtTableHeader
        v-model:columns="columnChecks"
        :loading="loading"
        :layout="tableHeaderLayout"
        :table-controls-target="tableControlsTarget"
        @refresh="() => load(activeDomain, true)"
      >
        <template #left>
          <div>
            <h2 class="m-0 text-lg font-medium">官方游戏数据</h2>
          </div>
        </template>
        <template #right>
          <div class="flex items-center gap-2">
            <ElSelect
              v-if="hasAuth('warframe:game:refresh')"
              v-model="selectedRef"
              placeholder="留空时使用 GitHub 最新 tag"
              clearable
              style="width: 230px"
            >
              <ElOption
                v-for="version in versions"
                :key="version.ref"
                :label="version.ref"
                :value="version.ref"
              />
            </ElSelect>
            <ElButton
              v-auth="'warframe:game:refresh'"
              :loading="loadingVersions"
              @click="loadVersions"
            >
              刷新 GitHub 版本
            </ElButton>
            <ElButton
              v-auth="'warframe:game:refresh'"
              type="primary"
              :loading="refreshingAll"
              @click="refreshOfficialAll"
            >
              <ArtSvgIcon icon="ri:database-2-line" class="mr-1" />
              拉取全部数据
            </ElButton>
            <ElButton v-auth="'warframe:game:view'" @click="openPendingPreviews"
              >审核预览与失败记录 ({{ pendingPreviews.length }})</ElButton
            >
          </div>
        </template>
      </ArtTableHeader>

      <div v-if="refreshProgress.size" class="warframe-task-progress mt-4">
        <div v-for="[key, task] in refreshProgress" :key="key" class="mb-3 last:mb-0">
          <div class="flex items-center justify-between gap-3">
            <span class="truncate text-sm text-g-600">{{ task.label }}: {{ task.message }}</span>
            <span v-if="task.percent !== null" class="shrink-0 text-sm text-g-600">
              {{ task.percent }}%
            </span>
          </div>
          <ElProgress
            :percentage="task.percent ?? 100"
            :indeterminate="task.percent === null"
            :aria-label="task.label"
            :aria-valuenow="task.percent ?? undefined"
            :show-text="false"
            class="mt-2"
          />
        </div>
      </div>

      <div class="official-domain-toolbar mt-4">
        <ElSelect
          v-model="activeDomain"
          class="official-domain-select"
          filterable
          @change="changeDomain"
        >
          <ElOption
            v-for="domain in domainOptions"
            :key="domain.value"
            :value="domain.value"
            :label="domain.label"
          />
        </ElSelect>
        <div class="flex flex-wrap items-center gap-2">
          <ArtTableViewSwitcher v-model="viewMode" :effective-view="effectiveView" />
          <ElButton v-auth="'warframe:game:update'" @click="editTree()">新增自维护资料</ElButton>
          <ElButton
            v-auth="'warframe:game:refresh'"
            type="primary"
            :loading="refreshingPaths.has(domainPaths[activeDomain])"
            @click="refreshOfficial"
          >
            <ArtSvgIcon icon="ri:refresh-line" class="mr-1" />
            拉取此 JSON 并预览
          </ElButton>
        </div>
      </div>

      <div class="domain-summary">
        <div class="domain-summary-title">
          <strong>{{ activeDomainOption.label }}</strong>
          <span class="domain-summary-description">{{ activeDomainOption.description }}</span>
        </div>
        <div class="domain-summary-actions">
          <ElTag class="domain-summary-count" effect="plain"
            >{{ activeState.total }} 条业务记录</ElTag
          >
          <div
            v-show="effectiveView === 'table'"
            ref="tableControlsTarget"
            class="domain-table-controls"
          ></div>
          <ElButton
            class="domain-summary-overview"
            text
            type="primary"
            @click="overviewVisible = true"
          >
            数据集概览
          </ElButton>
        </div>
      </div>

      <OfficialDatasetOverview
        v-model="overviewVisible"
        :domain="activeDomain"
        :label="activeDomainOption.label"
      />

      <ElForm class="warframe-search mt-4" inline @submit.prevent="search">
        <ElFormItem label="关键词">
          <ElInput
            v-model="keyword"
            clearable
            :placeholder="activeDomainOption.placeholder"
            @keyup.enter="search"
          />
        </ElFormItem>
        <ElFormItem v-if="officialHasSections(activeDomain)" label="业务分组">
          <ElSelect
            v-model="group"
            clearable
            placeholder="全部分组"
            style="width: 170px"
            @change="changeGroup"
          >
            <ElOption
              v-for="option in officialGroupOptions(activeDomain)"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="维护类别">
          <ElSelect
            v-model="maintenanceType"
            clearable
            placeholder="全部类别"
            style="width: 190px"
            @change="search"
          >
            <ElOption label="官方资料" value="OFFICIAL" />
            <ElOption label="自维护资料" value="SELF_MAINTAINED" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" @click="search">
            <ArtSvgIcon icon="ri:search-line" class="mr-1" />
            查询
          </ElButton>
          <ElButton @click="resetSearch">重置</ElButton>
        </ElFormItem>
      </ElForm>

      <div v-if="effectiveView === 'card'" class="warframe-card-list mt-3">
        <div v-if="loading && items.length === 0" class="warframe-card-grid">
          <WarframeRecordCard v-for="index in 6" :key="index" loading />
        </div>
        <ElEmpty v-else-if="!loading && items.length === 0" :description="emptyDescription" />
        <div v-else class="warframe-card-grid">
          <WarframeRecordCard
            v-for="item in items"
            :key="item.id"
            :title="displayName(item)"
            :subtitle="officialRecordSubtitle(item)"
            :image="officialRecordImage(item)"
            :status="item.maintenanceType === 'SELF_MAINTAINED' ? '自维护' : '官方'"
            :status-type="item.maintenanceType === 'SELF_MAINTAINED' ? 'primary' : 'success'"
            :description="officialRecordDescription(item)"
            :details="
              officialCardFields(item).map((field) => ({
                key: field.key,
                label: field.label,
                value: fieldValue(item, field)
              }))
            "
            :footer="officialRecordSection(item)"
          >
            <template #actions>
              <ElTooltip content="查看原始数据" placement="top">
                <ElButton
                  text
                  type="primary"
                  circle
                  aria-label="查看原始数据"
                  @click="showRaw(item)"
                >
                  <ArtSvgIcon icon="ri:eye-line" />
                </ElButton>
              </ElTooltip>
              <ElTooltip content="数据详情" placement="top">
                <ElButton
                  text
                  type="primary"
                  circle
                  aria-label="数据详情"
                  @click="showRecordDetail(item)"
                >
                  <ArtSvgIcon icon="ri:file-list-3-line" />
                </ElButton>
              </ElTooltip>
              <ElTooltip
                v-if="hasAuth('warframe:game:update')"
                content="编辑完整资料"
                placement="top"
              >
                <ElButton
                  v-auth="'warframe:game:update'"
                  text
                  type="primary"
                  circle
                  aria-label="编辑完整资料"
                  @click="editTree(item)"
                >
                  <ArtSvgIcon icon="ri:edit-line" />
                </ElButton>
              </ElTooltip>
              <ElTooltip
                v-if="hasAuth('warframe:game:update')"
                content="删除完整资料"
                placement="top"
              >
                <ElButton
                  v-auth="'warframe:game:update'"
                  text
                  type="danger"
                  circle
                  aria-label="删除完整资料"
                  @click="deleteTree(item)"
                >
                  <ArtSvgIcon icon="ri:delete-bin-line" />
                </ElButton>
              </ElTooltip>
            </template>
          </WarframeRecordCard>
        </div>

        <div v-if="activeState.total > 0" class="warframe-pagination">
          <ElPagination
            v-model:current-page="activeState.current"
            v-model:page-size="activeState.size"
            :total="activeState.total"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
            @size-change="changeSize"
            @current-change="changePage"
          />
        </div>
      </div>

      <ArtTable
        v-else
        :mobile-card="false"
        :loading="loading && items.length === 0"
        loading-mode="skeleton"
        :data="items"
        :columns="columns"
        :pagination="activeState"
        row-key="id"
        class="mt-3"
        @pagination:size-change="changeSize"
        @pagination:current-change="changePage"
      />
    </div>

    <ElDialog
      v-model="previewVisible"
      title="官方 JSON 审核预览"
      width="min(1180px, 95vw)"
      :close-on-click-modal="false"
    >
      <template v-if="datasetPreview">
        <ElAlert
          v-if="datasetPreview.status === 'PARTIAL_FAILED' || datasetPreview.status === 'EXPIRED'"
          :type="isRetryExpired(datasetPreview) ? 'error' : 'warning'"
          show-icon
          :closable="false"
          class="mb-3"
          :title="
            isRetryExpired(datasetPreview)
              ? '失败原件保留期已过，不能再重试；请逐个重新拉取失败文件。已入库文件不会回滚。'
              : datasetPreview.applyError || '部分文件未完成；已入库文件不会回滚。'
          "
        >
          <template #default>
            <div v-if="applyFiles.some((file) => file.status === 'FAILED')">
              失败文件：
              <div
                v-for="file in applyFiles.filter((item) => item.status === 'FAILED')"
                :key="file.path"
              >
                {{ file.path }}：{{ file.error || '入库失败' }}
              </div>
            </div>
          </template>
        </ElAlert>
        <ElDescriptions :column="2" border>
          <ElDescriptionsItem label="版本">{{ datasetPreview.version.ref }}</ElDescriptionsItem>
          <ElDescriptionsItem label="构建">{{ datasetPreview.buildId }}</ElDescriptionsItem>
          <ElDescriptionsItem label="固定 commit">{{
            datasetPreview.version.commit
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="状态">{{
            datasetPreview.status === 'APPLIED'
              ? '已采纳'
              : datasetPreview.status === 'APPLYING'
                ? '正在采纳'
                : datasetPreview.status === 'PARTIAL_FAILED'
                  ? '部分失败（已入库文件不会回滚）'
                  : datasetPreview.status === 'EXPIRED'
                    ? '失败原件已过期（保留错误审计）'
                    : '待审核'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem
            :label="datasetPreview.retryExpiresAt ? '失败原件保留至' : '审核有效期'"
            >{{ formatExpiry(datasetPreview.retryExpiresAt || datasetPreview.expiresAt) }}（{{
              isRetryExpired(datasetPreview)
                ? '已过期，请重新拉取'
                : remainingTime(datasetPreview.retryExpiresAt || datasetPreview.expiresAt)
            }}）</ElDescriptionsItem
          >
          <ElDescriptionsItem label="结构化差异"
            >新增 {{ datasetPreview.addedRecords }} / 修改 {{ datasetPreview.changedRecords }} /
            移除 {{ datasetPreview.removedRecords }}</ElDescriptionsItem
          >
          <ElDescriptionsItem label="完整校验"
            >{{ datasetPreview.files.length }} 文件 /
            {{ (datasetPreview.totalBytes / 1024 / 1024).toFixed(1) }} MB</ElDescriptionsItem
          >
        </ElDescriptions>
        <ElAlert
          class="mt-4"
          type="warning"
          :closable="false"
          v-if="datasetPreview.unmappedPaths.length > 0"
          title="以下文件尚未登记独立数据模型，本次采纳不会写入对应资料表。"
        >
          <template #default>
            <ElCollapse
              ><ElCollapseItem :title="`未映射 ${datasetPreview.unmappedPaths.length} 个完整路径`">
                <pre class="whitespace-pre-wrap">{{ datasetPreview.unmappedPaths.join('\n') }}</pre>
              </ElCollapseItem></ElCollapse
            >
          </template>
        </ElAlert>
        <div class="mt-4 flex items-center gap-3">
          <span class="shrink-0 text-sm">审核 JSON 文件</span>
          <ElSelect
            v-model="previewFilePath"
            class="min-w-0 flex-1"
            filterable
            placeholder="选择有差异的 JSON 文件"
            @change="handlePreviewFileChange"
          >
            <ElOption
              v-for="file in selectablePreviewFiles"
              :key="file.path"
              :value="file.path"
              :label="`${file.path} · 新增 ${file.addedRecords} / 修改 ${file.changedRecords} / 删除 ${file.removedRecords}`"
            />
          </ElSelect>
          <ElButton
            v-if="datasetPreview.files.length > 1 && datasetPreview.status === 'PENDING'"
            v-auth="'warframe:game:refresh'"
            :disabled="applying || !hasPendingChanges"
            @click="toggleAllPreviewChanges"
          >
            {{ allPreviewChangesSelected ? '取消全选' : '全选所有差异' }}
          </ElButton>
        </div>
        <ElTabs v-model="previewTab" class="mt-4" @tab-change="handlePreviewTabChange">
          <ElTabPane
            v-if="datasetPreview.status === 'PENDING'"
            :label="`新增 ${categoryCounts.ADDED}`"
            name="ADDED"
          />
          <ElTabPane
            v-if="datasetPreview.status === 'PENDING'"
            :label="`修改 ${categoryCounts.CHANGED}`"
            name="CHANGED"
          />
          <ElTabPane
            v-if="datasetPreview.status === 'PENDING'"
            :label="`删除 ${categoryCounts.REMOVED}`"
            name="REMOVED"
          />
          <ElTabPane label="完整文件清单" name="FILES" />
        </ElTabs>
        <template v-if="previewTab !== 'FILES' && datasetPreview.status === 'PENDING'">
          <div class="mb-2 flex items-center justify-between gap-3">
            <ElCheckbox
              :model-value="allCategoryChangesSelected"
              :indeterminate="categoryHasExclusions"
              @change="toggleCategoryChanges"
            >
              全选当前文件、当前分类的所有页
            </ElCheckbox>
            <span class="text-sm text-g-600">已选 {{ selectedCount }} 条</span>
          </div>
          <ElAlert
            v-if="changesError"
            type="error"
            :title="changesError"
            :closable="false"
            class="mb-2"
          />
          <ElTable
            v-loading="changesLoading"
            :data="changes"
            max-height="360"
            @row-click="selectChange"
          >
            <ElTableColumn label="选择" width="64">
              <template #default="{ row }">
                <ElCheckbox
                  :model-value="isChangeSelected(row)"
                  @click.stop
                  @change="toggleChange(row)"
                />
              </template>
            </ElTableColumn>
            <ElTableColumn prop="path" label="业务路径" min-width="200" />
            <ElTableColumn prop="displayName" label="名称" min-width="150" />
            <ElTableColumn
              prop="recordKey"
              :label="previewTab === 'REMOVED' ? '完整业务键' : '完整业务键（点击查看字段变化）'"
              min-width="300"
              show-overflow-tooltip
            />
          </ElTable>
          <ElPagination
            class="mt-3"
            :current-page="changePageNumber"
            :page-size="20"
            :total="changesTotal"
            layout="total, prev, pager, next"
            @current-change="loadChanges"
          />
          <div v-if="changeDetail" class="mt-4">
            <ElTable
              v-if="changeDetail.fieldChanges.length"
              :data="changeDetail.fieldChanges"
              max-height="260"
            >
              <ElTableColumn prop="pointer" label="字段路径" min-width="180" />
              <ElTableColumn
                prop="previousJson"
                label="变化前"
                min-width="200"
                show-overflow-tooltip
              />
              <ElTableColumn
                prop="incomingJson"
                label="变化后"
                min-width="200"
                show-overflow-tooltip
              />
            </ElTable>
            <p v-else class="text-sm text-g-600"
              >新增或删除的记录没有字段级变化；可按需查看候选原文。</p
            >
            <p class="mt-3 text-xs text-g-600"
              >字段差异以数据库当前记录为旧值；候选原文仅供审核与来源审计。</p
            >
            <ElButton class="mt-3" :loading="rawRecordLoading" @click="loadRawRecord"
              >查看候选原文</ElButton
            >
            <div v-if="rawRecord" class="mt-4 grid grid-cols-2 gap-4">
              <div
                ><h4>候选英文记录</h4
                ><pre class="warframe-json">{{ formatJson(rawRecord.incomingJson) }}</pre>
              </div>
              <div
                ><h4>候选本地化记录</h4
                ><pre class="warframe-json">{{ formatJson(rawRecord.incomingLocalizedJson) }}</pre>
              </div>
            </div>
          </div>
        </template>
        <ElTable v-else :data="datasetPreview.files" max-height="420">
          <ElTableColumn prop="path" label="完整业务路径" min-width="250" />
          <ElTableColumn label="入库进度" min-width="230">
            <template #default="{ row }">
              <span v-if="applyFileMap.has(row.path)">
                {{
                  applyFileMap.get(row.path)?.status === 'DONE'
                    ? '已完成'
                    : applyFileMap.get(row.path)?.status === 'RUNNING'
                      ? '入库中'
                      : applyFileMap.get(row.path)?.status === 'FAILED'
                        ? '失败'
                        : '待入库'
                }}
                · 新增{{ applyFileMap.get(row.path)?.addedDone ? '✓' : '待处理' }} / 修改{{
                  applyFileMap.get(row.path)?.changedDone ? '✓' : '待处理'
                }}
                / 删除{{ applyFileMap.get(row.path)?.removedDone ? '✓' : '待处理' }}
                <ElTooltip
                  v-if="applyFileMap.get(row.path)?.error"
                  :content="applyFileMap.get(row.path)?.error ?? undefined"
                  ><span class="text-danger">（查看失败原因）</span></ElTooltip
                >
              </span>
              <span v-else>待审核</span>
            </template>
          </ElTableColumn>
          <ElTableColumn v-if="isRetryExpired(datasetPreview)" label="处理" width="120">
            <template #default="{ row }">
              <ElButton
                v-if="applyFileMap.get(row.path)?.status === 'FAILED'"
                v-auth="'warframe:game:refresh'"
                link
                type="primary"
                @click="checkRefresh(row.path)"
                >重新拉取</ElButton
              >
            </template>
          </ElTableColumn>
          <ElTableColumn prop="changeType" label="文件变更" width="110" />
          <ElTableColumn prop="addedRecords" label="新增" width="100" />
          <ElTableColumn prop="changedRecords" label="修改" width="100" />
          <ElTableColumn prop="removedRecords" label="删除" width="100" />
          <ElTableColumn prop="bytes" label="字节数" width="120" />
          <ElTableColumn prop="sha256" label="SHA-256" min-width="280" show-overflow-tooltip />
        </ElTable>
      </template>
      <template #footer>
        <ElButton @click="previewVisible = false">关闭</ElButton>
        <ElButton
          v-if="datasetPreview && isRetryExpired(datasetPreview) && applyFiles.length === 0"
          v-auth="'warframe:game:refresh'"
          type="primary"
          @click="
            checkRefresh(
              datasetPreview.files.length === 1 ? datasetPreview.files[0]?.path : undefined
            )
          "
          >重新拉取{{ datasetPreview.files.length === 1 ? '文件' : '整包' }}</ElButton
        >
        <ElButton
          v-if="datasetPreview?.status === 'PENDING' || datasetPreview?.status === 'PARTIAL_FAILED'"
          v-auth="'warframe:game:refresh'"
          type="danger"
          @click="discardPreview(datasetPreview.id)"
          >丢弃预览</ElButton
        >
        <ElButton
          v-if="
            datasetPreview?.status === 'APPLYING' || datasetPreview?.status === 'PARTIAL_FAILED'
          "
          @click="openPreview(datasetPreview.id)"
          >刷新文件进度</ElButton
        >
        <ElButton
          v-if="datasetPreview?.status === 'PARTIAL_FAILED'"
          v-auth="'warframe:game:refresh'"
          type="primary"
          :loading="applying"
          @click="retryFailedApply"
          :disabled="isRetryExpired(datasetPreview)"
          >重试未完成文件</ElButton
        >
        <ElButton
          v-if="datasetPreview?.status === 'PENDING'"
          v-auth="'warframe:game:refresh'"
          type="primary"
          :loading="applying"
          :disabled="selectedCount === 0 && hasPendingChanges"
          @click="applyDataset"
          >采纳所选 {{ selectedCount }} 条</ElButton
        >
      </template>
    </ElDialog>

    <ElDialog
      v-model="refreshConflictVisible"
      title="官方数据刷新冲突"
      width="min(720px, 95vw)"
      :close-on-click-modal="false"
    >
      <template v-if="refreshConflict?.tasks.length">
        <p class="mb-3">官方数据正在处理。采纳任务必须等待完成；刷新任务可取消并等待其真正停止。</p>
        <ElTable :data="refreshConflict.tasks" row-key="taskId">
          <ElTableColumn label="范围" min-width="180">
            <template #default="{ row }">{{ row.productPath || '全部文件' }}</template>
          </ElTableColumn>
          <ElTableColumn label="任务" min-width="150">
            <template #default="{ row }">{{
              row.operation === 'APPLY' ? '采纳中' : `刷新 · ${row.ref}`
            }}</template>
          </ElTableColumn>
          <ElTableColumn prop="status" label="状态" width="100" />
          <ElTableColumn label="操作" width="130">
            <template #default="{ row }">
              <ElButton
                v-if="row.operation === 'REFRESH'"
                type="danger"
                link
                :loading="cancellingTasks.has(row.taskId)"
                @click="cancelConflictingTask(row.taskId)"
                >取消任务</ElButton
              >
              <span v-else>请等待采纳完成</span>
            </template>
          </ElTableColumn>
        </ElTable>
      </template>
      <template v-else-if="refreshConflict?.previews.length">
        <p class="mb-3">已有未过期的预览，请审核或丢弃后重新拉取。</p>
        <ElRadioGroup v-model="selectedConflictPreviewId" class="w-full">
          <div
            v-for="preview in refreshConflict.previews"
            :key="preview.id"
            class="w-full py-2 border-b-d"
          >
            <ElRadio :value="preview.id"
              >{{ preview.productPath || '全部文件' }} · tag {{ preview.ref }} ·
              {{ formatExpiry(preview.createdAt) }} 生成 ·
              {{
                preview.status === 'APPLYING'
                  ? '正在采纳，请等待完成'
                  : '待审核（至 ' + formatExpiry(preview.expiresAt) + '）'
              }}</ElRadio
            >
          </div>
        </ElRadioGroup>
      </template>
      <template #footer>
        <template v-if="!refreshConflict?.tasks.length && refreshConflict?.previews.length">
          <ElButton
            v-if="!refreshConflict?.previews.some((item) => item.status === 'APPLYING')"
            type="danger"
            :loading="restarting"
            @click="discardConflictAndRestart"
            >丢弃相关预览并重新刷新</ElButton
          >
          <ElButton type="primary" @click="reviewConflictingPreview">跳转预览页面</ElButton>
        </template>
      </template>
    </ElDialog>

    <ElDialog v-model="pendingPreviewVisible" title="官方数据待审核" width="min(900px, 95vw)">
      <ElTable
        v-loading="loadingPendingPreviews"
        :data="pendingPreviews"
        row-key="id"
        max-height="520"
      >
        <template #empty><ElEmpty description="暂无待审核预览或失败审计" /></template>
        <ElTableColumn prop="version.ref" label="版本" min-width="150" />
        <ElTableColumn label="业务文件" min-width="240">
          <template #default="{ row }">
            <div class="preview-business-paths">
              <div v-for="file in row.files" :key="file.path">{{ file.path }}</div>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="状态" width="110">
          <template #default="{ row }">{{
            row.status === 'APPLYING'
              ? '正在采纳'
              : row.status === 'PARTIAL_FAILED'
                ? '部分失败'
                : row.status === 'EXPIRED'
                  ? '失败原件已过期'
                  : '待审核'
          }}</template>
        </ElTableColumn>
        <ElTableColumn label="失败摘要" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.applyError || '—' }}</template>
        </ElTableColumn>
        <ElTableColumn label="有效期至" min-width="190">
          <template #default="{ row }">{{
            formatExpiry(row.retryExpiresAt || row.expiresAt)
          }}</template>
        </ElTableColumn>
        <ElTableColumn label="剩余时间" width="120">
          <template #default="{ row }">{{
            row.status === 'APPLYING'
              ? '采纳中'
              : isRetryExpired(row)
                ? '已过期'
                : remainingTime(row.retryExpiresAt || row.expiresAt)
          }}</template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="170" fixed="right">
          <template #default="{ row }">
            <ElButton link type="primary" @click="openPreview(row.id)">{{
              row.status !== 'PENDING' ? '查看' : '审核'
            }}</ElButton>
            <ElButton
              v-auth="'warframe:game:refresh'"
              v-if="row.status === 'PENDING'"
              link
              type="danger"
              @click="discardPreview(row.id)"
              >丢弃</ElButton
            >
          </template>
        </ElTableColumn>
      </ElTable>
      <template #footer>
        <ElButton @click="pendingPreviewVisible = false">关闭</ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="detailVisible"
      :title="selectedItem ? displayName(selectedItem) : '原始数据'"
      width="860px"
    >
      <div v-if="selectedItem">
        <ElTag class="mb-3">{{
          selectedItem.maintenanceType === 'SELF_MAINTAINED' ? '自维护资料' : '官方资料'
        }}</ElTag>
        <pre class="warframe-json">{{ JSON.stringify(selectedItem.attributes, null, 2) }}</pre>
      </div>
      <template #footer>
        <ElButton
          v-if="selectedItem"
          v-auth="'warframe:game:update'"
          type="primary"
          @click="editTree(selectedItem)"
          >编辑完整资料</ElButton
        >
        <ElButton
          v-if="selectedItem"
          v-auth="'warframe:game:update'"
          type="danger"
          @click="deleteTree(selectedItem)"
          >删除完整资料</ElButton
        >
        <ElButton @click="detailVisible = false">关闭</ElButton>
      </template>
    </ElDialog>
    <ElDialog
      v-model="recordDetailVisible"
      :title="selectedItem ? `${displayName(selectedItem)} · 数据详情` : '数据详情'"
      class="official-edit-dialog"
      width="min(900px, calc(100vw - 24px))"
      top="5vh"
    >
      <div v-loading="recordDetailLoading">
        <template v-if="selectedItem">
          <ElDescriptions :column="1" border class="mb-4">
            <ElDescriptionsItem label="名称">{{ displayName(selectedItem) }}</ElDescriptionsItem>
            <ElDescriptionsItem v-if="officialRecordDescription(selectedItem)" label="说明">{{
              officialRecordDescription(selectedItem)
            }}</ElDescriptionsItem>
            <ElDescriptionsItem v-if="officialRecordSection(selectedItem)" label="业务分组">{{
              officialRecordSection(selectedItem)
            }}</ElDescriptionsItem>
          </ElDescriptions>
          <ElCollapse class="mb-4">
            <ElCollapseItem title="技术信息与维护状态" name="technical">
              <ElDescriptions :column="1" border class="mb-4">
                <ElDescriptionsItem label="维护类别">{{
                  selectedItem.maintenanceType === 'OFFICIAL' ? '官方' : '自维护'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="业务键">{{ selectedItem.bkey }}</ElDescriptionsItem>
                <ElDescriptionsItem label="所属文件">{{
                  selectedItem.productPath
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="官方英文名">{{
                  selectedItem.officialName || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="本地化名称">{{
                  selectedItem.localizedName || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem v-if="selectedItem.parentName" label="继承原型路径">{{
                  selectedItem.parentName
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="领域">{{ selectedItem.domainCode }}</ElDescriptionsItem>
                <ElDescriptionsItem v-if="selectedItem.productCategory" label="产品分类">{{
                  selectedItem.productCategory
                }}</ElDescriptionsItem>
                <ElDescriptionsItem v-if="selectedItem.description" label="描述">{{
                  selectedItem.description
                }}</ElDescriptionsItem>
                <ElDescriptionsItem v-if="selectedItem.longDescription" label="详细描述">{{
                  selectedItem.longDescription
                }}</ElDescriptionsItem>
                <ElDescriptionsItem v-if="selectedItem.wikiSlug" label="Wiki 标识">{{
                  selectedItem.wikiSlug
                }}</ElDescriptionsItem>
                <ElDescriptionsItem v-if="selectedItem.marketSlug" label="市场标识">{{
                  selectedItem.marketSlug
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="进入资料库">{{
                  selectedItem.excludeFromCodex == null
                    ? '未提供'
                    : selectedItem.excludeFromCodex
                      ? '否'
                      : '是'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="启用">{{
                  selectedItem.enabled ? '是' : '否'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="创建时间">{{
                  selectedItem.createdAt
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="更新时间">{{
                  selectedItem.updatedAt
                }}</ElDescriptionsItem>
              </ElDescriptions>
              <ElForm label-position="top">
                <OfficialRecordDetailFields
                  :fields="technicalRecordSchema"
                  :model-value="selectedItem.attributes"
                />
              </ElForm>
            </ElCollapseItem>
          </ElCollapse>
          <ElForm label-position="top" class="official-record-detail-form">
            <OfficialRecordDetailFields
              :fields="businessRecordSchema"
              :model-value="selectedItem.attributes"
            />
          </ElForm>
        </template>
      </div>
      <template #footer>
        <ElButton
          v-if="selectedItem"
          v-auth="'warframe:game:update'"
          type="primary"
          @click="editTree(selectedItem)"
          >编辑完整资料</ElButton
        >
        <ElButton
          v-if="selectedItem"
          v-auth="'warframe:game:update'"
          type="danger"
          @click="deleteTree(selectedItem)"
          >删除完整资料</ElButton
        >
        <ElButton @click="recordDetailVisible = false">关闭</ElButton>
      </template>
    </ElDialog>
    <ElDialog
      v-model="editVisible"
      :title="editingId ? '编辑完整资料' : '新增自维护资料'"
      class="official-edit-dialog"
      width="min(900px, calc(100vw - 24px))"
      top="5vh"
      :close-on-click-modal="false"
    >
      <div class="mb-3 text-sm text-g-600">
        分类：{{
          domainOptions.find((item) => item.value === editingDomain)?.label || editingDomain
        }}。填写一条完整资料，系统会自动分配标识并保存所有子项。
      </div>
      <ElAlert
        v-if="editingCategory === 'OFFICIAL'"
        type="warning"
        :closable="false"
        class="mb-3"
        title="编辑官方资料将生成同业务键的自维护版本，官方原记录不会被修改或删除。"
      />
      <ElForm label-position="top" class="official-edit-form">
        <ElFormItem v-if="!editingId && officialHasSections(editingDomain)" label="业务分组">
          <ElSelect v-model="editingGroup" style="width: 220px">
            <ElOption
              v-for="option in officialGroupOptions(editingDomain)"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </ElSelect>
        </ElFormItem>
        <div class="official-edit-toolbar mb-4">
          <ElInput v-model="formSearch" clearable placeholder="搜索字段中文含义或 JSON 键名" />
          <ElSwitch v-model="showAllFormFields" active-text="全部字段" inactive-text="已填字段" />
          <span class="text-xs text-g-500"
            >已填 {{ Object.keys(editData).length }} / 共 {{ formSchema.length }} 个顶层字段</span
          >
        </div>
        <OfficialRecordFormFields
          v-loading="loadingFormSchema"
          :fields="visibleFormFields"
          :model-value="editData"
          @update:model-value="editData = $event"
        />
        <ElEmpty
          v-if="!loadingFormSchema && !visibleFormFields.length"
          description="没有匹配字段；切换到全部字段或修改搜索条件"
          :image-size="70"
        />
        <ElCollapse class="mt-4">
          <ElCollapseItem title="检查本次提交的完整 JSON（未展示的字段也会保留）" name="json">
            <pre class="warframe-json">{{ JSON.stringify(editData, null, 2) }}</pre>
          </ElCollapseItem>
        </ElCollapse>
      </ElForm>
      <template #footer
        ><ElButton @click="editVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="savingTree" @click="saveTree"
          >保存完整资料</ElButton
        ></template
      >
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { cancelAdminTask, waitAdminTask } from '@/api/admin-task'
  import {
    fetchGetWarframeOfficialRecords,
    fetchRefreshWarframeOfficial,
    fetchRefreshWarframeOfficialAll,
    fetchOfficialRefreshConflicts,
    discardAndRestartOfficialRefresh,
    fetchWarframeOfficialFormSchema,
    fetchWarframeDatasetVersions,
    fetchWarframeDatasetPreview,
    fetchWarframePendingDatasetPreviews,
    fetchDiscardWarframeDataset,
    fetchWarframeDatasetChanges,
    fetchWarframeDatasetRecord,
    fetchApplyWarframeDataset,
    fetchWarframeApplyFiles,
    retryWarframeApplyFiles,
    fetchWarframeOfficialDetail,
    saveWarframeOfficialTree,
    deleteWarframeOfficialTree
  } from '@/api/warframe'
  import type { OfficialRefreshConflict, OfficialApplyFile } from '@/api/warframe'
  import { useAuth } from '@/hooks/core/useAuth'
  import { mittBus } from '@/utils/sys'
  import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
  import ArtTableViewSwitcher from '@/components/core/tables/art-table-view-switcher/index.vue'
  import WarframeRecordCard from './modules/warframe-record-card.vue'
  import OfficialRecordFormFields from './modules/official-record-form-fields.vue'
  import OfficialRecordDetailFields from './modules/official-record-detail-fields.vue'
  import OfficialDatasetOverview from './modules/official-dataset-overview.vue'
  import {
    officialDisplayDefinitions,
    officialRecordName as displayName,
    officialRecordSubtitle,
    officialRecordDescription,
    officialRecordImage,
    officialRecordSection,
    officialHasSections,
    officialGroupOptions,
    officialCardFields,
    officialTableFields,
    officialDefaultTableView,
    officialFieldValue as fieldValue
  } from './modules/official-data-display'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { useTableViewMode } from '@/hooks/core/useTableViewMode'
  import type { ColumnOption } from '@/types/component'
  import { mergeReactiveList } from '@/utils/collection/mergeByKey'
  import { ElButton, ElMessage, ElMessageBox, ElTag } from 'element-plus'
  import { computed, h, reactive, ref, watch } from 'vue'

  defineOptions({ name: 'WarframeOfficialData' })
  const props = defineProps<{ presetMaintenance?: 'OFFICIAL' | 'SELF_MAINTAINED' }>()
  const maintenanceType = ref<string>(props.presetMaintenance ?? '')
  const editVisible = ref(false)
  const editData = ref<Record<string, unknown>>({})
  const formSchema = ref<Api.Warframe.OfficialFormFieldVO[]>([])
  const loadingFormSchema = ref(false)
  const formSearch = ref('')
  const showAllFormFields = ref(true)
  const visibleFormFields = computed(() => {
    const search = formSearch.value.trim().toLowerCase()
    const matches = (field: Api.Warframe.OfficialFormFieldVO): boolean =>
      `${field.label} ${field.key}`.toLowerCase().includes(search) ||
      field.fields.some(matches) ||
      (field.item != null && matches(field.item))
    return formSchema.value.filter(
      (field) =>
        (showAllFormFields.value ||
          Object.prototype.hasOwnProperty.call(editData.value, field.key)) &&
        (!search || matches(field))
    )
  })
  const editingId = ref<number>()
  const editingCategory = ref<string>()
  const editingDomain = ref<Domain>('WEAPON')
  const editingGroup = ref('')
  const savingTree = ref(false)

  type Domain = Api.Warframe.OfficialDataDomain
  type Item = Api.Warframe.OfficialRecordVO
  type DomainState = {
    items: Item[]
    current: number
    size: number
    total: number
  }
  type DomainOption = {
    value: Domain
    label: string
    shortLabel: string
    description: string
    placeholder: string
  }

  const primaryDomainOptions: DomainOption[] = [
    {
      value: 'WEAPON',
      label: '武器',
      shortLabel: '武器',
      description: '伤害、暴击、触发、射速与弹匣等武器属性',
      placeholder: '名称或业务键'
    },
    {
      value: 'WARFRAME',
      label: '战甲',
      shortLabel: '战甲',
      description: '生命、护盾、护甲、能量、冲刺速度与技能数据',
      placeholder: '名称或业务键'
    },
    {
      value: 'UPGRADE',
      label: 'MOD / 升级',
      shortLabel: 'MOD',
      description: '稀有度、极性、容量消耗、适用对象与特殊属性',
      placeholder: '名称或业务键'
    },
    {
      value: 'RELIC',
      label: '遗物',
      shortLabel: '遗物',
      description: '遗物奖励、精炼状态与获取位置',
      placeholder: '名称或业务键'
    },
    {
      value: 'ARCANE',
      label: '奥术',
      shortLabel: '奥术',
      description: '奥术等级效果与稀有度',
      placeholder: '名称或业务键'
    },
    {
      value: 'REGION',
      label: '星图节点',
      shortLabel: '节点',
      description: '星系、节点类型、阵营与敌人等级范围',
      placeholder: '名称或业务键'
    },
    {
      value: 'RECIPE',
      label: '蓝图 / 配方',
      shortLabel: '配方',
      description: '制造结果、价格、耗时、产量与材料',
      placeholder: '名称或业务键'
    },
    {
      value: 'CUSTOMS',
      label: '外观定制',
      shortLabel: '外观',
      description: '外观、色板与常驻可用信息',
      placeholder: '名称或业务键'
    },
    {
      value: 'DRONES',
      label: '资源无人机',
      shortLabel: '无人机',
      description: '耐久、采集速率与仓位容量',
      placeholder: '名称或业务键'
    },
    {
      value: 'FUSION_BUNDLES',
      label: '内融核心包',
      shortLabel: '内融核心包',
      description: '货币数量与融合点数',
      placeholder: '名称或业务键'
    },
    {
      value: 'GEAR',
      label: '消耗道具',
      shortLabel: '道具',
      description: '用途、购买数量与价格',
      placeholder: '名称或业务键'
    },
    {
      value: 'KEYS',
      label: '任务钥匙',
      shortLabel: '钥匙',
      description: '任务阶段、重玩规则与奖励',
      placeholder: '名称或业务键'
    },
    {
      value: 'RESOURCES',
      label: '资源',
      shortLabel: '资源',
      description: '稀有度、拾取数量与 Helminth 供给',
      placeholder: '名称或业务键'
    },
    {
      value: 'SENTINELS',
      label: '机械同伴',
      shortLabel: '机械同伴',
      description: '生命、护盾、护甲与默认武器',
      placeholder: '名称或业务键'
    }
  ]

  const genericDomainDefinitions: Array<[Domain, string]> = [
    ['DOJO_RECIPE', '道场配方'],
    ['ABILITY', '技能'],
    ['ARCHWING', 'Archwing'],
    ['ANIMAL', '动物与保育生物'],
    ['RAILJACK_WEAPON', '九重天武器'],
    ['SHIP', '飞船'],
    ['AYATAN', '阿耶檀识珍宝'],
    ['BOOSTER', '增幅器'],
    ['BUNDLE', '礼包'],
    ['CAPTURA', 'Captura 场景'],
    ['COMPONENT', '制造部件'],
    ['CREDIT_BUNDLE', '现金礼包'],
    ['DECORATION', '装饰'],
    ['INTERNAL_DEFINITION', '内部定义'],
    ['MISC', '杂项'],
    ['REWARD_PACK', '随机奖励包'],
    ['SKIN', '外观'],
    ['SONG', '歌曲'],
    ['SUPPLY_DROP', '补给'],
    ['MARKET_ITEM', '市场商品'],
    ['ACHIEVEMENT', '成就'],
    ['CHALLENGE', '挑战'],
    ['INTRINSIC', '内源之力'],
    ['NIGHTWAVE', '午夜电波'],
    ['IMAGE', '图片引用'],
    ['ITEM_LOCALIZATION', '物品本地化'],
    ['ABILITY_OWNER_LOCALIZATION', '技能拥有者本地化'],
    ['UPGRADE_LOCALIZATION', '升级本地化'],
    ['LANGUAGE_STRING', '语言字典'],
    ['TEXT_ICON', '文本图标'],
    ['BOUNTY', '赏金定义与奖励池'],
    ['DROP_TABLE', '掉落表'],
    ['REWARD_POOL', '奖励池'],
    ['AVIONIC', '航电'],
    ['FOCUS', '专精'],
    ['MOD_SET', 'MOD 套装'],
    ['RIVEN_ATTRIBUTE', '裂罅属性'],
    ['RIVEN_DEFINITION', '裂罅定义'],
    ['CODEX', '资料库'],
    ['ENEMY', '敌人'],
    ['INBOX', '邮件'],
    ['TILESET', '场景'],
    ['VENDOR', '商人目录'],
    ['ACTIVITY', '科研与下降定义'],
    ['BOSS', '执刑官'],
    ['FACTION', '阵营'],
    ['FISSURE_MODIFIER', '裂缝类型'],
    ['MISSION_TYPE', '任务类型'],
    ['SYNDICATE', '集团'],
    ['UPGRADE_TYPE', '全局增益'],
    ['RIVEN_WEAPON', '裂罅武器完整映射'],
    ['USAGE_2020', '2020 使用统计'],
    ['USAGE_2021', '2021 使用统计'],
    ['USAGE_2022', '2022 使用统计'],
    ['USAGE_2023', '2023 使用统计'],
    ['USAGE_2024', '2024 使用统计'],
    ['USAGE_2025', '2025 使用统计']
  ]
  const domainOptions: DomainOption[] = [
    ...primaryDomainOptions,
    ...genericDomainDefinitions.map(([value, label]) => ({
      value,
      label,
      shortLabel: label,
      description: '固定版本成品中的官方业务记录',
      placeholder: '名称或业务键'
    }))
  ]

  const createState = (): DomainState => ({ items: [], current: 1, size: 20, total: 0 })
  const states = reactive<Partial<Record<Domain, DomainState>>>({
    WEAPON: createState(),
    WARFRAME: createState(),
    UPGRADE: createState(),
    RELIC: createState(),
    ARCANE: createState(),
    REGION: createState(),
    RECIPE: createState(),
    CUSTOMS: createState(),
    DRONES: createState(),
    FUSION_BUNDLES: createState(),
    GEAR: createState(),
    KEYS: createState(),
    RESOURCES: createState(),
    SENTINELS: createState()
  })

  const { viewMode, effectiveView, tableHeaderLayout } = useTableViewMode('card')
  const tableControlsTarget = ref<HTMLElement | null>(null)
  const activeDomain = ref<Domain>('WEAPON')
  const group = ref('')
  const overviewVisible = ref(false)
  const keyword = ref('')
  const refreshProgress = reactive(
    new Map<string, { label: string; percent: number | null; message: string }>()
  )
  const refreshingPaths = reactive(new Set<string>())
  const refreshingAll = computed(() => refreshProgress.has('ALL'))
  const { hasAuth } = useAuth()
  const versions = ref<Api.Warframe.DatasetVersionVO[]>([])
  const selectedRef = ref('')
  const loadingVersions = ref(false)
  const applying = ref(false)
  const previewVisible = ref(false)
  const datasetPreview = ref<Api.Warframe.DatasetPreviewVO>()
  const applyFiles = ref<OfficialApplyFile[]>([])
  const applyFileMap = computed(() => new Map(applyFiles.value.map((item) => [item.path, item])))
  const refreshConflictVisible = ref(false)
  const refreshConflict = ref<OfficialRefreshConflict>()
  const requestedRefreshPath = ref<string>()
  const requestedRefreshRef = ref<string>()
  const selectedConflictPreviewId = ref('')
  const cancellingTasks = reactive(new Set<string>())
  const restarting = ref(false)
  const checkingRefresh = ref(false)
  const pendingPreviewVisible = ref(false)
  const loadingPendingPreviews = ref(false)
  const pendingPreviews = ref<Api.Warframe.DatasetPreviewVO[]>([])
  const changesLoading = ref(false)
  const changes = ref<Api.Warframe.DatasetRecordChangeVO[]>([])
  const changePageNumber = ref(1)
  const changesTotal = ref(0)
  type ChangeCategory = 'ADDED' | 'CHANGED' | 'REMOVED'
  type PreviewTab = ChangeCategory | 'FILES'
  const previewTab = ref<PreviewTab>('ADDED')
  type RecordSelection = { path: string; recordKey: string; category: ChangeCategory }
  const selectedChanges = ref(new Map<string, RecordSelection>())
  const excludedChanges = ref(new Map<string, RecordSelection>())
  const previewFilePath = ref('')
  const selectablePreviewFiles = computed(() =>
    (datasetPreview.value?.files ?? []).filter(
      (file) => file.addedRecords + file.changedRecords + file.removedRecords > 0
    )
  )
  const selectedPreviewFile = computed(() =>
    datasetPreview.value?.files.find((file) => file.path === previewFilePath.value)
  )
  const allGroups = ref(new Map<string, { path: string; changeType: ChangeCategory }>())
  const groupKey = (path: string, category: ChangeCategory) => JSON.stringify([path, category])
  const groupCount = (path: string, category: ChangeCategory) => {
    const file = datasetPreview.value?.files.find((item) => item.path === path)
    if (!file) return 0
    return category === 'ADDED'
      ? file.addedRecords
      : category === 'CHANGED'
        ? file.changedRecords
        : file.removedRecords
  }
  const categoryCounts = computed<Record<ChangeCategory, number>>(() => ({
    ADDED: selectedPreviewFile.value?.addedRecords ?? 0,
    CHANGED: selectedPreviewFile.value?.changedRecords ?? 0,
    REMOVED: selectedPreviewFile.value?.removedRecords ?? 0
  }))
  const selectedCount = computed(
    () =>
      [...allGroups.value.values()].reduce(
        (total, group) => total + groupCount(group.path, group.changeType),
        0
      ) -
      excludedChanges.value.size +
      selectedChanges.value.size
  )
  const totalPreviewChanges = computed(
    () =>
      (datasetPreview.value?.addedRecords ?? 0) +
      (datasetPreview.value?.changedRecords ?? 0) +
      (datasetPreview.value?.removedRecords ?? 0)
  )
  const hasPendingChanges = computed(() => totalPreviewChanges.value > 0)
  const allPreviewChangesSelected = computed(
    () => hasPendingChanges.value && selectedCount.value === totalPreviewChanges.value
  )
  const toggleAllPreviewChanges = () => {
    const clear = allPreviewChangesSelected.value
    selectedChanges.value.clear()
    excludedChanges.value.clear()
    allGroups.value.clear()
    if (clear) return
    for (const file of selectablePreviewFiles.value) {
      for (const category of ['ADDED', 'CHANGED', 'REMOVED'] as const) {
        if (groupCount(file.path, category) > 0) {
          const key = groupKey(file.path, category)
          allGroups.value.set(key, { path: file.path, changeType: category })
        }
      }
    }
  }
  const selectionKey = (change: Api.Warframe.DatasetRecordChangeVO) =>
    JSON.stringify([change.path, change.recordKey])
  const isChangeSelected = (change: Api.Warframe.DatasetRecordChangeVO) =>
    allGroups.value.has(groupKey(change.path, previewTab.value as ChangeCategory))
      ? !excludedChanges.value.has(selectionKey(change))
      : selectedChanges.value.has(selectionKey(change))
  const allCategoryChangesSelected = computed(
    () =>
      previewTab.value !== 'FILES' &&
      allGroups.value.has(groupKey(previewFilePath.value, previewTab.value))
  )
  const categoryHasExclusions = computed(
    () =>
      previewTab.value !== 'FILES' &&
      [...excludedChanges.value.values()].some(
        (change) => change.path === previewFilePath.value && change.category === previewTab.value
      )
  )
  const toggleChange = (change: Api.Warframe.DatasetRecordChangeVO) => {
    const key = selectionKey(change)
    const category = previewTab.value as ChangeCategory
    const target = allGroups.value.has(groupKey(change.path, category))
      ? excludedChanges.value
      : selectedChanges.value
    if (target.has(key)) target.delete(key)
    else target.set(key, { path: change.path, recordKey: change.recordKey, category })
  }
  const toggleCategoryChanges = (checked: boolean | string | number) => {
    if (previewTab.value === 'FILES' || !previewFilePath.value) return
    const category = previewTab.value
    const key = groupKey(previewFilePath.value, category)
    if (checked && categoryCounts.value[category] > 0)
      allGroups.value.set(key, { path: previewFilePath.value, changeType: category })
    else allGroups.value.delete(key)
    for (const changes of [selectedChanges.value, excludedChanges.value]) {
      for (const [key, change] of changes) {
        if (change.path === previewFilePath.value && change.category === category)
          changes.delete(key)
      }
    }
  }
  const changeDetail = ref<Api.Warframe.DatasetRecordChangeVO>()
  const rawRecord = ref<Api.Warframe.DatasetRawRecordVO>()
  const rawRecordLoading = ref(false)
  const selectChange = (row: Api.Warframe.DatasetRecordChangeVO) => {
    changeDetail.value = row
    rawRecord.value = undefined
  }
  const loadRawRecord = async () => {
    if (!datasetPreview.value || !changeDetail.value) return
    const selected = changeDetail.value
    rawRecordLoading.value = true
    try {
      const result = await fetchWarframeDatasetRecord(
        datasetPreview.value.id,
        selected.path,
        selected.recordKey
      )
      if (changeDetail.value === selected) rawRecord.value = result
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '读取版本快照失败')
    } finally {
      rawRecordLoading.value = false
    }
  }
  const loadingDomains = reactive(new Set<Domain>())
  const selectedItem = ref<Item>()
  const detailVisible = ref(false)
  const recordDetailVisible = ref(false)
  const recordDetailLoading = ref(false)
  const recordDetailSchema = ref<Api.Warframe.OfficialFormFieldVO[]>([])
  const technicalKeys = new Set([
    'parentName',
    'uniqueName',
    'recordKey',
    'icon',
    'iconAsset',
    'nameKey'
  ])
  const businessRecordSchema = computed(() =>
    recordDetailSchema.value.filter((field) => !technicalKeys.has(field.key))
  )
  const technicalRecordSchema = computed(() =>
    recordDetailSchema.value.filter((field) => technicalKeys.has(field.key))
  )
  const ensureState = (domain: Domain): DomainState => {
    states[domain] ??= createState()
    return states[domain]!
  }
  const activeState = computed(() => ensureState(activeDomain.value))
  const items = computed(() => activeState.value.items)
  const activeDomainOption = computed(
    () => domainOptions.find((item) => item.value === activeDomain.value) ?? domainOptions[0]
  )
  const loading = computed(() => loadingDomains.has(activeDomain.value))
  const emptyDescription = computed(() => `暂无${activeDomainOption.value.label}数据`)

  const actionColumn = (): ColumnOption<Item> => ({
    prop: 'actions',
    label: '操作',
    width: 188,
    fixed: 'right',
    formatter: (row) =>
      h('div', { class: 'flex items-center' }, [
        h(
          ElButton,
          {
            text: true,
            type: 'primary',
            circle: true,
            title: '查看原始数据',
            'aria-label': '查看原始数据',
            onClick: () => showRaw(row)
          },
          () => h(ArtSvgIcon, { icon: 'ri:eye-line' })
        ),
        h(
          ElButton,
          {
            text: true,
            type: 'primary',
            circle: true,
            title: '数据详情',
            'aria-label': '数据详情',
            onClick: () => showRecordDetail(row)
          },
          () => h(ArtSvgIcon, { icon: 'ri:file-list-3-line' })
        ),
        ...(hasAuth('warframe:game:update')
          ? [
              h(
                ElButton,
                {
                  text: true,
                  type: 'primary',
                  circle: true,
                  title: '编辑完整资料',
                  'aria-label': '编辑完整资料',
                  onClick: () => editTree(row)
                },
                () => h(ArtSvgIcon, { icon: 'ri:edit-line' })
              ),
              h(
                ElButton,
                {
                  text: true,
                  type: 'danger',
                  circle: true,
                  title: '删除完整资料',
                  'aria-label': '删除完整资料',
                  onClick: () => deleteTree(row)
                },
                () => h(ArtSvgIcon, { icon: 'ri:delete-bin-line' })
              )
            ]
          : [])
      ])
  })
  const buildColumns = (domain: Domain): ColumnOption<Item>[] => [
    {
      prop: 'displayName',
      label: '名称',
      minWidth: 210,
      showOverflowTooltip: true,
      formatter: displayName
    },
    ...(officialHasSections(domain)
      ? [
          {
            prop: 'section',
            label: '业务分组',
            minWidth: 120,
            formatter: officialRecordSection
          }
        ]
      : []),
    ...officialTableFields(domain, group.value).map((field) => ({
      prop: `attribute_${field.key}`,
      label: field.label,
      minWidth: 125,
      showOverflowTooltip: true,
      checked: !officialHasSections(domain)
        ? officialDisplayDefinitions[domain].card.some((item) => item.key === field.key)
        : Boolean(group.value),
      formatter: (row: Item) => fieldValue(row, field)
    })),
    ...(officialHasSections(domain) && !group.value
      ? [
          {
            prop: 'sectionSummary',
            label: '分组业务摘要',
            minWidth: 240,
            showOverflowTooltip: true,
            formatter: (row: Item) =>
              officialCardFields(row)
                .map((field) => `${field.label}：${fieldValue(row, field)}`)
                .join('；') || '未提供'
          }
        ]
      : []),
    {
      prop: 'officialName',
      label: '英文名',
      minWidth: 190,
      showOverflowTooltip: true,
      checked: false,
      formatter: officialRecordSubtitle
    },
    {
      prop: 'bkey',
      label: '业务键',
      minWidth: 240,
      checked: false,
      showOverflowTooltip: true,
      formatter: (row) => h('span', { class: 'font-mono text-xs' }, row.bkey)
    },
    {
      prop: 'maintenanceType',
      label: '维护类别',
      width: 110,
      formatter: (row) => (row.maintenanceType === 'SELF_MAINTAINED' ? '自维护' : '官方')
    },
    actionColumn()
  ]

  const columnChecks = ref<ColumnOption<Item>[]>(buildColumns(activeDomain.value))
  const columns = computed(() =>
    columnChecks.value.filter((column) => column.visible ?? column.checked ?? true)
  )
  const loadingPromises = new Map<string, Promise<void>>()
  const latestRequests = new Map<Domain, string>()

  const load = (domain: Domain, force = false): Promise<void> => {
    const state = ensureState(domain)
    const query = {
      domain,
      group: group.value || undefined,
      current: state.current,
      size: state.size,
      keyword: keyword.value.trim() || undefined,
      maintenanceType: maintenanceType.value || undefined
    }
    const requestKey = JSON.stringify(query)
    const pending = loadingPromises.get(requestKey)
    if (pending) {
      latestRequests.set(domain, requestKey)
      return pending
    }
    if (!force && state.items.length > 0) return Promise.resolve()
    latestRequests.set(domain, requestKey)
    const promise = (async () => {
      loadingDomains.add(domain)
      try {
        const result = await fetchGetWarframeOfficialRecords(query)
        // 同分类切换分组或查询条件时，较慢的旧请求不能覆盖新结果。
        if (latestRequests.get(domain) !== requestKey) return
        mergeReactiveList(state.items, result.records, 'id')
        state.current = result.current
        state.size = result.size
        state.total = result.total
      } finally {
        if (latestRequests.get(domain) === requestKey) loadingDomains.delete(domain)
        loadingPromises.delete(requestKey)
      }
    })()
    loadingPromises.set(requestKey, promise)
    return promise
  }

  const changeDomain = async (name: string) => {
    const domain = String(name) as Domain
    if (!domainOptions.some((item) => item.value === domain)) return
    activeDomain.value = domain
    group.value = ''
    viewMode.value = officialDefaultTableView(domain) ? 'table' : 'card'
    ensureState(domain).current = 1
    columnChecks.value = buildColumns(domain)
    await load(domain, true)
  }
  const changeGroup = async () => {
    columnChecks.value = buildColumns(activeDomain.value)
    await search()
  }
  const search = async () => {
    activeState.value.current = 1
    await load(activeDomain.value, true)
  }
  const resetSearch = async () => {
    keyword.value = ''
    group.value = ''
    columnChecks.value = buildColumns(activeDomain.value)
    await search()
  }
  const changePage = async (current: number) => {
    activeState.value.current = current
    await load(activeDomain.value, true)
  }
  const changeSize = async (size: number) => {
    activeState.value.current = 1
    activeState.value.size = size
    await load(activeDomain.value, true)
  }
  const loadVersions = async () => {
    loadingVersions.value = true
    try {
      versions.value = await fetchWarframeDatasetVersions()
      if (!versions.value.some((version) => version.ref === selectedRef.value)) {
        selectedRef.value = versions.value[0]?.ref ?? ''
      }
    } finally {
      loadingVersions.value = false
    }
  }
  const changesError = ref('')
  let changesRequest = 0
  const loadChanges = async (page = 1) => {
    if (
      !datasetPreview.value ||
      datasetPreview.value.status !== 'PENDING' ||
      previewTab.value === 'FILES'
    )
      return
    const category = previewTab.value
    const previewId = datasetPreview.value.id
    const path = previewFilePath.value
    const request = ++changesRequest
    changes.value = []
    changesTotal.value = 0
    changesError.value = ''
    changeDetail.value = undefined
    rawRecord.value = undefined
    if (!path || categoryCounts.value[category] === 0) {
      changesLoading.value = false
      return
    }
    changesLoading.value = true
    try {
      const result = await fetchWarframeDatasetChanges(previewId, path, page, 20, category)
      if (
        request !== changesRequest ||
        previewTab.value !== category ||
        datasetPreview.value?.id !== previewId ||
        previewFilePath.value !== path
      )
        return
      changes.value = result.records
      changePageNumber.value = result.current
      changesTotal.value = result.total
    } catch (error) {
      if (request === changesRequest)
        changesError.value = error instanceof Error ? error.message : '读取文件差异失败'
    } finally {
      if (request === changesRequest) changesLoading.value = false
    }
  }
  const handlePreviewTabChange = () => {
    changesRequest++
    changes.value = []
    changesTotal.value = 0
    changesLoading.value = false
    changesError.value = ''
    changeDetail.value = undefined
    if (previewTab.value !== 'FILES') void loadChanges(1)
  }
  const handlePreviewFileChange = () => {
    if (previewTab.value !== 'FILES') void loadChanges(1)
  }
  const loadPendingPreviews = async () => {
    loadingPendingPreviews.value = true
    try {
      pendingPreviews.value = await fetchWarframePendingDatasetPreviews()
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '读取待审核预览失败')
    } finally {
      loadingPendingPreviews.value = false
    }
  }
  const openPendingPreviews = async () => {
    pendingPreviewVisible.value = true
    await loadPendingPreviews()
  }
  const openPreview = async (id: string) => {
    try {
      datasetPreview.value = await fetchWarframeDatasetPreview(id)
      applyFiles.value = await fetchWarframeApplyFiles(id)
      previewFilePath.value = selectablePreviewFiles.value[0]?.path ?? ''
      previewTab.value =
        datasetPreview.value.status === 'PENDING' && previewFilePath.value ? 'ADDED' : 'FILES'
      selectedChanges.value.clear()
      excludedChanges.value.clear()
      allGroups.value.clear()
      changeDetail.value = undefined
      rawRecord.value = undefined
      previewVisible.value = true
      pendingPreviewVisible.value = false
      if (datasetPreview.value.status === 'PENDING') await loadChanges()
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '读取官方数据预览失败')
    }
  }
  const discardPreview = async (id: string) => {
    try {
      await ElMessageBox.confirm(
        '丢弃后不能再重试未完成文件；已提交入库的文件不会回滚。确定继续？',
        '丢弃待审核预览',
        { type: 'warning' }
      )
      await fetchDiscardWarframeDataset(id)
      if (datasetPreview.value?.id === id) {
        datasetPreview.value = undefined
        previewVisible.value = false
      }
      await loadPendingPreviews()
      mittBus.emit('officialPreviewHandled', id)
      ElMessage.success('待审核预览已丢弃')
    } catch (error) {
      if (error === 'cancel' || error === 'close') return
      ElMessage.error(error instanceof Error ? error.message : '丢弃官方数据预览失败')
    }
  }
  const isRetryExpired = (preview: Api.Warframe.DatasetPreviewVO) =>
    preview.status === 'EXPIRED' ||
    (preview.status === 'PARTIAL_FAILED' &&
      !!preview.retryExpiresAt &&
      Date.parse(preview.retryExpiresAt) <= Date.now())
  const formatExpiry = (value: string) => new Date(value).toLocaleString()
  const remainingTime = (value: string) => {
    const seconds = Math.max(0, Math.floor((Date.parse(value) - Date.now()) / 1000))
    if (seconds === 0) return '即将过期'
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    return hours > 0 ? `${hours}小时${minutes}分` : `${minutes}分${seconds % 60}秒`
  }
  const checkRefresh = async (productPath?: string) => {
    if (checkingRefresh.value) return
    checkingRefresh.value = true
    try {
      const ref = selectedRef.value || undefined
      const conflict = await fetchOfficialRefreshConflicts(productPath)
      requestedRefreshPath.value = productPath
      requestedRefreshRef.value = ref
      if (conflict.tasks.length || conflict.previews.length) {
        refreshConflict.value = conflict
        selectedConflictPreviewId.value = conflict.previews[0]?.id || ''
        refreshConflictVisible.value = true
        return
      }
      void executeRefresh(productPath, ref, false)
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '检查官方刷新状态失败')
    } finally {
      checkingRefresh.value = false
    }
  }
  const executeRefresh = async (
    productPath: string | undefined,
    ref: string | undefined,
    discard: boolean
  ) => {
    const taskKey = productPath || 'ALL'
    const label = productPath
      ? domainOptions.find((option) => domainPaths[option.value] === productPath)?.label ||
        productPath
      : '全部文件'
    refreshProgress.set(taskKey, { label, percent: null, message: '正在提交后台校验任务' })
    if (productPath) refreshingPaths.add(productPath)
    try {
      const submission = discard
        ? await discardAndRestartOfficialRefresh(productPath, ref)
        : productPath
          ? await fetchRefreshWarframeOfficial(productPath, ref)
          : await fetchRefreshWarframeOfficialAll(ref)
      refreshConflictVisible.value = false
      const event = await waitAdminTask<Api.Warframe.DatasetPreviewVO>(
        submission.taskId,
        (current) => {
          const progress = refreshProgress.get(taskKey)
          if (progress) {
            progress.percent = current.total > 0 ? current.percent : null
            progress.message = current.message
          }
        }
      )
      if (!event.result) throw new Error('官方数据拉取未返回审核预览')
      await loadPendingPreviews()
      ElMessage.success(`${label}数据校验完成，预览已加入待审核列表`)
    } catch (error) {
      ElMessage.error(
        error instanceof Error ? error.message : '官方数据拉取失败，请重新检查任务或预览'
      )
    } finally {
      if (productPath) refreshingPaths.delete(productPath)
      refreshProgress.delete(taskKey)
    }
  }
  const refreshOfficial = () => checkRefresh(domainPaths[activeDomain.value])
  const refreshOfficialAll = () => checkRefresh()
  const cancelConflictingTask = async (taskId: string) => {
    if (cancellingTasks.has(taskId)) return
    cancellingTasks.add(taskId)
    try {
      await cancelAdminTask(taskId)
      ElMessage.info('已请求取消，正在等待任务停止')
      try {
        await waitAdminTask(taskId, () => {})
      } catch {
        /* 取消结果是预期终态。 */
      }
      refreshConflict.value = await fetchOfficialRefreshConflicts(requestedRefreshPath.value)
      selectedConflictPreviewId.value = refreshConflict.value.previews[0]?.id || ''
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '取消任务失败')
    } finally {
      cancellingTasks.delete(taskId)
    }
  }
  const discardConflictAndRestart = async () => {
    if (restarting.value || refreshConflict.value?.tasks.length) return
    restarting.value = true
    try {
      // 提交接口再次复核任务及预览，因此弹窗中的旧列表不能作为授权凭证。
      await executeRefresh(requestedRefreshPath.value, requestedRefreshRef.value, true)
    } finally {
      restarting.value = false
    }
  }
  const reviewConflictingPreview = () => {
    if (!selectedConflictPreviewId.value) return
    refreshConflictVisible.value = false
    void openPreview(selectedConflictPreviewId.value)
  }
  const applyDataset = async () => {
    if (!datasetPreview.value) return
    if (selectedCount.value === 0 && hasPendingChanges.value) return
    try {
      await ElMessageBox.confirm(
        `将采纳已选择的 ${selectedCount.value} 条差异（跨页选择已计入）；本次预览只能采纳一次，未选择的差异可重新拉取后再审核。`,
        '采纳官方数据',
        { type: 'warning' }
      )
    } catch {
      return
    }
    applying.value = true
    try {
      const submission = await fetchApplyWarframeDataset(datasetPreview.value.id, {
        changes: [...selectedChanges.value.values()].map(({ path, recordKey, category }) => ({
          path,
          recordKey,
          changeType: category
        })),
        allGroups: [...allGroups.value.values()],
        excluded: [...excludedChanges.value.values()].map(({ path, recordKey, category }) => ({
          path,
          recordKey,
          changeType: category
        }))
      })
      // 提交成功即交由后台任务处理，不让 SSE 长连接占住审核弹窗。
      previewVisible.value = false
      pendingPreviewVisible.value = false
      ElMessage.info('采纳任务已提交，入库进度可在通知中查看')
      const event = await waitAdminTask<Api.Warframe.DatasetPreviewVO>(submission.taskId, () => {})
      if (!event.result) throw new Error('采纳任务未返回结果')
      datasetPreview.value = event.result
      selectedChanges.value.clear()
      excludedChanges.value.clear()
      allGroups.value.clear()
      await loadPendingPreviews()
      if (event.result.status === 'APPLIED') {
        mittBus.emit('officialPreviewHandled', event.result.id)
        previewVisible.value = false
        changes.value = []
        changesTotal.value = 0
      } else if (previewTab.value !== 'FILES') {
        await loadChanges(1)
      }
      Object.values(states).forEach((state) => {
        state.items.splice(0)
        state.current = 1
        state.total = 0
      })
      await load(activeDomain.value, true)
      ElMessage.success('所选差异已采纳；未选差异可重新拉取后再审核')
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '官方数据采纳失败')
    } finally {
      applying.value = false
    }
  }
  const retryFailedApply = async () => {
    if (!datasetPreview.value) return
    applying.value = true
    const id = datasetPreview.value.id
    try {
      const submission = await retryWarframeApplyFiles(id)
      await openPreview(id)
      await waitAdminTask<Api.Warframe.DatasetPreviewVO>(submission.taskId, () => {})
      await openPreview(id)
      await loadPendingPreviews()
      ElMessage.success('未完成的文件已入库')
    } catch (error) {
      await openPreview(id)
      ElMessage.error(error instanceof Error ? error.message : '重试未完成文件失败')
    } finally {
      applying.value = false
    }
  }
  const formatJson = (value?: string) => {
    if (!value) return '{}'
    try {
      return JSON.stringify(JSON.parse(value), null, 2)
    } catch {
      return value
    }
  }
  const domainPaths: Record<Domain, string> = {
    RECIPE: 'crafting/recipes.json.gz',
    DOJO_RECIPE: 'crafting/dojo-recipes.json.gz',
    ABILITY: 'equipment/abilities.json.gz',
    ARCHWING: 'equipment/archwings.json.gz',
    ANIMAL: 'equipment/companions-animals.json.gz',
    SENTINELS: 'equipment/companions-sentinels.json.gz',
    GEAR: 'equipment/gear.json.gz',
    RAILJACK_WEAPON: 'equipment/railjack-weapons.json.gz',
    DRONES: 'equipment/resource-drones.json.gz',
    SHIP: 'equipment/ships.json.gz',
    WARFRAME: 'equipment/warframes.json.gz',
    WEAPON: 'equipment/weapons.json.gz',
    AYATAN: 'items/ayatan-treasures.json.gz',
    BOOSTER: 'items/boosters.json.gz',
    BUNDLE: 'items/bundles.json.gz',
    CAPTURA: 'items/captura-scenes.json.gz',
    COMPONENT: 'items/components.json.gz',
    CREDIT_BUNDLE: 'items/credit-bundles.json.gz',
    CUSTOMS: 'items/customizations.json.gz',
    DECORATION: 'items/decorations.json.gz',
    FUSION_BUNDLES: 'items/endo-bundles.json.gz',
    INTERNAL_DEFINITION: 'items/internal-definitions.json.gz',
    MISC: 'items/misc-items.json.gz',
    RESOURCES: 'items/resources.json.gz',
    REWARD_PACK: 'items/reward-packs.json.gz',
    SKIN: 'items/skins.json.gz',
    SONG: 'items/songs.json.gz',
    SUPPLY_DROP: 'items/supply-drops.json.gz',
    MARKET_ITEM: 'market/trade-items.json.gz',
    ACHIEVEMENT: 'progression/achievements.json.gz',
    CHALLENGE: 'progression/challenges.json.gz',
    INTRINSIC: 'progression/intrinsics.json.gz',
    NIGHTWAVE: 'progression/nightwave.json.gz',
    IMAGE: 'reference/images.json.gz',
    ITEM_LOCALIZATION: 'reference/item-localizations.json.gz',
    ABILITY_OWNER_LOCALIZATION: 'reference/ability-owner-localizations.json.gz',
    UPGRADE_LOCALIZATION: 'reference/upgrade-localizations.json.gz',
    LANGUAGE_STRING: 'reference/language-strings.json.gz',
    TEXT_ICON: 'reference/text-icons.json.gz',
    BOUNTY: 'rewards/bounties.json.gz',
    DROP_TABLE: 'rewards/drop-tables.json.gz',
    RELIC: 'rewards/relics.json.gz',
    REWARD_POOL: 'rewards/reward-pools.json.gz',
    ARCANE: 'upgrades/arcanes.json.gz',
    AVIONIC: 'upgrades/avionics.json.gz',
    FOCUS: 'upgrades/focus-upgrades.json.gz',
    MOD_SET: 'upgrades/mod-sets.json.gz',
    UPGRADE: 'upgrades/mods.json.gz',
    RIVEN_ATTRIBUTE: 'upgrades/riven-attributes.json.gz',
    RIVEN_DEFINITION: 'upgrades/riven-definitions.json.gz',
    RIVEN_WEAPON: 'upgrades/riven-weapons.json.gz',
    CODEX: 'world/codex.json.gz',
    ENEMY: 'world/enemies.json.gz',
    INBOX: 'world/inbox-messages.json.gz',
    KEYS: 'world/quest-keys.json.gz',
    REGION: 'world/star-chart.json.gz',
    TILESET: 'world/tilesets.json.gz',
    VENDOR: 'world/vendors.json.gz',
    ACTIVITY: 'worldstate/activities.json.gz',
    BOSS: 'worldstate/bosses.json.gz',
    FACTION: 'worldstate/factions.json.gz',
    FISSURE_MODIFIER: 'worldstate/fissure-modifiers.json.gz',
    MISSION_TYPE: 'worldstate/mission-types.json.gz',
    SYNDICATE: 'worldstate/syndicates.json.gz',
    UPGRADE_TYPE: 'worldstate/upgrade-types.json.gz',
    USAGE_2020: 'statistics/usage-2020.json.gz',
    USAGE_2021: 'statistics/usage-2021.json.gz',
    USAGE_2022: 'statistics/usage-2022.json.gz',
    USAGE_2023: 'statistics/usage-2023.json.gz',
    USAGE_2024: 'statistics/usage-2024.json.gz',
    USAGE_2025: 'statistics/usage-2025.json.gz'
  }
  const showRaw = async (item: Item) => {
    selectedItem.value = await fetchWarframeOfficialDetail(item.id)
    detailVisible.value = true
  }
  const showRecordDetail = async (item: Item) => {
    selectedItem.value = undefined
    recordDetailLoading.value = true
    recordDetailVisible.value = true
    try {
      const [detail, schema] = await Promise.all([
        fetchWarframeOfficialDetail(item.id),
        fetchWarframeOfficialFormSchema(item.domain)
      ])
      selectedItem.value = detail
      recordDetailSchema.value = schema
    } catch (error) {
      recordDetailVisible.value = false
      ElMessage.error(error instanceof Error ? error.message : '读取数据详情失败')
    } finally {
      recordDetailLoading.value = false
    }
  }
  const editTree = async (item?: Item) => {
    const detail = item ? await fetchWarframeOfficialDetail(item.id) : undefined
    editingDomain.value = (detail?.domainCode as Domain | undefined) ?? activeDomain.value
    editingGroup.value = detail
      ? (detail.bkey.split('/')[0] ?? '')
      : group.value || officialGroupOptions(editingDomain.value)[0]?.value || ''
    editingId.value = detail?.id
    editingCategory.value = detail?.maintenanceType
    editData.value = (detail?.attributes ?? {}) as Record<string, unknown>
    formSearch.value = ''
    showAllFormFields.value = !detail
    formSchema.value = []
    loadingFormSchema.value = true
    editVisible.value = true
    try {
      const schema = await fetchWarframeOfficialFormSchema(editingDomain.value)
      const labelsAreChinese = (fields: Api.Warframe.OfficialFormFieldVO[]): boolean =>
        fields.every(
          (field) =>
            /[\u4e00-\u9fff]/.test(field.label) &&
            labelsAreChinese(field.fields) &&
            (!field.item || labelsAreChinese([field.item]))
        )
      if (!labelsAreChinese(schema)) throw new Error('分类字段缺少中文释义，请更新并重启后端后重试')
      formSchema.value = schema
    } catch (error) {
      editVisible.value = false
      ElMessage.error(error instanceof Error ? error.message : '读取分类字段失败')
    } finally {
      loadingFormSchema.value = false
    }
  }
  const saveTree = async () => {
    if (loadingFormSchema.value) {
      ElMessage.warning('请等待分类字段加载完成')
      return
    }
    if (editingCategory.value === 'OFFICIAL') {
      try {
        await ElMessageBox.confirm(
          '保存后将生成同业务键的自维护版本，官方原始记录保持不变。确认保存完整资料？',
          '确认自维护覆盖',
          { type: 'warning' }
        )
      } catch {
        return
      }
    }
    savingTree.value = true
    const save = (replaceExisting: boolean) =>
      saveWarframeOfficialTree(editingId.value, {
        domain: editingDomain.value,
        group: !editingId.value ? editingGroup.value || undefined : undefined,
        data: editData.value,
        confirmed: editingCategory.value === 'OFFICIAL',
        replaceExisting
      })
    try {
      try {
        await save(false)
      } catch (error) {
        const code = (error as { code?: string | number }).code
        if (Number(code) !== 40931) throw error
        await ElMessageBox.confirm(
          '同身份自维护资料已经存在，是否覆盖已有完整资料？',
          '覆盖自维护资料',
          { type: 'warning' }
        )
        await save(true)
      }
      editVisible.value = false
      detailVisible.value = false
      recordDetailVisible.value = false
      if (!editingId.value || editingCategory.value === 'OFFICIAL')
        maintenanceType.value = 'SELF_MAINTAINED'
      if (!editingId.value) {
        group.value = editingGroup.value
        columnChecks.value = buildColumns(editingDomain.value)
      }
      await load(editingDomain.value, true)
      ElMessage.success(
        editingCategory.value === 'OFFICIAL' ? '已保存自维护副本，原官方资料保留' : '完整资料已保存'
      )
    } finally {
      savingTree.value = false
    }
  }
  const deleteTree = async (item: Item) => {
    await ElMessageBox.confirm(
      `确认删除“${displayName(item)}”及其全部明细？${item.maintenanceType === 'OFFICIAL' ? '下次对应文件刷新时会按上游有效内容重建。' : ''}`,
      '删除完整资料',
      { type: 'warning' }
    )
    await deleteWarframeOfficialTree(item.id)
    detailVisible.value = false
    recordDetailVisible.value = false
    await load(activeDomain.value, true)
    ElMessage.success('完整资料已删除')
  }

  const { route } = useRouteDataLoader(async () => {
    await Promise.all([
      load(activeDomain.value),
      hasAuth('warframe:game:refresh') ? loadVersions() : Promise.resolve(),
      hasAuth('warframe:game:view') ? loadPendingPreviews() : Promise.resolve()
    ])
  })

  watch(
    () => [route.query.previewId, route.query.reviewAt],
    ([previewId]) => {
      const id = Array.isArray(previewId) ? previewId[0] : previewId
      if (typeof id === 'string' && id) void openPreview(id)
    },
    { immediate: true }
  )
</script>

<style scoped>
  .preview-business-paths {
    max-height: 96px;
    overflow-y: auto;
    overflow-wrap: anywhere;
  }

  .official-domain-tabs :deep(.el-tabs__header) {
    margin-bottom: 12px;
  }

  .official-domain-tabs :deep(.el-tabs__nav-wrap) {
    overflow: auto hidden;
  }

  .official-domain-tabs :deep(.el-tabs__nav-scroll) {
    overflow: visible;
  }

  .official-domain-tabs :deep(.el-tabs__nav-wrap::after) {
    display: none;
  }

  .official-domain-tabs :deep(.el-tabs__nav) {
    display: flex;
    flex-wrap: nowrap;
    width: max-content;
    min-width: 100%;
  }

  .official-domain-tabs :deep(.el-tabs__item) {
    flex: 0 0 auto;
    white-space: nowrap;
  }

  .domain-summary {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    min-height: 50px;
    padding: 10px 14px;
    background: var(--art-main-bg-color);
    border-left: 3px solid var(--theme-color);
  }

  .official-domain-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }

  .official-edit-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .official-edit-toolbar :deep(.el-input) {
    max-width: 340px;
  }

  :global(.el-dialog.official-edit-dialog) {
    display: flex;
    flex-direction: column;
    max-height: 90dvh;
    margin-bottom: 0;
  }

  :global(.official-edit-dialog .el-dialog__header),
  :global(.official-edit-dialog .el-dialog__footer) {
    flex-shrink: 0;
  }

  :global(.official-edit-dialog .el-dialog__body) {
    min-height: 0;
    overflow-y: auto;
  }

  .official-domain-select {
    width: min(420px, 100%);
  }

  .domain-summary-title {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .domain-summary-actions {
    display: grid;
    flex-shrink: 0;
    grid-template-columns: minmax(0, auto) auto;
    gap: 3px 8px;
    align-items: center;
  }

  .domain-summary-count,
  .domain-summary-overview {
    grid-column: 2;
    justify-self: center;
  }

  .domain-summary-count {
    grid-row: 1;
  }

  .domain-summary-overview {
    grid-row: 2;
  }

  .domain-table-controls {
    display: flex;
    grid-area: 2 / 1;
    gap: 8px;
    align-items: center;
    justify-content: flex-end;
  }

  .domain-table-controls :deep(.button) {
    margin: 0;
  }

  .domain-summary-description {
    overflow: hidden;
    font-size: 13px;
    color: var(--art-text-gray-600);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .warframe-search {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
  }

  .warframe-search :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  .warframe-search :deep(.el-input) {
    width: 320px;
  }

  .warframe-data-panel {
    overflow: hidden;
  }

  .warframe-card-list {
    flex: 1;
    min-height: 0;
    padding: 8px 4px 16px;
    overflow-y: auto;
  }

  .warframe-data-panel > :not(.warframe-card-list, .art-table) {
    flex-shrink: 0;
  }

  @media (width <= 640px) {
    .warframe-data-page {
      height: var(--art-full-height);
      min-height: 0;
    }
  }

  .warframe-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
    gap: 14px;
  }

  .warframe-pagination {
    display: flex;
    justify-content: flex-end;
    margin-top: 18px;
    overflow-x: auto;
  }

  .warframe-json {
    max-height: 65vh;
    padding: 16px;
    margin: 0;
    overflow: auto;
    font-family: var(--art-font-family-mono, monospace);
    font-size: 12px;
    line-height: 1.6;
    word-break: break-word;
    white-space: pre-wrap;
    background: var(--art-main-bg-color);
    border: 1px solid var(--art-border-color);
    border-radius: 6px;
  }

  @media (width <= 768px) {
    .domain-summary {
      flex-wrap: wrap;
      gap: 8px;
    }

    .domain-summary-actions {
      max-width: 100%;
      margin-inline-start: auto;
    }

    .domain-table-controls {
      flex-wrap: wrap;
    }

    .official-domain-select {
      width: 100%;
    }

    .domain-summary span {
      white-space: normal;
    }

    .warframe-search,
    .warframe-search :deep(.el-form-item),
    .warframe-search :deep(.el-form-item__content),
    .warframe-search :deep(.el-input) {
      width: 100%;
    }
  }
</style>
