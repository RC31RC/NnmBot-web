<template>
  <section class="charts">
    <article class="art-card">
      <header>
        <h3>资源趋势</h3>
        <ElRadioGroup v-model="resource" size="small" aria-label="选择趋势指标">
          <ElRadioButton value="runtime">CPU 与内存</ElRadioButton>
          <ElRadioButton value="capacity">连接与队列</ElRadioButton>
        </ElRadioGroup>
      </header>
      <p>
        {{
          resource === 'capacity'
            ? '数据库连接与命令队列占用率'
            : (single ? '当前实例' : '实例最高') + '进程 CPU 与堆内存使用率'
        }}
        · 最近 {{ samples.length }} 个采样点
      </p>
      <ArtLineChart
        v-if="series.length"
        :data="series"
        :x-axis-data="samples.map((point) => point.time)"
        :colors="series.map((entry) => entry.color)"
        :show-axis-line="false"
        :smooth="false"
        :symbol="samples.length < 12 ? 'circle' : 'none'"
        :symbol-size="7"
        :y-axis-max="100"
        live
        show-legend
        show-area-color
        height="225px"
      />
      <ElEmpty v-else :image-size="86" description="暂无资源读数" />
    </article>

    <article class="art-card">
      <header><h3>消息投递</h3><span>启动以来</span></header>
      <p>成功率按已返回结果的投递次数计算</p>
      <div v-if="delivery.total" class="delivery">
        <ArtRingChart
          :data="delivery.data"
          :colors="[setting.systemThemeColor, '#f17575']"
          :radius="['70%', '86%']"
          :border-radius="4"
          height="204px"
          :center-text="delivery.rate"
        />
        <div>
          <div v-for="(entry, i) in delivery.data" :key="entry.name" class="legend">
            <span
              ><i :style="{ background: i ? '#f17575' : setting.systemThemeColor }" />{{
                entry.name
              }}</span
            >
            <ArtCountTo :target="entry.value" :duration="350" class="text-xl font-semibold" />
          </div>
        </div>
      </div>
      <ElEmpty v-else :image-size="86" description="暂无投递记录" />
    </article>

    <article class="art-card">
      <header>
        <h3>耗时最高的阶段</h3>
        <ElRadioGroup v-model="metric" size="small" aria-label="耗时统计方式">
          <ElRadioButton value="mean">均值</ElRadioButton>
          <ElRadioButton value="p95">P95</ElRadioButton>
        </ElRadioGroup>
      </header>
      <p
        >{{
          metric === 'mean'
            ? '启动以来按样本次数加权'
            : single
              ? '近 5 分钟'
              : '近 5 分钟各实例 P95 的最大值'
        }}
        · 毫秒</p
      >
      <ArtHBarChart
        v-if="slowest.length"
        :show-axis-line="false"
        :data="slowest.map((row) => row.value)"
        :x-axis-data="slowest.map((row) => row.name)"
        bar-width="48%"
        height="216px"
      />
      <ElEmpty v-else :image-size="86" description="暂无耗时样本" />
    </article>

    <article class="art-card">
      <header><h3>复用与加载</h3><span>启动以来 · 次</span></header>
      <p>上方为复用，下方为加载。市场查询只合并在途请求。</p>
      <ArtDualBarCompareChart
        v-if="activity.length"
        :x-axis-data="activity.map((row) => row.name)"
        :positive-data="activity.map((row) => row.hits)"
        :negative-data="activity.map((row) => row.loads)"
        :y-axis-max="limit('hits')"
        :y-axis-min="-limit('loads')"
        :colors="[setting.systemThemeColor, '#eea64d']"
        absolute-values
        positive-name="复用"
        negative-name="加载"
        show-legend
        show-split-line
        height="216px"
      />
      <ElEmpty v-else :image-size="86" description="暂无复用或加载记录" />
    </article>
  </section>
</template>

