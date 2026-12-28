<template>
  <ElFormItem label="群提醒">
    <ElCheckbox v-model="mentionAll" :disabled="disabled">@全体成员</ElCheckbox>
    <p class="text-sm text-g-600 w-full">
      勾选后仅通过 OneBot
      发送，每群只在第一条消息提醒一次。是否生效取决于机器人在群内的权限和剩余额度。
    </p>
    <ElAlert
      v-if="mentionAll && unboundGroupNames.length"
      :title="`以下群暂无支持全体提醒的绑定：${unboundGroupNames.join('、')}`"
      type="warning"
      :closable="false"
    />
  </ElFormItem>
</template>

<script setup lang="ts">
  import { computed } from 'vue'

  const mentionAll = defineModel<boolean>({ required: true })
  const props = defineProps<{
    groups: Api.BotManage.BotGroup[]
    groupIds: number[]
    disabled: boolean
  }>()

  // 此处只提示已知绑定能力，提交和实际投递时仍由后端重新检查。
  const unboundGroupNames = computed(() =>
    props.groups
      .filter(
        (group) => props.groupIds.includes(group.id) && !group.bots.some((bot) => bot.canMentionAll)
      )
      .map((group) => group.name)
  )
</script>
