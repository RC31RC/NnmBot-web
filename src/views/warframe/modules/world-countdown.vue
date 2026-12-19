<template>
  <span class="world-countdown" :class="{ 'world-countdown--ended': remaining <= 0 }">
    {{ label }}
  </span>
</template>

<script setup lang="ts">
  import { computed, inject } from 'vue'
  import { worldClockKey } from './use-world-clock'

  defineOptions({ name: 'WorldCountdown' })
  const props = defineProps<{ expiry?: string }>()
  const clock = inject(worldClockKey, undefined)
  const SECOND_MS = 1000
  const SECONDS_PER_MINUTE = 60
  const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE
  const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR
  const deadline = computed(() => (props.expiry ? Date.parse(props.expiry) : NaN))
  const remaining = computed(() => deadline.value - (clock?.value ?? Date.now()))
  const label = computed(() => {
    if (!Number.isFinite(remaining.value)) return '未知'
    if (remaining.value <= 0) return '已结束，等待上游更新'
    const seconds = Math.ceil(remaining.value / SECOND_MS)
    const days = Math.floor(seconds / SECONDS_PER_DAY)
    const hours = Math.floor((seconds % SECONDS_PER_DAY) / SECONDS_PER_HOUR)
    const minutes = Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE)
    const secs = seconds % SECONDS_PER_MINUTE
    const padded = (number: number) => String(number).padStart(2, '0')
    return days
      ? `${days} 天 ${padded(hours)}:${padded(minutes)}:${padded(secs)}`
      : `${padded(hours)}:${padded(minutes)}:${padded(secs)}`
  })
</script>

<style scoped>
  .world-countdown {
    font-variant-numeric: tabular-nums;
    color: var(--el-color-primary);
  }

  .world-countdown--ended {
    color: var(--el-color-info);
  }
</style>
