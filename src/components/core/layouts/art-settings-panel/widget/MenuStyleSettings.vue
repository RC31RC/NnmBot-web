<template>
  <SectionTitle :title="$t('setting.menu.title')" />
  <p v-if="disabled" class="mb-3 text-xs text-g-600">{{ $t('setting.menu.unavailable') }}</p>
  <div class="setting-box-wrap">
    <div
      class="setting-item"
      v-for="(item, index) in menuThemeList"
      :key="item.theme"
      @click="switchMenuStyles(item.theme)"
    >
      <div
        class="box"
        :class="{ 'is-active': item.theme === menuThemeType }"
        :style="{
          cursor: disabled ? 'no-drop' : 'pointer'
        }"
      >
        <img :src="item.img" :alt="$t(`setting.menu.list[${index}]`)" />
      </div>
      <p class="name">{{ $t(`setting.menu.list[${index}]`) }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
  import AppConfig from '@/config'
  import SectionTitle from './SectionTitle.vue'
  import { MenuTypeEnum, type MenuThemeEnum } from '@/enums/appEnum'
  import { useSettingStore } from '@/store/modules/setting'

  const menuThemeList = AppConfig.themeList
  const settingStore = useSettingStore()
  const { menuThemeType, menuType, isDark } = storeToRefs(settingStore)
  const isTopMenu = computed(() => menuType.value === MenuTypeEnum.TOP)
  const disabled = computed(() => isTopMenu.value || isDark.value)

  // 菜单样式切换
  const switchMenuStyles = (theme: MenuThemeEnum) => {
    if (disabled.value) {
      return
    }
    settingStore.switchMenuStyles(theme)
  }
</script>
