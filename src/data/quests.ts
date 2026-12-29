import { DifficultyId, QuestDef } from '../types';

const DIFF_LABELS: Record<DifficultyId, string> = {
  normal: '标准试炼',
  nightmare: '噩梦深渊',
  hell: '地狱狂潮'
};

function makeWaveMilestones(): QuestDef[] {
  const list: QuestDef[] = [];
  const tiers: Array<{ wave: number; rewards: Record<DifficultyId, number>; icon: string }> = [
    { wave: 5, rewards: { normal: 18, nightmare: 30, hell: 48 }, icon: '🛡️' },
    { wave: 10, rewards: { normal: 40, nightmare: 70, hell: 115 }, icon: '⚔️' },
    { wave: 15, rewards: { normal: 60, nightmare: 100, hell: 160 }, icon: '🔥' },
    { wave: 20, rewards: { normal: 110, nightmare: 185, hell: 290 }, icon: '👑' }
  ];

  for (const t of tiers) {
    for (const diff of ['normal', 'nightmare', 'hell'] as DifficultyId[]) {
      list.push({
        id: `ms_w${t.wave}_${diff}`,
        category: 'milestone',
        icon: t.icon,
        name: `${DIFF_LABELS[diff]} · 存活第 ${t.wave} 波`,
        desc: `在「${DIFF_LABELS[diff]}」或更高难度中抵达并完成第 ${t.wave} 波试炼`,
        rewardShards: t.rewards[diff],
        target: t.wave,
        difficultyId: diff,
        metric: 'wave_reached'
      });
    }
  }
  return list;
}

export const MILESTONE_QUESTS: QuestDef[] = makeWaveMilestones();

export const ACHIEVEMENT_QUESTS: QuestDef[] = [
  {
    id: 'ach_perfect_pickup',
    category: 'achievement',
    icon: '🧲',
    name: '完美清道夫',
    desc: '任意波次结束时保持拾取回收率 ≥ 95%（颗粒归仓！）',
    rewardShards: 35,
    target: 1,
    metric: 'perfect_pickup'
  },
  {
    id: 'ach_first_t4',
    category: 'achievement',
    icon: '✨',
    name: '神兵锻造师',
    desc: '在商店中成功合成出 1 把 T4 传说级武器',
    rewardShards: 40,
    target: 1,
    metric: 'tier4_merge'
  },
  {
    id: 'ach_combo_60',
    category: 'achievement',
    icon: '🔥',
    name: '无双割草机',
    desc: '单局达成 60 连杀（60 COMBO）',
    rewardShards: 35,
    target: 60,
    metric: 'max_combo'
  },
  {
    id: 'ach_combo_120',
    category: 'achievement',
    icon: '💥',
    name: '深渊杀神',
    desc: '单局达成 120 连杀（120 COMBO）',
    rewardShards: 70,
    target: 120,
    metric: 'max_combo'
  },
  {
    id: 'ach_barrels_20',
    category: 'achievement',
    icon: '💣',
    name: '爆破艺术大师',
    desc: '累计引爆 20 次地图元素爆裂桶 / 孢囊 / 晶核',
    rewardShards: 40,
    target: 20,
    metric: 'barrels_exploded'
  },
  {
    id: 'ach_seals_5',
    category: 'achievement',
    icon: '🗿',
    name: '封印破除者',
    desc: '累计守住 5 次地图随机「封印魔碑」精英挑战',
    rewardShards: 55,
    target: 5,
    metric: 'seals_run'
  },
  {
    id: 'ach_endless_25',
    category: 'achievement',
    icon: '♾️',
    name: '无尽深渊行者',
    desc: '在无尽模式中存活突破至第 25 波',
    rewardShards: 120,
    target: 25,
    metric: 'endless_wave'
  },
  {
    id: 'ach_hero_paladin',
    category: 'achievement',
    icon: '🛡️',
    name: '圣殿荣耀',
    desc: '使用「圣骑士」通关第 10 波',
    rewardShards: 40,
    target: 10,
    heroId: 'paladin',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_archmage',
    category: 'achievement',
    icon: '🔮',
    name: '奥术至高',
    desc: '使用「秘法师」通关第 10 波',
    rewardShards: 40,
    target: 10,
    heroId: 'archmage',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_ranger',
    category: 'achievement',
    icon: '🏹',
    name: '逐风传奇',
    desc: '使用「游侠」通关第 10 波',
    rewardShards: 40,
    target: 10,
    heroId: 'ranger',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_assassin',
    category: 'achievement',
    icon: '🗡️',
    name: '血月魅影',
    desc: '使用「暗影刺客」通关第 10 波',
    rewardShards: 40,
    target: 10,
    heroId: 'assassin',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_necromancer',
    category: 'achievement',
    icon: '💀',
    name: '亡灵君主',
    desc: '使用「死灵法师」通关第 10 波',
    rewardShards: 45,
    target: 10,
    heroId: 'necromancer',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_berserker',
    category: 'achievement',
    icon: '🪓',
    name: '不灭狂战',
    desc: '使用「狂战士」通关第 10 波',
    rewardShards: 45,
    target: 10,
    heroId: 'berserker',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_artificer',
    category: 'achievement',
    icon: '⚙️',
    name: '魔导大师',
    desc: '使用「机械工匠」通关第 10 波',
    rewardShards: 45,
    target: 10,
    heroId: 'artificer',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_seraph',
    category: 'achievement',
    icon: '👼',
    name: '圣域炽天',
    desc: '使用「炽天使」通关第 10 波',
    rewardShards: 45,
    target: 10,
    heroId: 'seraph',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_gambler',
    category: 'achievement',
    icon: '💰',
    name: '深渊巨贾',
    desc: '使用「贪婪商主」通关第 10 波',
    rewardShards: 50,
    target: 10,
    heroId: 'gambler',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_chronomancer',
    category: 'achievement',
    icon: '⏳',
    name: '时序主宰',
    desc: '使用「时空魔导」通关第 10 波',
    rewardShards: 50,
    target: 10,
    heroId: 'chronomancer',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_bloodmancer',
    category: 'achievement',
    icon: '🩸',
    name: '猩红女皇',
    desc: '使用「猩红血魔」通关第 10 波',
    rewardShards: 55,
    target: 10,
    heroId: 'bloodmancer',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_colossus',
    category: 'achievement',
    icon: '⚔️',
    name: '三兵巨神',
    desc: '使用「巨像剑圣」通关第 10 波',
    rewardShards: 55,
    target: 10,
    heroId: 'colossus',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_juggernaut',
    category: 'achievement',
    icon: '🔥',
    name: '无兵战神',
    desc: '使用「炼狱怒牛」通关第 10 波',
    rewardShards: 65,
    target: 10,
    heroId: 'juggernaut',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_arcanist',
    category: 'achievement',
    icon: '⚡',
    name: '禁咒至尊',
    desc: '使用「禁咒贤者」通关第 10 波',
    rewardShards: 65,
    target: 10,
    heroId: 'arcanist',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_plaguedoctor',
    category: 'achievement',
    icon: '☠️',
    name: '瘟疫使徒',
    desc: '使用「瘟疫医生」通关第 10 波',
    rewardShards: 60,
    target: 10,
    heroId: 'plaguedoctor',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_gunslinger',
    category: 'achievement',
    icon: '🎯',
    name: '午时死神',
    desc: '使用「孤胆枪神」通关第 10 波',
    rewardShards: 60,
    target: 10,
    heroId: 'gunslinger',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_mirage',
    category: 'achievement',
    icon: '👥',
    name: '万象剑圣',
    desc: '使用「幻影剑圣」通关第 10 波',
    rewardShards: 60,
    target: 10,
    heroId: 'mirage',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_shaman',
    category: 'achievement',
    icon: '⚡',
    name: '万灵雷尊',
    desc: '使用「荒漠先知」通关第 10 波',
    rewardShards: 60,
    target: 10,
    heroId: 'shaman',
    metric: 'hero_wave10'
  }
];

