<template>
  <main class="performance">
    <header class="toolbar">
      <div>
        <h2>性能监控</h2>
        <p v-if="sample">{{ sample.instance }} · 已运行 {{ uptime }} · {{ stamp }} 采样</p>
        <p v-else-if="cluster"
          >响应节点 {{ cluster.respondingInstance }} · {{ time(cluster.sampledAt) }} 查询</p
        >
      </div>
      <div class="actions">
        <ElSwitch v-model="auto" active-text="每 5 秒刷新" />
        <ElButton :loading="loading" @click="refresh">立即刷新</ElButton>
      </div>
    </header>
    <nav v-if="cluster" class="scope">
      <ElButton :type="selected ? 'default' : 'primary'" @click="selected = undefined">
        集群总览 · {{ nodes.length }}
      </ElButton>
      <ElSelect
        v-model="selected"
        filterable
        clearable
        placeholder="选择实例查看详情"
        aria-label="选择实例"
      >
        <ElOption
          v-for="node in nodes"
          :key="node.instance"
          :label="node.instance"
          :value="node.instance"
        />
        <ElOption
          v-if="selected && !sample"
          :label="selected + '（暂无快照）'"
          :value="selected"
          disabled
        />
      </ElSelect>
      <span v-if="!selected">按实例名称切换，数据来自同一批快照</span>
    </nav>
    <ElAlert
      v-if="cluster && !cluster.shared"
      type="warning"
      show-icon
      :closable="false"
      title="共享监控数据不完整，仅统计已获取的节点，不能据此判断其他节点离线。"
    />
    <ElAlert
      v-if="failed"
      type="warning"
      show-icon
      :closable="false"
      :title="cluster ? '刷新失败，以下为上次成功采样的数据' : '无法获取指标，请检查连接和查看权限'"
    />
    <ElSkeleton v-if="!cluster && loading" :rows="10" animated />
    <ElEmpty
      v-if="cluster && selected && !sample"
      :description="selected + ' 暂无有效快照，请稍后刷新或返回总览'"
    >
      <ElButton @click="selected = undefined">返回集群总览</ElButton>
    </ElEmpty>
    <template v-if="cluster && (!selected || sample)">
      <section class="kpis">
        <article
          v-for="(tile, i) in sample ? tiles : overview"
          :key="tile.name"
          class="art-card panel tile"
          :style="{ '--metric-color': accents[i].color }"
        >
          <div class="tile-body">
            <div class="tile-label">
              <span class="metric-icon"
                ><ElIcon><component :is="accents[i].icon" /></ElIcon
              ></span>
              {{ tile.name }}
            </div>
            <strong>{{ tile.value }}</strong>
          </div>
          <ElProgress
            v-if="tile.ratio != null"
            type="circle"
            :width="62"
            :percentage="tile.ratio"
            :stroke-width="6"
            :color="tile.ratio >= 90 ? 'var(--el-color-danger)' : accents[i].color"
            :aria-label="tile.name + '使用率'"
          />
          <p>{{ tile.note }}</p>
        </article>
      </section>
      <PerformanceCharts
        v-if="nodes.length"
        :key="selected || 'overview'"
        :nodes="scopeNodes"
        :sampled-at="sample?.sampledAt ?? cluster.sampledAt"
        :labels="labels"
        :caches="caches"
        :single="!!sample"
      />
      <ElEmpty v-else description="当前没有可用的实例快照" />
    </template>
    <template v-if="cluster && !selected">
      <article class="art-card panel">
        <h3
          >实例对比 <small>查询时间 {{ time(cluster.sampledAt) }}</small></h3
        >
        <p>只统计有效快照。各节点独立采样，P95 为该节点近 5 分钟的命令执行耗时。</p>
        <ElTable :data="comparison" row-key="instance" class="comparison" @row-click="selectNode">
          <ElTableColumn label="实例" min-width="162" fixed>
            <template #default="{ row }">
              <ElButton link type="primary" class="node-name" @click.stop="selectNode(row)">{{
                row.instance
              }}</ElButton>
            </template>
          </ElTableColumn>
          <ElTableColumn label="CPU" width="82" align="right" prop="cpu" sortable>
            <template #default="{ row }">{{
              row.cpu == null ? '—' : percent(row.cpu) + '%'
            }}</template>
          </ElTableColumn>
          <ElTableColumn label="堆内存" width="97" align="right" prop="heap" sortable>
            <template #default="{ row }">{{
              row.heap == null ? '—' : percent(row.heap) + '%'
            }}</template>
          </ElTableColumn>
          <ElTableColumn label="连接 / 上限" prop="connections" width="112" align="right" />
          <ElTableColumn label="排队" prop="queued" width="87" sortable align="right" />
          <ElTableColumn label="运行中" prop="running" width="96" sortable align="right" />
          <ElTableColumn label="P95 (ms)" width="112" align="right" prop="p95" sortable>
            <template #default="{ row }">{{ ms(row.p95) }}</template>
          </ElTableColumn>
          <ElTableColumn label="RDT 准入" width="120" align="center">
            <template #default="{ row }">
              <ElTag
                :type="row.paused == null ? 'info' : row.paused ? 'warning' : 'success'"
                size="small"
              >
                {{ row.paused == null ? '暂无读数' : row.paused ? '暂停接收' : '允许接收' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="采样时间" width="108" align="right" prop="stamp" />
        </ElTable>
      </article>
      <section class="pair">
        <article class="art-card panel">
          <h3>命令与投递 <small>各实例自启动以来累计</small></h3>
          <ElTable
            :data="comparison"
            size="small"
            row-key="instance"
            class="comparison"
            @row-click="selectNode"
          >
            <ElTableColumn prop="instance" label="实例" min-width="120" />
            <ElTableColumn prop="accepted" label="受理" align="right" min-width="72" />
            <ElTableColumn prop="failed" label="执行失败" align="right" min-width="82" />
            <ElTableColumn prop="success" label="投递成功" align="right" min-width="82" />
            <ElTableColumn prop="deliveryFailed" label="投递失败" align="right" min-width="82" />
          </ElTable>
        </article>
        <article class="art-card panel">
          <h3
            >集群负载 <small>{{ nodes.length }} 个实例</small></h3
          >
          <dl>
            <dt>命令运行中</dt><dd>{{ total('nnm.command.ingress.running') ?? '—' }}</dd>
            <dt>浏览器使用中 / 上限</dt
            ><dd>{{ totals('nnm.render.active', 'nnm.render.workers') }}</dd>
            <dt>RDT 消费中 / 缓冲消息</dt
            ><dd>{{ totals('rdt.queue.handlers.active', 'rdt.queue.buffer.size') }}</dd>
            <dt>等待读取 / 可用许可</dt
            ><dd>{{ totals('rdt.queue.read.waiting', 'rdt.queue.read.available') }}</dd>
            <dt>RDT 暂停接收 / 有读数</dt
            ><dd
              >{{ nodes.filter((n) => n.paused).length }} /
              {{ nodes.filter((n) => n.paused != null).length }}</dd
            >
          </dl>
        </article>
      </section>
    </template>
    <template v-if="sample">
      <section class="pair">
        <article class="art-card panel">
          <h3>命令链路 <small>毫秒</small></h3>
          <p>次数与均值从启动累计，分位值取近 5 分钟。各阶段可重叠。</p>
          <ElTable :data="sample.stages" size="small" empty-text="尚无命令样本" max-height="425">
            <ElTableColumn label="阶段" min-width="126">
              <template #default="{ row }">{{ labels[row.stage] || row.stage }}</template>
            </ElTableColumn>
            <ElTableColumn prop="count" label="次数" align="right" min-width="68" />
            <ElTableColumn
              v-for="column in timings"
              :key="column.key"
              :label="column.label"
              min-width="74"
              align="right"
            >
              <template #default="{ row }"
                ><span :class="{ accent: column.key === 'p95' }">{{
                  ms(row[column.key])
                }}</span></template
              >
            </ElTableColumn>
          </ElTable>
        </article>
        <article class="art-card panel">
          <h3>消息与投递 <small>累计</small></h3>
          <dl>
            <template v-for="line in messageLines" :key="line[0]">
              <dt>{{ line[0] }}</dt
              ><dd>{{ line[1] }}</dd>
            </template>
          </dl>
          <h3 class="divider"
            >RDT 调度
            <ElTag
              size="small"
              :type="sample.paused == null ? 'info' : sample.paused ? 'warning' : 'success'"
            >
              {{ sample.paused == null ? '暂无读数' : sample.paused ? '暂停接收' : '允许接收' }}
            </ElTag>
          </h3>
          <p v-if="sample.reasons?.length">{{ sample.reasons.join(' · ') }}</p>
          <dl>
            <dt>消费中 / 缓冲消息</dt
            ><dd>{{ pair('rdt.queue.handlers.active', 'rdt.queue.buffer.size') }}</dd>
            <dt>等待读取 / 可用许可</dt
            ><dd>{{ pair('rdt.queue.read.waiting', 'rdt.queue.read.available') }}</dd>
            <dt>可用消费槽位</dt><dd>{{ read('rdt.queue.handler.available') }}</dd>
            <dt>调度任务预留</dt><dd>{{ read('rdt.schedule.reservation') }}</dd>
            <dt>调度租约剩余</dt><dd>{{ read('rdt.schedule.lease.remaining.ms') }} ms</dd>
          </dl>
        </article>
      </section>
      <section class="pair">
        <article class="art-card panel">
          <h3>本地缓存与请求合并</h3>
          <p
            >成图权重 {{ memory('nnm.image.weight') }} / {{ memory('nnm.image.budget') }} · 合并成图
            {{ count('image.join') }} 次</p
          >
          <ElTable :data="caches" size="small">
            <ElTableColumn label="对象" prop="name" min-width="120" />
            <ElTableColumn label="复用" prop="hits" align="right" min-width="65" />
            <ElTableColumn label="加载" prop="loads" align="right" min-width="65" />
            <ElTableColumn label="复用比例" min-width="137" align="right">
              <template #default="{ row }">
                <div v-if="row.total" class="rate"
                  ><ElProgress :percentage="row.rate" :show-text="false" />{{ row.rate }}%</div
                >
                <span v-else>—</span>
              </template>
            </ElTableColumn>
          </ElTable>
          <p>市场只合并在途请求。QQ 素材按账号及会话隔离。</p>
        </article>
        <article class="art-card panel">
          <h3>执行器</h3>
          <dl>
            <dt>已预留 / 消息预算</dt
            ><dd
              >{{ memory('nnm.command.ingress.pending.bytes') }} / {{ memory('ingress.bytes') }}</dd
            >
            <dt>通用虚拟线程并发上限</dt><dd>{{ read('application.capacity') }}</dd>
            <dt>浏览器使用中 / 上限</dt
            ><dd>{{ pair('nnm.render.active', 'nnm.render.workers') }}</dd>
          </dl>
          <ElTable :data="sample.pools" size="small" empty-text="暂无执行器读数">
            <ElTableColumn label="线程池" min-width="140">
              <template #default="{ row }">
                <ElTooltip :content="row.name" :disabled="!labels[row.name]" placement="top">
                  <span>{{ labels[row.name] || row.name }}</span>
                </ElTooltip>
              </template>
            </ElTableColumn>
            <ElTableColumn label="活跃 / 上限" min-width="94" align="right">
              <template #default="{ row }">{{ row.active }} / {{ row.workers }}</template>
            </ElTableColumn>
            <ElTableColumn label="排队 / 容量" min-width="94" align="right">
              <template #default="{ row }">{{ row.queued }} / {{ row.capacity }}</template>
            </ElTableColumn>
          </ElTable>
        </article>
      </section>
      <article class="art-card panel">
        <h3>外部 HTTP 请求 <small>公共客户端累计</small></h3>
        <p
          >失败包含限流。赏金补充超时 {{ count('bounty.timeout') }} 次，入侵补充超时
          {{ count('invasion.timeout') }} 次。</p
        >
        <ElTable :data="sample.hosts" size="small" empty-text="尚无外部请求样本">
          <ElTableColumn prop="host" label="主机" min-width="210" />
          <ElTableColumn prop="count" label="请求数" align="right" min-width="75" />
          <ElTableColumn prop="failed" label="失败" align="right" min-width="65" />
          <ElTableColumn prop="throttled" label="限流 429" align="right" min-width="88" />
          <ElTableColumn label="均值 (ms)" align="right" min-width="100">
            <template #default="{ row }">{{ ms(row.mean) }}</template>
          </ElTableColumn>
        </ElTable>
      </article>
    </template>
  </main>
</template>

<script setup lang="ts">
  import {
    computed,
    onActivated,
    onBeforeUnmount,
    onDeactivated,
    onMounted,
    ref,
    shallowRef,
    watch
  } from 'vue'
  import { Cpu, Histogram, Coin, Tickets } from '@element-plus/icons-vue'
  import { fetchPerformance, type PerformanceCluster } from '@/api/performance'
  import PerformanceCharts from './modules/performance-charts.vue'
  defineOptions({ name: 'SystemPerformance' })
  const accents = [
    { icon: Cpu, color: 'var(--el-color-primary)' },
    { icon: Histogram, color: '#11b59b' },
    { icon: Coin, color: '#946fee' },
    { icon: Tickets, color: '#eb9631' }
  ]
  const cluster = shallowRef<PerformanceCluster>()
  const selected = ref<string>()
  const nodes = computed(() => cluster.value?.instances ?? [])
  const sample = computed(() => nodes.value.find((node) => node.instance === selected.value))
  const scopeNodes = computed(() => (sample.value ? [sample.value] : nodes.value))
  const time = (stamp: string) =>
    new Date(stamp).toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })
  function selectNode(row: { instance: string }) {
    selected.value = row.instance
  }
  const loading = ref(false)
  const auto = ref(true)
  const failed = ref(false)
  let active = false
  let timer: ReturnType<typeof setTimeout> | undefined
  function schedule() {
    clearTimeout(timer)
    if (active && auto.value && !document.hidden) timer = setTimeout(refresh, 5000)
  }
  async function refresh() {
    if (!active || document.hidden || loading.value) return
    loading.value = true
    try {
      cluster.value = await fetchPerformance()
      failed.value = false
    } catch {
      failed.value = true
    } finally {
      loading.value = false
      schedule()
    }
  }
  function visible() {
    if (!document.hidden && auto.value) void refresh()
    else clearTimeout(timer)
  }
  function start() {
    if (active) return
    active = true
    document.addEventListener('visibilitychange', visible)
    void refresh()
  }
  function stop() {
    active = false
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', visible)
  }
  onMounted(start)
  onActivated(start)
  onDeactivated(stop)
  onBeforeUnmount(stop)
  watch(auto, schedule)

  const timings = [
    { key: 'mean', label: '均值' },
    ...['p50', 'p95', 'p99'].map((key) => ({ key, label: key.toUpperCase() }))
  ]
  const labels: Record<string, string> = {
    command: '命令执行',
    business: '业务处理',
    template: '模板查询',
    templateLoad: '模板加载',
    image: '命令成图',
    projection: '世界状态解析',
    browser: '浏览器初始化',
    assets: '素材加载',
    screenshot: '截图及适配',
    cleanup: '出站清理',
    ingressWait: '命令排队',
    renderWait: '渲染排队',
    workerWait: '等待浏览器',
    'prepare.ONEBOT': 'OneBot 准备',
    'send.ONEBOT': 'OneBot 发送',
    'prepare.QQ_OFFICIAL': 'QQ 准备',
    'send.QQ_OFFICIAL': 'QQ 发送',
    qqMediaPartExecutor: 'QQ 媒体分片上传',
    qqMediaLoad: 'QQ 素材上传',
    qqMediaReuse: 'QQ 素材复用耗时',
    qqMediaInspect: 'QQ 文件摘要',
    qqUploadThrottle: 'QQ 上传限流等待',
    qqMessageCreate: 'QQ 创建消息',
    qqMarkdownUpload: 'QQ Markdown 上传',
    watchEventExecutor: '订阅检查',
    bounty: '集团赏金补充',
    camps: '地球营地赏金补充',
    fornax: '熔城赏金补充',
    invasion: '入侵补充',
    cpuTaskExecutor: '图片计算',
    shiroTaskExecutor: 'OneBot 入站',
    adminTaskExecutor: '管理任务',
    ocrWorkerExecutor: '文字识别',
    jmDownloadExecutor: '漫画下载'
  }
  const r = (key: string) => sample.value?.resources[key]
  const read = (key: string) => r(key) ?? '—'
  const count = (key: string) =>
    scopeNodes.value.reduce((sum, node) => sum + Number(node.events[key] ?? 0), 0)
  const pair = (key: string, max: string) => read(key) + ' / ' + read(max)
  const memory = (key: string) =>
    r(key) == null ? '—' : (Number(r(key)) / 1048576).toFixed(2) + ' MiB'
  const percent = (value: number, total = 1) =>
    total > 0 && Number.isFinite(value) ? Math.min(100, Math.round((value / total) * 100)) : 0
  const ms = (value?: number | null) =>
    value == null ? '—' : Number(value).toLocaleString('zh-CN', { maximumFractionDigits: 2 })
  // 某一实例未采集资源时，集群合计也标为不可用，避免把缺失值误算为零。
  function total(key: string) {
    if (!nodes.value.length || nodes.value.some((node) => node.resources[key] == null))
      return undefined
    return nodes.value.reduce((sum, node) => sum + Number(node.resources[key]), 0)
  }
  const totals = (key: string, max: string) => (total(key) ?? '—') + ' / ' + (total(max) ?? '—')
  const comparison = computed(() =>
    nodes.value.map((node) => {
      const resources = node.resources
      const events = node.events
      return {
        instance: node.instance,
        cpu: resources['process.cpu.usage'],
        heap:
          resources['heap.max'] && resources['heap.used'] != null
            ? resources['heap.used'] / resources['heap.max']
            : undefined,
        connections:
          (resources['hikaricp.connections.active'] ?? '—') +
          ' / ' +
          (resources['hikaricp.connections.max'] ?? '—'),
        queued: resources['nnm.command.ingress.queued'] ?? '—',
        running: resources['nnm.command.ingress.running'] ?? '—',
        p95: node.stages.find((stage) => stage.stage === 'command')?.p95,
        paused: node.paused,
        stamp: time(node.sampledAt),
        accepted: events['ingress.accepted'] ?? 0,
        failed: events['ingress.failed'] ?? 0,
        success: events['delivery.success'] ?? 0,
        deliveryFailed: events['delivery.failure'] ?? 0
      }
    })
  )
  // 只有分子和上限都可用时才画占用环，缺少采样时不把未知状态显示成 0%。
  const usage = (value?: number, capacity?: number) =>
    value != null && capacity != null && capacity > 0 ? percent(value, capacity) : undefined
  const overview = computed(() => {
    const hottest = comparison.value
      .filter((row) => row.cpu != null)
      .sort((a, b) => b.cpu - a.cpu)[0]
    const used = total('heap.used'),
      max = total('heap.max')
    return [
      {
        name: '最高进程 CPU',
        value: hottest ? percent(hottest.cpu) + '%' : '—',
        ratio: usage(hottest?.cpu, 1),
        note: hottest?.instance ?? '暂无读数'
      },
      {
        name: '集群堆内存',
        value: used == null ? '—' : (used / 1048576).toFixed(1) + ' MiB',
        ratio: usage(used, max),
        note: max == null ? '最大堆未知' : '最大堆 ' + (max / 1048576).toFixed(1) + ' MiB'
      },
      {
        name: '数据库连接',
        value: totals('hikaricp.connections.active', 'hikaricp.connections.max'),
        ratio: usage(total('hikaricp.connections.active'), total('hikaricp.connections.max')),
        note: '等待连接 ' + (total('hikaricp.connections.pending') ?? '—')
      },
      {
        name: '命令排队',
        value: totals('nnm.command.ingress.queued', 'ingress.capacity'),
        ratio: usage(total('nnm.command.ingress.queued'), total('ingress.capacity')),
        note: '派发中 ' + (total('nnm.command.ingress.dispatching') ?? '—')
      }
    ]
  })
  const stamp = computed(() => time(sample.value!.sampledAt))
  const uptime = computed(() => {
    const minutes = Math.floor(Number(sample.value!.uptimeMs) / 60000)
    return Math.floor(minutes / 60) + ' 小时 ' + (minutes % 60) + ' 分钟'
  })
  const tiles = computed(() => [
    {
      name: '进程 CPU',
      value: r('process.cpu.usage') == null ? '—' : percent(Number(r('process.cpu.usage'))) + '%',
      ratio: usage(r('process.cpu.usage'), 1),
      note: read('cpu.cores') + ' 核 · ' + read('platform.threads') + ' 个平台线程'
    },
    {
      name: 'JVM 堆内存',
      value: memory('heap.used'),
      ratio: usage(r('heap.used'), r('heap.max')),
      note: '最大堆 ' + memory('heap.max')
    },
    {
      name: '数据库连接',
      value: pair('hikaricp.connections.active', 'hikaricp.connections.max'),
      ratio: usage(r('hikaricp.connections.active'), r('hikaricp.connections.max')),
      note:
        '等待 ' +
        read('hikaricp.connections.pending') +
        ' · 获取均值 ' +
        ms(r('db.acquire')) +
        ' ms'
    },
    {
      name: '命令排队',
      value: pair('nnm.command.ingress.queued', 'ingress.capacity'),
      ratio: usage(r('nnm.command.ingress.queued'), r('ingress.capacity')),
      note:
        '派发中 ' +
        read('nnm.command.ingress.dispatching') +
        ' · 运行中 ' +
        read('nnm.command.ingress.running')
    }
  ])
  const messageLines = computed(() => [
    ['接收 / 已受理', count('ingress.received') + ' / ' + count('ingress.accepted')],
    ['执行完成 / 失败', count('ingress.completed') + ' / ' + count('ingress.failed')],
    ['容量拒绝 / 排队过期', count('ingress.rejected_capacity') + ' / ' + count('ingress.expired')],
    ['OneBot 调用方执行', String(count('onebot.callerRuns'))],
    ['投递成功 / 失败', count('delivery.success') + ' / ' + count('delivery.failure')],
    ['QQ 上传失败 / 不可复用', count('qqMedia.failed') + ' / ' + count('qqMedia.nonReusable')],
    ['素材不全 / 成图降级', count('asset.incomplete') + ' / ' + count('image.fallback')]
  ])
  function cache(name: string, hits: number, loads: number) {
    return { name, hits, loads, total: hits + loads, rate: percent(hits, hits + loads) }
  }
  const caches = computed(() => [
    cache(
      '命令模板',
      Math.max(0, count('template.request') - count('template.load')),
      count('template.load')
    ),
    cache('世界状态解析', count('projection.hit'), count('projection.miss')),
    cache('世界状态成图', count('image.hit'), count('image.miss')),
    cache('公共图片', count('asset.hit'), count('asset.miss')),
    cache('QQ 素材', count('qqMedia.reused'), count('qqMedia.load')),
    cache('市场挂单', count('order.join'), count('order.fetch')),
    cache('紫卡拍卖', count('auction.join'), count('auction.fetch'))
  ])
