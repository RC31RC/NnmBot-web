type Domain = Api.Warframe.OfficialDataDomain
type Item = Api.Warframe.OfficialRecordVO

export interface OfficialDisplayField {
  key: string
  label: string
  format?: 'text' | 'fraction' | 'percent' | 'duration' | 'count' | 'reference' | 'range'
  unit?: string
  endKey?: string
  fallbackKeys?: string[]
}

interface OfficialDisplayDefinition {
  card: OfficialDisplayField[]
  columns: OfficialDisplayField[]
}

// 每份 JSON 显式选择当前合同中的业务字段；集合在列表中只显示摘要。
export const officialDisplayDefinitions: Record<Domain, OfficialDisplayDefinition> = {
  RECIPE: {
    card: [
      { key: 'buildPrice', label: '制造费用' },
      { key: 'buildTime', label: '制造耗时', format: 'duration' },
      { key: 'num', label: '产量' },
      { key: 'ingredients', label: '材料摘要', format: 'count', unit: '项' }
    ],
    columns: [
      { key: 'resultTypeNameZh', label: '制造结果' },
      { key: 'primeSellingPrice', label: '杜卡德金币' },
      { key: 'recipeKind', label: '配方类别' }
    ]
  },
  DOJO_RECIPE: {
    card: [
      { key: 'price', label: '费用' },
      { key: 'time', label: '耗时', format: 'duration' },
      { key: 'ingredients', label: '材料摘要', format: 'count', unit: '项' },
      { key: 'guildXpValue', label: '氏族经验' }
    ],
    columns: [
      { key: 'replicatePrice', label: '复制费用' },
      { key: 'capacity', label: '容量' },
      { key: 'energy', label: '能量' },
      { key: 'techPrereq', label: '前置研究', format: 'reference' }
    ]
  },
  ABILITY: {
    card: [
      { key: 'energyRequiredToActivate', label: '启动能量' },
      { key: 'energyConsumptionOverTime', label: '持续能耗' },
      { key: 'ownerBkeys', label: '拥有者摘要', format: 'count', unit: '项' }
    ],
    columns: [{ key: 'abilityUniqueName', label: '技能标识' }]
  },
  ARCHWING: {
    card: [
      { key: 'health', label: '生命' },
      { key: 'shield', label: '护盾' },
      { key: 'armor', label: '护甲' },
      { key: 'power', label: '能量' }
    ],
    columns: [
      { key: 'sprintSpeed', label: '冲刺速度' },
      { key: 'masteryReq', label: '段位要求' },
      { key: 'abilities', label: '技能数量', format: 'count', unit: '项' }
    ]
  },
  ANIMAL: {
    card: [
      { key: 'health', label: '生命' },
      { key: 'conservation__standingReward', label: '保育声望' },
      { key: 'conservation__itemReward', label: '保育奖励摘要' }
    ],
    columns: [
      { key: 'killXPReward', label: '击杀经验' },
      { key: 'conservation__woundedAnimalReward', label: '受伤动物奖励' }
    ]
  },
  SENTINELS: {
    card: [
      { key: 'health', label: '生命' },
      { key: 'shield', label: '护盾' },
      { key: 'armor', label: '护甲' },
      { key: 'defaultWeapon', label: '默认武器', format: 'reference' }
    ],
    columns: [
      { key: 'power', label: '能量' },
      { key: 'defaultUpgrades', label: '默认升级数量', format: 'count', unit: '项' }
    ]
  },
  GEAR: {
    card: [
      { key: 'purchaseQuantity', label: '购买数量' },
      { key: 'creditsCost', label: '现金价格' },
      { key: 'platinumCost', label: '白金价格' }
    ],
    columns: [{ key: 'excludeFromMarket', label: '从商城排除' }]
  },
  RAILJACK_WEAPON: {
    card: [
      { key: 'totalDamage', label: '总伤害' },
      { key: 'criticalChance', label: '暴击率', format: 'fraction' },
      { key: 'procChance', label: '触发率', format: 'fraction' },
      { key: 'fireRate', label: '射速' }
    ],
    columns: [
      { key: 'criticalMultiplier', label: '暴击倍率' },
      { key: 'reloadTime', label: '装填时间' },
      { key: 'slot', label: '装备槽位' }
    ]
  },
  DRONES: {
    card: [
      { key: 'durability', label: '耐久' },
      { key: 'fillRate', label: '采集速率' },
      { key: 'binCapacity', label: '仓位容量' },
      { key: 'binCount', label: '仓位数量' }
    ],
    columns: [
      { key: 'repairRate', label: '修复速率' },
      { key: 'capacityMultiplier', label: '容量倍率摘要', format: 'count', unit: '项' },
      { key: 'specialities', label: '采集特长摘要', format: 'count', unit: '项' }
    ]
  },
  SHIP: {
    card: [
      { key: 'productCategory', label: '飞船类别' },
      { key: 'platinumCost', label: '白金价格' }
    ],
    columns: [{ key: 'showInInventory', label: '背包可见性' }]
  },
  WARFRAME: {
    card: [
      { key: 'health', label: '生命' },
      { key: 'shield', label: '护盾' },
      { key: 'armor', label: '护甲' },
      { key: 'power', label: '能量' }
    ],
    columns: [
      { key: 'sprintSpeed', label: '冲刺速度' },
      { key: 'masteryReq', label: '段位要求' },
      { key: 'abilities', label: '技能数量', format: 'count', unit: '项' }
    ]
  },
  WEAPON: {
    card: [
      { key: 'masteryReq', label: '段位要求' },
      { key: 'totalDamage', label: '总伤害' },
      { key: 'criticalChance', label: '暴击率', format: 'fraction' },
      { key: 'procChance', label: '触发率', format: 'fraction' }
    ],
    columns: [
      { key: 'criticalMultiplier', label: '暴击倍率' },
      { key: 'fireRate', label: '射速' },
      { key: 'magazineSize', label: '弹匣' },
      { key: 'reloadTime', label: '装填时间' },
      { key: 'range', label: '近战范围' }
    ]
  },
  AYATAN: {
    card: [
      { key: 'rarity', label: '稀有度' },
      { key: 'sockets', label: '星石孔位摘要', format: 'count', unit: '项' }
    ],
    columns: [
      { key: 'capacityCost', label: '装饰容量' },
      { key: 'dojoCapacityCost', label: '道场容量' }
    ]
  },
  BOOSTER: {
    card: [{ key: 'typeName', label: '增益定义' }],
    columns: [{ key: 'descriptionZh', label: '效果摘要' }]
  },
  BUNDLE: {
    card: [
      { key: 'platinumCost', label: '白金价格' },
      { key: 'creditsCost', label: '现金价格' },
      { key: 'components', label: '内容摘要', format: 'count', unit: '项' },
      { key: 'bundledPlatinum', label: '附赠白金' }
    ],
    columns: [
      { key: 'packageDiscount', label: '折扣' },
      { key: 'excludedPlatforms', label: '排除平台', format: 'count', unit: '项' },
      { key: 'giftingBonus', label: '赠礼奖励' }
    ]
  },
  CAPTURA: {
    card: [{ key: 'productCategory', label: '内容类别' }],
    columns: [{ key: 'descriptionZh', label: '场景说明' }]
  },
  COMPONENT: {
    card: [
      { key: 'productCategory', label: '部件类别' },
      { key: 'primeSellingPrice', label: '杜卡德金币' }
    ],
    columns: [{ key: 'descriptionZh', label: '部件说明' }]
  },
  CREDIT_BUNDLE: {
    card: [
      { key: 'credits', label: '现金数量' },
      { key: 'platinumCost', label: '白金价格' }
    ],
    columns: [{ key: 'definitionStatus', label: '定义解析状态' }]
  },
  CUSTOMS: {
    card: [
      { key: 'platinumCost', label: '白金价格' },
      { key: 'hexColours', label: '颜色数量', format: 'count', unit: '色' }
    ],
    columns: [
      { key: 'alwaysAvailable', label: '常驻可用' },
      { key: 'titleTag', label: '称号标签' }
    ]
  },
  DECORATION: {
    card: [
      { key: 'capacityCost', label: '容量消耗' },
      { key: 'dojoCapacityCost', label: '道场容量消耗' },
      { key: 'platinumCost', label: '白金价格' }
    ],
    columns: [{ key: 'deco', label: '装饰定义摘要' }]
  },
  FUSION_BUNDLES: {
    card: [
      { key: 'currency', label: '货币类型' },
      { key: 'quantity', label: '数量' },
      { key: 'fusionPoints', label: '融合点数' }
    ],
    columns: [{ key: 'displayNameZh', label: '本地化显示名' }]
  },
  INTERNAL_DEFINITION: {
    card: [{ key: 'itemReferences', label: '引用数量', format: 'count', unit: '项' }],
    columns: [{ key: 'nameZh', label: '本地化名称' }]
  },
  MISC: {
    card: [
      { key: 'rarity', label: '稀有度' },
      { key: 'purchaseQuantity', label: '购买数量' },
      { key: 'primeSellingPrice', label: '杜卡德金币' }
    ],
    columns: [
      { key: 'standingBonus', label: '声望奖励' },
      { key: 'helminthSnack__type', label: 'Helminth资源类别' }
    ]
  },
  RESOURCES: {
    card: [
      { key: 'rarity', label: '稀有度' },
      { key: 'pickupQuantity__minValue', label: '拾取下限' },
      { key: 'pickupQuantity__maxValue', label: '拾取上限' }
    ],
    columns: [
      { key: 'helminthSnack__gain', label: 'Helminth收益' },
      { key: 'helminthSnack__count', label: '供给数量' }
    ]
  },
  REWARD_PACK: {
    card: [
      { key: 'components', label: '奖励候选数量', format: 'count', unit: '项' },
      { key: 'canGiveDuplicates', label: '允许重复' },
      { key: 'platinumCost', label: '白金价格' }
    ],
    columns: [
      { key: 'rarityWeightsPerRoll', label: '每轮稀有度权重摘要', format: 'count', unit: '项' }
    ]
  },
  SKIN: {
    card: [
      { key: 'productCategory', label: '外观类别' },
      { key: 'platinumCost', label: '白金价格' },
      { key: 'tradable', label: '可交易' }
    ],
    columns: [
      { key: 'requirement', label: '使用要求' },
      { key: 'excludedPlatforms', label: '排除平台', format: 'count', unit: '项' }
    ]
  },
  SONG: {
    card: [{ key: 'productCategory', label: '歌曲类别' }],
    columns: [{ key: 'descriptionZh', label: '歌曲说明' }]
  },
  SUPPLY_DROP: {
    card: [{ key: 'productCategory', label: '补给类别' }],
    columns: [{ key: 'descriptionZh', label: '补给说明' }]
  },
  MARKET_ITEM: {
    card: [
      { key: 'tags', label: '商品类别标签', format: 'count', unit: '项' },
      { key: 'ducats', label: '杜卡德金币' },
      { key: 'maxRank', label: '最高等级' },
      { key: 'vaulted', label: '入库状态' }
    ],
    columns: [
      { key: 'slug', label: '市场标识' },
      { key: 'gameRefStatus', label: '游戏映射状态' },
      { key: 'bulkTradable', label: '批量交易' }
    ]
  },
  ACHIEVEMENT: {
    card: [
      { key: 'requiredCount', label: '完成次数' },
      { key: 'hidden', label: '隐藏成就' },
      { key: 'children', label: '子成就数量', format: 'count', unit: '项' }
    ],
    columns: [{ key: 'progressIndicatorFreq', label: '进度提示频率' }]
  },
  CHALLENGE: {
    card: [
      { key: 'requiredCount', label: '完成次数' },
      { key: 'standing', label: '声望奖励' },
      { key: 'countedRewards', label: '奖励摘要', format: 'count', unit: '项' }
    ],
    columns: [{ key: 'hintZh', label: '提示摘要' }]
  },
  INTRINSIC: {
    card: [{ key: 'ranks', label: '等级数量', format: 'count', unit: '档' }],
    columns: [{ key: 'descriptionZh', label: '路线说明' }]
  },
  NIGHTWAVE: {
    card: [
      { key: 'standing', label: '声望奖励' },
      { key: 'required', label: '完成次数' },
      { key: 'itemCount', label: '奖励数量' }
    ],
    columns: [{ key: 'tipZh', label: '挑战提示' }]
  },
  IMAGE: {
    card: [
      { key: 'contentHash', label: '内容哈希' },
      { key: 'forumName', label: '论坛资源名' }
    ],
    columns: []
  },
  ITEM_LOCALIZATION: {
    card: [
      { key: 'zhName', label: '中文名' },
      { key: 'name', label: '英文名' }
    ],
    columns: [
      { key: 'zhDescription', label: '中文说明' },
      { key: 'description', label: '英文说明' }
    ]
  },
  ABILITY_OWNER_LOCALIZATION: {
    card: [
      { key: 'zhName', label: '中文名' },
      { key: 'name', label: '英文名' },
      { key: 'abilities', label: '技能数量', format: 'count', unit: '项' }
    ],
    columns: [{ key: 'zhDescription', label: '中文说明' }]
  },
  UPGRADE_LOCALIZATION: {
    card: [
      { key: 'zhName', label: '中文名' },
      { key: 'name', label: '英文名' },
      { key: 'descriptions', label: '说明行数', format: 'count', unit: '项' }
    ],
    columns: []
  },
  LANGUAGE_STRING: {
    card: [
      { key: 'zhText', label: '中文文本' },
      { key: 'text', label: '原文' }
    ],
    columns: [{ key: 'key', label: '语言键' }]
  },
  TEXT_ICON: {
    card: [
      { key: 'DIT_AGNOSTIC', label: '通用图标' },
      { key: 'DIT_PC', label: 'PC图标' },
      { key: 'DIT_AUTO', label: '自动选择图标' }
    ],
    columns: [
      { key: 'DIT_PS5', label: 'PS5图标' },
      { key: 'DIT_XBONE', label: 'Xbox图标' },
      { key: 'DIT_ANDROID', label: 'Android图标' }
    ]
  },
  BOUNTY: {
    card: [
      { key: 'stageReferences', label: '阶段引用数量', format: 'count', unit: '项' },
      { key: 'stages', label: '奖励阶段数量', format: 'count', unit: '项' }
    ],
    columns: [{ key: 'poolKey', label: '奖励池标识' }]
  },
  DROP_TABLE: {
    card: [
      { key: 'category', label: '来源类别' },
      { key: 'drawMode', label: '抽取方式' },
      { key: 'drawCount', label: '抽取次数' },
      { key: 'activationProbability', label: '激活概率', format: 'fraction' }
    ],
    columns: [
      { key: 'rewards', label: '直接奖励数量', format: 'count', unit: '项' },
      { key: 'groups', label: '奖励组数量', format: 'count', unit: '项' },
      { key: 'sourceDropChancePercent', label: '来源掉落百分数', format: 'percent' }
    ]
  },
  RELIC: {
    card: [
      { key: 'tier', label: '遗物纪元' },
      { key: 'relicCode', label: '遗物代码' },
      { key: 'states', label: '精炼状态数量', format: 'count', unit: '种' },
      { key: 'locations', label: '来源数量', format: 'count', unit: '处' }
    ],
    columns: [{ key: 'marketListings', label: '市场映射数量', format: 'count', unit: '项' }]
  },
  REWARD_POOL: {
    card: [{ key: 'stages', label: '阶段或轮次数量', format: 'count', unit: '项' }],
    columns: [{ key: 'poolKey', label: '奖励池标识' }]
  },
  ARCANE: {
    card: [
      { key: 'rarity', label: '稀有度' },
      { key: 'fusionLimit', label: '最高等级' },
      { key: 'distillPointValue', label: '分解点数' },
      { key: 'ranks', label: '等级效果数量', format: 'count', unit: '档' }
    ],
    columns: []
  },
  AVIONIC: {
    card: [
      { key: 'rarity', label: '稀有度' },
      { key: 'polarity', label: '极性' },
      { key: 'baseDrain', label: '基础消耗' },
      { key: 'fusionLimit', label: '最高等级' }
    ],
    columns: [{ key: 'upgradeType', label: '升级类别' }]
  },
  FOCUS: {
    card: [
      { key: 'baseFocusPointCost', label: '基础专精点数' },
      { key: 'fusionLimit', label: '最高等级' },
      { key: 'baseDrain', label: '基础消耗' }
    ],
    columns: [
      { key: 'upgradeType', label: '升级类别' },
      { key: 'polarity', label: '极性' }
    ]
  },
  MOD_SET: {
    card: [
      { key: 'numUpgradesInSet', label: '套装件数' },
      { key: 'members', label: '成员数量', format: 'count', unit: '项' },
      { key: 'ranks', label: '效果档位数量', format: 'count', unit: '档' }
    ],
    columns: [{ key: 'buffSet', label: '套装效果标识', format: 'reference' }]
  },
  UPGRADE: {
    card: [
      { key: 'rarity', label: '稀有度' },
      { key: 'polarity', label: '极性' },
      { key: 'baseDrain', label: '基础消耗' },
      { key: 'fusionLimit', label: '最高等级' }
    ],
    columns: [
      { key: 'type', label: '适用类别' },
      { key: 'subtype', label: '子类别' },
      { key: 'compatNameZh', label: '适用对象' },
      { key: 'isUtility', label: '功能标记' }
    ]
  },
  RIVEN_ATTRIBUTE: {
    card: [
      { key: 'effectZh', label: '属性效果' },
      { key: 'unit', label: '单位' },
      { key: 'positiveOnly', label: '仅正面' },
      { key: 'negativeOnly', label: '仅负面' }
    ],
    columns: [
      { key: 'prefix', label: '前缀' },
      { key: 'suffix', label: '后缀' },
      { key: 'exclusiveTo', label: '适用对象', format: 'count', unit: '项' },
      { key: 'valueSemantics', label: '数值语义' }
    ]
  },
  RIVEN_DEFINITION: {
    card: [
      { key: 'rarity', label: '稀有度' },
      { key: 'polarity', label: '极性' },
      { key: 'baseDrain', label: '基础消耗' },
      { key: 'fusionLimit', label: '最高等级' }
    ],
    columns: [{ key: 'availableChallenges', label: '挑战数量', format: 'count', unit: '项' }]
  },
  RIVEN_WEAPON: {
    card: [
      { key: 'disposition', label: '裂罅倾向' },
      { key: 'marketListings', label: '市场映射数量', format: 'count', unit: '项' }
    ],
    columns: []
  },
  CODEX: {
    card: [
      { key: 'reqScans', label: '所需扫描次数' },
      { key: 'secret', label: '隐藏条目' }
    ],
    columns: [
      { key: 'suit', label: '战甲引用', format: 'reference' },
      { key: 'song', label: '歌曲引用', format: 'reference' }
    ]
  },
  ENEMY: {
    card: [
      { key: 'faction', label: '阵营' },
      { key: 'baseLevel', label: '基础等级' },
      { key: 'health', label: '生命' },
      { key: 'armor', label: '护甲' }
    ],
    columns: [
      { key: 'shield', label: '护盾' },
      { key: 'codexScansRequired', label: '扫描次数' },
      { key: 'killXPReward', label: '击杀经验' }
    ]
  },
  INBOX: {
    card: [
      { key: 'message__senderZh', label: '发件人' },
      { key: 'sendOnlyOnce', label: '仅发送一次' },
      { key: 'message__attachments', label: '附件数量', format: 'count', unit: '项' },
      { key: 'message__highPriority', label: '高优先级' }
    ],
    columns: [{ key: 'message__titleZh', label: '邮件主题' }]
  },
  KEYS: {
    card: [
      { key: 'replayable', label: '可重玩' },
      { key: 'chainStages', label: '任务阶段数量', format: 'count', unit: '项' },
      { key: 'rewards', label: '奖励摘要', format: 'count', unit: '项' }
    ],
    columns: [
      { key: 'mission__minEnemyLevel', label: '敌人等级下限' },
      { key: 'mission__maxEnemyLevel', label: '敌人等级上限' }
    ]
  },
  REGION: {
    card: [
      { key: 'zhSystemName', label: '星系' },
      { key: 'missionTypeNameZh', label: '任务类型' },
      { key: 'factionNameZh', label: '阵营' }
    ],
    columns: [
      { key: 'nodeType', label: '节点类别' },
      { key: 'masteryReq', label: '段位要求' }
    ]
  },
  TILESET: {
    card: [
      { key: 'factionNameZh', label: '阵营' },
      { key: 'missionDefinitions', label: '任务定义数量', format: 'count', unit: '项' }
    ],
    columns: [{ key: 'uniqueName', label: '场景定义路径' }]
  },
  VENDOR: {
    card: [
      { key: 'items', label: '商品数量', format: 'count', unit: '项' },
      { key: 'isDynamic', label: '动态目录' },
      { key: 'isOneBinPerCycle', label: '每周期单货架' }
    ],
    columns: [
      { key: 'numItems__minValue', label: '商品数量下限' },
      { key: 'numItems__maxValue', label: '商品数量上限' }
    ]
  },
  ACTIVITY: {
    card: [
      { key: 'nameZh', label: '名称' },
      { key: 'descriptionZh', label: '说明' }
    ],
    columns: [{ key: 'nameEn', label: '英文名' }]
  },
  BOSS: {
    card: [
      { key: 'shardCategory__selection', label: '晶石选择' },
      { key: 'shardCategory__variants', label: '晶石变体数量', format: 'count', unit: '项' }
    ],
    columns: [{ key: 'nameEn', label: '英文名' }]
  },
  FACTION: {
    card: [{ key: 'index', label: '阵营编号' }],
    columns: [{ key: 'nameEn', label: '英文名' }]
  },
  FISSURE_MODIFIER: {
    card: [{ key: 'tier', label: '裂缝等级' }],
    columns: [{ key: 'nameEn', label: '英文名' }]
  },
  MISSION_TYPE: {
    card: [{ key: 'index', label: '任务类型编号' }],
    columns: [{ key: 'nameEn', label: '英文名' }]
  },
  SYNDICATE: {
    card: [
      { key: 'titles', label: '等级数量', format: 'count', unit: '项' },
      { key: 'favours', label: '兑换项数量', format: 'count', unit: '项' },
      { key: 'dailyChallenges', label: '每日挑战数量', format: 'count', unit: '项' },
      { key: 'weeklyChallenges', label: '每周挑战数量', format: 'count', unit: '项' }
    ],
    columns: [
      { key: 'initiationSacrifice__credits', label: '入会现金' },
      { key: 'dailyLimitBin', label: '每日上限定义' }
    ]
  },
  UPGRADE_TYPE: {
    card: [
      { key: 'nameZh', label: '名称' },
      { key: 'nameEn', label: '英文名' }
    ],
    columns: []
  },
  USAGE_2020: {
    card: [
      { key: 'usage', label: '使用率', format: 'fraction' },
      { key: 'platform', label: '平台' },
      { key: 'category', label: '装备类别' },
      { key: 'rank', label: '统计段位' }
    ],
    columns: [
      { key: 'year', label: '统计年份' },
      { key: 'item', label: '物品名' }
    ]
  },
  USAGE_2021: {
    card: [
      { key: 'usage', label: '使用率', format: 'fraction' },
      { key: 'platform', label: '平台' },
      { key: 'category', label: '装备类别' },
      { key: 'rank', label: '统计段位' }
    ],
    columns: [
      { key: 'year', label: '统计年份' },
      { key: 'item', label: '物品名' }
    ]
  },
  USAGE_2022: {
    card: [
      { key: 'usage', label: '使用率', format: 'fraction' },
      { key: 'platform', label: '平台' },
      { key: 'category', label: '装备类别' },
      { key: 'rank', label: '统计段位' }
    ],
    columns: [
      { key: 'year', label: '统计年份' },
      { key: 'item', label: '物品名' }
    ]
  },
  USAGE_2023: {
    card: [
      { key: 'usage', label: '使用率', format: 'fraction' },
      { key: 'platform', label: '平台' },
      { key: 'category', label: '装备类别' },
      { key: 'rank', label: '统计段位' }
    ],
    columns: [
      { key: 'year', label: '统计年份' },
      { key: 'item', label: '物品名' }
    ]
  },
  USAGE_2024: {
    card: [
      { key: 'usage', label: '使用率', format: 'fraction' },
      { key: 'platform', label: '平台' },
      { key: 'category', label: '装备类别' },
      { key: 'rank', label: '统计段位' }
    ],
    columns: [
      { key: 'year', label: '统计年份' },
      { key: 'item', label: '物品名' }
    ]
  },
  USAGE_2025: {
    card: [
      { key: 'usage', label: '使用率', format: 'fraction' },
      { key: 'platform', label: '平台' },
      { key: 'category', label: '装备类别' },
      { key: 'rank', label: '统计段位' }
    ],
    columns: [
      { key: 'year', label: '统计年份' },
      { key: 'item', label: '物品名' }
    ]
  }
}

