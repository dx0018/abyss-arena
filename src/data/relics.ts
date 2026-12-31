import { RelicDef } from '../types';

export const RELICS: RelicDef[] = [
  // T1 普通遗物
  {
    id: 'iron_buckler',
    name: '铁纹护盾',
    spriteKey: 'relic_shield',
    tier: 1,
    price: 20,
    description: '扎实可靠的黑铁圆盾，稳步提升生存底线。',
    statMods: { armor: 3, maxHp: 14 }
  },
  {
    id: 'whetstone',
    name: '暗影磨刀石',
    spriteKey: 'relic_whetstone',
    tier: 1,
    price: 20,
    description: '锋利附魔石，同时增强近战与暴击表现。',
    statMods: { meleeDamage: 4, critChance: 5 }
  },
  {
    id: 'feather_boots',
    name: '疾风羽靴',
    spriteKey: 'relic_boots',
    tier: 1,
    price: 21,
    description: '轻盈迅捷，助你从容绕开精英怪的红圈突袭。',
    statMods: { moveSpeed: 22, dodge: 5 }
  },
  {
    id: 'sapphire_drop',
    name: '蓝宝石魔滴',
    spriteKey: 'relic_mana',
    tier: 1,
    price: 19,
    description: '充盈魔力的苍蓝宝石，显著提升法力上限与回蓝。',
    statMods: { maxMp: 26, mpRegen: 1.8 }
  },
  {
    id: 'arcane_crystal',
    name: '奥术魔晶',
    spriteKey: 'relic_crystal',
    tier: 1,
    price: 21,
    description: '蕴含元素魔力，提高法术伤害与攻击覆盖范围。',
    statMods: { magicDamage: 5, rangePct: 12 }
  },
  {
    id: 'eagle_lens',
    name: '猎鹰瞄镜',
    spriteKey: 'relic_lens',
    tier: 1,
    price: 21,
    description: '大幅提升远程武器威力与索敌范围。',
    statMods: { rangedDamage: 5, rangePct: 14, critChance: 4 }
  },
  {
    id: 'lucky_clover',
    name: '深渊四叶草',
    spriteKey: 'relic_clover',
    tier: 1,
    price: 19,
    description: '提升幸运值，更容易刷出高阶武器与金色属性卡。',
    statMods: { luck: 14, pickupRange: 25 }
  },

  // T2 精良遗物（含风险收益取舍遗物）
  {
    id: 'blood_chalice',
    name: '猩红圣杯',
    spriteKey: 'relic_chalice',
    tier: 2,
    price: 36,
    description: '每次攻击有更高概率汲取生命，但略微降低护甲。',
    statMods: { lifesteal: 8, maxHp: 16, armor: -1 }
  },
  {
    id: 'storm_gloves',
    name: '狂风护手',
    spriteKey: 'relic_gloves',
    tier: 2,
    price: 38,
    description: '显著加速所有武器的挥砍、射击与施法频率。',
    statMods: { attackSpeedPct: 22, damagePct: 6 }
  },
  {
    id: 'berserker_pact',
    name: '狂战血契（诅咒）',
    spriteKey: 'relic_slayer',
    tier: 2,
    price: 34,
    cursed: true,
    description: '以脆弱肉身换取狂暴杀伤力，高手速刷首选！',
    statMods: { damagePct: 32, attackSpeedPct: 16, armor: -4, maxHp: -15 }
  },
  {
    id: 'archmage_codex',
    name: '大法师秘典',
    spriteKey: 'relic_codex',
    tier: 2,
    price: 38,
    description: '记载着无尽魔力循环的古老法典。',
    statMods: { maxMp: 40, mpRegen: 3.2, cooldownReduction: 12 },
    special: 'mana_surge',
    specialDesc: '释放主动技或大招后，返还 18% 消耗法力并爆发奥术冲击波！'
  },
  {
    id: 'spiked_plate',
    name: '荆棘重甲',
    spriteKey: 'relic_armor',
    tier: 2,
    price: 38,
    description: '重型尖刺甲胄，让你在怪群中如履平地，但略微笨重。',
    statMods: { armor: 6, maxHp: 26, moveSpeed: -10 },
    special: 'thorns',
    specialDesc: '受击时对周围敌人反弹 260% 护甲值的范围伤害。'
  },
  {
    id: 'greed_ring',
    name: '贪婪魔戒',
    spriteKey: 'relic_ring',
    tier: 2,
    price: 36,
    description: '受诅咒的财富之戒，提供稳健的波次存款利息。',
    statMods: { luck: 14, pickupRange: 40 },
    special: 'gold_interest',
    specialDesc: '每波结束时额外获得当前持有金币 10% 的利息（单枚上限 +25，多枚叠加上限 +50 金币）。'
  },
  {
    id: 'scavenger_bag',
    name: '拾荒者魔囊',
    spriteKey: 'relic_clover',
    tier: 2,
    price: 34,
    description: '深渊拾荒者的百宝袋，极大缓解未拾取掉落物的经济损失！',
    statMods: { pickupRange: 55, moveSpeed: 14 },
    special: 'scavenger_bag',
    specialDesc: '每波结束未拾取而损失金币的 55% 将存入下波赏金袋，下波击杀怪物双倍返还！'
  },
  {
    id: 'overclock_core',
    name: '魔导超频核心',
    spriteKey: 'relic_crystal',
    tier: 3,
    price: 56,
    description: '专为召唤流与机械炮台打造的超频能量核。',
    statMods: { cooldownReduction: 14, attackSpeedPct: 14, magicDamage: 6 },
    special: 'summon_overclock',
    specialDesc: '所有炮台、图腾与召唤幽魂伤害额外提高 +40%，攻击频率提升！'
  },
  {
    id: 'frost_heart',
    name: '永冻之心',
    spriteKey: 'relic_frost',
    tier: 2,
    price: 40,
    description: '以寒冰护佑自身，同时大幅缩减技能冷却。',
    statMods: { maxHp: 18, cooldownReduction: 12, magicDamage: 4, maxMp: 20 },
    special: 'frost_nova_hit',
    specialDesc: '受击时向四周释放冰霜新星，冻结减速周围敌人 2.5 秒。'
  },
  {
    id: 'assassin_cloak',
    name: '夜影披风',
    spriteKey: 'relic_cloak',
    tier: 2,
    price: 40,
    description: '将暴击与闪避推向极致。',
    statMods: { critChance: 12, critDamage: 28, dodge: 10 }
  },

  // T3 史诗遗物
  {
    id: 'glass_cannon_eye',
    name: '深渊魔眼（诅咒）',
    spriteKey: 'relic_core',
    tier: 3,
    price: 55,
    cursed: true,
    description: '禁忌的毁灭凝视：输出暴涨，但生命上限大幅削减！',
    statMods: { damagePct: 45, critChance: 15, critDamage: 45, maxHp: -28 }
  },
  {
    id: 'volatile_core',
    name: '烬爆魔核',
    spriteKey: 'relic_core',
    tier: 3,
    price: 60,
    description: '让每一次击杀都可能引爆连锁屠戮。',
    statMods: { damagePct: 16, rangePct: 12 },
    special: 'explosive_death',
    specialDesc: '击杀敌人时有 38% 概率触发尸爆，对周围敌人造成范围火焰伤害。'
  },
  {
    id: 'storm_pendant',
    name: '雷神挂坠',
    spriteKey: 'relic_pendant',
    tier: 3,
    price: 62,
    description: '暴击引动天雷，清怪与单体双双拉满。',
    statMods: { attackSpeedPct: 18, critChance: 10, mpRegen: 2.0 },
    special: 'chain_spark',
    specialDesc: '暴击时有 38% 概率额外释放一道弹射 3 次的弧形闪电。'
  },
  {
    id: 'giant_slayer',
    name: '弑神印记',
    spriteKey: 'relic_slayer',
    tier: 3,
    price: 58,
    description: '专门狩猎精英怪与地图 Boss 的古老猎魔徽章。',
    statMods: { damagePct: 14, critDamage: 26 },
    special: 'boss_slayer',
    specialDesc: '对精英怪与 Boss 造成的总伤害额外提高 +45%。'
  },
  {
    id: 'reaper_scythe_charm',
    name: '死神吊坠',
    spriteKey: 'relic_reaper',
    tier: 3,
    price: 64,
    description: '低血量敌人无处可逃。',
    statMods: { meleeDamage: 6, rangedDamage: 6, magicDamage: 6, lifesteal: 5 },
    special: 'execute_low_hp',
    specialDesc: '攻击生命低于 20% 的非 Boss 敌人时直接斩杀！'
  },

  // T4 传说遗物
  {
    id: 'abyss_crown',
    name: '深渊王冠',
    spriteKey: 'relic_crown',
    tier: 4,
    price: 96,
    description: '深渊统治者的象征，全维度碾压式强化。',
    statMods: {
      damagePct: 30,
      attackSpeedPct: 22,
      critChance: 14,
      critDamage: 38,
      maxHp: 32,
      maxMp: 35,
      armor: 5
    }
  },
  {
    id: 'phoenix_feather',
    name: '不死鸟之羽',
    spriteKey: 'relic_phoenix',
    tier: 4,
    price: 92,
    description: '蕴含生生不息的烈焰之力，兼顾极致回复、回蓝与机动。',
    statMods: {
      maxHp: 40,
      hpRegen: 3.6,
      mpRegen: 4.5,
      lifesteal: 10,
      cooldownReduction: 18,
      moveSpeed: 24
    }
  },

  // =====================================
  // 秘境与远征解锁 · 6 件传世遗物 MYTHIC UNLOCKS
  // =====================================
  {
    id: 'expedition_astrolabe',
    name: '远征者星盘',
    spriteKey: 'relic_astrolabe',
    tier: 3,
    price: 62,
    description: '远征胜利的星象仪，自动引动星穹之力轰炸战场。',
    statMods: { damagePct: 14, luck: 14, maxMp: 22 },
    special: 'starfall_periodic',
    specialDesc: '每 10 秒自动向周围敌群降下 3 颗追踪星穹陨星造成范围爆发！',
    unlockRule: {
      metric: 'expedition_clears',
      target: 1,
      label: '通关任意 1 张地图「远征 20 波」',
      labelEn: 'Clear Expedition 20 Waves on any arena'
    }
  },
  {
    id: 'hourglass_reset',
    name: '嗜血重置沙漏',
    spriteKey: 'relic_hourglass',
    tier: 3,
    price: 60,
    description: '收割敌魂可逆转时光，让大招与技能连绵不绝！',
    statMods: { cooldownReduction: 10, attackSpeedPct: 12, mpRegen: 1.4 },
    special: 'kill_cdr',
    specialDesc: '每击杀 12 名敌人，立即缩减主动技与大招当前冷却 1.2 秒！',
    unlockRule: {
      metric: 'nightmare_w10',
      target: 1,
      label: '在「噩梦深渊」或更高难度通关第 10 波',
      labelEn: 'Clear Wave 10 on Nightmare difficulty or higher'
    }
  },
  {
    id: 'hellfire_core',
    name: '地狱火环核心',
    spriteKey: 'relic_hellfire_core',
    tier: 3,
    price: 64,
    description: '炼狱狂潮熔铸的灼热内核，走过之处烈焰焚身！',
    statMods: { maxHp: 28, armor: 4, damagePct: 14 },
    special: 'fire_aura',
    specialDesc: '每 3.2 秒自动以自身为中心引爆 175 码炼狱火环，灼烧并震退近身敌群！',
    unlockRule: {
      metric: 'hell_w10',
      target: 1,
      label: '在「地狱狂潮」难度通关第 10 波',
      labelEn: 'Clear Wave 10 on Hellfire difficulty'
    }
  },
  {
    id: 'chi_band',
    name: '无相气劲指环',
    spriteKey: 'relic_chi_band',
    tier: 3,
    price: 58,
    description: '空手宗师留下的灵气玉环，让翻滚兼具强力反击与续航！',
    statMods: { dodge: 10, moveSpeed: 20, maxHp: 22 },
    special: 'dodge_chi',
    specialDesc: '每次闪避翻滚引爆 175 码金色气劲震退敌人，并回复 6% 最大生命！',
    unlockRule: {
      metric: 'unarmed_w10',
      target: 1,
      label: '在「空手试炼」难度或 0 武器通关第 10 波',
      labelEn: 'Clear Wave 10 on Unarmed Difficulty (0 weapons)'
    }
  },
  {
    id: 'storm_dodge_charm',
    name: '极速闪雷护符',
    spriteKey: 'relic_storm_charm',
    tier: 3,
    price: 60,
    description: '征服三境的雷霆圣物，身法所至即雷罚所向！',
    statMods: { moveSpeed: 18, critChance: 10, cooldownReduction: 8 },
    special: 'dodge_lightning',
    specialDesc: '每次闪避翻滚自动向周围 3 名敌人劈落高压追踪落雷！',
    unlockRule: {
      metric: 'cleared_maps_3',
      target: 3,
      label: '累计征服 3 张不同地图（通关第 10 波）',
      labelEn: 'Conquer 3 different arenas (Clear Wave 10)'
    }
  },
  {
    id: 'omni_chalice',
    name: '万象圣杯',
    spriteKey: 'relic_omni_chalice',
    tier: 4,
    price: 88,
    description: '六境征服者的至高圣杯，掌控商店与战场的绝对优势！',
    statMods: { damagePct: 22, maxHp: 30, armor: 4, luck: 22, pickupRange: 50 },
    special: 'free_reroll',
    specialDesc: '每波商店第 1 次刷新完全免费（0 金币且不涨价）！',
    unlockRule: {
      metric: 'cleared_maps_all',
      target: 6,
      label: '征服全部 6 张秘境地图（通关第 10 波）',
      labelEn: 'Conquer all 6 arenas (Clear Wave 10)'
    }
  }
];

export function getRelicById(id: string): RelicDef {
  return RELICS.find((r) => r.id === id) ?? RELICS[0];
}
