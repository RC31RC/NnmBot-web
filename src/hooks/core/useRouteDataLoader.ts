import { onActivated, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

/**
 * 统一管理页面首次加载。
 * KeepAlive 页面再次激活时保留已有数据，后续刷新由页面工具栏显式触发。
 */
export function useRouteDataLoader(load: (force?: boolean) => Promise<void>) {
  const route = useRoute()
  const initialLoadStarted = ref(false)

  const loadInitialData = () => {
    if (initialLoadStarted.value) return
    initialLoadStarted.value = true
    void load(true)
  }

  onMounted(loadInitialData)
  // 首次进入若组件处于 KeepAlive 容器中，可能只触发 activated。
  onActivated(loadInitialData)

  return { route }
}
