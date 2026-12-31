import Phaser from 'phaser';

export { generateMapGroundTexture, drawGrandArenaArchitecture } from './MapArt';

const rawBase = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
const BASE_URL = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

interface AnimatedSpriteSpec {
  key: string;
  w: number;
  h: number;
  mode: 'walk' | 'float' | 'heavy' | 'turret';
  glowColor?: string;
}

interface StaticSpriteSpec {
  key: string;
  w: number;
  h: number;
}

const ANIMATED_SPECS: AnimatedSpriteSpec[] = [
  // 16 HD Painted Heroes
  { key: 'hero_paladin', w: 124, h: 124, mode: 'walk', glowColor: 'rgba(255, 212, 82, 0.22)' },
  { key: 'hero_archmage', w: 124, h: 124, mode: 'float', glowColor: 'rgba(192, 107, 255, 0.24)' },
  { key: 'hero_ranger', w: 124, h: 124, mode: 'walk', glowColor: 'rgba(75, 232, 146, 0.2)' },
  { key: 'hero_assassin', w: 124, h: 124, mode: 'walk', glowColor: 'rgba(255, 61, 110, 0.22)' },
  { key: 'hero_necromancer', w: 124, h: 124, mode: 'float', glowColor: 'rgba(94, 255, 161, 0.24)' },
  { key: 'hero_berserker', w: 124, h: 124, mode: 'walk', glowColor: 'rgba(255, 77, 46, 0.22)' },
  { key: 'hero_artificer', w: 124, h: 124, mode: 'walk', glowColor: 'rgba(88, 216, 255, 0.22)' },
  { key: 'hero_seraph', w: 128, h: 128, mode: 'float', glowColor: 'rgba(255, 229, 112, 0.28)' },
  { key: 'hero_gambler', w: 124, h: 124, mode: 'walk', glowColor: 'rgba(245, 184, 54, 0.24)' },
  { key: 'hero_chronomancer', w: 126, h: 126, mode: 'float', glowColor: 'rgba(78, 230, 255, 0.26)' },
  { key: 'hero_bloodmancer', w: 124, h: 124, mode: 'float', glowColor: 'rgba(255, 56, 96, 0.26)' },
  { key: 'hero_colossus', w: 132, h: 132, mode: 'heavy', glowColor: 'rgba(255, 150, 66, 0.26)' },
  { key: 'hero_juggernaut', w: 132, h: 132, mode: 'heavy', glowColor: 'rgba(255, 100, 38, 0.3)' },
  { key: 'hero_arcanist', w: 126, h: 126, mode: 'float', glowColor: 'rgba(168, 107, 255, 0.3)' },
  { key: 'hero_plaguedoctor', w: 124, h: 124, mode: 'walk', glowColor: 'rgba(84, 240, 122, 0.26)' },
  { key: 'hero_gunslinger', w: 124, h: 124, mode: 'walk', glowColor: 'rgba(255, 186, 73, 0.24)' },
  { key: 'hero_mirage', w: 126, h: 126, mode: 'walk', glowColor: 'rgba(84, 240, 255, 0.28)' },
  { key: 'hero_shaman', w: 126, h: 126, mode: 'walk', glowColor: 'rgba(110, 255, 200, 0.26)' },
  { key: 'hero_handless', w: 126, h: 126, mode: 'float', glowColor: 'rgba(255, 217, 102, 0.3)' },
  { key: 'hero_pacifist', w: 126, h: 126, mode: 'float', glowColor: 'rgba(125, 255, 203, 0.28)' },
  { key: 'hero_slime_king', w: 126, h: 126, mode: 'heavy', glowColor: 'rgba(84, 255, 136, 0.3)' },
  { key: 'hero_cyber_ninja', w: 126, h: 126, mode: 'walk', glowColor: 'rgba(61, 245, 255, 0.3)' },
  { key: 'hero_reaper', w: 126, h: 126, mode: 'float', glowColor: 'rgba(208, 117, 255, 0.3)' },
  { key: 'hero_golem_alchemist', w: 130, h: 130, mode: 'float', glowColor: 'rgba(102, 184, 255, 0.3)' },

  // 5 Allied Summons & Constructs
  { key: 'summon_skeleton', w: 82, h: 82, mode: 'walk', glowColor: 'rgba(94, 255, 161, 0.28)' },
  { key: 'summon_turret', w: 84, h: 84, mode: 'turret', glowColor: 'rgba(92, 232, 255, 0.26)' },
  { key: 'summon_totem', w: 84, h: 84, mode: 'float', glowColor: 'rgba(99, 245, 208, 0.3)' },
  { key: 'summon_mini_slime', w: 72, h: 72, mode: 'heavy', glowColor: 'rgba(84, 255, 136, 0.32)' },
  { key: 'summon_cyber_drone', w: 74, h: 74, mode: 'float', glowColor: 'rgba(61, 245, 255, 0.34)' },

  // Special Event Goblin
  { key: 'enemy_treasure_goblin', w: 102, h: 102, mode: 'walk', glowColor: 'rgba(255, 215, 74, 0.42)' },

  // Map 1: Whispering Woods
  { key: 'enemy_slime', w: 96, h: 96, mode: 'heavy', glowColor: 'rgba(82, 232, 98, 0.2)' },
  { key: 'enemy_goblin', w: 98, h: 98, mode: 'walk' },
  { key: 'enemy_archer', w: 98, h: 98, mode: 'walk', glowColor: 'rgba(186, 104, 255, 0.2)' },
  { key: 'enemy_treant', w: 120, h: 120, mode: 'heavy', glowColor: 'rgba(94, 255, 134, 0.18)' },
  { key: 'elite_treant', w: 152, h: 152, mode: 'heavy', glowColor: 'rgba(77, 245, 133, 0.3)' },
  { key: 'boss_forest', w: 204, h: 204, mode: 'heavy', glowColor: 'rgba(77, 255, 142, 0.38)' },

  // Map 2: Molten Catacombs
  { key: 'enemy_imp', w: 100, h: 100, mode: 'float', glowColor: 'rgba(255, 92, 46, 0.22)' },
  { key: 'enemy_bomber', w: 100, h: 100, mode: 'walk', glowColor: 'rgba(255, 136, 36, 0.3)' },
  { key: 'enemy_flame_mage', w: 100, h: 100, mode: 'walk', glowColor: 'rgba(255, 112, 36, 0.24)' },
  { key: 'enemy_golem', w: 122, h: 122, mode: 'heavy', glowColor: 'rgba(255, 98, 36, 0.26)' },
  { key: 'elite_warlord', w: 152, h: 152, mode: 'heavy', glowColor: 'rgba(255, 90, 38, 0.34)' },
  { key: 'boss_balrog', w: 208, h: 208, mode: 'heavy', glowColor: 'rgba(255, 72, 24, 0.42)' },

  // Map 3: Frozen Ruins
  { key: 'enemy_skeleton', w: 98, h: 98, mode: 'walk', glowColor: 'rgba(92, 216, 255, 0.18)' },
  { key: 'enemy_wraith', w: 102, h: 102, mode: 'float', glowColor: 'rgba(84, 210, 255, 0.28)' },
  { key: 'enemy_frost_lancer', w: 102, h: 102, mode: 'walk', glowColor: 'rgba(115, 235, 255, 0.2)' },
  { key: 'enemy_frost_giant', w: 124, h: 124, mode: 'heavy', glowColor: 'rgba(115, 226, 255, 0.22)' },
  { key: 'elite_death_knight', w: 152, h: 152, mode: 'heavy', glowColor: 'rgba(77, 216, 255, 0.34)' },
  { key: 'boss_lich', w: 204, h: 204, mode: 'float', glowColor: 'rgba(89, 233, 255, 0.4)' },

  // Map 4: Void Sanctum
  { key: 'enemy_void_stalker', w: 102, h: 102, mode: 'walk', glowColor: 'rgba(199, 125, 255, 0.24)' },
  { key: 'enemy_void_eye', w: 102, h: 102, mode: 'float', glowColor: 'rgba(224, 102, 255, 0.28)' },
  { key: 'enemy_void_bomber', w: 102, h: 102, mode: 'float', glowColor: 'rgba(235, 112, 255, 0.3)' },
  { key: 'enemy_void_colossus', w: 124, h: 124, mode: 'heavy', glowColor: 'rgba(192, 102, 255, 0.28)' },
  { key: 'elite_void_archon', w: 154, h: 154, mode: 'float', glowColor: 'rgba(217, 128, 255, 0.36)' },
  { key: 'boss_void', w: 208, h: 208, mode: 'float', glowColor: 'rgba(224, 122, 255, 0.44)' },

  // Wave 5 / 15 Dedicated Mini-Bosses & Boss Totem
  { key: 'enemy_boss_totem', w: 112, h: 124, mode: 'float', glowColor: 'rgba(88, 255, 178, 0.36)' },
  { key: 'miniboss_forest_fox', w: 168, h: 168, mode: 'walk', glowColor: 'rgba(88, 255, 168, 0.36)' },
  { key: 'miniboss_magma_twins', w: 174, h: 174, mode: 'heavy', glowColor: 'rgba(255, 108, 36, 0.38)' },
  { key: 'miniboss_frost_siren', w: 168, h: 168, mode: 'float', glowColor: 'rgba(110, 232, 255, 0.36)' },
  { key: 'miniboss_void_phantom', w: 170, h: 170, mode: 'float', glowColor: 'rgba(196, 112, 255, 0.38)' },

  // Map 5: Sunken Dunes (葬神黄金沙海)
  { key: 'enemy_sand_scarab', w: 98, h: 98, mode: 'walk', glowColor: 'rgba(255, 196, 68, 0.24)' },
  { key: 'enemy_mummy_priest', w: 102, h: 102, mode: 'walk', glowColor: 'rgba(126, 255, 156, 0.26)' },
  { key: 'enemy_anubis_guard', w: 124, h: 124, mode: 'heavy', glowColor: 'rgba(255, 196, 78, 0.24)' },
  { key: 'enemy_dune_raider', w: 100, h: 100, mode: 'walk', glowColor: 'rgba(242, 184, 92, 0.2)' },
  { key: 'miniboss_pharaoh', w: 172, h: 172, mode: 'float', glowColor: 'rgba(255, 212, 78, 0.38)' },
  { key: 'boss_sun_emperor', w: 212, h: 212, mode: 'heavy', glowColor: 'rgba(255, 190, 52, 0.45)' },

  // Map 6: Blood Cathedral (绯红血月圣殿)
  { key: 'enemy_blood_bat', w: 102, h: 102, mode: 'float', glowColor: 'rgba(255, 58, 92, 0.26)' },
  { key: 'enemy_crimson_cleric', w: 104, h: 104, mode: 'walk', glowColor: 'rgba(255, 72, 104, 0.28)' },
  { key: 'enemy_gargoyle_knight', w: 124, h: 124, mode: 'heavy', glowColor: 'rgba(210, 90, 110, 0.22)' },
  { key: 'enemy_blood_cultist', w: 102, h: 102, mode: 'walk', glowColor: 'rgba(255, 48, 84, 0.28)' },
  { key: 'miniboss_vampire_duke', w: 170, h: 170, mode: 'walk', glowColor: 'rgba(255, 52, 92, 0.38)' },
  { key: 'boss_crimson_queen', w: 214, h: 214, mode: 'float', glowColor: 'rgba(255, 42, 88, 0.46)' }
];