</script>
<style scoped lang="scss">
  .performance {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    font-variant-numeric: tabular-nums;
    color: var(--el-text-color-primary);

    .toolbar,
    .actions,
    h3,
    .rate {
      display: flex;
      gap: 14px;
      align-items: center;
      justify-content: space-between;
    }

    .scope {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      font-size: 13px;
      color: var(--el-text-color-secondary);

      .el-select {
        width: min(248px, 100%);
      }
    }

    .comparison :deep(.el-table__row) {
      cursor: pointer;
    }

    .node-name {
      height: auto;
      text-align: left;
      overflow-wrap: anywhere;
      white-space: normal;
    }

    .actions {
      flex-wrap: wrap;
    }

    .toolbar {
      flex-wrap: wrap;
    }

    h2,
    h3 {
      margin: 0;
      font-size: 17px;
      font-weight: 600;
    }

    h2 {
      font-size: 21px;
    }

    p,
    small,
    .tile-label {
      font-size: 13px;
      font-weight: 400;
      color: var(--el-text-color-secondary);
    }

    p {
      margin: 6px 0;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }

    .panel {
      min-width: 0;
      padding: 20px;
    }

    .pair,
    .kpis {
      display: grid;
      grid-template-columns: minmax(0, 1.45fr) minmax(345px, 1fr);
      gap: 16px;
    }

    .tile {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 10px 8px;
      align-items: center;

      strong {
        display: block;
        margin-top: 8px;
        font-size: clamp(19px, 1.53vw, 26px);
        font-weight: 600;
        line-height: 1.25;
        overflow-wrap: anywhere;
      }

      p {
        grid-column: 1 / -1;
        margin: 0;
      }

      :deep(.el-progress__text) {
        font-size: 13px !important;
        font-weight: 600;
      }
    }

    .tile-label {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .metric-icon {
      display: grid;
      flex: none;
      place-items: center;
      width: 30px;
      height: 30px;
      font-size: 17px;
      color: var(--metric-color);
      background: color-mix(in srgb, currentcolor 11%, transparent);
      border-radius: 9px;
    }

    .kpis {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    .rate :deep(.el-progress) {
      flex: 1;
    }

    .rate {
      gap: 10px;
      justify-content: end;
    }

    .divider {
      padding-top: 16px;
      border-top: 1px solid var(--el-border-color-lighter);
    }

    dl {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 11px;
      font-size: 14px;
      line-height: 1.5;
    }

    dd {
      margin: 0;
      font-weight: 500;
      text-align: right;
    }

    dt {
      color: var(--el-text-color-regular);
    }

    .accent {
      font-weight: 600;
      color: var(--el-color-primary);
    }

    :deep(.el-table) {
      margin-top: 12px;
      font-size: 13px;
    }

    @media (width <= 1190px) {
      .kpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .pair {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    @media (width <= 620px) {
      .kpis {
        grid-template-columns: minmax(0, 1fr);
      }

      .panel {
        padding: 14px;
      }

      dl {
        font-size: 12px;
      }
    }
  }
</style>
