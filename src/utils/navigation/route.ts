/**
 * 路由工具模块
 *
 * 提供路由处理和菜单路径相关的工具函数
 *
 * ## 主要功能
 *
 * - iframe 路由检测，判断是否为外部嵌入页面
 * - 菜单项有效性验证，过滤隐藏和无效菜单
 * - 路径标准化处理，统一路径格式
 * - 递归查找菜单树中第一个有效路径
 * - 支持多级嵌套菜单的路径解析
 *
 * ## 使用场景
 *
 * - 系统初始化时获取默认跳转路径
 * - 菜单权限过滤后获取首个可访问页面
 * - 路由重定向逻辑处理
 * - iframe 页面特殊处理
 *
 * @module utils/navigation/route
 * @author Art Design Pro Team
 */

import { AppRouteRecord } from '@/types'

// 检查是否为 iframe 路由
export function isIframe(url: string): boolean {
  return url.startsWith('/outside/iframe/')
}

/**
 * 判断菜单项是否可作为默认导航落点
 * 隐藏的全屏页面虽然不展示在菜单中，但仍然可能是合法首页。
 */
export const isNavigableMenuItem = (menuItem: AppRouteRecord): boolean => {
  if (!menuItem.path || !menuItem.path.trim()) {
    return false
  }

  if (!menuItem.meta?.isHide) {
    return true
  }

  return menuItem.meta?.isFullPage === true
}

/**
 * 标准化路径格式
 * @param path 路径
 * @returns 标准化后的路径
 */
const normalizePath = (path: string): string => {
  return path.startsWith('/') ? path : `/${path}`
}

// 仅沿授权且可见的分支取页面，空目录、隐藏详情不能充当首页或快捷入口。
export function getMenuPages(menu: AppRouteRecord[]): AppRouteRecord[] {
  return menu.flatMap((item) => {
    if (!isNavigableMenuItem(item)) return []
    return item.children?.length ? getMenuPages(item.children) : [item]
  })
}

export function getFirstMenuPath(menu: AppRouteRecord[]): string {
  const page = getMenuPages(menu)[0]
  return page ? normalizePath(page.path) : ''
}

/** 首页按实际授权选择，不以写死的角色名推断页面权限。 */
export function getHomeMenuPath(menu: AppRouteRecord[]): string {
  const pages = getMenuPages(menu)
  const home =
    pages.find((page) => page.name === 'SystemPerformance') ??
    pages.find((page) => page.name === 'BotInstanceManagement') ??
    pages[0]
  return home ? normalizePath(home.path) : ''
}