const WEAPON_KEYS = [
  'wpn_broadsword', 'wpn_dagger', 'wpn_axe', 'wpn_lance', 'wpn_scythe',
  'wpn_hammer', 'wpn_katana', 'wpn_flail', 'wpn_holy_greatsword', 'wpn_blood_claws',
  'wpn_aegis_shield', 'wpn_bow', 'wpn_crossbow', 'wpn_venom_knife', 'wpn_shotgun',
  'wpn_boomerang', 'wpn_shuriken', 'wpn_ballista', 'wpn_gatling', 'wpn_acid_cannon',
  'wpn_sniper', 'wpn_flame_staff', 'wpn_thunder_scepter', 'wpn_frost_tome', 'wpn_void_orb',
  'wpn_soul_wand', 'wpn_chakram', 'wpn_dragon_breath', 'wpn_bone_staff', 'wpn_storm_totem',
  'wpn_astral_blade', 'wpn_plasma_twins', 'wpn_crimson_harp', 'wpn_solar_scepter',
  'wpn_void_prism', 'wpn_rift_cannon'
];

const RELIC_KEYS = [
  'relic_shield', 'relic_whetstone', 'relic_boots', 'relic_mana', 'relic_crystal',
  'relic_lens', 'relic_clover', 'relic_chalice', 'relic_gloves', 'relic_codex',
  'relic_armor', 'relic_ring', 'relic_frost', 'relic_cloak', 'relic_core',
  'relic_pendant', 'relic_slayer', 'relic_reaper', 'relic_crown', 'relic_phoenix',
  'relic_astrolabe', 'relic_hourglass', 'relic_hellfire_core', 'relic_chi_band',
  'relic_storm_charm', 'relic_omni_chalice'
];

