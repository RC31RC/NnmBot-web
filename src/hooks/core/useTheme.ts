/**
 * useTheme - 系统主题管理
 *
 * 提供完整的主题切换和管理功能，支持亮色、暗色和自动模式。
 * 自动处理主题切换时的过渡效果，确保切换流畅无闪烁。
 *
 * ## 主要功能
 *
 * 1. 主题切换 - 支持亮色、暗色、自动三种主题模式
 * 2. 自动模式 - 根据系统偏好自动切换主题
 * 3. 颜色适配 - 自动调整主题色的明暗变体（9 个层级）
 * 4. 过渡优化 - 切换时临时禁用过渡效果，避免闪烁
 * 5. 状态持久化 - 主题设置自动保存到 store
 *
 * ## 使用示例
 *
 * ```typescript
 * const { switchThemeStyles } = useTheme()
 *
 * // 切换到暗色主题
 * switchThemeStyles(SystemThemeEnum.DARK)
 *
 * // 切换到亮色主题
 * switchThemeStyles(SystemThemeEnum.LIGHT)
 *
 * // 切换到自动模式（跟随系统）
 * switchThemeStyles(SystemThemeEnum.AUTO)
 * ```
 *
 * @module useTheme
 * @author Art Design Pro Team
 */

import { useSettingStore } from '@/store/modules/setting'
import { SystemThemeEnum } from '@/enums/appEnum'
import AppConfig from '@/config'
import { setElementThemeColor } from '@/utils/ui'
import { useMediaQuery } from '@vueuse/core'
import { watch } from 'vue'

const systemDarkQuery = '(prefers-color-scheme: dark)'

export function useTheme() {
  const settingStore = useSettingStore()

  const switchThemeStyles = (mode: SystemThemeEnum) => {
    const isDark =
      mode === SystemThemeEnum.AUTO
        ? window.matchMedia(systemDarkQuery).matches
        : mode === SystemThemeEnum.DARK
    const theme = isDark ? SystemThemeEnum.DARK : SystemThemeEnum.LIGHT

    const style = document.createElement('style')
    style.textContent = '* { transition: none !important; }'
    document.head.appendChild(style)

    document.documentElement.classList.toggle(SystemThemeEnum.DARK, isDark)
    settingStore.setGlopTheme(theme, mode)
    setElementThemeColor(settingStore.systemThemeColor)

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        style.remove()
      })
    })
  }

  return { switchThemeStyles }
}

/**
 * 初始化主题系统
 */
export function initializeTheme() {
  const settingStore = useSettingStore()
  const { switchThemeStyles } = useTheme()
  if (!AppConfig.systemMainColor.includes(settingStore.systemThemeColor)) {
    settingStore.systemThemeColor = AppConfig.systemMainColor[0]
  }
  switchThemeStyles(settingStore.systemThemeMode)
  document.documentElement.style.setProperty('--custom-radius', `${settingStore.customRadius}rem`)

  watch(useMediaQuery(systemDarkQuery), () => {
    if (settingStore.systemThemeMode === SystemThemeEnum.AUTO) {
      switchThemeStyles(SystemThemeEnum.AUTO)
    }
  })
}