// 同一文件的分组来自解析器生成的稳定业务键，不读取不存在的 recordType。
const sections: Partial<Record<Domain, Record<string, string>>> = {
  DOJO_RECIPE: {
    research: '研究',
    fabrications: '制造',
    rooms: '房间',
    decos: '装饰',
    colours: '颜色',
    backdrops: '背景'
  },
  NIGHTWAVE: { challenges: '挑战', rewards: '奖励' },
  BOUNTY: { definitions: '赏金定义', rewardPools: '奖励池' },
  DROP_TABLE: { contexts: '掉落来源', regionResources: '星系资源' },
  ENEMY: {
    agents: '敌人定义',
    avatars: '敌人外观',
    damageControllers: '伤害规则',
    droptables: '掉落表',
    hitProxies: '命中部位',
    aiWeapons: '敌人武器'
  },
  CODEX: { objects: '物件', loreFragments: '背景碎片', songs: '歌曲', fighterFrames: '战甲记录' },
  ACTIVITY: { conquests: '科研', descents: '下降' }
}

const firstText = (...values: unknown[]): string => {
  for (const value of values) {
    if ((typeof value === 'string' && value.trim()) || typeof value === 'number') {
      return String(value)
    }
  }
  return ''
}
const shortPath = (value: string) => value.split('/').filter(Boolean).at(-1) || value
const present = (value: unknown) => value !== undefined && value !== null && value !== ''