const STATIC_SPECS: StaticSpriteSpec[] = [
  ...WEAPON_KEYS.map((key) => ({ key, w: 72, h: 72 })),
  ...RELIC_KEYS.map((key) => ({ key, w: 64, h: 64 })),
  { key: 'pickup_xp', w: 30, h: 30 },
  { key: 'pickup_mana', w: 30, h: 30 },
  { key: 'pickup_gold', w: 28, h: 28 },
  { key: 'pickup_heart', w: 36, h: 36 },
  { key: 'pickup_chest', w: 58, h: 58 },
  { key: 'pillar_spores_a', w: 162, h: 186 },
  { key: 'pillar_spores_b', w: 148, h: 178 },
  { key: 'pillar_lava_a', w: 148, h: 182 },
  { key: 'pillar_lava_b', w: 148, h: 178 },
  { key: 'pillar_frost_a', w: 146, h: 180 },
  { key: 'pillar_frost_b', w: 156, h: 182 },
  { key: 'pillar_void_a', w: 146, h: 182 },
  { key: 'pillar_void_b', w: 148, h: 180 },
  { key: 'pillar_sand_a', w: 148, h: 186 },
  { key: 'pillar_sand_b', w: 148, h: 184 },
  { key: 'pillar_blood_a', w: 148, h: 186 },
  { key: 'pillar_blood_b', w: 156, h: 182 },
  { key: 'barrel_spores', w: 72, h: 72 },
  { key: 'barrel_lava', w: 72, h: 72 },
  { key: 'barrel_frost', w: 72, h: 72 },
  { key: 'barrel_void', w: 72, h: 72 },
  { key: 'barrel_sand', w: 74, h: 74 },
  { key: 'barrel_blood', w: 74, h: 74 },
  { key: 'interact_loot_crystal', w: 74, h: 74 },
  { key: 'prop_cursed_seal', w: 108, h: 124 },
  { key: 'prop_alchemist', w: 106, h: 118 },
  { key: 'prop_forest_mushrooms', w: 54, h: 54 }
];

