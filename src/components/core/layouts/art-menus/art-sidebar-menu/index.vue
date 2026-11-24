<!-- 左侧菜单 或 双列菜单 -->
<template>
  <div
    class="layout-sidebar"
    v-if="showLeftMenu || isDualMenu"
    :class="{ 'no-border': menuList.length === 0 }"
  >
    <!-- 双列菜单（左侧） -->
    <div
      v-if="isDualMenu"
      class="dual-menu-left"
      :class="`dual-menu-left-${getMenuTheme.theme}`"
      :style="{ width: dualMenuShowText ? '80px' : '64px', background: getMenuTheme.background }"
      @mouseenter="cancelDualSubmenuHide"
      @mouseleave="scheduleDualSubmenuHide"
    >
      <ArtLogo class="logo" @click="navigateToHome" />

      <ElScrollbar style="height: calc(100% - 135px)">
        <ul>
          <li
            v-for="menu in firstLevelMenus"
            :key="menu.path"
            @mouseenter="handleFirstLevelHover(menu)"
            @click="handleMenuJump(menu, true)"
          >
            <ElTooltip
              class="box-item"
              effect="dark"
              :content="$t(menu.meta.title)"
              placement="right"
              :offset="15"
              :hide-after="0"
              :disabled="dualMenuShowText"
            >
              <div
                :class="{
                  'is-active': isCurrentFirstLevelMenu(menu)
                }"
                :style="{
                  height: dualMenuShowText ? '60px' : '46px'
                }"
              >
                <ArtSvgIcon
                  class="menu-icon text-g-700 dark:text-g-800"
                  :icon="menu.meta.icon"
                  :style="{
                    marginBottom: dualMenuShowText ? '5px' : '0',
                    color: getMenuTheme.iconColor
                  }"
                />
                <span
                  v-if="dualMenuShowText"
                  class="text-md"
                  :style="{ color: getMenuTheme.textColor }"
                >
                  {{ $t(menu.meta.title) }}
                </span>
                <div v-if="menu.meta.showBadge" class="art-badge art-badge-dual" />
              </div>
            </ElTooltip>
          </li>
        </ul>
      </ElScrollbar>

      <ArtIconButton
        class="switch-btn size-10"
        icon="ri:arrow-left-right-fill"
        @click="toggleDualMenuMode"
      />
    </div>

    <!-- 左侧菜单 || 双列菜单（右侧） -->
    <div
      v-show="menuList.length > 0 && (!isDualMenu || dualSubmenuVisible)"
      class="menu-left"
      :class="`menu-left-${getMenuTheme.theme} menu-left-${!menuOpen ? 'close' : 'open'}`"
      :style="{
        background: getMenuTheme.background,
        width: isDualMenuCollapsed ? MENU_CLOSE_WIDTH : undefined
      }"
      @mouseenter="cancelDualSubmenuHide"
      @mouseleave="scheduleDualSubmenuHide"
    >
      <!-- Logo、系统名称 -->
      <div
        class="header"
        @click="navigateToHome"
        :style="{
          background: getMenuTheme.background
        }"
      >
        <ArtLogo v-if="!isDualMenu" class="logo" />

        <p
          :class="{ 'is-dual-menu-name': isDualMenu }"
          :style="{
            color: getMenuTheme.systemNameColor,
            opacity: !menuOpen ? 0 : 1
          }"
        >
          {{ AppConfig.systemInfo.name }}
        </p>
      </div>
      <ElScrollbar :style="scrollbarStyle">
        <ElMenu
          :class="'el-menu-' + getMenuTheme.theme"
          :collapse="!menuOpen"
          :default-active="routerPath"
          :text-color="getMenuTheme.textColor"
          :unique-opened="uniqueOpened"
          :background-color="getMenuTheme.background"
          :default-openeds="defaultOpenedMenus"
          :popper-class="`menu-left-popper menu-left-${getMenuTheme.theme}-popper`"
          :show-timeout="50"
          :hide-timeout="50"
        >
          <SidebarSubmenu
            :list="menuList"
            :isMobile="isMobileMode"
            :theme="getMenuTheme"
            @close="handleMenuClose"
          />
        </ElMenu>
      </ElScrollbar>

      <!-- 双列菜单右侧折叠按钮 -->
      <div class="dual-menu-collapse-btn" v-if="isDualMenu" @click="toggleMenuVisibility">
        <ArtSvgIcon
          class="text-g-500/70"
          :icon="menuOpen ? 'ri:arrow-left-wide-fill' : 'ri:arrow-right-wide-fill'"
        />
      </div>

      <div v-if="isDualMenu" class="dual-menu-pin-btn">
        <ElTooltip
          :content="$t(dualMenuPinned ? 'menu.unpinSubmenu' : 'menu.pinSubmenu')"
          placement="right"
        >
          <ArtIconButton
            :icon="dualMenuPinned ? 'ri:pushpin-fill' : 'ri:pushpin-line'"
            :aria-label="$t(dualMenuPinned ? 'menu.unpinSubmenu' : 'menu.pinSubmenu')"
            @click.stop="toggleDualMenuPinned"
          />
        </ElTooltip>
      </div>

      <div
        class="menu-model"
        @click="toggleMenuVisibility"
        :style="{
          opacity: !menuOpen ? 0 : 1,
          transform: showMobileModal ? 'scale(1)' : 'scale(0)'
        }"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
  import AppConfig from '@/config'
  import { useSettingStore } from '@/store/modules/setting'
  import { MenuTypeEnum, MenuWidth } from '@/enums/appEnum'
  import { useMenuStore } from '@/store/modules/menu'
  import { isIframe } from '@/utils/navigation'
  import { handleMenuJump } from '@/utils/navigation'
  import SidebarSubmenu from './widget/SidebarSubmenu.vue'
  import { useCommon } from '@/hooks/core/useCommon'
  import { useWindowSize, useTimeoutFn } from '@vueuse/core'
  import type { AppRouteRecord } from '@/types/router'

  defineOptions({ name: 'ArtSidebarMenu' })

  const MOBILE_BREAKPOINT = 800
  const ANIMATION_DELAY = 350
  const MENU_CLOSE_WIDTH = MenuWidth.CLOSE

  const route = useRoute()
  const router = useRouter()
  const settingStore = useSettingStore()

  const {
    getMenuOpenWidth,
    menuType,
    uniqueOpened,
    dualMenuShowText,
    dualMenuPinned,
    menuOpen,
    getMenuTheme
  } = storeToRefs(settingStore)

  // 组件内部状态
  const defaultOpenedMenus = ref<string[]>([])
  const isMobileMode = ref(false)
  const showMobileModal = ref(false)
  const hoveredFirstLevelPath = ref<string>()
  const dualSubmenuVisible = ref(true)

  // 使用 VueUse 的窗口尺寸监听
  const { width } = useWindowSize()

  // 菜单宽度相关
  const menuopenwidth = computed(() => getMenuOpenWidth.value)
  const menuclosewidth = computed(() => MENU_CLOSE_WIDTH)

  // 菜单类型判断
  const isTopLeftMenu = computed(() => menuType.value === MenuTypeEnum.TOP_LEFT)
  const showLeftMenu = computed(
    () => menuType.value === MenuTypeEnum.LEFT || menuType.value === MenuTypeEnum.TOP_LEFT
  )
  const isDualMenu = computed(() => menuType.value === MenuTypeEnum.DUAL_MENU)
  const isDualMenuCollapsed = computed(() => isDualMenu.value && !menuOpen.value)

  // 移动端屏幕判断（使用 computed 避免重复计算）
  const isMobileScreen = computed(() => width.value < MOBILE_BREAKPOINT)

  // 路由相关
  const routerPath = computed(() => String(route.meta.activePath || route.path))

  // 菜单数据
  const firstLevelMenus = computed(() => {
    return useMenuStore().menuList.filter((menu) => !menu.meta.isHide)
  })

  /**
   * 标准化菜单路径，兼容后端菜单返回相对路径或尾部带斜杠的路径。
   */
  const normalizeMenuPath = (path?: string): string => {
    if (!path) return ''
    const normalizedPath = path.split(/[?#]/, 1)[0].replace(/\/+$/, '')
    return normalizedPath || '/'
  }

  // 顶级菜单可以共用路径前缀，优先匹配菜单树中最具体的路径。
  const matchingPathLength = (menu: AppRouteRecord, targetPath: string): number => {
    const menuPath = normalizeMenuPath(menu.path)
    const ownMatch =
      menuPath === targetPath || (menuPath && targetPath.startsWith(`${menuPath}/`))
        ? menuPath.length
        : 0
    return Math.max(
      ownMatch,
      ...(menu.children ?? []).map((child) => matchingPathLength(child, targetPath))
    )
  }

  const findRouteGroup = (path: string) => {
    const targetPath = normalizeMenuPath(path)
    let group: AppRouteRecord | undefined
    let longestMatch = 0
    for (const menu of firstLevelMenus.value) {
      const match = matchingPathLength(menu, targetPath)
      if (match > longestMatch) {
        group = menu
        longestMatch = match
      }
    }
    return group
  }

  const currentRouteGroup = computed(
    () => findRouteGroup(routerPath.value) ?? findRouteGroup(route.path)
  )

  const currentDualMenu = computed(() => {
    const activeMenu = firstLevelMenus.value.find(
      (menu) => menu.path === hoveredFirstLevelPath.value
    )

    return activeMenu ?? currentRouteGroup.value
  })

  const dualSubmenuList = computed(() => {
    return currentDualMenu.value?.children ?? []
  })

  const isCurrentFirstLevelMenu = (menu: AppRouteRecord): boolean => {
    return currentDualMenu.value?.path === menu.path
  }

  const menuList = computed(() => {
    const menuStore = useMenuStore()
    const allMenus = menuStore.menuList

    // 左侧菜单直接展示完整菜单列表。
    if (!isTopLeftMenu.value && !isDualMenu.value) {
      return allMenus
    }

    // 双列菜单的右侧内容由当前悬浮或当前路由对应的一级菜单决定。
    if (isDualMenu.value) {
      return dualSubmenuList.value
    }

    // 处理 iframe 路径
    if (isIframe(route.path)) {
      return findIframeMenuList(route.path, allMenus)
    }

    // 处理一级菜单
    if (route.meta.isFirstLevel) {
      return []
    }

    return currentRouteGroup.value?.children ?? []
  })

  // 双列菜单收起时的滚动条样式
  const scrollbarStyle = computed(() => {
    if (isDualMenuCollapsed.value) {
      return {
        position: 'absolute',
        top: '60px',
        right: 0,
        left: 0,
        height: 'calc(100% - 10px)',
        transform: 'translateY(-50px)',
        transition: 'transform 0.3s ease'
      }
    }

    return {
      transform: 'translateY(0)',
      height: 'calc(100% - 60px)',
      transition: 'transform 0.3s ease'
    }
  })

  /**
   * 延迟隐藏移动端模态框（使用 VueUse 的 useTimeoutFn）
   */
  const { start: delayHideMobileModal } = useTimeoutFn(
    () => {
      showMobileModal.value = false
    },
    ANIMATION_DELAY,
    { immediate: false }
  )

  /**
   * 查找 iframe 对应的二级菜单列表
   */
  const findIframeMenuList = (currentPath: string, menuList: any[]) => {
    // 递归查找包含当前路径的菜单项
    const hasPath = (items: any[]): boolean => {
      for (const item of items) {
        if (item.path === currentPath) {
          return true
        }
        if (item.children && hasPath(item.children)) {
          return true
        }
      }
      return false
    }

    // 遍历一级菜单查找匹配的子菜单
    for (const menu of menuList) {
      if (menu.children && hasPath(menu.children)) {
        return menu.children
      }
    }
    return []
  }

  const { homePath } = useCommon()

  /**
   * 导航到首页
   */
  const navigateToHome = (): void => {
    router.push(homePath.value)
  }

  /**
   * 切换菜单显示/隐藏
   */
  const toggleMenuVisibility = (): void => {
    settingStore.setMenuOpen(!menuOpen.value)

    // 移动端模态框控制逻辑
    if (isMobileScreen.value) {
      if (!menuOpen.value) {
        // 菜单即将打开，立即显示模态框
        showMobileModal.value = true
      } else {
        // 菜单即将关闭，延迟隐藏模态框确保动画完成
        delayHideMobileModal()
      }
    }
  }

  /**
   * 处理菜单关闭（来自子组件）
   */
  const handleMenuClose = (): void => {
    if (isMobileScreen.value) {
      settingStore.setMenuOpen(false)
      delayHideMobileModal()
    }
  }

  /**
   * 切换双列菜单模式
   */
  const toggleDualMenuMode = (): void => {
    settingStore.setDualMenuShowText(!dualMenuShowText.value)
  }

  const handleFirstLevelHover = (menu: AppRouteRecord): void => {
    if (!isDualMenu.value || isMobileScreen.value) return
    hoveredFirstLevelPath.value = menu.path
    dualSubmenuVisible.value = true
    cancelDualSubmenuHide()
  }

  const { start: scheduleDualSubmenuHide, stop: cancelDualSubmenuHide } = useTimeoutFn(
    () => {
      if (!dualMenuPinned.value && isDualMenu.value && !isMobileScreen.value) {
        dualSubmenuVisible.value = false
      }
    },
    220,
    { immediate: false }
  )

  const toggleDualMenuPinned = (): void => {
    settingStore.setDualMenuPinned(!dualMenuPinned.value)
    dualSubmenuVisible.value = true
    cancelDualSubmenuHide()
  }

  watch(
    () => route.path,
    () => {
      hoveredFirstLevelPath.value = undefined
      dualSubmenuVisible.value = true
    }
  )

  /**
   * 监听窗口尺寸变化，自动处理移动端菜单
   */
  watch(width, (newWidth) => {
    if (newWidth < MOBILE_BREAKPOINT) {
      settingStore.setMenuOpen(false)
      if (!menuOpen.value) {
        showMobileModal.value = false
      }
    } else {
      showMobileModal.value = false
    }
  })

  /**
   * 监听菜单开关状态变化
   */
  watch(menuOpen, (isMenuOpen: boolean) => {
    if (!isMobileScreen.value) {
      // 大屏幕设备上，模态框始终隐藏
      showMobileModal.value = false
    } else {
      // 小屏幕设备上，根据菜单状态控制模态框
      if (isMenuOpen) {
        // 菜单打开时立即显示模态框
        showMobileModal.value = true
      } else {
        // 菜单关闭时延迟隐藏模态框，确保动画完成
        delayHideMobileModal()
      }
    }
  })
</script>

<style lang="scss" scoped>
  @use './style';
</style>

<style lang="scss">
  @use './theme';

  .layout-sidebar {
    // 展开的宽度
    .el-menu:not(.el-menu--collapse) {
      width: v-bind(menuopenwidth);
    }

    // 折叠后宽度
    .el-menu--collapse {
      width: v-bind(menuclosewidth);
    }
  }
</style>