export function officialRecordName(item: Item): string {
  const a = item.attributes ?? {}
  if (item.domain.startsWith('USAGE_')) return firstText(a.item, item.bkey)
  if (item.domain === 'LANGUAGE_STRING') return firstText(a.key, item.bkey)
  if (item.domain === 'INBOX') {
    return firstText(
      a.message__titleZh,
      item.localizedName,
      a.message__title,
      item.officialName,
      item.bkey
    )
  }
  if (item.domain === 'FUSION_BUNDLES') {
    return firstText(
      a.displayNameZh,
      a.nameZh,
      item.localizedName,
      a.displayNameEn,
      a.name,
      item.officialName,
      item.bkey
    )
  }
  return (
    firstText(
      item.localizedName,
      a.nameZh,
      a.zhName,
      a.missionNameZh,
      a.source__nameZh,
      a.nameEn,
      item.officialName,
      a.name,
      a.poolKey,
      a.slug,
      shortPath(item.bkey)
    ) || `记录 ${item.id}`
  )
}

export function officialRecordSubtitle(item: Item): string {
  const a = item.attributes ?? {}
  const value = firstText(a.nameEn, item.officialName, a.name, a.message__title)
  return value === officialRecordName(item) || value.startsWith('/') ? '' : value
}

export function officialRecordDescription(item: Item): string {
  const a = item.attributes ?? {}
  return firstText(
    a.descriptionZh,
    a.zhDescription,
    a.message__bodyZh,
    a.descriptionEn,
    item.description
  )
}