const GROUND_IDS = [
  'whispering_woods',
  'molten_catacombs',
  'frozen_ruins',
  'sunken_dunes',
  'blood_cathedral',
  'void_sanctum'
];

export function getSpriteDataUrl(key: string): string {
  return `${BASE_URL}sprites/${key}.png`;
}

/**
 * Preloads all 111 HD painted dark-fantasy sprites and seamless biome floor tiles.
 */
export function preloadAllHdAssets(scene: Phaser.Scene): void {
  for (const spec of ANIMATED_SPECS) {
    scene.load.image(`__hd_${spec.key}`, `${BASE_URL}sprites/${spec.key}.png`);
  }
  for (const spec of STATIC_SPECS) {
    scene.load.image(`__hd_${spec.key}`, `${BASE_URL}sprites/${spec.key}.png`);
  }
  for (const mapId of GROUND_IDS) {
    scene.load.image(`__hd_ground_${mapId}`, `${BASE_URL}sprites/ground_${mapId}.jpg`);
  }
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return [c, ctx];
}

function getSourceImage(scene: Phaser.Scene, rawKey: string): HTMLImageElement | HTMLCanvasElement | null {
  if (!scene.textures.exists(rawKey)) return null;
  const src = scene.textures.get(rawKey).getSourceImage();
  return (src as HTMLImageElement | HTMLCanvasElement) ?? null;
}

/**
 * Renders 4 smooth 2.5D skeletal breathing/stride/hover frames from each HD painted sprite!
 * Uses 20 horizontal slices so upper body leans & bobs while lower body/legs/robe-hem stride organically.
 */
