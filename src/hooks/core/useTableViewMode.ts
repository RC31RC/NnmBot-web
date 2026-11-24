import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useWindowSize } from '@vueuse/core'
import { useSettingStore } from '@/store/modules/setting'

export type TableViewMode = 'table' | 'card'

interface TableViewModeOptions {
  tableHeaderLayout?: string
  cardHeaderLayout?: string
}

const DEFAULT_TABLE_HEADER_LAYOUT = 'refresh,size,fullscreen,columns,settings'
const DEFAULT_CARD_HEADER_LAYOUT = 'refresh'

/**
 * 统一管理业务列表的表格/卡片视图，并响应移动端卡片设置。
 */
export function useTableViewMode(
  defaultMode: TableViewMode = 'table',
  options: TableViewModeOptions = {}
) {
  const selectedView = ref<TableViewMode>(defaultMode)
  const mobileSelectionMade = ref(false)
  const viewMode = computed<TableViewMode>({
    get: () => selectedView.value,
    set: (mode) => {
      selectedView.value = mode
      mobileSelectionMade.value = true
    }
  })
  const { width } = useWindowSize()
  const { mobileTableCardMode } = storeToRefs(useSettingStore())

  const isMobile = computed(() => width.value > 0 && width.value <= 768)
  // 移动端默认由全局设置决定，手动切换后以用户当次选择为准。
  const effectiveView = computed<TableViewMode>(() =>
    isMobile.value && !mobileSelectionMade.value
      ? mobileTableCardMode.value
        ? 'card'
        : 'table'
      : viewMode.value
  )
  watch(mobileTableCardMode, () => {
    mobileSelectionMade.value = false
  })
  const tableHeaderLayout = computed(() =>
    effectiveView.value === 'table'
      ? options.tableHeaderLayout || DEFAULT_TABLE_HEADER_LAYOUT
      : options.cardHeaderLayout || DEFAULT_CARD_HEADER_LAYOUT
  )

  return {
    viewMode,
    effectiveView,
    isMobile,
    tableHeaderLayout
  }
}