export function officialRecordImage(item: Item): string {
  const a = item.attributes ?? {}
  const url = firstText(a.iconUrl, a.avatarUrl, a.source__iconUrl)
  return /^(https?:\/\/|\/api\/)/.test(url) ? url : ''
}

export function officialRecordSection(item: Item): string {
  return sections[item.domain]?.[item.bkey.split('/')[0] ?? ''] ?? ''
}

export function officialHasSections(domain: Domain): boolean {
  return sections[domain] !== undefined
}

const sectionFields: Partial<Record<Domain, Record<string, OfficialDisplayField[]>>> = {
  NIGHTWAVE: {
    challenges: [
      { key: 'standing', label: '声望奖励' },
      { key: 'required', label: '完成次数' },
      { key: 'tipZh', label: '挑战提示' }
    ],
    rewards: [{ key: 'itemCount', label: '奖励数量' }]
  },
  BOUNTY: {
    definitions: [{ key: 'stageReferences', label: '阶段引用数量', format: 'count' }],
    rewardPools: [{ key: 'stages', label: '奖励阶段数量', format: 'count' }]
  },
  DROP_TABLE: {
    regionResources: [
      { key: 'systemIndex', label: '星系编号' },
      { key: 'resources', label: '资源数量', format: 'count' }
    ]
  },
  ENEMY: {
    droptables: [{ key: 'stages', label: '掉落阶段数量', format: 'count' }],
    aiWeapons: [
      { key: 'criticalChance', label: '暴击率', format: 'fraction' },
      { key: 'criticalMultiplier', label: '暴击倍率' },
      { key: 'behaviours', label: '行为数量', format: 'count' }
    ],
    hitProxies: [{ key: 'hitProxies', label: '命中部位数量', format: 'count' }],
    damageControllers: [{ key: 'damageAtten', label: '伤害规则数量', format: 'count' }]
  },
  DOJO_RECIPE: {
    rooms: [
      { key: 'capacity', label: '容量' },
      { key: 'energy', label: '能量' },
      { key: 'price', label: '费用' },
      { key: 'time', label: '耗时', format: 'duration' }
    ],
    decos: [
      { key: 'capacityCost', label: '容量消耗' },
      { key: 'decoCapacity', label: '装饰容量' },
      { key: 'ingredients', label: '材料种类', format: 'count' }
    ],
    colours: [{ key: 'colour__value', label: '颜色值' }]
  }
}