<script setup lang="ts">
  import type { PerformanceSnapshot } from '@/api/performance'
  import { useSettingStore } from '@/store/modules/setting'
  import type { LineDataItem } from '@/types/component/chart'

  const props = defineProps<{
    nodes: PerformanceSnapshot[]
    sampledAt: string
    single: boolean
    labels: Record<string, string>
    caches: { name: string; hits: number; loads: number; total: number }[]
  }>()
  const setting = useSettingStore()
  const metric = ref<'mean' | 'p95'>('mean')
  const resource = ref<'runtime' | 'capacity'>('runtime')
  const samples = shallowRef<
    {
      time: string
      cpu?: number
      heap?: number
      connections?: number
      queue?: number
    }[]
  >([])
  const percentage = (fraction: number) => Math.round(fraction * 10000) / 100

  // 只保留轻量读数。同一快照不重复计点，切换范围时由组件 key 清空趋势。
  watch(
    () => props.sampledAt,
    (stamp, previous) => {
      const resources = props.nodes.map((node) => node.resources)
      const cpu = resources.map((row) => row['process.cpu.usage']).filter(Number.isFinite)
      // 按容量加权汇总。任一实例缺读数时断开这一采样点，不为缺失节点补零。
      const utilization = (used: string, capacity: string) => {
        if (!resources.every((row) => Number.isFinite(row[used]) && row[capacity] > 0)) return
        const sum = (key: string) => resources.reduce((total, row) => total + row[key], 0)
        return percentage(sum(used) / sum(capacity))
      }
      const point = {
        time: new Date(stamp).toLocaleTimeString('zh-CN', {
          hour12: false,
          timeZone: 'Asia/Shanghai'
        }),
        cpu: cpu.length ? percentage(Math.max(...cpu)) : undefined,
        heap: utilization('heap.used', 'heap.max'),
        connections: utilization('hikaricp.connections.active', 'hikaricp.connections.max'),
        queue: utilization('nnm.command.ingress.queued', 'ingress.capacity')
      }
      const gap = Date.parse(stamp) - Date.parse(previous ?? '')
      samples.value = gap < 0 || gap > 60000 ? [point] : [...samples.value.slice(-59), point]
    },
    { immediate: true }
  )

  const series = computed(() => {
    const result: Array<LineDataItem & { color: string }> = []
    const fields =
      resource.value === 'runtime'
        ? ([
            ['cpu', '进程 CPU', setting.systemThemeColor],
            ['heap', '堆内存', '#15b79e']
          ] as const)
        : ([
            ['connections', '数据库连接', '#946fee'],
            ['queue', '命令排队', '#eb9631']
          ] as const)
    for (const [key, title, color] of fields) {
      const values = samples.value.map((point) => point[key])
      if (values.some((value) => value != null)) {
        result.push({
          name: title + ' (%)',
          color,
          data: values.map((value) => value ?? Number.NaN)
        })
      }
    }
    return result
  })

  const delivery = computed(() => {
    const sum = (key: string) =>
      props.nodes.reduce((n, node) => n + Number(node.events[key] ?? 0), 0)
    const sent = sum('delivery.success')
    const failed = sum('delivery.failure')
    const total = sent + failed
    return {
      total,
      rate: total ? ((sent / total) * 100).toFixed(1) + '%' : '—',
      data: [
        { name: '投递成功', value: sent },
        { name: '投递失败', value: failed }
      ]
    }
  })

  const slowest = computed(() => {
    const stages = new Map<string, { count: number; sum: number; peak?: number }>()
    for (const node of props.nodes) {
      for (const stage of node.stages) {
        if (!stage.count) continue
        const row = stages.get(stage.stage) ?? { count: 0, sum: 0 }
        row.count += Number(stage.count)
        row.sum += stage.count * stage.mean
        if (stage.p95 != null) row.peak = Math.max(row.peak ?? 0, stage.p95)
        stages.set(stage.stage, row)
      }
    }
    return Array.from(stages)
      .flatMap(([stage, row]) => {
        const value = metric.value === 'mean' ? row.sum / row.count : row.peak
        return value == null
          ? []
          : [{ name: props.labels[stage] ?? stage, value: Number(value.toFixed(2)) }]
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 5)
      .reverse() // 水平分类轴从下向上排列，让耗时最长的阶段位于顶部。
  })
  const activity = computed(() => props.caches.filter((row) => row.total))
  const limit = (field: 'hits' | 'loads') => {
    const peak = Math.max(...activity.value.map((row) => row[field]))
    const step = Math.pow(10, Math.floor(Math.log10(Math.max(1, peak))))
    return Math.max(1, Math.ceil(peak / step) * step)
  }
</script>

<style scoped lang="scss">
  .charts {
    display: grid;
    grid-template-columns: minmax(0, 1.45fr) minmax(370px, 1fr);
    gap: 16px;

    article {
      min-width: 0;
      padding: 20px;
    }

    header {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
      min-height: 26px;
    }

    h3 {
      font-size: 17px;
      font-weight: 600;
    }

    p,
    header span,
    .legend > span:first-child {
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }

    p {
      margin: 5px 0 8px;
      line-height: 1.6;
    }

    .delivery {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(96px, 34%);
      align-items: center;
      min-height: 225px;
    }

    .legend {
      display: grid;
      gap: 3px;
      padding: 10px 12px;
      margin: 8px 0;
      overflow-wrap: anywhere;
      background: var(--el-fill-color-lighter);
      border-radius: 10px;
    }

    i {
      display: inline-block;
      width: 8px;
      height: 8px;
      margin-right: 7px;
      border-radius: 50%;
    }

    @media (width <= 1190px) {
      grid-template-columns: minmax(0, 1fr);
    }

    @media (width <= 620px) {
      article {
        padding: 14px;
      }
    }
  }
</style>