function buildAnimatedEntityFrames(scene: Phaser.Scene, spec: AnimatedSpriteSpec): void {
  const img = getSourceImage(scene, `__hd_${spec.key}`);
  if (!img) return;

  const { key, w, h, mode, glowColor } = spec;
  const srcW = img.width || w;
  const srcH = img.height || h;

  // Pre-scale source cleanly to target (w, h) once for ultra-crisp Lanczos/high-smoothing quality
  const [baseScaled, baseScaledCtx] = makeCanvas(w, h);
  const pad = Math.round(w * 0.04);
  const availW = w - pad * 2;
  const availH = h - pad * 2;
  const fit = Math.min(availW / srcW, availH / srcH);
  const drawW = srcW * fit;
  const drawH = srcH * fit;
  const drawX = (w - drawW) * 0.5;
  const drawY = h - drawH - pad * 0.8;
  baseScaledCtx.drawImage(img, drawX, drawY, drawW, drawH);

  const slices = 20;
  const sliceH = h / slices;

  for (let f = 0; f < 4; f++) {
    const phase = (f / 4) * Math.PI * 2;
    const [canvas, ctx] = makeCanvas(w, h);

    if (glowColor) {
      const pulse = 0.88 + Math.sin(phase) * 0.14;
      const g = ctx.createRadialGradient(w * 0.5, h * 0.56, 2, w * 0.5, h * 0.56, w * 0.44 * pulse);
      g.addColorStop(0, glowColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    for (let s = 0; s < slices; s++) {
      const tNorm = s / (slices - 1); // 0 = top of head, 1 = bottom of feet
      let dx = 0;
      let dy = 0;
      let scaleX = 1;

      if (mode === 'float') {
        // Ethereal levitation + billowing lower cape/wings wave
        dy = Math.sin(phase) * 3.2;
        dx = Math.sin(phase - tNorm * 1.8) * (tNorm * 2.4);
        scaleX = 1 + Math.cos(phase + tNorm) * 0.022;
      } else if (mode === 'turret') {
        // Mechanical recoil/engine hum on upper turret dome, planted tripod legs
        const upperWeight = Math.max(0, 1 - tNorm * 1.35);
        dy = Math.sin(phase) * 1.4 * upperWeight;
        scaleX = 1 + Math.cos(phase) * 0.02 * upperWeight;
      } else if (mode === 'heavy') {
        // Heavy colossus/boss stomp & breathing squash-stretch
        const squash = Math.sin(phase) * 0.028;
        scaleX = 1 + squash * (1 - tNorm * 0.3);
        dy = -Math.abs(Math.sin(phase)) * 2.6 * (1 - tNorm * 0.45);
        const legZone = Math.max(0, (tNorm - 0.58) / 0.42);
        dx = Math.sin(phase) * legZone * 2.6;
      } else {
        // Heroic / monster brisk walk stride
        const bob = -Math.abs(Math.sin(phase)) * 2.6;
        const upperTilt = Math.sin(phase) * (1 - tNorm) * 1.5;
        const legZone = Math.max(0, (tNorm - 0.55) / 0.45);
        const strideShear = Math.sin(phase) * legZone * 3.1;
        dx = upperTilt * 0.45 + strideShear;
        dy = bob * (1 - legZone * 0.35);
        scaleX = 1 + Math.cos(phase) * 0.015 * (1 - legZone);
      }

      const sy = s * sliceH;
      // Overlap source/dest by 0.65px to prevent subpixel horizontal seam lines
      const sh = Math.min(h - sy, sliceH + 0.7);
      const dw = w * scaleX;
      const destX = (w - dw) * 0.5 + dx;
      const destY = sy + dy;

      ctx.drawImage(baseScaled, 0, sy, w, sh, destX, destY, dw, sh);
    }

    const frameKey = `${key}_${f}`;
    if (scene.textures.exists(frameKey)) scene.textures.remove(frameKey);
    scene.textures.addCanvas(frameKey, canvas);

    if (f === 0) {
      if (scene.textures.exists(key)) scene.textures.remove(key);
      const [bCanvas, bCtx] = makeCanvas(w, h);
      bCtx.drawImage(canvas, 0, 0);
      scene.textures.addCanvas(key, bCanvas);
    }
  }
}

function buildStaticSprite(scene: Phaser.Scene, spec: StaticSpriteSpec): void {
  const img = getSourceImage(scene, `__hd_${spec.key}`);
  if (!img) return;

  const { key, w, h } = spec;
  const [canvas, ctx] = makeCanvas(w, h);
  const srcW = img.width || w;
  const srcH = img.height || h;
  const fit = Math.min(w / srcW, h / srcH);
  const dw = srcW * fit;
  const dh = srcH * fit;
  const dx = (w - dw) * 0.5;
  const dy = key.startsWith('pillar_') || key.startsWith('prop_') ? h - dh : (h - dh) * 0.5;

  ctx.drawImage(img, dx, dy, dw, dh);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
}

export function generateAllPixelTextures(scene: Phaser.Scene): void {
  for (const spec of ANIMATED_SPECS) {
    buildAnimatedEntityFrames(scene, spec);
  }
  for (const spec of STATIC_SPECS) {
    buildStaticSprite(scene, spec);
  }
}
