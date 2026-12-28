/**
 * useFastEnter - 快速入口管理
 *
 * 管理顶部栏的快速入口功能，提供应用列表和快速链接的配置和过滤。
 * 支持动态启用/禁用、自定义排序、响应式宽度控制等功能。
 *
 * ## 主要功能
 *
 * 1. 应用列表管理 - 获取启用的应用列表，自动按排序权重排序
 * 2. 快速链接管理 - 获取启用的快速链接，支持自定义排序
 * 3. 响应式配置 - 所有配置自动响应变化，无需手动更新
 * 4. 宽度控制 - 提供最小显示宽度配置，支持响应式布局
 *
 * @module useFastEnter
 * @author Art Design Pro Team
 */

import { computed } from 'vue'
import appConfig from '@/config'
import { useRouter } from 'vue-router'
import { formatMenuTitle, getMenuPages } from '@/utils'
import { useMenuStore } from '@/store/modules/menu'
import type { FastEnterApplication, FastEnterBaseItem, FastEnterQuickLink } from '@/types/config'

export function useFastEnter() {
  // 获取快速入口配置
  const fastEnterConfig = computed(() => appConfig.fastEnter)

  const router = useRouter()
  const menuStore = useMenuStore()
  // 路由表还会注册隐藏的详情页。快捷入口只取当前菜单可见的页面，个人中心始终允许本人访问。
  const pages = computed(
    () => new Map(getMenuPages(menuStore.menuList).map((page) => [page.name, page]))
  )
  const visibleEntries = <T extends FastEnterBaseItem>(entries: T[] = []): T[] =>
    entries
      .flatMap((entry) => {
        if (entry.enabled === false) return []
        const name = entry.routeName
        if (!name) return entry.link ? [entry] : []
        if (!menuStore.menuList.length || !router.hasRoute(name)) return []
        const page = pages.value.get(name)
        if (!page && name !== 'UserCenter') return []
        const title = page?.meta.title ?? 'menus.system.userCenter'
        return [{ ...entry, name: formatMenuTitle(title) || entry.name }]
      })
      .sort((a, b) => (a.order || 0) - (b.order || 0))

  const enabledApplications = computed<FastEnterApplication[]>(() =>
    visibleEntries(fastEnterConfig.value?.applications)
  )
  const enabledQuickLinks = computed<FastEnterQuickLink[]>(() =>
    visibleEntries(fastEnterConfig.value?.quickLinks)
  )

  // 获取最小显示宽度
  const minWidth = computed(() => {
    return fastEnterConfig.value?.minWidth || 1200
  })

  return {
    fastEnterConfig,
    enabledApplications,
    enabledQuickLinks,
    minWidth
  }
}
