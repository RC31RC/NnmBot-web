<template>
  <div
    ref="viewport"
    class="template-mosaic"
    :class="{ 'template-mosaic--dragging': dragging }"
    @pointerdown="handlePointerDown"
    @pointermove="drag"
    @pointerup="finishDrag"
    @pointercancel="finishDrag"
    @pointerleave="leaveViewport"
    @lostpointercapture.self="finishDrag"
    @click.capture="preventDragClick"
    @focusin="revealFocused"
  >
    <div ref="track" class="template-mosaic__track" :style="gridStyle">
      <button
        v-for="template in templates"
        :key="template.id"
        v-memo="[template, nearbyPreviews.has(template.id)]"
        :data-template-id="template.id"
        class="template-tile"
        type="button"
        :aria-label="`预览${template.name}`"
        aria-haspopup="dialog"
        @pointerenter="showName($event, template.name)"
        @pointerleave="hideName"
        @click.stop="openPreview(template)"
      >
        <span class="template-tile__preview">
          <iframe
            v-if="nearbyPreviews.has(template.id)"
            :srcdoc="previewHtml(template.htmlContent)"
            sandbox=""
            loading="lazy"
            tabindex="-1"
            aria-hidden="true"
            :title="template.name"
          />
        </span>
        <span class="template-tile__caption">
          <span class="template-tile__name">{{ template.name }}</span>
          <span v-if="!template.enabled" class="template-tile__status">停用</span>
        </span>
      </button>
    </div>
    <ElTooltip
      v-if="tooltip"
      :visible="true"
      :content="tooltip.name"
      :virtual-ref="tooltip.anchor"
      virtual-triggering
      placement="top"
      :enterable="false"
      :popper-style="{ maxWidth: 'min(32rem, calc(100vw - 32px))', overflowWrap: 'anywhere' }"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, onDeactivated, onUnmounted, ref, shallowRef, watch } from 'vue'
  import { useTemplateMosaicPan } from './use-template-mosaic-pan'

  type Template = Api.BotManage.BotTemplate

  const props = defineProps<{
    templates: Template[]
    previewHtml: (html: string) => string
  }>()
  const emit = defineEmits<{ preview: [template: Template] }>()

  const viewport = ref<HTMLElement>()
  const track = ref<HTMLElement>()
  const {
    dragging,
    isPanning,
    startDrag,
    drag,
    finishDrag,
    leaveViewport,
    preventDragClick,
    revealFocused
  } = useTemplateMosaicPan(viewport, track)

  const tooltip = shallowRef<{ name: string; anchor: HTMLElement }>()
  let tooltipTimer: number | undefined
  const hideName = () => {
    window.clearTimeout(tooltipTimer)
    tooltip.value = undefined
  }
  const showName = (event: PointerEvent, name: string) => {
    const anchor = event.currentTarget
    if (event.pointerType !== 'mouse' || event.buttons || !(anchor instanceof HTMLElement)) return
    hideName()
    tooltipTimer = window.setTimeout(() => {
      if (!isPanning() && anchor.matches(':hover')) tooltip.value = { name, anchor }
    }, 220)
  }
  const handlePointerDown = (event: PointerEvent) => {
    hideName()
    startDrag(event)
  }
  const openPreview = (template: Template) => {
    hideName()
    emit('preview', template)
  }
  onDeactivated(hideName)
  onUnmounted(hideName)

  const gridStyle = computed(() => {
    const columns = Math.min(8, Math.max(2, Math.ceil(Math.sqrt(props.templates.length * 1.65))))
    const visibleColumns = columns <= 3 ? columns : Math.min(5, columns - 0.65)
    return {
      '--mosaic-columns': columns,
      '--mosaic-visible-columns': visibleColumns
    }
  })

  const nearbyPreviews = shallowRef(new Set<number>())
  watch(
    [viewport, track, () => props.templates],
    ([view, grid, templates], _previous, onCleanup) => {
      nearbyPreviews.value = new Set()
      if (!view || !grid) return
      if (typeof IntersectionObserver === 'undefined') {
        nearbyPreviews.value = new Set(templates.map(({ id }) => id))
        return
      }
      const nearby = new Set<number>()
      let previewFrame = 0
      const mountPreviews = () => {
        previewFrame = 0
        const mounted = nearbyPreviews.value
        const next = new Set([...mounted].filter((id) => nearby.has(id)))
        let added = 0
        for (const id of nearby) {
          if (next.has(id)) continue
          // 分帧创建可见的 iframe，给弹窗和拖动留出渲染时间。
          if (added === 2) {
            previewFrame = requestAnimationFrame(mountPreviews)
            break
          }
          next.add(id)
          added++
        }
        if (added || next.size !== mounted.size) nearbyPreviews.value = next
      }
      const observer = new IntersectionObserver(
        (entries) => {
          for (const { target, isIntersecting } of entries) {
            const id = Number((target as HTMLElement).dataset.templateId)
            if (isIntersecting) nearby.add(id)
            else nearby.delete(id)
          }
          if (!previewFrame) previewFrame = requestAnimationFrame(mountPreviews)
        },
        { root: view, rootMargin: '72px' }
      )
      Array.from(grid.children).forEach((tile) => observer.observe(tile))
      onCleanup(() => {
        observer.disconnect()
        cancelAnimationFrame(previewFrame)
      })
    },
    { flush: 'post' }
  )
</script>

<style scoped lang="scss">
  .template-mosaic {
    position: relative;
    min-width: 0;
    min-height: 0;
    overflow: clip;
    touch-action: none;
    cursor: grab;
    user-select: none;
    background: var(--el-fill-color-lighter);
    border-radius: var(--custom-radius);
    container-type: inline-size;
  }

  .template-mosaic--dragging {
    cursor: grabbing;
  }

  .template-mosaic__track {
    position: relative;
    display: grid;
    grid-template-columns: repeat(
      var(--mosaic-columns),
      max(70px, calc((100cqw - 24px) / var(--mosaic-visible-columns)))
    );
    grid-auto-rows: clamp(74px, 17cqw, 108px);
    grid-auto-flow: row dense;
    gap: 8px;
    width: max-content;
    padding: 8px;
    will-change: transform;
  }

  .template-tile {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 0;
    overflow: hidden;
    color: inherit;
    text-align: left;
    cursor: inherit;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: calc(var(--custom-radius) + 4px);

    &:nth-child(9n + 1) {
      grid-row: span 2;
      grid-column: span 2;
    }

    &:nth-child(9n + 3),
    &:nth-child(9n + 7) {
      grid-column: span 2;
    }

    &:nth-child(9n + 5) {
      grid-row: span 2;
    }

    &:hover,
    &:focus-visible {
      border-color: var(--el-color-primary);
    }

    &:focus-visible {
      outline: 2px solid var(--el-color-primary);
      outline-offset: -2px;
    }
  }

  .template-mosaic__track:has(.template-tile:only-child) {
    width: 100%;
  }

  .template-tile:only-child {
    grid-column: 1 / -1;
  }

  .template-tile__preview {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--el-fill-color-light);

    iframe {
      position: absolute;
      inset: 0 auto auto 0;
      width: 400%;
      height: 400%;
      pointer-events: none;
      background: white;
      border: 0;
      transform: scale(0.25);
      transform-origin: top left;
    }
  }

  .template-tile__caption {
    display: flex;
    gap: 4px;
    align-items: center;
    justify-content: space-between;
    padding: 5px 7px;
    font-size: 11px;
  }

  .template-tile__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .template-tile__status {
    flex-shrink: 0;
    color: var(--el-text-color-secondary);
  }
</style>
