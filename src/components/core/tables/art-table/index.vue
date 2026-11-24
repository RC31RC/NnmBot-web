<!-- 表格组件 -->
<!-- 支持：el-table 全部属性、事件、插槽，同官方文档写法 -->
<!-- 扩展功能：分页组件、渲染自定义列、loading、表格全局边框、斑马纹、表格尺寸、表头背景配置 -->
<!-- 获取 ref：默认暴露了 elTableRef 外部通过 ref.value.elTableRef 可以调用 el-table 方法 -->
<template>
  <div
    ref="tableRootRef"
    class="art-table"
    :class="{
      'is-empty': isEmpty,
      'is-borderless': !border,
      'is-resizable': props.resizableColumns,
      'is-mobile-card-mode': useMobileCardMode
    }"
    @mousedown="handleTableMouseDown"
  >
    <div v-if="useMobileCardMode" ref="mobileCardListRef" class="art-mobile-table-cards">
      <div v-if="loading" class="art-mobile-table-loading">
        <ElSkeleton :rows="4" animated />
      </div>
      <ElEmpty v-else-if="isEmpty" :description="emptyText" :image-size="100" />
      <div v-else class="art-mobile-table-card-list">
        <ArtRecordCard
          v-for="(row, rowIndex) in props.data"
          :key="getMobileRowKey(row, rowIndex)"
          class="art-mobile-table-card"
        >
          <div
            v-for="col in mobileCardColumns"
            :key="getColumnKey(col)"
            class="art-mobile-table-card__field"
          >
            <span class="art-mobile-table-card__label">
              {{ col.label || col.prop || '-' }}
            </span>
            <span class="art-mobile-table-card__value">
              <template v-if="col.useSlot && col.prop && hasMobileSlot(col)">
                <slot
                  :name="col.slotName || col.prop"
                  v-bind="getMobileSlotScope(col, row, rowIndex)"
                />
              </template>
              <template v-else>
                <component :is="getMobileCellNode(col, row, rowIndex)" />
              </template>
            </span>
          </div>
        </ArtRecordCard>
      </div>
    </div>

    <div
      v-else-if="loading && loadingMode === 'skeleton'"
      class="art-table-skeleton"
      :style="{ '--art-table-skeleton-columns': skeletonColumnCount }"
    >
      <div class="art-table-skeleton__row art-table-skeleton__header">
        <ElSkeletonItem
          v-for="columnIndex in skeletonColumnCount"
          :key="`header-${columnIndex}`"
          variant="text"
        />
      </div>
      <div v-for="rowIndex in 6" :key="`row-${rowIndex}`" class="art-table-skeleton__row">
        <ElSkeletonItem
          v-for="columnIndex in skeletonColumnCount"
          :key="`${rowIndex}-${columnIndex}`"
          variant="text"
        />
      </div>
    </div>

    <ElTable
      v-else
      ref="elTableRef"
      v-loading="loadingMode === 'spinner' && !!loading"
      v-bind="mergedTableProps"
      :allow-drag-last-column="props.resizableColumns && border"
      @header-dragend="handleHeaderDragEnd"
    >
      <template v-for="col in columns" :key="col.prop || col.type">
        <!-- 渲染全局序号列 -->
        <ElTableColumn
          v-if="col.type === 'globalIndex'"
          v-bind="{ ...cleanColumnProps(col), resizable: true }"
        >
          <template #default="{ $index }">
            <span>{{ getGlobalIndex($index) }}</span>
          </template>
        </ElTableColumn>

        <!-- 渲染展开行 -->
        <ElTableColumn
          v-else-if="col.type === 'expand'"
          v-bind="{ ...cleanColumnProps(col), resizable: true }"
        >
          <template #default="slotScope">
            <slot
              v-if="col.useSlot && col.slotName && slots[col.slotName]"
              :name="col.slotName"
              v-bind="slotScope"
            />
            <component :is="col.formatter ? col.formatter(slotScope.row) : null" v-else />
          </template>
        </ElTableColumn>

        <!-- 渲染普通列 -->
        <ElTableColumn v-else v-bind="{ ...cleanColumnProps(col), resizable: true }">
          <template v-if="col.useHeaderSlot && col.prop" #header="headerScope">
            <slot
              :name="col.headerSlotName || `${col.prop}-header`"
              v-bind="{ ...headerScope, prop: col.prop, label: col.label }"
            >
              {{ col.label }}
            </slot>
          </template>
          <template v-if="col.useSlot && col.prop" #default="slotScope">
            <slot
              v-if="shouldRenderSlotScope(slotScope)"
              :name="col.slotName || col.prop"
              v-bind="{
                ...slotScope,
                prop: col.prop,
                value: col.prop ? slotScope.row[col.prop] : undefined
              }"
            />
          </template>
        </ElTableColumn>
      </template>

      <template v-if="$slots.default" #default><slot /></template>

      <template #empty>
        <div v-if="loading"></div>
        <ElEmpty v-else :description="emptyText" :image-size="120" />
      </template>
    </ElTable>

    <div
      class="pagination custom-pagination"
      v-if="showPagination"
      :class="mergedPaginationOptions?.align"
      ref="paginationRef"
    >
      <ElPagination
        v-bind="mergedPaginationOptions"
        :total="pagination?.total"
        :disabled="loading"
        :page-size="pagination?.size"
        :current-page="pagination?.current"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
  import ArtRecordCard from '@/components/core/cards/art-record-card/index.vue'
  import {
    ref,
    computed,
    nextTick,
    watchEffect,
    getCurrentInstance,
    useAttrs,
    onUnmounted,
    h,
    Fragment,
    isVNode,
    useSlots
  } from 'vue'
  import type { ElTable, TableProps } from 'element-plus'
  import { storeToRefs } from 'pinia'
  import { ColumnOption } from '@/types'
  import { useTableStore } from '@/store/modules/table'
  import { useSettingStore } from '@/store/modules/setting'
  import { useCommon } from '@/hooks/core/useCommon'
  import { useWindowSize } from '@vueuse/core'

  defineOptions({ name: 'ArtTable' })

  const { width } = useWindowSize()
  const tableRootRef = ref<HTMLElement>()
  const inFullHeightLayout = ref(false)
  const elTableRef = ref<InstanceType<typeof ElTable> | null>(null)
  const paginationRef = ref<HTMLElement>()
  const tableHeaderRef = ref<HTMLElement>()
  const tableStore = useTableStore()
  const settingStore = useSettingStore()
  const { isBorder, isZebra, tableSize, isFullScreen, isHeaderBackground } = storeToRefs(tableStore)
  const { mobileTableCardMode } = storeToRefs(settingStore)
  const columnWidths = ref<Record<string, number>>({})
  const mobileCardListRef = ref<HTMLElement>()
  const slots = useSlots()

  interface ColumnDragState {
    key: string
    column: ColumnOption
    cellIndex: number
    startX: number
    startWidth: number
    oldWidth: number
  }

  const columnDragState = ref<ColumnDragState | null>(null)

  /** 分页配置接口 */
  interface PaginationConfig {
    /** 当前页码 */
    current: number
    /** 每页显示条目个数 */
    size: number
    /** 总条目数 */
    total: number
  }

  /** 分页器配置选项接口 */
  interface PaginationOptions {
    /** 每页显示个数选择器的选项列表 */
    pageSizes?: number[]
    /** 分页器的对齐方式 */
    align?: 'left' | 'center' | 'right'
    /** 分页器的布局 */
    layout?: string
    /** 是否显示分页器背景 */
    background?: boolean
    /** 只有一页时是否隐藏分页器 */
    hideOnSinglePage?: boolean
    /** 分页器的大小 */
    size?: 'small' | 'default' | 'large'
    /** 分页器的页码数量 */
    pagerCount?: number
  }

  /** ArtTable 组件的 Props 接口 */
  interface ArtTableProps extends TableProps<Record<string, any>> {
    /** 加载状态 */
    loading?: boolean
    /** 列渲染配置 */
    columns?: ColumnOption[]
    /** 分页状态 */
    pagination?: PaginationConfig
    /** 分页配置 */
    paginationOptions?: PaginationOptions
    /** 空数据表格高度 */
    emptyHeight?: string
    /** 空数据时显示的文本 */
    emptyText?: string
    /** 是否开启 ArtTableHeader，解决表格高度自适应问题 */
    showTableHeader?: boolean
    /** 是否允许通过表头调整列宽 */
    resizableColumns?: boolean
    /** 是否在移动端使用卡片模式，未传入时使用全局基础配置 */
    mobileCard?: boolean
    /** 表格主体加载样式 */
    loadingMode?: 'spinner' | 'skeleton'
  }

  const props = withDefaults(defineProps<ArtTableProps>(), {
    columns: () => [],
    fit: true,
    showHeader: true,
    stripe: undefined,
    border: undefined,
    size: undefined,
    emptyHeight: '320px',
    emptyText: '暂无数据',
    showTableHeader: true,
    resizableColumns: true,
    loadingMode: 'spinner'
  })
  const instance = getCurrentInstance()
  const attrs = useAttrs()

  const LAYOUT = {
    MOBILE: 'prev, pager, next, sizes, jumper, total',
    IPAD: 'prev, pager, next, jumper, total',
    DESKTOP: 'total, prev, pager, next, sizes, jumper'
  }

  const layout = computed(() => {
    if (width.value < 768) {
      return LAYOUT.MOBILE
    } else if (width.value < 1024) {
      return LAYOUT.IPAD
    } else {
      return LAYOUT.DESKTOP
    }
  })

  /** 移动端卡片模式只改变展示方式，不改变数据和分页行为。 */
  const useMobileCardMode = computed(
    () => width.value > 0 && width.value <= 768 && (props.mobileCard ?? mobileTableCardMode.value)
  )
  const loadingMode = computed(() => props.loadingMode)

  // 默认分页常量
  const DEFAULT_PAGINATION_OPTIONS: PaginationOptions = {
    pageSizes: [10, 20, 30, 50, 100],
    align: 'center',
    background: true,
    layout: layout.value,
    hideOnSinglePage: false,
    size: 'default',
    pagerCount: width.value > 1200 ? 7 : 5
  }

  // 合并分页配置
  const mergedPaginationOptions = computed(() => ({
    ...DEFAULT_PAGINATION_OPTIONS,
    ...props.paginationOptions
  }))

  // 边框 (优先级：props > store)
  const border = computed(() => props.border ?? isBorder.value)
  // 斑马纹
  const stripe = computed(() => props.stripe ?? isZebra.value)
  // 表格尺寸
  const size = computed(() => props.size ?? tableSize.value)
  // 数据是否为空
  const isEmpty = computed(() => props.data?.length === 0)
  const isColumnVisible = (col: ColumnOption): boolean => {
    if (col.visible !== undefined) return col.visible
    return col.checked ?? true
  }
  const mobileCardColumns = computed(() =>
    props.columns.filter((col) => {
      if (!isColumnVisible(col) || col.type === 'selection' || col.type === 'expand') return false
      return Boolean(col.prop || col.type === 'index' || col.type === 'globalIndex')
    })
  )
  const skeletonColumnCount = computed(() => Math.max(4, props.columns.length || 6))

  // 仅在有高度边界的页面将 Element Plus 表格约束到可滚动容器，避免未约束页面循环增高。
  const height = computed(() => {
    if (isFullScreen.value) return '100%'
    if (props.height) return props.height
    if (isEmpty.value && !props.loading) return props.emptyHeight
    // 移动端的 .art-full-height 为 auto，高度不再有边界，避免再次形成百分比循环。
    return inFullHeightLayout.value && width.value > 640 ? '100%' : undefined
  })

  // 表头背景颜色样式
  const headerCellStyle = computed(() => ({
    background: isHeaderBackground.value
      ? 'var(--el-fill-color-lighter)'
      : 'var(--default-box-color)',
    ...(props.headerCellStyle || {}) // 合并用户传入的样式
  }))

  // 只有显式传入时才覆盖 ElTable 的原生默认值，避免继承的 Boolean props 把官方默认值冲掉。
  const hasExplicitTableProp = (propName: string): boolean => {
    const rawProps = (instance?.vnode.props || {}) as Record<string, unknown>
    const kebabName = propName.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`)
    return propName in rawProps || kebabName in rawProps
  }

  const mergedTableProps = computed(() => {
    const tableProps = Object.fromEntries(
      Object.entries(props).filter(([key]) => !['mobileCard', 'loadingMode'].includes(key))
    )

    return {
      ...attrs,
      ...tableProps,
      height: height.value,
      stripe: stripe.value,
      border: border.value,
      size: size.value,
      headerCellStyle: headerCellStyle.value,
      // Element Plus 默认值为 true，未显式传入时不应被 ArtTable 覆盖成 false。
      selectOnIndeterminate: hasExplicitTableProp('selectOnIndeterminate')
        ? props.selectOnIndeterminate
        : undefined
    }
  })

  // 是否显示分页器
  const showPagination = computed(() => props.pagination && !isEmpty.value)

  // Element Plus 在部分场景会先用 $index = -1 进行预渲染。
  // 这对普通展示无影响，但会让 ElForm 错误注册出 lineList.-1.xxx 这类字段。
  const shouldRenderSlotScope = (slotScope: { $index?: number }) => {
    return slotScope.$index === undefined || slotScope.$index >= 0
  }

  const hasMobileSlot = (col: ColumnOption) => {
    const slotName = col.slotName || col.prop
    return Boolean(slotName && slots[slotName])
  }

  const getMobileRowKey = (row: Record<string, any>, index: number) => {
    if (typeof props.rowKey === 'function') {
      return props.rowKey(row) ?? index
    }

    if (typeof props.rowKey === 'string' && row[props.rowKey] !== undefined) {
      return row[props.rowKey]
    }

    return row.id ?? index
  }

  const getMobileSlotScope = (col: ColumnOption, row: Record<string, any>, rowIndex: number) => ({
    row,
    $index: rowIndex,
    prop: col.prop,
    value: col.prop ? row[col.prop] : undefined
  })

  const getMobileCellValue = (
    col: ColumnOption,
    row: Record<string, any>,
    rowIndex: number
  ): unknown => {
    if (col.type === 'index' || col.type === 'globalIndex') {
      return col.type === 'globalIndex' ? getGlobalIndex(rowIndex) : rowIndex + 1
    }

    return col.formatter ? col.formatter(row) : col.prop ? row[col.prop] : ''
  }

  const getMobileCellNode = (col: ColumnOption, row: Record<string, any>, rowIndex: number) => {
    const value = getMobileCellValue(col, row, rowIndex)
    if (isVNode(value)) return value
    if (Array.isArray(value)) return h(Fragment, null, value)

    const text =
      value === null || value === undefined || value === ''
        ? '-'
        : typeof value === 'object'
          ? JSON.stringify(value)
          : String(value)

    return h('span', null, text)
  }

  // 清理列属性，移除插槽相关的自定义属性，确保它们不会被 ElTableColumn 错误解释
  const getColumnKey = (col: ColumnOption): string => String(col.prop || col.type || '')

  const getColumnClassName = (col: ColumnOption): string => {
    const encodedKey = Array.from(getColumnKey(col))
      .map((char) => char.codePointAt(0)?.toString(16) || '')
      .join('-')
    return `art-table-column-${encodedKey}`
  }

  const getColumnByHeaderCell = (cell: HTMLTableCellElement): ColumnOption | undefined => {
    const className = Array.from(cell.classList).find((item) =>
      item.startsWith('art-table-column-')
    )
    if (className) {
      return props.columns.find((col) => getColumnClassName(col) === className)
    }

    return props.columns[cell.cellIndex]
  }

  const getColumnMinWidth = (col: ColumnOption): number => {
    const minWidth = Number.parseInt(String(col.minWidth || 80), 10)
    return Number.isFinite(minWidth) ? minWidth : 80
  }

  const cleanColumnProps = (col: ColumnOption) => {
    const columnProps = { ...col }
    const configuredWidth = columnWidths.value[getColumnKey(col)]

    if (configuredWidth !== undefined) {
      columnProps.width = configuredWidth
    }

    columnProps.className = [columnProps.className, getColumnClassName(col)]
      .filter(Boolean)
      .join(' ')
    // 删除自定义的插槽控制属性
    delete columnProps.useHeaderSlot
    delete columnProps.headerSlotName
    delete columnProps.useSlot
    delete columnProps.slotName
    return columnProps
  }

  /**
   * 公共列宽拖拽处理。
   * 有边框时使用 Element Plus 原生拖拽；无边框时使用自定义热区。
   * 这样两套布局逻辑不会同时修改同一列的宽度。
   */
  const handleTableMouseDown = (event: MouseEvent) => {
    if (border.value || !props.resizableColumns || event.button !== 0) return

    const target = event.target as HTMLElement | null
    const cell = target?.closest('th') as HTMLTableCellElement | null
    if (!cell || !tableRootRef.value?.contains(cell)) return
    // 展开行可能嵌套 ArtTable，内部表格的拖拽不能被外层表格重复处理。
    if (cell.closest('.art-table') !== tableRootRef.value) return

    const rect = cell.getBoundingClientRect()
    if (rect.right - event.clientX > 8) return

    // columns 未通过配置传入时，ArtTable 仍支持模板插槽写法。
    // 此时使用表头下标作为临时键，并直接同步 DOM 列宽。
    const column =
      getColumnByHeaderCell(cell) ||
      ({
        prop: `__dom_column_${cell.cellIndex}`,
        minWidth: 80
      } as ColumnOption)

    columnDragState.value = {
      key: getColumnKey(column),
      column,
      cellIndex: cell.cellIndex,
      startX: event.clientX,
      startWidth: rect.width,
      oldWidth: rect.width
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    document.addEventListener('mousemove', handleColumnMouseMove)
    document.addEventListener('mouseup', handleColumnMouseUp)
    event.preventDefault()
  }

  const handleColumnMouseMove = (event: MouseEvent) => {
    const state = columnDragState.value
    if (!state) return

    const nextWidth = Math.max(
      getColumnMinWidth(state.column),
      Math.round(state.startWidth + event.clientX - state.startX)
    )
    columnWidths.value = { ...columnWidths.value, [state.key]: nextWidth }
    applyDomColumnWidth(state.column, state.cellIndex, nextWidth)
  }

  const handleColumnMouseUp = (event: MouseEvent) => {
    const state = columnDragState.value
    if (state) {
      const newWidth = columnWidths.value[state.key] || state.oldWidth
      emit('header-dragend', newWidth, state.oldWidth, state.column, event)

      // 让 Element Plus 重新计算滚动区域和固定列位置，避免拖拽后出现空白区域。
      nextTick(() => {
        elTableRef.value?.doLayout()
        requestAnimationFrame(syncTableWidth)
      })
    }
    cleanupColumnDrag()
  }

  const cleanupColumnDrag = () => {
    document.removeEventListener('mousemove', handleColumnMouseMove)
    document.removeEventListener('mouseup', handleColumnMouseUp)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    columnDragState.value = null
  }

  const isOwnedTableElement = (element: Element) => {
    const tableRoot = tableRootRef.value
    return Boolean(tableRoot && element.closest('.art-table') === tableRoot)
  }

  const applyDomColumnWidth = (column: ColumnOption, cellIndex: number, width: number) => {
    const tableRoot = tableRootRef.value
    if (!tableRoot) return

    const columnClass = `.${getColumnClassName(column)}`
    const tableSelectors = [
      '.el-table__header-wrapper table',
      '.el-table__body-wrapper table',
      '.el-table__fixed-header-wrapper table',
      '.el-table__fixed-body-wrapper table'
    ]

    tableSelectors.forEach((selector) => {
      Array.from(tableRoot.querySelectorAll<HTMLTableElement>(selector))
        .filter(isOwnedTableElement)
        .forEach((table) => {
          const cells = Array.from(
            table.querySelectorAll<HTMLTableCellElement>('tr > th, tr > td')
          ).filter((element) => !element.classList.contains('el-table__fixed-right-patch'))
          const matchingCells = cells.filter(
            (element) =>
              element.matches(columnClass) ||
              (column.prop?.startsWith('__dom_column_') && element.cellIndex === cellIndex)
          )
          const localCellIndex = matchingCells[0]?.cellIndex

          if (localCellIndex === undefined) return

          const col = table.querySelectorAll<HTMLTableColElement>('colgroup > col')[localCellIndex]
          if (col) {
            col.setAttribute('width', String(width))
            col.style.width = `${width}px`
          }

          cells
            .filter((element) => element.cellIndex === localCellIndex)
            .forEach((element) => {
              element.style.width = `${width}px`
              element.style.minWidth = `${width}px`
            })
        })
    })

    syncTableWidth()
  }

  /**
   * 表头、表体分别由 Element Plus 管理独立 table。
   * 拖拽时同步它们的总宽度，避免列宽变大后右侧留下错误的可视空白。
   */
  const syncTableWidth = () => {
    const tableRoot = tableRootRef.value
    if (!tableRoot) return

    const headerTable = tableRoot.querySelector<HTMLTableElement>(
      '.el-table__header-wrapper > table'
    )
    const bodyWrapper = tableRoot.querySelector<HTMLElement>('.el-table__body-wrapper')
    if (!headerTable || !bodyWrapper) return

    const totalColumnWidth = Array.from(
      headerTable.querySelectorAll<HTMLTableColElement>('colgroup > col')
    ).reduce((total, col) => {
      const width =
        Number.parseFloat(col.getAttribute('width') || '') ||
        Number.parseFloat(col.style.width || '') ||
        col.getBoundingClientRect().width
      return total + width
    }, 0)
    const tableWidth = Math.max(totalColumnWidth, bodyWrapper.clientWidth)

    Array.from(
      tableRoot.querySelectorAll<HTMLTableElement>(
        '.el-table__header-wrapper > table, .el-table__body-wrapper table'
      )
    )
      .filter(isOwnedTableElement)
      .forEach((table) => {
        table.style.width = `${tableWidth}px`
        table.style.minWidth = `${tableWidth}px`
      })
  }

  // 分页大小变化
  const handleSizeChange = (val: number) => {
    emit('pagination:size-change', val)
  }

  // 分页当前页变化
  const handleCurrentChange = (val: number) => {
    emit('pagination:current-change', val)
    scrollToTop() // 页码改变后滚动到表格顶部
  }

  const handleHeaderDragEnd = (
    newWidth: number,
    oldWidth: number,
    column: unknown,
    event: MouseEvent
  ) => {
    const columnValue = column as { property?: string; prop?: string; type?: string }
    const key = String(columnValue.property || columnValue.prop || columnValue.type || '')
    if (key && newWidth > 0) {
      columnWidths.value = { ...columnWidths.value, [key]: newWidth }
    }
    emit('header-dragend', newWidth, oldWidth, column, event)
  }

  const { scrollToTop: scrollPageToTop } = useCommon()

  // 滚动表格内容到顶部，并可以联动页面滚动到顶部
  const scrollToTop = () => {
    nextTick(() => {
      elTableRef.value?.setScrollTop(0) // 滚动 ElTable 内部滚动条到顶部
      if (useMobileCardMode.value) {
        mobileCardListRef.value?.scrollTo({ top: 0 })
      }
      scrollPageToTop() // 调用公共 composable 滚动页面到顶部
    })
  }

  // 全局序号
  const getGlobalIndex = (index: number) => {
    if (!props.pagination) return index + 1
    const { current, size } = props.pagination
    return (current - 1) * size + index + 1
  }

  const emit = defineEmits<{
    (e: 'pagination:size-change', val: number): void
    (e: 'pagination:current-change', val: number): void
    (
      e: 'header-dragend',
      newWidth: number,
      oldWidth: number,
      column: unknown,
      event: MouseEvent
    ): void
  }>()

  // 查找并绑定表格头部元素 - 使用 VueUse 优化
  const findTableHeader = () => {
    if (!props.showTableHeader) {
      tableHeaderRef.value = undefined
      return
    }

    const tableHeader = document.getElementById('art-table-header')
    if (tableHeader) {
      tableHeaderRef.value = tableHeader
    } else {
      // 如果找不到表格头部，设置为 undefined，useElementSize 会返回 0
      tableHeaderRef.value = undefined
    }
  }

  watchEffect(
    () => {
      // 访问响应式数据以建立依赖追踪
      void props.data?.length // 追踪数据变化
      const shouldShow = props.showTableHeader

      // 只有在需要显示表格头部时才查找
      if (shouldShow) {
        nextTick(() => {
          findTableHeader()
        })
      } else {
        // 不显示时清空引用
        tableHeaderRef.value = undefined
      }
    },
    { flush: 'post' }
  )

  defineExpose({
    scrollToTop,
    elTableRef
  })

  onMounted(() => {
    inFullHeightLayout.value = Boolean(tableRootRef.value?.closest('.art-full-height'))
  })
  onUnmounted(cleanupColumnDrag)
</script>

<style lang="scss" scoped>
  @use './style';
</style>
