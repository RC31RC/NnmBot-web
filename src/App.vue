<template>
  <ElConfigProvider
    size="default"
    :locale="locales[language]"
    :z-index="3000"
    :card="{
      shadow: 'never'
    }"
  >
    <RouterView></RouterView>
  </ElConfigProvider>
</template>

<script setup lang="ts">
  import { useEventListener } from '@vueuse/core'
  import { useUserStore } from './store/modules/user'
  import zh from 'element-plus/es/locale/lang/zh-cn'
  import en from 'element-plus/es/locale/lang/en'
  import { systemUpgrade } from './utils/sys'
  import { getRequestSession } from './utils/http'
  import { toggleTransition } from './utils/ui/animation'
  import { StorageConfig } from './utils/storage/storage-config'
  import { checkStorageCompatibility } from './utils/storage'
  import { initializeTheme } from './hooks/core/useTheme'

  const userStore = useUserStore()
  const { language } = storeToRefs(userStore)

  const locales = {
    zh: zh,
    en: en
  }

  // 其他标签页换票后同步访问令牌，切换账号或登出时重新初始化权限和路由。
  useEventListener(window, 'storage', (event) => {
    if (event.key !== StorageConfig.generateStorageKey('user') || !userStore.isLogin) return
    const stored = JSON.parse(localStorage.getItem(event.key) || '{}')
    if (stored.sessionId !== userStore.sessionId) {
      window.location.reload()
    } else if (
      stored.accessToken !== userStore.accessToken ||
      stored.info?.avatar !== userStore.info.avatar
    ) {
      userStore.$hydrate()
    }
  })

  let checkingOnInteraction = false
  useEventListener(
    window,
    ['pointerdown', 'keydown'],
    () => {
      const { isLogin, tokenRenewAt } = userStore
      if (!isLogin || tokenRenewAt > Date.now() || checkingOnInteraction) return
      checkingOnInteraction = true
      // 连续编辑等操作可能长时间不发送业务请求，同样在令牌临近过期时续期。
      void getRequestSession()
        .catch(() => undefined)
        .finally(() => (checkingOnInteraction = false))
    },
    { capture: true, passive: true }
  )

  onBeforeMount(() => {
    toggleTransition(true)
    initializeTheme()
  })

  onMounted(() => {
    checkStorageCompatibility()
    toggleTransition(false)
    systemUpgrade()
  })
</script>
