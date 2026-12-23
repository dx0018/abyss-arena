import { MapDef } from '../types';

export const MAPS: MapDef[] = [
  {
    id: 'whispering_woods',
    name: '幽暗森林',
    subtitle: 'Whispering Woods',
    difficulty: 1,
    difficultyLabel: '难度 ★☆☆☆ · 推荐入门',
    totalWaves: 10,
    description: '古树盘根、萤光苔藓密布的腐化森林。善用石碑掩体，引爆林间剧毒孢囊毒杀怪群！',
    hazardName: '生态交互：剧毒爆裂孢囊 & 毒雾阵',
    hazardDesc: '攻击紫色孢囊可引爆大范围剧毒新星；注意躲避地面周期滋生的绿色腐化毒圈。',
    hazardType: 'spores',
    palette: {
      bgHex: 0x0b1711,
      tileA: '#173023',
      tileB: '#102319',
      tileAccent: '#234a34',
      wallColor: '#07110c',
      fogColor: 'rgba(14, 42, 26, 0.42)',
      particleColor: 0x8cff7a,
      accentHex: '#59e88c',
      glowHex: 0x3bd974
    },
    arenaWidth: 1800,
    arenaHeight: 1200,
    enemyPool: ['slime', 'goblin', 'shadow_archer', 'treant_brute'],
    eliteId: 'elite_treant',
    bossId: 'boss_forest_lord'
  },
  {
    id: 'molten_catacombs',
    name: '熔岩地窟',
    subtitle: 'Molten Catacombs',
    difficulty: 2,
    difficultyLabel: '难度 ★★☆☆ · 炼狱试炼',
    totalWaves: 10,
    description: '岩浆暗流涌动的黑曜石地底锻炉。击碎炼狱火药桶可掀起毁天灭地的烈焰连环爆！',
    hazardName: '生态交互：炼狱爆裂桶 & 熔岩喷口',
    hazardDesc: '攻击场上火药桶可轰飞大片恶魔；地底红圈预警后会喷发高伤熔岩火柱。',
    hazardType: 'lava',
    palette: {
      bgHex: 0x1a0a09,
      tileA: '#2e1715',
      tileB: '#21100f',
      tileAccent: '#4f241a',
      wallColor: '#110606',
      fogColor: 'rgba(85, 20, 12, 0.44)',
      particleColor: 0xff823a,
      accentHex: '#ff703d',
      glowHex: 0xff5226
    },
    arenaWidth: 1800,
    arenaHeight: 1200,
    enemyPool: ['imp', 'bomber_fiend', 'flame_acolyte', 'obsidian_golem'],
    eliteId: 'elite_warlord',
    bossId: 'boss_balrog'
  },
  {
    id: 'frozen_ruins',
    name: '冰霜遗迹',
    subtitle: 'Frozen Ruins',
    difficulty: 3,
    difficultyLabel: '难度 ★★★☆ · 极寒绝境',
    totalWaves: 10,
    description: '冰雪封存的远古王城祭坛。击碎极寒晶核可冻结全场敌潮，踩踏疾风符文灵活风筝！',
    hazardName: '生态交互：极寒冰爆晶核 & 暴风阵',
    hazardDesc: '打爆冰晶核可释放大范围冰封减速冲击；踏入遗迹寒霜法阵会被冻伤减速。',
    hazardType: 'frost',
    palette: {
      bgHex: 0x091320,
      tileA: '#162b42',
      tileB: '#102033',
      tileAccent: '#254a70',
      wallColor: '#060c14',
      fogColor: 'rgba(18, 52, 88, 0.42)',
      particleColor: 0xa6ecff,
      accentHex: '#63dcff',
      glowHex: 0x3ec8ff
    },
    arenaWidth: 1800,
    arenaHeight: 1200,
    enemyPool: ['frost_skeleton', 'ice_wraith', 'frost_lancer', 'frost_giant'],
    eliteId: 'elite_death_knight',
    bossId: 'boss_lich_king'
  },
  {
    id: 'void_sanctum',
    name: '虚空圣堂',
    subtitle: 'Void Sanctum',
    difficulty: 4,
    difficultyLabel: '难度 ★★★★ · 终焉神域',
    totalWaves: 10,
    description: '悬浮于星渊裂隙之上的禁忌神殿，星界审判官与终焉虚空神皇将带来弹幕与引力终考！',
    hazardName: '生态交互：虚空坍缩球 & 引力裂隙',
    hazardDesc: '击破紫金坍缩球可聚拢并雷击敌群；小心场地生成的虚空引力漩涡拉扯！',
    hazardType: 'void',
    palette: {
      bgHex: 0x10091e,
      tileA: '#22153b',
      tileB: '#170e2b',
      tileAccent: '#3b2366',
      wallColor: '#0a0514',
      fogColor: 'rgba(58, 22, 108, 0.44)',
      particleColor: 0xd98bff,
      accentHex: '#c77dff',
      glowHex: 0xa855f7
    },
    arenaWidth: 1800,
    arenaHeight: 1200,
    enemyPool: ['void_stalker', 'void_eye', 'astral_inquisitor', 'void_colossus'],
    eliteId: 'elite_void_archon',
    bossId: 'boss_void_emperor'
  }
];

export function getMapById(id: string): MapDef {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
