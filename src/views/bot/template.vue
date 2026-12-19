<template>
  <section v-loading="loading && !library.length" class="art-card template-page">
    <header class="template-page__header">
      <div>
        <h2 class="m-0 text-lg font-medium">模板管理</h2>
        <p class="m-0 mt-1 text-sm text-g-600">按主题维护群聊命令图片，缺失场景将显示文字。</p>
      </div>
      <div class="template-page__actions">
        <ElButton :loading="loading" @click="load(true)">刷新</ElButton>
        <ElButton v-auth="'bot:command:update'" type="primary" @click="openThemeEditor()">
          <ArtSvgIcon icon="ri:add-line" class="mr-1" />新增主题
        </ElButton>
      </div>
    </header>

    <div v-if="cards.length" class="template-grid">
      <ArtRecordCard
        v-for="card in cards"
        :key="card.theme.id"
        class="theme-card"
        @click="openLibrary(card.theme.id)"
      >
        <button
          class="theme-card__open"
          type="button"
          :aria-label="`展开${card.theme.name}`"
          aria-haspopup="dialog"
        />
        <header class="theme-card__header">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="m-0 truncate text-base font-medium">{{ card.theme.name }}</h3>
              <ElTag v-if="card.theme.defaultTheme" effect="plain" size="small">默认</ElTag>
            </div>
            <p v-if="card.theme.description" class="theme-card__description text-g-600">
              {{ card.theme.description }}
            </p>
          </div>
          <div class="theme-card__actions">
            <ElButton
              circle
              plain
              title="主题素材"
              aria-label="主题素材"
              @click.stop="openAssetLibrary(card.theme.id)"
            >
              <ArtSvgIcon icon="ri:image-2-line" aria-hidden="true" />
            </ElButton>
            <ElButton
              v-auth="'bot:command:update'"
              type="primary"
              circle
              plain
              title="编辑主题"
              aria-label="编辑主题"
              @click.stop="openThemeEditor(card.theme)"
            >
              <ArtSvgIcon icon="ri:pencil-line" aria-hidden="true" />
            </ElButton>
            <ElButton
              v-if="!card.theme.defaultTheme"
              v-auth="'bot:command:update'"
              type="danger"
              circle
              plain
              title="删除主题"
              aria-label="删除主题"
              @click.stop="openThemeDelete(card.theme)"
            >
              <ArtSvgIcon icon="ri:delete-bin-5-line" aria-hidden="true" />
            </ElButton>
          </div>
        </header>

        <BotTemplateMosaic
          v-if="card.templates.length"
          class="theme-card__mosaic"
          :templates="card.templates"
          :preview-html="previewHtml"
          @preview="openPreview"
        />
        <div v-else class="theme-card__empty text-g-600">暂无模板</div>

        <footer class="theme-card__footer">
          <span class="text-sm text-g-600">
            {{ card.configured }} 个场景已配置<span v-if="card.missing">
              · {{ card.missing }} 个缺失</span
            >
          </span>
          <ArtSvgIcon icon="ri:arrow-right-up-line" class="text-g-600" aria-hidden="true" />
        </footer>
      </ArtRecordCard>
    </div>
    <ElEmpty v-else-if="!loading" description="暂无图片主题" />

    <ElDialog
      v-model="libraryVisible"
      append-to-body
      destroy-on-close
      class="template-library-dialog"
      body-class="template-library-dialog__body"
      transition="template-dialog-fade"
      :title="libraryTheme?.name"
      top="4dvh"
      width="min(1160px, calc(100vw - 32px))"
      @opened="libraryContentReady = libraryVisible"
    >
      <div v-if="libraryTheme" :key="libraryTheme.id" class="theme-details">
        <div
          class="theme-details__thumbnails"
          role="region"
          aria-label="模板缩略图"
          :aria-busy="!libraryContentReady"
        >
          <BotTemplateMosaic
            v-if="libraryContentReady && libraryTemplates.length"
            :templates="libraryTemplates"
            :preview-html="previewHtml"
            @preview="openPreview"
          />
          <ElEmpty v-else-if="libraryContentReady" description="暂无模板" :image-size="68" />
        </div>
        <div class="template-library">
          <div class="template-library__toolbar">
            <ElInput v-model="sceneSearch" clearable placeholder="搜索命令或场景" />
            <ElCheckbox v-model="missingOnly">仅看缺失</ElCheckbox>
            <ElButton
              v-auth="'bot:command:update'"
              type="primary"
              @click="openTemplateEditor(libraryTheme)"
            >
              新增模板
            </ElButton>
          </div>
          <div
            class="template-library__scroll"
            role="region"
            aria-label="命令与模板"
            :aria-busy="!libraryContentReady"
            tabindex="0"
          >
            <ElSkeleton v-if="!libraryContentReady" :rows="4" />
            <template v-else>
              <div>
                <div v-for="item in visibleScenes" :key="item.key" class="template-library__row">
                  <div>
                    <div class="font-medium">{{ item.command.name }} · {{ item.scene.label }}</div>
                    <div class="mt-1 text-xs text-g-600"
                      >{{ item.command.code }} / {{ item.scene.code }}</div
                    >
                  </div>
                  <div class="template-library__operations">
                    <ElTag v-if="!item.template" type="warning" effect="plain">缺少启用模板</ElTag>
                    <template v-if="item.template">
                      <ElButton link @click="openPreview(item.template)">预览</ElButton>
                      <ElButton
                        v-auth="'bot:command:update'"
                        link
                        type="primary"
                        @click="openTemplateEditor(libraryTheme, item.template)"
                      >
                        编辑
                      </ElButton>
                      <ElButton
                        v-auth="'bot:command:update'"
                        link
                        type="danger"
                        :loading="deletingTemplateId === item.template.id"
                        :disabled="deletingTemplateId != null"
                        @click="openTemplateDelete(item.template)"
                      >
                        删除
                      </ElButton>
                    </template>
                    <ElButton
                      v-else
                      v-auth="'bot:command:update'"
                      link
                      type="primary"
                      @click="openTemplateEditor(libraryTheme, undefined, item)"
                    >
                      添加
                    </ElButton>
                  </div>
                </div>
                <ElEmpty
                  v-if="!visibleScenes.length"
                  description="没有匹配的命令场景"
                  :image-size="64"
                />
              </div>
              <template v-if="otherTemplates.length && !missingOnly">
                <h4 class="m-0 font-medium">草稿、停用及未匹配场景</h4>
                <div>
                  <div
                    v-for="template in otherTemplates"
                    :key="template.id"
                    class="template-library__row"
                  >
                    <div>
                      <div class="font-medium">{{ template.name }}</div>
                      <div class="mt-1 text-xs text-g-600">{{ template.templateCode }}</div>
                    </div>
                    <div class="template-library__operations">
                      <ElButton link @click="openPreview(template)">预览</ElButton>
                      <ElButton
                        v-auth="'bot:command:update'"
                        link
                        type="primary"
                        @click="openTemplateEditor(libraryTheme, template)"
                      >
                        编辑
                      </ElButton>
                      <ElButton
                        v-auth="'bot:command:update'"
                        link
                        type="danger"
                        :loading="deletingTemplateId === template.id"
                        :disabled="deletingTemplateId != null"
                        @click="openTemplateDelete(template)"
                      >
                        删除
                      </ElButton>
                    </div>
                  </div>
                </div>
              </template>
            </template>
          </div>
        </div>
      </div>
      <template #footer>
        <ElButton v-if="libraryTheme" @click="openAssetLibrary(libraryTheme.id)">
          <ArtSvgIcon icon="ri:image-2-line" class="mr-1" />主题素材
        </ElButton>
        <ElButton
          v-if="libraryTheme && !libraryTheme.defaultTheme"
          v-auth="'bot:command:update'"
          circle
          plain
          type="danger"
          title="删除主题"
          aria-label="删除主题"
          @click="openThemeDelete(libraryTheme)"
        >
          <ArtSvgIcon icon="ri:delete-bin-5-line" aria-hidden="true" />
        </ElButton>
        <ElButton @click="libraryVisible = false">关闭</ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="assetLibraryVisible"
      append-to-body
      destroy-on-close
      :title="assetLibraryEntry ? `${assetLibraryEntry.theme.name} · 主题素材` : '主题素材'"
      width="min(760px, calc(100vw - 32px))"
    >
      <BotTemplateAssets
        v-if="assetThemeId != null"
        :key="assetThemeId"
        :theme-id="assetThemeId"
        :built-in-uris="builtInUris"
      />
    </ElDialog>

    <ElDialog
      v-model="previewVisible"
      append-to-body
      destroy-on-close
      class="template-preview-dialog"
      body-class="template-library-dialog__body"
      transition="template-dialog-fade"
      :title="previewTemplate?.name"
      top="4dvh"
      width="min(1160px, calc(100vw - 24px))"
      @opened="previewReady = true"
    >
      <div v-if="previewTemplate" class="template-preview__surface">
        <iframe
          v-if="previewReady"
          class="template-preview__frame"
          :srcdoc="selectedPreviewHtml"
          sandbox=""
          :title="previewTemplate.name"
        />
      </div>
      <template #footer>
        <ElButton @click="previewVisible = false">关闭</ElButton>
        <ElButton
          v-if="previewTemplate"
          v-auth="'bot:command:update'"
          type="danger"
          plain
          :loading="deletingTemplateId === previewTemplate.id"
          :disabled="deletingTemplateId != null"
          @click="openTemplateDelete(previewTemplate)"
        >
          删除模板
        </ElButton>
        <ElButton
          v-if="previewTemplate"
          v-auth="'bot:command:update'"
          type="primary"
          @click="editPreviewTemplate"
        >
          编辑当前模板
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="themeEditorVisible"
      append-to-body
      :title="editingTheme ? '编辑主题' : '新增主题'"
      width="min(520px, calc(100vw - 32px))"
    >
      <ElForm label-width="76px" @submit.prevent="saveTheme">
        <ElFormItem label="名称"><ElInput v-model="themeForm.name" maxlength="100" /></ElFormItem>
        <ElFormItem label="说明"
          ><ElInput v-model="themeForm.description" type="textarea" maxlength="255"
        /></ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="themeEditorVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="savingTheme" @click="saveTheme">保存</ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="themeDeleteVisible"
      append-to-body
      destroy-on-close
      title="删除主题"
      width="min(520px, calc(100vw - 32px))"
      :close-on-click-modal="!deletingTheme"
      :close-on-press-escape="!deletingTheme"
      :show-close="!deletingTheme"
    >
      <p class="m-0 mb-4">
        删除「{{ themeToDelete?.name }}」及其全部 {{ themeTemplateCount }} 个模板（含草稿）。
        <template v-if="themeDeleteEntry?.theme.groupCount">
          已使用该主题的 {{ themeDeleteEntry.theme.groupCount }} 个群组会先切换到替代主题。
        </template>
      </p>
      <ElForm label-position="top" @submit.prevent="removeTheme">
        <ElFormItem label="替代主题" required>
          <ElSelect
            v-model="replacementThemeId"
            :disabled="deletingTheme"
            class="w-full"
            placeholder="选择群组切换到的主题"
          >
            <ElOption
              v-for="option in replacementThemes"
              :key="option.id"
              :label="option.label"
              :value="option.id"
              :disabled="option.missingScenes > 0"
            />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <p v-if="replacementThemes.every(({ missingScenes }) => missingScenes > 0)" class="m-0">
        请先在一个替代主题中补齐当前启用的场景模板。
      </p>
      <template #footer>
        <ElButton :disabled="deletingTheme" @click="themeDeleteVisible = false">取消</ElButton>
        <ElButton
          type="danger"
          :disabled="!replacementThemeAvailable"
          :loading="deletingTheme"
          @click="removeTheme"
        >
          切换并删除
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="templateDeleteVisible"
      append-to-body
      destroy-on-close
      title="删除模板"
      width="min(520px, calc(100vw - 32px))"
      :close-on-click-modal="deletingTemplateId == null"
      :close-on-press-escape="deletingTemplateId == null"
      :show-close="deletingTemplateId == null"
    >
      <p class="m-0 mb-4">确定删除「{{ templateToDelete?.name }}」吗？</p>
      <ElForm
        v-if="templateToDelete && enabledSceneTemplate(templateToDelete)"
        label-position="top"
        @submit.prevent="removeTemplate"
      >
        <p v-if="replacementTemplateRequired" class="m-0 mb-3">
          删除前需要启用同一主题、同一场景的替代模板，使用该主题的群组会接着使用替代模板。
        </p>
        <ElFormItem
          v-if="replacementTemplates.length"
          label="替代模板"
          :required="replacementTemplateRequired"
        >
          <ElSelect
            v-model="replacementTemplateId"
            :clearable="!replacementTemplateRequired"
            :disabled="deletingTemplateId != null"
            class="w-full"
            placeholder="选择一个停用模板"
          >
            <ElOption
              v-for="template in replacementTemplates"
              :key="template.id"
              :label="`${template.name}（${template.templateCode}）`"
              :value="template.id"
            />
          </ElSelect>
        </ElFormItem>
        <p v-else-if="replacementTemplateRequired" class="m-0">
          暂无可用的替代模板。请先新增一个同场景的停用模板。
        </p>
      </ElForm>
      <template #footer>
        <ElButton :disabled="deletingTemplateId != null" @click="templateDeleteVisible = false">
          取消
        </ElButton>
        <ElButton
          type="danger"
          :disabled="replacementTemplateRequired && replacementTemplateId == null"
          :loading="deletingTemplateId != null"
          @click="removeTemplate"
        >
          {{ replacementTemplateId == null ? '删除模板' : '启用替代模板并删除' }}
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="templateEditorVisible"
      append-to-body
      :title="editingTemplate ? '编辑模板' : '新增模板'"
      width="min(820px, calc(100vw - 32px))"
    >
      <ElForm v-if="templateForm" label-width="90px">
        <ElFormItem label="模板编码"
          ><ElInput v-model="templateForm.templateCode" maxlength="80"
        /></ElFormItem>
        <ElFormItem label="模板名称"
          ><ElInput v-model="templateForm.name" maxlength="100"
        /></ElFormItem>
        <ElFormItem label="所属命令">
          <ElSelect
            v-model="templateForm.commandId"
            clearable
            filterable
            class="w-full"
            placeholder="未选择时保存为草稿"
            @change="changeCommand"
          >
            <ElOption
              v-for="command in commandsWithScenes"
              :key="command.id"
              :label="`${command.name}（${command.code}）`"
              :value="command.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="场景">
          <ElSelect
            v-model="templateForm.scene"
            class="w-full"
            :disabled="!templateForm.commandId"
            placeholder="选择命令声明的场景"
          >
            <ElOption
              v-for="scene in selectedCommand?.templateScenes"
              :key="scene.code"
              :label="scene.label"
              :value="scene.code"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="模板图片">
          <div v-if="templateImages.length" class="template-images" aria-label="当前模板引用图片">
            <ElImage
              v-for="(uri, index) in templateImages"
              :key="uri"
              :src="uri"
              :title="uri"
              :alt="uri.split('/').at(-1)?.split('?')[0]"
              :preview-src-list="templateImages"
              :initial-index="index"
              fit="contain"
              preview-teleported
              hide-on-click-modal
            >
              <template #error>加载失败</template>
            </ElImage>
          </div>
          <ElButton @click="openAssetLibrary(templateForm.themeId)">
            <ArtSvgIcon icon="ri:image-2-line" class="mr-1" />主题素材
          </ElButton>
          <span class="ml-3 text-xs text-g-600">图片 URI 可填入 HTML 的 src 或 CSS 的 url()</span>
        </ElFormItem>
        <ElFormItem label="HTML 内容">
          <ElInput
            v-model="templateForm.htmlContent"
            type="textarea"
            :rows="15"
            resize="vertical"
            placeholder="使用 Thymeleaf 模板语法"
          />
        </ElFormItem>
        <ElFormItem label="启用">
          <ElSwitch v-model="templateForm.enabled" :disabled="!templateForm.scene" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton
          v-if="editingTemplate"
          v-auth="'bot:command:update'"
          type="danger"
          plain
          :loading="deletingTemplateId === editingTemplate.id"
          :disabled="deletingTemplateId != null"
          @click="openTemplateDelete(editingTemplate)"
        >
          删除
        </ElButton>
        <ElButton @click="templateEditorVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="savingTemplate" @click="saveTemplate">保存</ElButton>
      </template>
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
  import {
    fetchCreateBotTemplate,
    fetchCreateBotTemplateTheme,
    fetchDeleteBotTemplate,
    fetchDeleteBotTemplateTheme,
    fetchGetBotCommandList,
    fetchGetBotTemplateLibrary,
    fetchUpdateBotTemplate,
    fetchUpdateBotTemplateTheme
  } from '@/api/bot-management'
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { mittBus } from '@/utils/sys'
  import { ElMessage } from 'element-plus'
  import { computed, ref } from 'vue'
  import BotTemplateAssets from './modules/bot-template-assets.vue'
  import BotTemplateMosaic from './modules/bot-template-mosaic.vue'

  defineOptions({ name: 'BotTemplateManagement' })

  type Theme = Api.BotManage.BotTemplateTheme
  type Template = Api.BotManage.BotTemplate
  type AssignedTemplate = Template & { commandId: number; scene: string }
  type Command = Api.BotManage.BotCommand & { id: number }
  type Scene = { command: Command; scene: Command['templateScenes'][number]; key: string }

  const loading = ref(false)
  const library = ref<Api.BotManage.BotTemplateThemeTemplates[]>([])
  const commands = ref<Api.BotManage.BotCommand[]>([])
  const commandsWithScenes = computed(() =>
    commands.value.filter(
      (command): command is Command => command.id != null && !!command.templateScenes?.length
    )
  )
  const sceneKey = (commandId: number, scene: string) => `${commandId}/${scene}`
  const scenes = computed<Scene[]>(() =>
    commandsWithScenes.value.flatMap((command) =>
      command.templateScenes.map((scene) => ({
        command,
        scene,
        key: sceneKey(command.id, scene.code)
      }))
    )
  )
  const declaredKeys = computed(() => new Set(scenes.value.map((item) => item.key)))

  const enabledSceneTemplate = (template: Template): template is AssignedTemplate =>
    template.enabled && template.commandId != null && !!template.scene
  const activeTemplates = (items: Template[]) =>
    items
      .filter(enabledSceneTemplate)
      .filter((item) => declaredKeys.value.has(sceneKey(item.commandId, item.scene)))
  const cards = computed(() =>
    library.value.map(({ theme, templates }) => {
      const configured = activeTemplates(templates).length
      return { theme, templates, configured, missing: scenes.value.length - configured }
    })
  )

  const libraryVisible = ref(false)
  const libraryContentReady = ref(false)
  const libraryThemeId = ref<number>()
  const selectedTheme = computed(() =>
    library.value.find(({ theme }) => theme.id === libraryThemeId.value)
  )
  const libraryTheme = computed(() => selectedTheme.value?.theme)
  const libraryTemplates = computed(() => selectedTheme.value?.templates ?? [])
  const activeByScene = computed(
    () =>
      new Map(
        activeTemplates(libraryTemplates.value).map((item) => [
          sceneKey(item.commandId, item.scene),
          item
        ])
      )
  )
  const sceneSearch = ref('')
  const missingOnly = ref(false)
  const search = computed(() => sceneSearch.value.trim().toLocaleLowerCase())
  const visibleScenes = computed(() =>
    scenes.value
      .map((item) => ({ ...item, template: activeByScene.value.get(item.key) }))
      .filter(
        (item) =>
          (!missingOnly.value || !item.template) &&
          `${item.command.name} ${item.command.code} ${item.scene.label} ${item.scene.code}`
            .toLocaleLowerCase()
            .includes(search.value)
      )
  )
  const otherTemplates = computed(() => {
    const activeIds = new Set([...activeByScene.value.values()].map((item) => item.id))
    return libraryTemplates.value.filter(
      (item) =>
        !activeIds.has(item.id) &&
        `${item.name} ${item.templateCode}`.toLocaleLowerCase().includes(search.value)
    )
  })

  const openLibrary = (themeId: number) => {
    libraryThemeId.value = themeId
    sceneSearch.value = ''
    missingOnly.value = false
    libraryContentReady.value = false
    libraryVisible.value = true
  }

  const assetLibraryVisible = ref(false)
  const assetThemeId = ref<number>()
  const assetLibraryEntry = computed(() =>
    library.value.find(({ theme }) => theme.id === assetThemeId.value)
  )
  // 与后端 PUBLIC_ASSET_URI_PATTERN 一致，兼顾 CSS 背景、遮罩和 img 引用。
  const imageUris = (html: string) =>
    html.match(
      /\/api\/bot-template-assets\/(?:built-in\/[a-z][a-z0-9_-]{0,79}\.(?:webp|png)\?v=[0-9a-f]{12}|[1-9]\d*\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?=[\s'"`)<>;&]|$)/g
    ) ?? []
  const builtInUris = computed(() => {
    const uris = assetLibraryEntry.value?.templates.flatMap((item) => imageUris(item.htmlContent))
    return [...new Set(uris?.filter((uri) => uri.startsWith('/api/bot-template-assets/built-in/')))]
  })
  const openAssetLibrary = (themeId: number) => {
    assetThemeId.value = themeId
    assetLibraryVisible.value = true
  }

  const previewVisible = ref(false)
  const previewReady = ref(false)
  const previewSelection = ref<{ themeId: number; templateId: number }>()
  const previewEntry = computed(() =>
    library.value.find(({ theme }) => theme.id === previewSelection.value?.themeId)
  )
  const previewTemplate = computed(() =>
    previewEntry.value?.templates.find(({ id }) => id === previewSelection.value?.templateId)
  )
  const openPreview = (template: Template) => {
    previewSelection.value = { themeId: template.themeId, templateId: template.id }
    previewReady.value = false
    previewVisible.value = true
  }

  const editPreviewTemplate = () => {
    if (previewTemplate.value && previewEntry.value)
      openTemplateEditor(previewEntry.value.theme, previewTemplate.value)
  }
  const previewHtml = (html: string) => {
    const assets = `${window.location.origin}/api/bot-template-assets/`
    const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: ${assets}; font-src data:; form-action 'none'; base-uri 'none'">`
    const doctype = /^\s*<!doctype\s+html[^>]*>/i
    return doctype.test(html)
      ? html.replace(doctype, (tag) => tag + policy)
      : '<!doctype html>' + policy + html
  }
  const selectedPreviewHtml = computed(() =>
    previewTemplate.value ? previewHtml(previewTemplate.value.htmlContent) : ''
  )

  let loadingPromise: Promise<void> | undefined
  const load = (force = false): Promise<void> => {
    if (loadingPromise) return loadingPromise
    if (!force && library.value.length) return Promise.resolve()
    loading.value = true
    loadingPromise = Promise.all([fetchGetBotTemplateLibrary(), fetchGetBotCommandList()])
      .then(([themeLibrary, commandList]) => {
        library.value = themeLibrary
        commands.value = commandList
      })
      .finally(() => {
        loading.value = false
        loadingPromise = undefined
      })
    return loadingPromise
  }

  const themeEditorVisible = ref(false)
  const editingTheme = ref<Theme>()
  const themeForm = ref<Api.BotManage.BotTemplateThemeSaveRequest>({ name: '', description: '' })
  const savingTheme = ref(false)
  const openThemeEditor = (theme?: Theme) => {
    editingTheme.value = theme
    themeForm.value = { name: theme?.name ?? '', description: theme?.description ?? '' }
    themeEditorVisible.value = true
  }
  const saveTheme = async () => {
    if (!themeForm.value.name.trim()) {
      ElMessage.warning('请填写主题名称')
      return
    }
    savingTheme.value = true
    try {
      if (editingTheme.value)
        await fetchUpdateBotTemplateTheme(editingTheme.value.id, themeForm.value)
      else await fetchCreateBotTemplateTheme(themeForm.value)
      themeEditorVisible.value = false
      ElMessage.success('主题已保存')
      await load(true)
    } finally {
      savingTheme.value = false
    }
  }

  const themeDeleteVisible = ref(false)
  const themeToDelete = ref<Theme>()
  const replacementThemeId = ref<number>()
  const deletingTheme = ref(false)
  const themeDeleteEntry = computed(() =>
    library.value.find(({ theme }) => theme.id === themeToDelete.value?.id)
  )
  const themeTemplateCount = computed(() => themeDeleteEntry.value?.templates.length ?? 0)
  const replacementThemes = computed(() => {
    const usedScenes = themeDeleteEntry.value?.theme.groupCount
      ? themeDeleteEntry.value.templates
          .filter(enabledSceneTemplate)
          .map(({ commandId, scene }) => sceneKey(commandId, scene))
      : []
    return library.value
      .filter(({ theme }) => theme.id !== themeToDelete.value?.id)
      .map(({ theme, templates }) => {
        const coveredScenes = new Set(
          templates
            .filter(enabledSceneTemplate)
            .map(({ commandId, scene }) => sceneKey(commandId, scene))
        )
        const missingScenes = usedScenes.filter((scene) => !coveredScenes.has(scene)).length
        const qualifiers: string[] = []
        if (theme.defaultTheme) qualifiers.push('默认')
        if (missingScenes) qualifiers.push(`缺少 ${missingScenes} 个启用场景`)
        const label = qualifiers.length ? `${theme.name}（${qualifiers.join('，')}）` : theme.name
        return { id: theme.id, label, missingScenes }
      })
  })
  const replacementThemeAvailable = computed(() =>
    replacementThemes.value.some(
      (option) => option.id === replacementThemeId.value && option.missingScenes === 0
    )
  )
  const openThemeDelete = (theme: Theme) => {
    if (theme.defaultTheme || deletingTheme.value) return
    themeToDelete.value = theme
    replacementThemeId.value = undefined
    themeDeleteVisible.value = true
  }
  const removeTheme = async () => {
    const theme = themeToDelete.value
    const replacement = replacementThemeId.value
    if (!theme || replacement == null || !replacementThemeAvailable.value || deletingTheme.value)
      return
    deletingTheme.value = true
    try {
      await fetchDeleteBotTemplateTheme(theme.id, replacement)
      themeDeleteVisible.value = false
      if (libraryThemeId.value === theme.id) libraryVisible.value = false
      if (previewSelection.value?.themeId === theme.id) previewVisible.value = false
      if (templateForm.value?.themeId === theme.id) templateEditorVisible.value = false
      if (editingTheme.value?.id === theme.id) themeEditorVisible.value = false
      mittBus.emit('botTemplateThemeDeleted')
      ElMessage.success('群组已切换主题，原主题及其模板已删除')
      await loadingPromise?.catch(() => undefined)
      library.value = library.value.filter((entry) => entry.theme.id !== theme.id)
      await load(true)
    } finally {
      deletingTheme.value = false
    }
  }

  const templateEditorVisible = ref(false)
  const editingTemplate = ref<Template>()
  const templateForm = ref<Api.BotManage.BotTemplateSaveRequest>()
  const templateImages = computed(() => [
    ...new Set(imageUris(templateForm.value?.htmlContent ?? ''))
  ])
  const savingTemplate = ref(false)
  const selectedCommand = computed(() =>
    commandsWithScenes.value.find((item) => item.id === templateForm.value?.commandId)
  )
  const openTemplateEditor = (theme: Theme, template?: Template, item?: Scene) => {
    editingTemplate.value = template
    templateForm.value = {
      themeId: theme.id,
      templateCode:
        template?.templateCode ??
        (item ? `${item.command.code}-${item.scene.code}`.slice(0, 80) : ''),
      name: template?.name ?? (item ? `${item.command.name} · ${item.scene.label}` : ''),
      commandId: template?.commandId ?? item?.command.id ?? null,
      scene: template?.scene ?? item?.scene.code ?? null,
      htmlContent: template?.htmlContent ?? '',
      enabled: template?.enabled ?? true
    }
    templateEditorVisible.value = true
  }
  const changeCommand = () => {
    const form = templateForm.value
    if (!form) return
    const choices = selectedCommand.value?.templateScenes ?? []
    form.scene = choices.length === 1 ? choices[0].code : null
  }
  const saveTemplate = async () => {
    const form = templateForm.value
    if (!form) return
    if (!form.templateCode.trim() || !form.name.trim() || !form.htmlContent.trim()) {
      ElMessage.warning('请填写模板编码、名称和 HTML 内容')
      return
    }
    if (
      form.commandId &&
      !selectedCommand.value?.templateScenes.some((scene) => scene.code === form.scene)
    ) {
      ElMessage.warning('请选择命令声明的模板场景')
      return
    }
    savingTemplate.value = true
    try {
      const request = {
        ...form,
        templateCode: form.templateCode.trim(),
        enabled: Boolean(form.scene && form.enabled)
      }
      if (editingTemplate.value) await fetchUpdateBotTemplate(editingTemplate.value.id, request)
      else await fetchCreateBotTemplate(request)
      templateEditorVisible.value = false
      ElMessage.success('模板已保存')
      await load(true)
    } finally {
      savingTemplate.value = false
    }
  }
  const templateDeleteVisible = ref(false)
  const templateToDelete = ref<Template>()
  const replacementTemplateId = ref<number>()
  const deletingTemplateId = ref<number>()
  const templateDeleteEntry = computed(() =>
    library.value.find(({ theme }) => theme.id === templateToDelete.value?.themeId)
  )
  const replacementTemplateRequired = computed(() => {
    const template = templateToDelete.value
    const theme = templateDeleteEntry.value?.theme
    return Boolean(
      template && enabledSceneTemplate(template) && (theme?.defaultTheme || theme?.groupCount)
    )
  })
  const replacementTemplates = computed(() => {
    const source = templateToDelete.value
    if (!source || !enabledSceneTemplate(source)) return []
    return (templateDeleteEntry.value?.templates ?? []).filter(
      (template) =>
        template.id !== source.id &&
        !template.enabled &&
        template.commandId === source.commandId &&
        template.scene === source.scene
    )
  })
  const openTemplateDelete = (template: Template) => {
    if (deletingTemplateId.value != null) return
    templateToDelete.value = template
    replacementTemplateId.value = undefined
    templateDeleteVisible.value = true
  }
  const removeTemplate = async () => {
    const template = templateToDelete.value
    const replacement = replacementTemplateId.value
    if (
      !template ||
      deletingTemplateId.value != null ||
      (replacementTemplateRequired.value && replacement == null)
    )
      return
    deletingTemplateId.value = template.id
    try {
      await fetchDeleteBotTemplate(template.id, replacement)
      templateDeleteVisible.value = false
      if (editingTemplate.value?.id === template.id) templateEditorVisible.value = false
      if (previewSelection.value?.templateId === template.id) previewVisible.value = false
      ElMessage.success(replacement == null ? '模板已删除' : '替代模板已启用，原模板已删除')
      await loadingPromise?.catch(() => undefined)
      await load(true)
    } finally {
      deletingTemplateId.value = undefined
    }
  }

  useRouteDataLoader(load)
</script>

<style scoped lang="scss">
  .template-images {
    display: flex;
    flex: 0 0 100%;
    gap: 8px;
    min-width: 0;
    margin-bottom: 8px;
    overflow-x: auto;

    .el-image {
      flex: none;
      width: 72px;
      height: 72px;
      padding: 4px;
      font-size: 12px;
      text-align: center;
      background: var(--el-fill-color-light);
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 8px;
    }
  }

  .template-page {
    min-height: 280px;
    padding: 24px;
  }

  .template-page__header,
  .theme-card__header,
  .theme-card__footer,
  .template-library__row {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
  }

  .template-page__header {
    flex-wrap: wrap;
    margin-bottom: 24px;
  }

  .template-page__actions,
  .template-library__operations {
    display: flex;
    flex-shrink: 0;
    align-items: center;
  }

  .template-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 18px;
    align-items: flex-start;
    justify-content: center;
  }

  .theme-card {
    position: relative;
    display: grid;
    flex: 0 1 420px;
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: 14px;
    min-width: 0;
    height: 420px;
    padding: 20px;
  }

  .theme-card__header {
    align-items: flex-start;
  }

  .theme-card__description {
    display: -webkit-box;
    margin: 4px 0 0;
    overflow: hidden;
    font-size: 14px;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .theme-card__open {
    position: absolute;
    inset: 0;
    z-index: 1;
    cursor: zoom-in;
    background: transparent;
    border: 0;
    border-radius: inherit;

    &:focus-visible {
      outline: 2px solid var(--el-color-primary);
      outline-offset: -2px;
    }
  }

  .theme-card__actions {
    position: relative;
    z-index: 2;
    display: flex;
    flex-shrink: 0;
    gap: 8px;

    .el-button + .el-button {
      margin-left: 0;
    }
  }

  .theme-card__mosaic {
    z-index: 2;
  }

  .theme-card__empty {
    display: grid;
    place-items: center;
    background-color: var(--el-fill-color-lighter);
    border-radius: var(--custom-radius);
  }

  .theme-card__footer {
    flex-wrap: wrap;
  }

  :global(.template-library-dialog),
  :global(.template-preview-dialog) {
    display: flex;
    flex-direction: column;
    max-height: 92dvh;
  }

  :global(.template-library-dialog > .el-dialog__header),
  :global(.template-library-dialog > .el-dialog__footer),
  :global(.template-preview-dialog > .el-dialog__header),
  :global(.template-preview-dialog > .el-dialog__footer) {
    flex-shrink: 0;
  }

  :global(.template-library-dialog__body) {
    display: flex;
    min-height: 0;
    overflow: hidden;
  }

  :global(.template-dialog-fade-enter-active),
  :global(.template-dialog-fade-leave-active) {
    transition: opacity 170ms ease;
  }

  :global(.template-dialog-fade-enter-active .el-dialog),
  :global(.template-dialog-fade-leave-active .el-dialog) {
    transition: transform 170ms cubic-bezier(0.2, 0.7, 0.25, 1);
  }

  :global(.template-dialog-fade-enter-from),
  :global(.template-dialog-fade-leave-to) {
    opacity: 0;
  }

  :global(.template-dialog-fade-enter-from .el-dialog),
  :global(.template-dialog-fade-leave-to .el-dialog) {
    transform: translateY(8px);
  }

  @media (prefers-reduced-motion: reduce) {
    :global(.template-dialog-fade-enter-active),
    :global(.template-dialog-fade-leave-active),
    :global(.template-dialog-fade-enter-active .el-dialog),
    :global(.template-dialog-fade-leave-active .el-dialog) {
      transition-duration: 0ms;
    }
  }

  .theme-details {
    display: grid;
    flex: 1;
    grid-template-rows: minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 24px;
    min-width: 0;
    height: min(72dvh, 720px);
    max-height: 100%;
    padding: 2px;
  }

  .theme-details__thumbnails {
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
    min-height: 0;

    &[aria-busy='true'] {
      background: var(--el-fill-color-lighter);
      border-radius: var(--custom-radius);
    }
  }

  .template-library {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 14px;
    min-width: 0;
    min-height: 0;
    padding: 2px;
  }

  .template-library__scroll {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    align-content: start;
    padding-right: 4px;
    overflow: hidden auto;
    scrollbar-gutter: stable;
    overscroll-behavior-y: contain;
  }

  .template-library__toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;

    .el-input {
      flex: 1 1 220px;
    }
  }

  .template-library__row {
    flex-wrap: wrap;
    padding: 10px 4px;
    border-bottom: 1px solid var(--el-border-color-lighter);
    content-visibility: auto;
    contain-intrinsic-block-size: auto 56px;
  }

  .template-preview__surface {
    flex: 1;
    height: min(76dvh, 880px);
    max-height: 100%;
    overflow: hidden;
    background: var(--el-fill-color-lighter);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--custom-radius);
  }

  .template-preview__frame {
    display: block;
    width: 100%;
    height: 100%;
    background: white;
    border: 0;
  }

  @media (width <= 560px) {
    .template-page,
    .theme-card {
      padding: 14px;
    }
  }

  @media (width <= 790px) {
    .theme-details {
      grid-template-rows: minmax(0, 2fr) minmax(0, 3fr);
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }
  }
</style>