export const BOUNTY_POOL: QuestDef[] = [
  {
    id: 'bty_kills_180',
    category: 'bounty',
    icon: '💀',
    name: '清剿悬赏',
    desc: '累计击杀 180 名深渊怪物（可跨局累计）',
    rewardShards: 14,
    target: 180,
    metric: 'kills_run'
  },
  {
    id: 'bty_kills_400',
    category: 'bounty',
    icon: '☠️',
    name: '大清扫悬赏',
    desc: '累计击杀 400 名深渊怪物（可跨局累计）',
    rewardShards: 28,
    target: 400,
    metric: 'kills_run'
  },
  {
    id: 'bty_elites_3',
    category: 'bounty',
    icon: '⚠️',
    name: '猎杀精英悬赏',
    desc: '累计击败 3 名地图精英或 Boss',
    rewardShards: 22,
    target: 3,
    metric: 'elites_run'
  },
  {
    id: 'bty_shrines_3',
    category: 'bounty',
    icon: '⛩️',
    name: '祭坛祈福悬赏',
    desc: '累计充能激活 3 座深渊祭坛',
    rewardShards: 18,
    target: 3,
    metric: 'shrines_run'
  },
  {
    id: 'bty_barrels_6',
    category: 'bounty',
    icon: '💥',
    name: '爆裂引爆悬赏',
    desc: '累计引爆 6 次地图元素爆裂桶 / 孢囊 / 晶核',
    rewardShards: 16,
    target: 6,
    metric: 'barrels_exploded'
  },
  {
    id: 'bty_goblins_2',
    category: 'bounty',
    icon: '💰',
    name: '追缉哥布林悬赏',
    desc: '累计击杀 2 只黄金宝藏哥布林',
    rewardShards: 20,
    target: 2,
    metric: 'goblins_run'
  },
  {
    id: 'bty_seals_1',
    category: 'bounty',
    icon: '🗿',
    name: '魔碑试炼悬赏',
    desc: '累计开启并完成 1 次地图「封印魔碑」挑战',
    rewardShards: 22,
    target: 1,
    metric: 'seals_run'
  }
];

export const ALL_QUESTS: QuestDef[] = [...MILESTONE_QUESTS, ...ACHIEVEMENT_QUESTS, ...BOUNTY_POOL];

export function getQuestById(id: string): QuestDef | undefined {
  return ALL_QUESTS.find((q) => q.id === id);
}
