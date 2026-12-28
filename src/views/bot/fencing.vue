<template>
  <section class="art-card p-5">
    <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div>
        <h2 class="m-0 text-lg font-medium">击剑道具</h2>
        <p class="mt-1 text-sm text-g-600"
          >所有群共用商店。修改仅对新购买生效。背包保留入包时的图标、等级和效果。价格不超过 15
          金币的在售非宝箱道具可在对战时掉落。</p
        >
      </div>
      <div class="flex gap-2">
        <ElButton :loading="loading" @click="load">刷新</ElButton>
        <ElButton v-if="canEdit" type="primary" @click="open()">新增道具</ElButton>
      </div>
    </div>
    <ElTable v-loading="loading" :data="items" row-key="id" stripe>
      <ElTableColumn prop="id" label="编号" width="80" />
      <ElTableColumn label="道具" min-width="170">
        <template #default="{ row }">
          <span class="mr-2 text-xl">{{ row.icon }}</span
          >{{ row.name }}
        </template>
      </ElTableColumn>
      <ElTableColumn label="效果" min-width="130">
        <template #default="{ row }">{{ effects[row.effect as FencingItem['effect']] }}</template>
      </ElTableColumn>
      <ElTableColumn label="等级" width="90">
        <template #default="{ row }">{{ fixedEffect(row.effect) ? '固定' : row.tier }}</template>
      </ElTableColumn>
      <ElTableColumn prop="price" label="金币价格" width="110" />
      <ElTableColumn label="状态" width="110">
        <template #default="{ row }">
          <ElTag :type="row.enabled ? 'success' : 'info'">{{
            row.enabled ? '在售' : '已下架'
          }}</ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn v-if="canEdit" label="操作" width="100" fixed="right">
        <template #default="{ row }"
          ><ElButton link type="primary" @click="open(row)">编辑</ElButton></template
        >
      </ElTableColumn>
    </ElTable>
    <ElDialog
      v-model="visible"
      :title="draft.id ? '编辑道具' : '新增道具'"
      width="min(480px, 92vw)"
      destroy-on-close
    >
      <ElForm label-width="94px" :model="draft" :disabled="saving">
        <ElFormItem label="名称" required
          ><ElInput v-model.trim="draft.name" maxlength="24" show-word-limit
        /></ElFormItem>
        <ElFormItem label="图标" required>
          <ElSelect v-model="draft.icon" allow-create filterable placeholder="选择或输入单个表情">
            <ElOption v-for="icon in icons" :key="icon" :label="icon" :value="icon" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="效果">
          <ElSelect v-model="draft.effect"
            ><ElOption v-for="(label, key) in effects" :key="key" :value="key" :label="label"
          /></ElSelect>
        </ElFormItem>
        <ElFormItem v-if="!fixedEffect(draft.effect)" label="等级"
          ><ElInputNumber v-model="draft.tier" :min="1" :max="5" :precision="0"
        /></ElFormItem>
        <ElFormItem label="金币价格"
          ><ElInputNumber v-model="draft.price" :min="1" :max="1000000" :precision="0"
        /></ElFormItem>
        <ElFormItem label="上架"><ElSwitch v-model="draft.enabled" /></ElFormItem>
        <ElAlert :closable="false" type="info" :title="notes[draft.effect]" />
      </ElForm>
      <template #footer>
        <ElButton :disabled="saving" @click="visible = false">取消</ElButton>
        <ElButton
          v-if="canEdit"
          :loading="saving"
          type="primary"
          :disabled="!draft.name || !draft.icon || !draft.price || !draft.tier"
          @click="save"
          >保存</ElButton
        >
      </template>
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
  import { computed, ref, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { useAuth } from '@/hooks/core/useAuth'
  import { fetchFencingItems, saveFencingItem, type FencingItem } from '@/api/bot-fencing'

  defineOptions({ name: 'BotFencing' })
  const { hasAuth } = useAuth()
  const canEdit = computed(() => hasAuth('bot:fencing:update'))
  const icons = [
    '🪢',
    '⛓️',
    '🛡️',
    '🏰',
    '🔑',
    '🕯️',
    '➰',
    '🔴',
    '🧊',
    '🧪',
    '🧲',
    '🪞',
    '🎲',
    '⚡',
    '🔰',
    '🎁',
    '💎',
    '🔮',
    '⚔️',
    '💉',
    '⏩',
    '🩸',
    '🕸️',
    '🪙',
    '💠',
    '🔥',
    '🔋'
  ]
  const effects = {
    CAPTURE: '收服',
    SHIELD: '保护',
    RELEASE: '解契并保护',
    EXTEND: '巩固契约',
    SHRINK: '缩短 20 cm',
    GROW: '增长 20 cm',
    MAGNET: '幸运磁铁',
    MIRROR: '反射镜',
    DICE: '命运骰子',
    RAGE: '狂暴药剂',
    GUARD: '一次性护盾',
    HASTE: '追击令',
    SIPHON: '虹吸针',
    CHEST: '神秘宝箱',
    LIFE_STEAL: '吸血',
    CURSE: '诅咒',
    DOUBLE_COINS: '双倍金币',
    CRIT_IMMUNITY: '免疫暴击',
    COMBO_RUSH: '急进猛突',
    ADRENALINE: '逆境回能'
  } satisfies Record<FencingItem['effect'], string>
  const notes = {
    MAGNET: '接下来 3 场基础增长概率 75%，战场事件可能改变方向。仅本人使用。',
    MIRROR: '反射一次其他玩家使用的缩短药水。优先于一次性护盾触发。',
    DICE: '自己随机增减 1～30 cm，达到边界仍会消耗。',
    RAGE: '下一场双方必定暴击。冷却或保护拦截时保留效果。',
    GUARD: '抵挡一次有效的收服、巩固、缩短、虹吸或诅咒攻击，同时消耗攻击道具。',
    HASTE: '仅清除自己的对战冷却，不能解除保护。无冷却时保留道具。',
    SIPHON: '从比自己长的玩家转移最多 6 cm，最多转移双方差值。受保护时不可用，可被护盾抵挡。',
    CHEST: '随机获得一件在售的非宝箱道具。没有可选道具时保留宝箱。',
    SHRINK:
      '缩短 20 cm，最低 −100 cm。默认对自己使用，也可 @ 一名未受保护的玩家。到达下限时保留道具。',
    GROW: '增长 20 cm，最高 100 cm。默认对自己使用，也可 @ 一名未受保护的玩家。到达上限时保留道具。',
    CAPTURE: '目标须已领取、长度为负且未受保护。等级越高成功率越高，收服失败也消耗一件。',
    SHIELD: '每级保护 1 小时，保护期间不能对战、被收服或被巩固契约。已有契约仍然有效。',
    EXTEND: '仅能延长自己持有的有效契约，每级增加 1 小时，剩余时间最多 48 小时。',
    RELEASE: '立即解除本人契约并获得与等级相同小时数的保护。',
    LIFE_STEAL: '本人参战 3 场内，对手实际缩短时额外转移最多 3 cm 给自己。双方同时触发则抵消。',
    CURSE:
      '须 @ 一名对手，接下来 3 场基础增长概率降至 25%。与幸运磁铁同时生效时为 50%。可被护盾抵挡，双方均须未受保护。',
    DOUBLE_COINS: '接下来 5 场，本人参战和额外对战奖励的金币翻倍。签到、积分和道具掉落数量不变。',
    CRIT_IMMUNITY: '抵挡一次暴击或超级暴击造成的缩短。没有实际损失时保留。',
    COMBO_RUSH:
      '本人接下来 5 场的普通增长有机会提升为 6～10 cm。概率从 10% 起，每场增加 10 个百分点，最高 50%。',
    ADRENALINE:
      '接下来 5 场，每净缩短 1 cm 获得 1 金币，每场最多 5 金币。按免疫和吸血结算后的实际变化计算，可与双倍金币叠加。'
  } satisfies Record<FencingItem['effect'], string>
  const items = ref<FencingItem[]>([])
  const saving = ref(false)
  const visible = ref(false)
  const loading = ref(false)
  const initial: FencingItem = {
    name: '',
    icon: '🎁',
    effect: 'SHIELD',
    tier: 1,
    price: 1,
    enabled: false,
    version: 0
  }
  const draft = ref({ ...initial })

  function fixedEffect(effect: FencingItem['effect']) {
    return !['CAPTURE', 'EXTEND', 'SHIELD', 'RELEASE'].includes(effect)
  }

  function open(item = initial) {
    draft.value = { ...item }
    visible.value = true
  }

  async function load() {
    if (loading.value || !hasAuth('bot:fencing:view')) return
    loading.value = true
    try {
      items.value = await fetchFencingItems()
    } finally {
      loading.value = false
    }
  }

  async function save() {
    if (saving.value || !canEdit.value) return
    saving.value = true
    try {
      await saveFencingItem({
        ...draft.value,
        tier: fixedEffect(draft.value.effect) ? 1 : draft.value.tier
      })
      visible.value = false
      ElMessage.success('道具已保存')
      await load()
    } finally {
      saving.value = false
    }
  }
  onMounted(load)
</script>