const regionLevel: OfficialDisplayField = {
  key: 'minEnemyLevel',
  endKey: 'maxEnemyLevel',
  label: '敌人等级',
  format: 'range'
}
officialDisplayDefinitions.REGION.card.push(regionLevel)
// 名称字段先使用中文，缺失时显示当前合同提供的原文。
for (const field of officialDisplayDefinitions.REGION.card) {
  const fallbacks: Record<string, string[]> = {
    zhSystemName: ['systemName'],
    missionTypeNameZh: ['missionTypeName', 'missionType'],
    factionNameZh: ['factionName', 'faction']
  }
  field.fallbackKeys = fallbacks[field.key]
}

export function officialCardFields(item: Item): OfficialDisplayField[] {
  const override = sectionFields[item.domain]?.[item.bkey.split('/')[0] ?? '']
  return (override ?? officialDisplayDefinitions[item.domain].card)
    .filter(
      (field) =>
        present(fieldSource(item, field)) ||
        (field.endKey && present(item.attributes?.[field.endKey]))
    )
    .slice(0, 4)
}

export function officialTableFields(domain: Domain, group = ''): OfficialDisplayField[] {
  const definition = officialDisplayDefinitions[domain]
  const card = sectionFields[domain]?.[group] ?? definition.card
  const fields = [...card, ...definition.columns]
  return fields.filter(
    (field, index) => fields.findIndex((item) => item.key === field.key) === index
  )
}

