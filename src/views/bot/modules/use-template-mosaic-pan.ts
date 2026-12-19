import { useResizeObserver } from '@vueuse/core'
import { onDeactivated, onUnmounted, ref, type Ref } from 'vue'

type Point = { x: number; y: number }
type Sample = Point & { time: number }

const dragThreshold = 5
const stretch = 84
const velocityWindow = 95
const momentumTime = 125
const stoppedSpeed = 0.08

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max)
const speed = ({ x, y }: Point) => Math.hypot(x, y)

const resist = (value: number, max: number) => {
  const edge = clamp(value, max)
  const excess = value - edge
  return edge + (excess * stretch) / (stretch + Math.abs(excess))
}

const unresist = (value: number, max: number) => {
  const edge = clamp(value, max)
  const excess = value - edge
  return edge + (excess * stretch) / Math.max(1, stretch - Math.abs(excess))
}

/** 平移量使用视窗内的像素坐标，动画帧直接更新合成层。 */
export function useTemplateMosaicPan(
  viewport: Ref<HTMLElement | undefined>,
  track: Ref<HTMLElement | undefined>
) {
  const dragging = ref(false)
  let offset: Point = { x: 0, y: 0 }
  let bounds: Point = { x: 0, y: 0 }
  let anchors: Point[] = [{ x: 0, y: 0 }]
  let gesture: { pointerId: number; start: Sample; origin: Point; samples: Sample[] } | undefined
  let frame = 0
  let suppressClick = false

  const limit = ({ x, y }: Point) => ({ x: clamp(x, bounds.x), y: clamp(y, bounds.y) })

  const paint = () => {
    if (track.value) {
      track.value.style.transform = `translate3d(${-offset.x}px, ${-offset.y}px, 0)`
    }
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }

  const measure = () => {
    const view = viewport.value
    const grid = track.value
    if (!view?.clientWidth || !view.clientHeight || !grid) return
    const nextBounds = {
      x: Math.max(0, grid.offsetWidth - view.clientWidth),
      y: Math.max(0, grid.offsetHeight - view.clientHeight)
    }
    const resized = bounds.x !== nextBounds.x || bounds.y !== nextBounds.y
    bounds = nextBounds
    const first = grid.firstElementChild as HTMLElement | null
    anchors = first
      ? Array.from(grid.children, (child) => {
          const tile = child as HTMLElement
          return limit({
            x: tile.offsetLeft - first.offsetLeft,
            y: tile.offsetTop - first.offsetTop
          })
        })
      : [{ x: 0, y: 0 }]
    if (resized && !gesture) {
      stop()
      offset = limit(offset)
      paint()
    }
  }
  useResizeObserver([viewport, track], measure)

  const nearestAnchor = (point: Point) => {
    const target = limit(point)
    let nearest = anchors[0]
    let distance = Infinity
    for (const anchor of anchors) {
      const nextDistance = (anchor.x - target.x) ** 2 + (anchor.y - target.y) ** 2
      if (nextDistance < distance) {
        nearest = anchor
        distance = nextDistance
      }
    }
    return nearest
  }

  const animate = (initialVelocity: Point) => {
    const velocity = { ...initialVelocity }
    const project = () => ({
      x: offset.x + velocity.x * momentumTime,
      y: offset.y + velocity.y * momentumTime
    })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      offset = nearestAnchor(offset)
      paint()
      return
    }

    let target: Point | undefined
    let lastTime = performance.now()
    const tick = (time: number) => {
      // 标签页暂停后限制步长，防止恢复时弹簧计算跨越边界。
      const step = Math.min(Math.max(0, time - lastTime), 24)
      lastTime = time
      if (!target) {
        const edge = limit(offset)
        if (edge.x !== offset.x || edge.y !== offset.y || speed(velocity) < stoppedSpeed) {
          target = nearestAnchor(project())
        }
      }
      if (target) {
        // 同一个阻尼弹簧收回越界的位移并吸附到实际卡片的网格位置。
        const damping = Math.exp(-step / 39)
        velocity.x = (velocity.x + (target.x - offset.x) * step * 0.00025) * damping
        velocity.y = (velocity.y + (target.y - offset.y) * step * 0.00025) * damping
        offset = { x: offset.x + velocity.x * step, y: offset.y + velocity.y * step }
        if (
          speed(velocity) < 0.025 &&
          speed({ x: target.x - offset.x, y: target.y - offset.y }) < 0.6
        ) {
          offset = target
          frame = 0
          paint()
          return
        }
      } else {
        const decay = Math.exp(-step / momentumTime)
        const travel = momentumTime * (1 - decay)
        offset = { x: offset.x + velocity.x * travel, y: offset.y + velocity.y * travel }
        velocity.x *= decay
        velocity.y *= decay
      }
      paint()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  const sample = (event: PointerEvent): Sample => ({
    x: event.clientX,
    y: event.clientY,
    time: event.timeStamp
  })

  const startDrag = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || gesture) return
    stop()
    suppressClick = false
    const start = sample(event)
    gesture = {
      pointerId: event.pointerId,
      start,
      origin: { x: unresist(offset.x, bounds.x), y: unresist(offset.y, bounds.y) },
      samples: [start]
    }
  }

  const drag = (event: PointerEvent) => {
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const current = sample(event)
    const dx = gesture.start.x - current.x
    const dy = gesture.start.y - current.y
    if (!dragging.value) {
      if (Math.hypot(dx, dy) < dragThreshold) return
      viewport.value?.setPointerCapture(event.pointerId)
      dragging.value = true
      suppressClick = true
    }
    offset = {
      x: resist(gesture.origin.x + dx, bounds.x),
      y: resist(gesture.origin.y + dy, bounds.y)
    }
    gesture.samples.push(current)
    while (gesture.samples.length > 1 && current.time - gesture.samples[0].time > velocityWindow) {
      gesture.samples.shift()
    }
    paint()
  }

  const finishDrag = (event: PointerEvent) => {
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const { samples } = gesture
    gesture = undefined
    const moved = dragging.value
    dragging.value = false
    const latest = samples[samples.length - 1]
    const elapsed = latest.time - samples[0].time
    const velocity = { x: 0, y: 0 }
    if (
      moved &&
      event.type === 'pointerup' &&
      elapsed > 0 &&
      event.timeStamp - latest.time < velocityWindow
    ) {
      velocity.x = (samples[0].x - latest.x) / elapsed
      velocity.y = (samples[0].y - latest.y) / elapsed
      const edge = limit(offset)
      if (edge.x !== offset.x) velocity.x *= 0.3
      if (edge.y !== offset.y) velocity.y *= 0.3
      const scale = Math.min(1, 2.7 / (speed(velocity) || 1))
      velocity.x *= scale
      velocity.y *= scale
    }
    animate(velocity)
  }

  const leaveViewport = (event: PointerEvent) => {
    if (!dragging.value) finishDrag(event)
  }

  const preventDragClick = (event: MouseEvent) => {
    if (!suppressClick || event.detail === 0) return
    suppressClick = false
    event.preventDefault()
    event.stopPropagation()
  }

  const revealFocused = (event: FocusEvent) => {
    if (gesture || !(event.target instanceof HTMLElement)) return
    const view = viewport.value
    if (!view || !track.value?.contains(event.target)) return
    const tile = event.target
    const next = (start: number, size: number, current: number, visible: number) =>
      start < current ? start : Math.max(current, start + size - visible)
    stop()
    offset = limit({
      x: next(tile.offsetLeft, tile.offsetWidth, offset.x, view.clientWidth),
      y: next(tile.offsetTop, tile.offsetHeight, offset.y, view.clientHeight)
    })
    paint()
  }

  onDeactivated(() => {
    stop()
    gesture = undefined
    dragging.value = false
    offset = nearestAnchor(offset)
    paint()
  })
  onUnmounted(stop)

  return {
    dragging,
    isPanning: () => Boolean(gesture || frame),
    startDrag,
    drag,
    finishDrag,
    leaveViewport,
    preventDragClick,
    revealFocused
  }
}