export function officialGroupOptions(domain: Domain): { value: string; label: string }[] {
  return Object.entries(sections[domain] ?? {}).map(([value, label]) => ({ value, label }))
}

export function officialDefaultTableView(domain: Domain): boolean {
  return (
    domain.startsWith('USAGE_') ||
    [
      'LANGUAGE_STRING',
      'ITEM_LOCALIZATION',
      'ABILITY_OWNER_LOCALIZATION',
      'UPGRADE_LOCALIZATION',
      'TEXT_ICON',
      'IMAGE',
      'INTERNAL_DEFINITION',
      'FACTION',
      'MISSION_TYPE',
      'FISSURE_MODIFIER',
      'UPGRADE_TYPE'
    ].includes(domain)
  )
}

function fieldSource(item: Item, field: OfficialDisplayField): unknown {
  const a = item.attributes ?? {}
  for (const key of [field.key, ...(field.fallbackKeys ?? [])]) {
    if (present(a[key])) return a[key]
  }
  return a[field.key]
}

export function officialFieldValue(item: Item, field: OfficialDisplayField): string {
  const value = fieldSource(item, field)
  if (field.format === 'range') {
    const end = item.attributes?.[field.endKey ?? '']
    return !present(value) && !present(end)
      ? '未提供'
      : `${present(value) ? String(value) : '未提供'} ～ ${present(end) ? String(end) : '未提供'}`
  }
  if (!present(value)) return '未提供'
  if (field.format === 'count') {
    const count = Array.isArray(value)
      ? value.length
      : typeof value === 'object'
        ? Object.keys(value as object).length
        : undefined
    return count === undefined ? '未提供' : `${count} ${field.unit ?? '项'}`
  }
  if (field.format === 'fraction' || field.format === 'percent') {
    const number =
      typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
    return Number.isFinite(number)
      ? `${Number((number * (field.format === 'fraction' ? 100 : 1)).toFixed(4))}%`
      : '未提供'
  }
  if (field.format === 'duration') {
    const seconds = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(seconds) || seconds < 0) return '未提供'
    if (seconds === 0) return '0 秒'
    return (
      [
        [86400, '天'],
        [3600, '小时'],
        [60, '分钟'],
        [1, '秒']
      ]
        .reduce<{ rest: number; parts: string[] }>(
          (result, [size, unit]) => {
            const count = Math.floor(result.rest / Number(size))
            if (count) result.parts.push(`${count} ${unit}`)
            result.rest %= Number(size)
            return result
          },
          { rest: seconds, parts: [] }
        )
        .parts.join(' ') || `${seconds} 秒`
    )
  }
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (value !== null && typeof value === 'object') {
    // 即使合同将来扩展了形状，也不把原始 JSON 直接塞进摘要。
    const count = Array.isArray(value) ? value.length : Object.keys(value).length
    return `${count} 项`
  }
  const text = String(value)
  return field.format === 'reference' ? shortPath(text) : text
}
