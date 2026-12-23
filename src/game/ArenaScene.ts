import Phaser from 'phaser';
import {
  DifficultyDef,
  EnemyDef,
  getDifficultyById,
  MapDef,
  PlayerStats,
  RunState,
  TIER_META,
  WeaponDef,
  WeaponInstance
} from '../types';
import { getHeroById } from '../data/heroes';
import { getMapById } from '../data/maps';
import { getWeaponById, getWeaponTierCooldown, getWeaponTierDamage } from '../data/weapons';
import { ENEMIES } from '../data/enemies';
import {
  computeEffectiveStats,
  grantXp,
  hasRelicSpecial
} from './RunStateManager';
import { generateAllPixelTextures, generateMapGroundTexture } from './PixelTextures';
import { sound } from './SoundEngine';
import { locDifficulty, locEnemy, locHero, locMap, t } from './i18n';

export type WaveEventId = 'none' | 'bounty' | 'mana_storm' | 'twin_shrines' | 'volatile_arena';

export interface RadarBlip {
  x: number;
  y: number;
  kind: 'enemy' | 'elite' | 'boss' | 'goblin' | 'shrine' | 'barrel' | 'crystal' | 'chest' | 'pillar' | 'wind';
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  mpRegen: number;
  xp: number;
  xpToNext: number;
  level: number;
  pendingLevelUps: number;
  gold: number;
  wave: number;
  totalWaves: number;
  waveTimeLeft: number;
  isBossWave: boolean;
  difficultyName: string;
  difficultyColor: string;
  waveEventLabel?: string;
  kills: number;
  combo: number;
  comboTimerPct: number;
  aimMode: 'auto' | 'manual';
  dodgeCooldownLeft: number;
  dodgeCooldownMax: number;
  skillCooldownLeft: number;
  skillCooldownMax: number;
  skillManaCost: number;
  skillName: string;
  ultCooldownLeft: number;
  ultCooldownMax: number;
  ultManaCost: number;
  ultName: string;
  ultActiveLeft: number;
  frenzyBuffLeft: number;
  bossBar?: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    isBoss: boolean;
  };
  banner?: string;
  radar: {
    arenaW: number;
    arenaH: number;
    px: number;
    py: number;
    blips: RadarBlip[];
  };
}

export interface ArenaCallbacks {
  onTexturesReady: () => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onWaveCompleted: (victory: boolean) => void;
  onPlayerDefeated: () => void;
  onPauseRequested: () => void;
}

interface ActiveWeaponVisual {
  instance: WeaponInstance;
  def: WeaponDef;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  cooldown: number;
  recoil: number;
  baseAngle: number;
}

interface EnemyEntity {
  id: number;
  alive: boolean;
  def: EnemyDef;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  aura?: Phaser.GameObjects.Arc;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  displayHp: number;
  maxHp: number;
  enraged: boolean;
  animOffset: number;
  lastFrame: number;
  lastTextTime: number;
  hitFlash: number;
  stunTimer: number;
  slowTimer: number;
  slowFactor: number;
  poisonTimer: number;
  poisonDps: number;
  poisonTickAccum: number;
  aiTimer: number;
  lifeLeft?: number;
  state: 'chase' | 'telegraph' | 'charge';
  stateTimer: number;
  chargeDirX: number;
  chargeDirY: number;
  telegraphGfx?: Phaser.GameObjects.Graphics;
}

interface ProjectileEntity {
  alive: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  crit: boolean;
  knockback: number;
  pierceLeft: number;
  bouncesLeft?: number;
  boomerangState?: 'out' | 'return';
  boomerangMaxLife?: number;
  blackholeTick?: number;
  soulManaGain?: number;
  spinSpeed?: number;
  hitIds: Set<number>;
  life: number;
  color: number;
  homing?: boolean;
  aoeRadius?: number;
  slowPct?: number;
  poisonDps?: number;
  sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Arc;
}

interface OrbitingChakram {
  sprite: Phaser.GameObjects.Image;
  angle: number;
  radius: number;
  damage: number;
  crit: boolean;
  lifeLeft: number;
  hitMap: Map<number, number>;
}

interface PickupEntity {
  alive: boolean;
  kind: 'xp' | 'gold' | 'heart' | 'mana' | 'chest';
  x: number;
  y: number;
  value: number;
  sprite: Phaser.GameObjects.Image;
  magnetized: boolean;
  bobOffset: number;
}

interface GroundZone {
  alive: boolean;
  kind:
    | 'player_fire'
    | 'player_trap'
    | 'hazard_spores'
    | 'hazard_lava'
    | 'hazard_frost'
    | 'hazard_void'
    | 'enemy_slam'
    | 'player_meteor';
  x: number;
  y: number;
  radius: number;
  warnLeft: number;
  warnTotal: number;
  activeLeft: number;
  tickAccum: number;
  damage: number;
  triggered: boolean;
  gfx: Phaser.GameObjects.Graphics;
}

interface ObstaclePillar {
  x: number;
  y: number;
  radius: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  glow: Phaser.GameObjects.Arc;
}

interface InteractableObject {
  id: number;
  alive: boolean;
  kind: 'barrel' | 'crystal';
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  bobOffset: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  ring: Phaser.GameObjects.Arc;
}

interface WindPad {
  x: number;
  y: number;
  radius: number;
  cooldown: number;
  maxCooldown: number;
}

interface SpawnMarker {
  x: number;
  y: number;
  enemyId: string;
  timer: number;
}

interface AbyssShrine {
  x: number;
  y: number;
  radius: number;
  progress: number;
  blessing: 'thunder' | 'frenzy' | 'restore';
  claimed: boolean;
  gfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

// Zero-allocation pure-data VFX primitives (rendered onto this.fxGfx!)
interface VfxRing {
  x: number;
  y: number;
  maxRadius: number;
  color: number;
  elapsed: number;
  duration: number;
}

interface VfxArcSlash {
  x: number;
  y: number;
  angle: number;
  radius: number;
  spread: number;
  color: number;
  elapsed: number;
  duration: number;
}

interface VfxLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: number;
  width: number;
  elapsed: number;
  duration: number;
}

interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  elapsed: number;
  duration: number;
}

interface VfxBolt {
  points: Array<[number, number]>;
  color: number;
  elapsed: number;
  duration: number;
}

interface PooledFloatingText {
  obj: Phaser.GameObjects.Text;
  inUse: boolean;
  x: number;
  y: number;
  elapsed: number;
  duration: number;
}

const MAX_FLOATING_TEXTS = 44;
const MAX_GROUND_PICKUPS = 140;
const MAX_PROJECTILES = 180;
const MAX_VFX_PARTICLES = 160;

export class ArenaScene extends Phaser.Scene {
  private callbacks!: ArenaCallbacks;
  private runState: RunState | null = null;
  private mapDef: MapDef | null = null;
  private diffDef: DifficultyDef | null = null;
  private effStats: PlayerStats | null = null;

  private active = false;
  private paused = false;
  private endingWave = false;
  private endWaveDelay = 0;
  private waveVictory = false;
  private reactionDepth = 0;

  // Player
  private playerSprite!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private playerRing!: Phaser.GameObjects.Arc;
  private playerAuraGfx!: Phaser.GameObjects.Graphics;
  private aimReticle!: Phaser.GameObjects.Graphics;
  private playerX = 880;
  private playerY = 590;
  private playerLastFrame = -1;
  private playerInvuln = 0;
  private playerDashTimer = 0;
  private playerDashVx = 0;
  private playerDashVy = 0;
  private shadowDanceTimer = 0;
  private shadowDanceFireAccum = 0;
  private afterimageAccum = 0;
  private lastMoveX = 1;
  private lastMoveY = 0;
  private walkAnimTime = 0;

  // Skills, Dodge Roll, Mana & Ultimates
  private dodgeCooldownLeft = 0;
  private skillCooldownLeft = 0;
  private ultCooldownLeft = 0;
  private paladinSwordsTimer = 0;
  private paladinSwordSprites: Phaser.GameObjects.Image[] = [];
  private paladinSwordHitMap = new Map<number, number>();
  private rangerVolleyTimer = 0;
  private rangerVolleyAccum = 0;
  private bloodMoonTimer = 0;
  private bloodMoonPulseAccum = 0;
  private shrineFrenzyTimer = 0;
  private windBoostTimer = 0;

  private regenAccum = 0;
  private playerSlowTimer = 0;
  private lifestealCooldown = 0;

  // Combo Streak
  private combo = 0;
  private comboTimer = 0;
  private readonly comboMaxTime = 3.2;

  // World layers
  private groundTile?: Phaser.GameObjects.TileSprite;
  private borderGfx?: Phaser.GameObjects.Graphics;
  private padGfx!: Phaser.GameObjects.Graphics;
  private mapProps: Phaser.GameObjects.GameObject[] = [];
  private pillars: ObstaclePillar[] = [];
  private interactables: InteractableObject[] = [];
  private windPads: WindPad[] = [];
  private nextInteractableUid = 1;
  private spawnMarkerGfx!: Phaser.GameObjects.Graphics;
  private fxGfx!: Phaser.GameObjects.Graphics;
  private enemyHpGfx!: Phaser.GameObjects.Graphics;
  private ambientDots: Array<{ x: number; y: number; vx: number; vy: number; size: number; alpha: number; color: number }> = [];
  private ambientGfx!: Phaser.GameObjects.Graphics;

  // Zero-allocation VFX buffers & Pooled Floating Texts
  private vfxRings: VfxRing[] = [];
  private vfxArcs: VfxArcSlash[] = [];
  private vfxLines: VfxLine[] = [];
  private vfxParticles: VfxParticle[] = [];
  private vfxBolts: VfxBolt[] = [];
  private textPool: PooledFloatingText[] = [];

  // Entities
  private weapons: ActiveWeaponVisual[] = [];
  private chakrams: OrbitingChakram[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];
  private zones: GroundZone[] = [];
  private spawnMarkers: SpawnMarker[] = [];
  private shrines: AbyssShrine[] = [];
  private nextEnemyUid = 1;

  // Timers & Wave management
  private waveDuration = 25;
  private waveTimeLeft = 25;
  private waveEvent: WaveEventId = 'none';
  private spawnTimer = 0;
  private hazardTimer = 4.5;
  private interactableRespawnTimer = 8.0;
  private eliteSpawnedCount = 0;
  private elitesToSpawn = 0;
  private goblinsSpawnedCount = 0;
  private goblinsToSpawn = 0;
  private shrineSpawned = false;
  private bossSpawned = false;
  private bannerText = '';
  private bannerTimer = 0;
  private hudThrottle = 0;

  // Input
  private keys!: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super({ key: 'ArenaScene' });
  }

  public bindCallbacks(callbacks: ArenaCallbacks): void {
    this.callbacks = callbacks;
  }

  public create(): void {
    generateAllPixelTextures(this);

    this.padGfx = this.add.graphics().setDepth(5);
    this.spawnMarkerGfx = this.add.graphics().setDepth(12);
    this.fxGfx = this.add.graphics().setDepth(45);
    this.enemyHpGfx = this.add.graphics().setDepth(49);
    this.playerAuraGfx = this.add.graphics().setDepth(17);
    this.ambientGfx = this.add.graphics().setDepth(38);
    this.aimReticle = this.add.graphics().setDepth(60);

    // Pre-allocate reusable Floating Damage Text Pool (ZERO WebGL texture allocation mid-combat!)
    this.textPool = [];
    for (let i = 0; i < MAX_FLOATING_TEXTS; i++) {
      const obj = this.add
        .text(-9999, -9999, '', {
          fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#090b12',
          strokeThickness: 4
        })
        .setOrigin(0.5)
        .setDepth(55)
        .setVisible(false);
      this.textPool.push({
        obj,
        inUse: false,
        x: 0,
        y: 0,
        elapsed: 0,
        duration: 0.55
      });
    }

    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.active || this.paused) return;
      if (pointer.rightButtonDown()) {
        this.tryCastUltimate();
      }
    });

    const kb = this.input.keyboard!;
    this.keys = {
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W, false),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S, false),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D, false),
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP, false),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN, false),
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT, false),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT, false)
    };

    kb.on('keydown-TAB', (ev: KeyboardEvent) => {
      if (!this.active || this.paused || !this.runState) return;
      ev.preventDefault();
      this.toggleAimMode();
    });

    kb.on('keydown-SHIFT', (ev: KeyboardEvent) => {
      if (!this.active || this.paused || this.endingWave) return;
      ev.preventDefault();
      this.tryDodgeRoll();
    });

    kb.on('keydown-SPACE', (ev: KeyboardEvent) => {
      if (!this.active || this.paused || this.endingWave) return;
      ev.preventDefault();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      this.tryCastPrimarySkill();
    });

    kb.on('keydown-E', () => {
      if (!this.active || this.paused || this.endingWave) return;
      this.tryCastPrimarySkill();
    });

    kb.on('keydown-Q', () => {
      if (!this.active || this.paused || this.endingWave) return;
      this.tryCastUltimate();
    });

    kb.on('keydown-ESC', () => {
      if (!this.active || this.endingWave) return;
      this.callbacks?.onPauseRequested();
    });

    kb.on('keydown-P', () => {
      if (!this.active || this.endingWave) return;
      this.callbacks?.onPauseRequested();
    });

    const resetInputKeys = () => {
      this.input.keyboard?.resetKeys();
    };
    window.addEventListener('blur', resetInputKeys);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) resetInputKeys();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('blur', resetInputKeys);
    });

    this.callbacks?.onTexturesReady();
  }

  public toggleAimMode(): void {
    if (!this.runState) return;
    this.runState.aimMode = this.runState.aimMode === 'auto' ? 'manual' : 'auto';
    this.showBanner(
      this.runState.aimMode === 'auto'
        ? t('🎯 瞄准模式：自动索敌', '🎯 Aim Mode: Auto-Target')
        : t('🖱️ 瞄准模式：鼠标手动瞄准', '🖱️ Aim Mode: Manual Cursor'),
      1.6
    );
    this.pushHudSnapshot();
  }

  public refreshHudAfterLangChange(): void {
    const names = {
      thunder: t('⚡ 雷罚祭坛', '⚡ Thunder Shrine'),
      frenzy: t('🔥 狂暴祭坛', '🔥 Frenzy Shrine'),
      restore: t('💧 圣泉祭坛', '💧 Spring Shrine')
    };
    for (const s of this.shrines) {
      s.label.setText(t(`${names[s.blessing]} (站入充能)`, `${names[s.blessing]} (Stand to charge)`));
    }
    this.pushHudSnapshot();
  }

  public canTogglePause(): boolean {
    return this.active && !this.endingWave;
  }

  public triggerDodgeFromUI(): void {
    if (!this.active || this.paused || this.endingWave) return;
    this.tryDodgeRoll();
  }

  public triggerSkillFromUI(): void {
    if (!this.active || this.paused || this.endingWave) return;
    this.tryCastPrimarySkill();
  }

  public triggerUltFromUI(): void {
    if (!this.active || this.paused || this.endingWave) return;
    this.tryCastUltimate();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    this.input.keyboard?.resetKeys();
  }

  public stopCombat(): void {
    this.active = false;
    this.paused = false;
    this.input.keyboard?.resetKeys();
    this.clearArenaEntities();
    this.padGfx.clear();
    this.aimReticle.clear();
    this.spawnMarkerGfx.clear();
    this.fxGfx.clear();
    this.enemyHpGfx.clear();
    this.playerAuraGfx.clear();
    this.ambientGfx.clear();
  }

  public startWave(state: RunState): void {
    this.clearArenaEntities();

    this.runState = state;
    this.mapDef = getMapById(state.mapId);
    this.diffDef = getDifficultyById(state.difficultyId);
    this.effStats = computeEffectiveStats(state);
    this.active = true;
    this.paused = false;
    this.endingWave = false;
    this.endWaveDelay = 0;
    this.waveVictory = false;
    this.reactionDepth = 0;

    const map = this.mapDef;
    this.cameras.main.setBackgroundColor(map.palette.bgHex);
    this.cameras.main.setBounds(0, 0, map.arenaWidth, map.arenaHeight);

    const groundKey = generateMapGroundTexture(this, map);
    this.groundTile = this.add
      .tileSprite(0, 0, map.arenaWidth, map.arenaHeight, groundKey)
      .setOrigin(0, 0)
      .setDepth(0);

    this.borderGfx = this.add.graphics().setDepth(4);
    this.drawArenaBorders(map);
    this.buildTacticalArenaLayout(map);

    this.ambientDots = [];
    for (let i = 0; i < 46; i++) {
      this.ambientDots.push({
        x: Math.random() * map.arenaWidth,
        y: Math.random() * map.arenaHeight,
        vx: map.hazardType === 'frost' ? -24 - Math.random() * 20 : (Math.random() - 0.5) * 18,
        vy: map.hazardType === 'lava' ? -22 - Math.random() * 26 : map.hazardType === 'frost' ? 26 + Math.random() * 20 : (Math.random() - 0.5) * 16,
        size: 2 + Math.random() * 2.6,
        alpha: 0.25 + Math.random() * 0.45,
        color: map.palette.particleColor
      });
    }

    this.playerX = map.arenaWidth / 2;
    this.playerY = map.arenaHeight / 2;
    this.playerLastFrame = 0;
    this.playerInvuln = 0.8;
    this.playerDashTimer = 0;
    this.shadowDanceTimer = 0;
    this.paladinSwordsTimer = 0;
    this.rangerVolleyTimer = 0;
    this.bloodMoonTimer = 0;
    this.shrineFrenzyTimer = 0;
    this.windBoostTimer = 0;
    this.dodgeCooldownLeft = 0;
    this.skillCooldownLeft = 0;
    this.ultCooldownLeft = 0;
    this.regenAccum = 0;
    this.playerSlowTimer = 0;
    this.combo = 0;
    this.comboTimer = 0;

    if (state.wave === 1) {
      state.hp = this.effStats.maxHp;
      state.mp = this.effStats.maxMp;
    } else {
      const missingHp = Math.max(0, this.effStats.maxHp - state.hp);
      state.hp = Math.min(this.effStats.maxHp, state.hp + Math.round(missingHp * 0.35));
      const missingMp = Math.max(0, this.effStats.maxMp - state.mp);
      state.mp = Math.min(this.effStats.maxMp, state.mp + Math.round(missingMp * 0.65));
    }

    const hero = getHeroById(state.heroId);
    const heroColor = Phaser.Display.Color.HexStringToColor(hero.accentColor).color;
    this.playerShadow = this.add.ellipse(this.playerX, this.playerY + 28, 42, 15, 0x000000, 0.52).setDepth(18);
    this.playerRing = this.add.circle(this.playerX, this.playerY + 24, 24, heroColor, 0.1).setDepth(19);
    this.playerRing.setStrokeStyle(1.8, heroColor, 0.5);

    this.playerSprite = this.add.image(this.playerX, this.playerY, `${hero.spriteKey}_0`).setDepth(22).setScale(0.88);
    this.cameras.main.startFollow(this.playerSprite, true, 0.13, 0.13);

    this.weapons = [];
    const totalW = state.weapons.length;
    state.weapons.forEach((inst, idx) => {
      const def = getWeaponById(inst.defId);
      const baseAngle = (idx / Math.max(1, totalW)) * Math.PI * 2;
      const shadow = this.add.ellipse(this.playerX, this.playerY + 22, 22, 8, 0x000000, 0.32).setDepth(18);
      const sprite = this.add.image(this.playerX, this.playerY, def.spriteKey).setDepth(25).setScale(0.76 + (inst.tier - 1) * 0.04);
      this.weapons.push({
        instance: inst,
        def,
        sprite,
        shadow,
        cooldown: 0.2 + idx * 0.1,
        recoil: 0,
        baseAngle
      });
    });

    const isBossWave = state.wave >= state.totalWaves;
    this.waveDuration = isBossWave ? 999 : 25 + state.wave * 2.6;
    this.waveTimeLeft = this.waveDuration;
    this.spawnTimer = 0.35;
    this.hazardTimer = 4.6;
    this.interactableRespawnTimer = 7.5;
    this.eliteSpawnedCount = 0;
    this.elitesToSpawn =
      state.wave === 3 ? 1 : state.wave === 5 ? 1 : state.wave === 7 ? 1 : state.wave === 9 ? 2 : 0;

    this.waveEvent = 'none';
    if (!isBossWave && state.wave >= 2 && state.wave % 2 === 0) {
      const events: WaveEventId[] = ['bounty', 'mana_storm', 'twin_shrines', 'volatile_arena'];
      this.waveEvent = events[(state.wave / 2 + map.difficulty) % events.length];
    }

    this.goblinsSpawnedCount = 0;
    this.goblinsToSpawn = isBossWave ? 0 : state.wave >= 2 ? (this.waveEvent === 'bounty' ? 2 : 1) : 0;
    this.shrineSpawned = false;
    this.bossSpawned = false;

    const initialBarrels = this.waveEvent === 'volatile_arena' ? 8 : 5;
    for (let i = 0; i < initialBarrels; i++) {
      this.spawnInteractable('barrel');
    }
    for (let i = 0; i < 3; i++) {
      this.spawnInteractable('crystal');
    }

    const eventBannerMap: Record<WaveEventId, string> = {
      none: '',
      bounty: t('💰 特殊波次：黄金赏金潮（金币掉落+50% · 双倍宝藏哥布林）！', '💰 Event Wave: Golden Bounty (+50% Gold · 2x Goblins)!'),
      mana_storm: t('⚡ 特殊波次：秘能涌动潮（回蓝激增 · 技能冷却加快25%）！', '⚡ Event Wave: Mana Storm (High MP Regen · 25% faster CDs)!'),
      twin_shrines: t('⛩️ 特殊波次：双重祭坛赐福（双祭坛同时降临战场）！', '⛩️ Event Wave: Twin Shrines (2 Shrines spawn at once)!'),
      volatile_arena: t('💥 特殊波次：爆裂战场潮（海量元素爆裂桶高频刷新）！', '💥 Event Wave: Volatile Arena (Extra blast barrels)!')
    };

    const localizedMap = locMap(map);
    const localizedDiff = locDifficulty(this.diffDef);
    if (isBossWave) {
      this.showBanner(
        t(`👑 终极波次 · 击败 ${locEnemy(ENEMIES[map.bossId]).name}！`, `👑 BOSS WAVE · Defeat ${locEnemy(ENEMIES[map.bossId]).name}!`),
        3.6
      );
      sound.eliteAlert();
      const bossPos = this.pickSafeSpawnPos(320, 420);
      this.scheduleEnemySpawn(map.bossId, bossPos.x, bossPos.y);
      this.bossSpawned = true;
    } else if (this.elitesToSpawn > 0) {
      this.showBanner(t(`⚔️ 第 ${state.wave} 波 · 强敌预警：精英即将压境！`, `⚔️ Wave ${state.wave} · Elite Incoming!`), 2.8);
    } else if (this.waveEvent !== 'none') {
      this.showBanner(eventBannerMap[this.waveEvent], 3.2);
    } else {
      this.showBanner(
        t(`⚔️ 第 ${state.wave} / ${state.totalWaves} 波 · ${localizedMap.name} (${localizedDiff.name})`, `⚔️ Wave ${state.wave} / ${state.totalWaves} · ${localizedMap.name} (${localizedDiff.name})`),
        2.2
      );
    }

    const openingCount = Math.round((5 + state.wave * 1.4) * this.diffDef.spawnRateMult);
    for (let i = 0; i < openingCount; i++) {
      this.spawnWaveEnemyFromPool();
    }

    this.pushHudSnapshot();
  }

  private drawArenaBorders(map: MapDef): void {
    if (!this.borderGfx) return;
    const g = this.borderGfx;
    g.clear();

    const w = map.arenaWidth;
    const h = map.arenaHeight;
    const pad = 34;
    const accent = Phaser.Display.Color.HexStringToColor(map.palette.accentHex).color;
    const wallCol = Phaser.Display.Color.HexStringToColor(map.palette.wallColor).color;
    const cx = w / 2;
    const cy = h / 2;

    // 1. Sunken Ancient Courtyard Avenues
    g.fillStyle(0x000000, 0.18);
    g.fillRoundedRect(cx - 88, pad + 24, 176, h - (pad + 24) * 2, 16);
    g.fillRoundedRect(pad + 24, cy - 82, w - (pad + 24) * 2, 164, 16);
    g.lineStyle(1.5, accent, 0.14);
    g.strokeRoundedRect(cx - 88, pad + 24, 176, h - (pad + 24) * 2, 16);
    g.strokeRoundedRect(pad + 24, cy - 82, w - (pad + 24) * 2, 164, 16);

    // 2. Grand Central Sacred Astrolabe / Ritual Seal
    g.fillStyle(map.palette.glowHex, 0.05);
    g.fillCircle(cx, cy, 185);
    g.lineStyle(2.5, accent, 0.28);
    g.strokeCircle(cx, cy, 185);
    g.lineStyle(1.5, accent, 0.18);
    g.strokeCircle(cx, cy, 138);
    g.strokeCircle(cx, cy, 410);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.lineStyle(1.4, accent, 0.16);
      g.lineBetween(
        cx + Math.cos(a) * 58,
        cy + Math.sin(a) * 58,
        cx + Math.cos(a) * 182,
        cy + Math.sin(a) * 182
      );
    }

    // 3. Four Outer Quadrant Ruin Plazas
    for (const [qx, qy] of [
      [cx - 480, cy - 340],
      [cx + 480, cy - 340],
      [cx - 480, cy + 340],
      [cx + 480, cy + 340]
    ]) {
      g.fillStyle(0x000000, 0.16);
      g.fillCircle(qx, qy, 88);
      g.lineStyle(1.6, accent, 0.22);
      g.strokeCircle(qx, qy, 88);
    }

    // 4. Fortress Perimeter Walls & Glowing Watch-Beacons
    g.lineStyle(pad * 2, wallCol, 1);
    g.strokeRect(0, 0, w, h);

    g.lineStyle(4, accent, 0.68);
    g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    g.lineStyle(1.5, accent, 0.26);
    g.strokeRect(pad + 10, pad + 10, w - (pad + 10) * 2, h - (pad + 10) * 2);

    const beaconPts: Array<[number, number]> = [
      [pad + 6, pad + 6], [w / 2, pad + 4], [w - pad - 6, pad + 6],
      [pad + 6, h - pad - 6], [w / 2, h - pad - 4], [w - pad - 6, h - pad - 6],
      [pad + 4, h / 2], [w - pad - 4, h / 2]
    ];
    for (const [bx, by] of beaconPts) {
      g.fillStyle(map.palette.glowHex, 0.22);
      g.fillCircle(bx, by, 28);
      g.fillStyle(accent, 0.9);
      g.fillCircle(bx, by, 6);
    }
  }

  private buildTacticalArenaLayout(map: MapDef): void {
    const cx = map.arenaWidth / 2;
    const cy = map.arenaHeight / 2;
    const pillarKey = `pillar_${map.hazardType}`;

    const pillarCoords: Array<[number, number]> = [
      [cx - 320, cy - 205],
      [cx + 320, cy - 205],
      [cx - 320, cy + 205],
      [cx + 320, cy + 205],
      [cx - 610, cy],
      [cx + 610, cy],
      [cx, cy - 365],
      [cx, cy + 365]
    ];

    this.pillars = [];
    for (const [px, py] of pillarCoords) {
      const shadow = this.add.ellipse(px, py + 28, 60, 22, 0x000000, 0.48).setDepth(6);
      const glow = this.add.circle(px, py + 12, 34, map.palette.glowHex, 0.11).setDepth(7);
      glow.setStrokeStyle(1.5, map.palette.glowHex, 0.32);
      const sprite = this.add.image(px, py - 4, pillarKey).setDepth(20);
      this.pillars.push({ x: px, y: py + 12, radius: 27, sprite, shadow, glow });
    }

    this.windPads = [
      { x: cx - 480, y: cy - 340, radius: 38, cooldown: 0, maxCooldown: 9.5 },
      { x: cx + 480, y: cy - 340, radius: 38, cooldown: 0, maxCooldown: 9.5 },
      { x: cx - 480, y: cy + 340, radius: 38, cooldown: 0, maxCooldown: 9.5 },
      { x: cx + 480, y: cy + 340, radius: 38, cooldown: 0, maxCooldown: 9.5 }
    ];

    if (map.hazardType === 'spores') {
      for (const [mx, my] of [
        [135, 130], [map.arenaWidth - 135, 130],
        [135, map.arenaHeight - 130], [map.arenaWidth - 135, map.arenaHeight - 130]
      ]) {
        const m = this.add.image(mx, my, 'prop_forest_mushrooms').setDepth(6).setAlpha(0.85);
        this.mapProps.push(m);
      }
    }
  }

  private clearArenaEntities(): void {
    this.time.removeAllEvents();

    this.groundTile?.destroy();
    this.groundTile = undefined;
    this.borderGfx?.destroy();
    this.borderGfx = undefined;

    this.mapProps.forEach((p) => p.destroy());
    this.mapProps = [];

    this.pillars.forEach((p) => {
      p.sprite.destroy();
      p.shadow.destroy();
      p.glow.destroy();
    });
    this.pillars = [];

    this.interactables.forEach((obj) => {
      obj.alive = false;
      obj.sprite.destroy();
      obj.shadow.destroy();
      obj.ring.destroy();
    });
    this.interactables = [];

    this.windPads = [];
    this.padGfx?.clear();

    this.playerSprite?.destroy();
    this.playerShadow?.destroy();
    this.playerRing?.destroy();

    this.paladinSwordSprites.forEach((s) => s.destroy());
    this.paladinSwordSprites = [];
    this.paladinSwordHitMap.clear();

    this.chakrams.forEach((c) => c.sprite.destroy());
    this.chakrams = [];

    this.weapons.forEach((w) => {
      w.sprite.destroy();
      w.shadow.destroy();
    });
    this.weapons = [];

    this.enemies.forEach((e) => {
      e.alive = false;
      e.sprite.destroy();
      e.shadow.destroy();
      e.aura?.destroy();
      e.telegraphGfx?.destroy();
    });
    this.enemies = [];

    this.projectiles.forEach((p) => {
      p.alive = false;
      p.sprite.destroy();
    });
    this.projectiles = [];

    this.pickups.forEach((p) => {
      p.alive = false;
      p.sprite.destroy();
    });
    this.pickups = [];

    this.zones.forEach((z) => {
      z.alive = false;
      z.gfx.destroy();
    });
    this.zones = [];

    this.spawnMarkers = [];
    this.spawnMarkerGfx?.clear();

    this.vfxRings = [];
    this.vfxArcs = [];
    this.vfxLines = [];
    this.vfxParticles = [];
    this.vfxBolts = [];

    for (const ft of this.textPool) {
      ft.inUse = false;
      ft.obj.setVisible(false);
    }

    for (const s of this.shrines) {
      s.gfx.destroy();
      s.label.destroy();
    }
    this.shrines = [];
  }

  public update(_time: number, deltaMs: number): void {
    if (!this.active || this.paused || !this.runState || !this.mapDef || !this.effStats || !this.diffDef) {
      return;
    }

    try {
      const dt = Math.min(0.05, deltaMs / 1000);
      this.runState.elapsedSeconds += dt;
      this.reactionDepth = 0;

      this.fxGfx.clear();
      this.enemyHpGfx.clear();
      this.playerAuraGfx.clear();

      this.updateAmbientParticles(dt);

      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) this.bannerText = '';
      }

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      if (this.endingWave) {
        this.updatePickups(dt, true);
        this.updatePooledVfxAndTexts(dt);
        this.endWaveDelay -= dt;
        if (this.endWaveDelay <= 0) {
          this.active = false;
          this.callbacks?.onWaveCompleted(this.waveVictory);
        }
        this.pushHudSnapshot();
        return;
      }

      const isBossWave = this.runState.wave >= this.runState.totalWaves;
      if (!isBossWave) {
        this.waveTimeLeft -= dt;
        if (this.waveTimeLeft <= 0) {
          this.waveTimeLeft = 0;
          this.beginWaveClear(false);
          return;
        }
      }

      this.updatePlayer(dt);
      if (!this.active) return;

      this.updateActiveUltimates(dt);
      this.updateChakrams(dt);
      this.updateWeapons(dt);
      this.updateSpawning(dt, isBossWave);
      this.updateSpawnMarkers(dt);
      this.updateEnemies(dt);
      if (!this.active) return;

      this.drawAllEnemyHpBars(dt);
      this.updateProjectiles(dt);
      if (!this.active) return;

      this.updateZones(dt);
      if (!this.active) return;

      this.updateShrines(dt);
      this.updateWindPads(dt);
      this.updateInteractables(dt);
      this.updatePickups(dt, false);
      this.updatePooledVfxAndTexts(dt);
      this.drawOffscreenObjectivePointers();
      this.drawAimReticle();

      if (isBossWave && this.bossSpawned) {
        const bossAlive =
          this.enemies.some((e) => e.alive && e.def.role === 'boss') ||
          this.spawnMarkers.some((m) => ENEMIES[m.enemyId]?.role === 'boss');
        if (!bossAlive) {
          this.beginWaveClear(true);
          return;
        }
      }

      this.hudThrottle -= dt;
      if (this.hudThrottle <= 0) {
        this.hudThrottle = 0.08;
        this.pushHudSnapshot();
      }
    } catch (err) {
      // Resilience safety net: never let a single frame glitch kill Phaser's RAF loop!
      console.error('[ArenaScene] Recovered from frame error:', err);
    }
  }

  private updateAmbientParticles(dt: number): void {
    if (!this.mapDef) return;
    const g = this.ambientGfx;
    g.clear();
    const w = this.mapDef.arenaWidth;
    const h = this.mapDef.arenaHeight;

    for (const d of this.ambientDots) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < 0) d.x += w;
      if (d.x > w) d.x -= w;
      if (d.y < 0) d.y += h;
      if (d.y > h) d.y -= h;
      g.fillStyle(d.color, d.alpha);
      g.fillCircle(d.x, d.y, d.size * 0.65);
    }
  }

  private updatePlayer(dt: number): void {
    const state = this.runState!;
    const stats = this.effStats!;
    const map = this.mapDef!;
    const hero = getHeroById(state.heroId);

    const cdTick = this.waveEvent === 'mana_storm' ? dt * 1.25 : dt;
    if (this.playerInvuln > 0) this.playerInvuln -= dt;
    if (this.dodgeCooldownLeft > 0) this.dodgeCooldownLeft = Math.max(0, this.dodgeCooldownLeft - dt);
    if (this.skillCooldownLeft > 0) this.skillCooldownLeft = Math.max(0, this.skillCooldownLeft - cdTick);
    if (this.ultCooldownLeft > 0) this.ultCooldownLeft = Math.max(0, this.ultCooldownLeft - cdTick);
    if (this.playerSlowTimer > 0) this.playerSlowTimer -= dt;
    if (this.lifestealCooldown > 0) this.lifestealCooldown -= dt;
    if (this.shrineFrenzyTimer > 0) this.shrineFrenzyTimer = Math.max(0, this.shrineFrenzyTimer - dt);
    if (this.windBoostTimer > 0) this.windBoostTimer = Math.max(0, this.windBoostTimer - dt);
    if (this.afterimageAccum > 0) this.afterimageAccum -= dt;

    if (stats.hpRegen > 0 && state.hp < stats.maxHp) {
      this.regenAccum += stats.hpRegen * dt;
      if (this.regenAccum >= 1) {
        const heal = Math.floor(this.regenAccum);
        this.regenAccum -= heal;
        state.hp = Math.min(stats.maxHp, state.hp + heal);
      }
    }

    const effMpRegen = stats.mpRegen + (this.waveEvent === 'mana_storm' ? 4 : 0);
    if (state.mp < stats.maxMp) {
      state.mp = Math.min(stats.maxMp, state.mp + effMpRegen * dt);
    }

    let ix = 0;
    let iy = 0;
    if (this.keys.a.isDown || this.keys.left.isDown) ix -= 1;
    if (this.keys.d.isDown || this.keys.right.isDown) ix += 1;
    if (this.keys.w.isDown || this.keys.up.isDown) iy -= 1;
    if (this.keys.s.isDown || this.keys.down.isDown) iy += 1;

    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      this.lastMoveX = ix;
      this.lastMoveY = iy;
      this.walkAnimTime += dt * 11;
    } else {
      this.walkAnimTime += dt * 3.5;
    }

    if (this.playerDashTimer > 0) {
      this.playerDashTimer -= dt;
      this.playerX += this.playerDashVx * dt;
      this.playerY += this.playerDashVy * dt;
      if (this.afterimageAccum <= 0) {
        this.afterimageAccum = 0.035;
        this.spawnAfterimage(0x70f5ff);
      }
    } else {
      let speed = stats.moveSpeed;
      if (this.combo >= 15) speed *= 1.09;
      if (this.shrineFrenzyTimer > 0) speed *= 1.18;
      if (this.windBoostTimer > 0) speed *= 1.32;
      if (this.playerSlowTimer > 0) speed *= 0.65;
      if (this.shadowDanceTimer > 0) speed *= 1.72;
      this.playerX += ix * speed * dt;
      this.playerY += iy * speed * dt;
    }

    if (this.shadowDanceTimer > 0) {
      this.shadowDanceTimer -= dt;
      this.playerInvuln = Math.max(this.playerInvuln, 0.15);
      this.shadowDanceFireAccum -= dt;
      if (this.afterimageAccum <= 0) {
        this.afterimageAccum = 0.05;
        this.spawnAfterimage(0xff4f79);
      }
      if (this.shadowDanceFireAccum <= 0) {
        this.shadowDanceFireAccum = 0.085;
        const angle = (1.25 - this.shadowDanceTimer) * 15;
        for (let k = 0; k < 2; k++) {
          const a = angle + k * Math.PI;
          const dmg = Math.round((16 + stats.meleeDamage * 1.3 + stats.rangedDamage) * (1 + stats.damagePct / 100));
          this.spawnPlayerProjectile({
            x: this.playerX,
            y: this.playerY,
            angle: a,
            speed: 590,
            radius: 6,
            damage: dmg,
            crit: Math.random() * 100 < stats.critChance + 22,
            knockback: 60,
            pierce: 2,
            life: 0.75,
            color: 0xff4f79,
            poisonDps: 9
          });
        }
      }
    }

    const pad = 48;
    const resolved = this.resolvePillarCollisions(this.playerX, this.playerY, 17);
    this.playerX = Phaser.Math.Clamp(resolved.x, pad, map.arenaWidth - pad);
    this.playerY = Phaser.Math.Clamp(resolved.y, pad, map.arenaHeight - pad);

    // Only swap texture when animation frame actually changes!
    const frameIdx = Math.floor(this.walkAnimTime) % 4;
    if (frameIdx !== this.playerLastFrame) {
      this.playerLastFrame = frameIdx;
      this.playerSprite.setTexture(`${hero.spriteKey}_${frameIdx}`);
    }
    this.playerSprite.setPosition(this.playerX, this.playerY);
    if (ix !== 0) this.playerSprite.setFlipX(ix < 0);

    if (this.playerInvuln > 0) {
      this.playerSprite.setAlpha(Math.floor(this.playerInvuln * 22) % 2 === 0 ? 0.5 : 1);
    } else {
      this.playerSprite.setAlpha(1);
    }

    this.playerShadow.setPosition(this.playerX, this.playerY + 28);
    this.playerRing.setPosition(this.playerX, this.playerY + 24);

    if (this.shrineFrenzyTimer > 0) {
      this.playerAuraGfx.lineStyle(2.5, 0xffd54a, 0.65);
      this.playerAuraGfx.strokeCircle(this.playerX, this.playerY, 36 + Math.sin(this.time.now / 90) * 3);
    }
    if (this.windBoostTimer > 0) {
      this.playerAuraGfx.lineStyle(2.2, 0x66f3ff, 0.65);
      this.playerAuraGfx.strokeCircle(this.playerX, this.playerY, 31 + Math.cos(this.time.now / 75) * 3);
    }
  }

  private getDodgeCooldownMax(): number {
    const cdr = this.effStats ? Math.min(55, Math.max(0, this.effStats.cooldownReduction)) : 0;
    return Number(Math.max(2.2, 3.6 * (1 - cdr * 0.006)).toFixed(2));
  }

  private tryDodgeRoll(): void {
    if (!this.runState || !this.effStats) return;
    if (this.dodgeCooldownLeft > 0) return;

    this.dodgeCooldownLeft = this.getDodgeCooldownMax();
    this.playerDashTimer = 0.21;
    this.playerInvuln = Math.max(this.playerInvuln, 0.38);

    let dx = 0;
    let dy = 0;
    if (this.keys.a.isDown || this.keys.left.isDown) dx -= 1;
    if (this.keys.d.isDown || this.keys.right.isDown) dx += 1;
    if (this.keys.w.isDown || this.keys.up.isDown) dy -= 1;
    if (this.keys.s.isDown || this.keys.down.isDown) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    } else if (this.runState.aimMode === 'manual') {
      const pt = this.getPointerWorld();
      const a = Math.atan2(pt.y - this.playerY, pt.x - this.playerX);
      dx = Math.cos(a);
      dy = Math.sin(a);
    } else {
      dx = this.lastMoveX;
      dy = this.lastMoveY;
    }

    this.lastMoveX = dx;
    this.lastMoveY = dy;
    this.playerDashVx = dx * 810;
    this.playerDashVy = dy * 810;

    sound.dash();
    this.spawnRingEffect(this.playerX, this.playerY, 54, 0x78f4ff, 0.18);
  }

  private tryCastPrimarySkill(): void {
    if (!this.runState || !this.effStats || !this.mapDef) return;
    const state = this.runState;
    const stats = this.effStats;
    const hero = getHeroById(state.heroId);

    if (this.skillCooldownLeft > 0) return;
    if (state.mp < hero.skillManaCost) {
      sound.noMana();
      this.spawnFloatingText(this.playerX, this.playerY - 34, t(`法力不足 (${hero.skillManaCost} MP)`, `Low MP (${hero.skillManaCost})`), '#6bc4ff', 13, true);
      return;
    }

    state.mp -= hero.skillManaCost;
    const cdrMult = Math.max(0.35, 1 - stats.cooldownReduction / 100);
    this.skillCooldownLeft = Number((hero.skillCooldown * cdrMult).toFixed(2));
    sound.skill();

    this.triggerManaSurgeRelic(hero.skillManaCost);

    if (hero.specialTrait === 'paladin_thorns') {
      const radius = 210 * (1 + stats.rangePct / 100);
      const dmg = Math.round((44 + stats.meleeDamage * 2.4 + stats.armor * 3) * (1 + stats.damagePct / 100));
      const heal = Math.round(stats.maxHp * 0.1 + stats.armor * 0.6);
      state.hp = Math.min(stats.maxHp, state.hp + heal);
      this.spawnFloatingText(this.playerX, this.playerY - 34, `+${heal} 圣光审判`, '#6bff9c', 16, true);
      this.spawnRingEffect(this.playerX, this.playerY, radius, 0xffd54f, 0.36);
      this.cameras.main.shake(150, 0.008);
      this.damageInteractablesInRadius(this.playerX, this.playerY, radius, dmg);

      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= radius + e.def.radius) {
          this.damageEnemy(e, dmg, true, 310, Math.atan2(e.y - this.playerY, e.x - this.playerX));
          if (e.alive) {
            e.stunTimer = Math.max(e.stunTimer, e.def.role === 'boss' ? 0.45 : 1.15);
          }
        }
      }
    } else if (hero.specialTrait === 'mage_arcana') {
      const targets = this.enemies
        .filter((e) => e.alive)
        .sort((a, b) => (b.def.role === 'boss' ? 9999 : b.maxHp) - (a.def.role === 'boss' ? 9999 : a.maxHp))
        .slice(0, 3);
      const dmg = Math.round((58 + stats.magicDamage * 3.2) * (1 + stats.damagePct / 100));
      const radius = 108 * (1 + stats.rangePct / 100);
      for (let i = 0; i < 3; i++) {
        const t = targets[i];
        const tx = t ? t.x + (Math.random() - 0.5) * 40 : this.playerX + Math.cos(i * 2.1) * 195;
        const ty = t ? t.y + (Math.random() - 0.5) * 40 : this.playerY + Math.sin(i * 2.1) * 195;
        this.zones.push({
          alive: true,
          kind: 'player_meteor',
          x: Phaser.Math.Clamp(tx, 64, this.mapDef.arenaWidth - 64),
          y: Phaser.Math.Clamp(ty, 64, this.mapDef.arenaHeight - 64),
          radius,
          warnLeft: 0.42 + i * 0.14,
          warnTotal: 0.42 + i * 0.14,
          activeLeft: 3.2,
          tickAccum: 0,
          damage: dmg,
          triggered: false,
          gfx: this.add.graphics().setDepth(14)
        });
      }
      this.spawnFloatingText(this.playerX, this.playerY - 34, '☄️ 陨星秘爆！', '#d585ff', 17, true);
    } else if (hero.specialTrait === 'ranger_haste') {
      this.playerDashTimer = 0.25;
      this.playerInvuln = Math.max(this.playerInvuln, 0.48);
      this.playerDashVx = this.lastMoveX * 780;
      this.playerDashVy = this.lastMoveY * 780;
      const dmg = Math.round((48 + stats.rangedDamage * 2.8) * (1 + stats.damagePct / 100));
      for (let i = 0; i < 3; i++) {
        this.time.delayedCall(i * 70, () => {
          if (!this.active || this.endingWave) return;
          this.zones.push({
            alive: true,
            kind: 'player_trap',
            x: this.playerX,
            y: this.playerY,
            radius: 82 * (1 + stats.rangePct / 100),
            warnLeft: 0.32,
            warnTotal: 0.32,
            activeLeft: 0.1,
            tickAccum: 0,
            damage: dmg,
            triggered: false,
            gfx: this.add.graphics().setDepth(14)
          });
        });
      }
      this.spawnFloatingText(this.playerX, this.playerY - 34, '💨 疾风幻步！', '#5effa1', 16, true);
    } else if (hero.specialTrait === 'assassin_crit') {
      this.shadowDanceTimer = 1.25;
      this.shadowDanceFireAccum = 0;
      this.spawnFloatingText(this.playerX, this.playerY - 34, '🗡️ 影舞千刃！', '#ff4f79', 17, true);
    }
  }

  private tryCastUltimate(): void {
    if (!this.runState || !this.effStats) return;
    const state = this.runState;
    const stats = this.effStats;
    const hero = getHeroById(state.heroId);

    if (this.ultCooldownLeft > 0) return;
    if (state.mp < hero.ultManaCost) {
      sound.noMana();
      this.spawnFloatingText(this.playerX, this.playerY - 36, t(`法力不足 (${hero.ultManaCost} MP)`, `Low MP (${hero.ultManaCost})`), '#6bc4ff', 14, true);
      return;
    }

    state.mp -= hero.ultManaCost;
    const cdrMult = Math.max(0.35, 1 - stats.cooldownReduction / 100);
    this.ultCooldownLeft = Number((hero.ultCooldown * cdrMult).toFixed(2));
    sound.ultimate();
    this.cameras.main.shake(220, 0.011);

    this.triggerManaSurgeRelic(hero.ultManaCost);

    if (hero.specialTrait === 'paladin_thorns') {
      this.paladinSwordsTimer = 4.8;
      this.paladinSwordSprites.forEach((s) => s.destroy());
      this.paladinSwordSprites = [];
      for (let i = 0; i < 6; i++) {
        const s = this.add.image(this.playerX, this.playerY, 'wpn_broadsword').setDepth(28).setScale(0.88).setTint(0xffe169);
        this.paladinSwordSprites.push(s);
      }
      this.spawnRingEffect(this.playerX, this.playerY, 165, 0xffd54a, 0.38);
      this.spawnFloatingText(this.playerX, this.playerY - 42, '⚔️ 天罚圣剑阵！', '#ffe066', 20, true);
    } else if (hero.specialTrait === 'mage_arcana') {
      const radius = 310 * (1 + stats.rangePct / 100);
      const dmg = Math.round((82 + stats.magicDamage * 4.2) * (1 + stats.damagePct / 100));
      this.spawnFloatingText(this.playerX, this.playerY - 42, '🌌 三重元素超新星！', '#78f0ff', 20, true);

      this.spawnRingEffect(this.playerX, this.playerY, radius, 0x70ecff, 0.4);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= radius) {
          this.damageEnemy(e, Math.round(dmg * 0.55), false, 80, Math.atan2(e.y - this.playerY, e.x - this.playerX));
          if (e.alive && e.sprite.active) {
            e.slowTimer = Math.max(e.slowTimer, 3.8);
            e.slowFactor = 0.36;
            e.sprite.setTint(0x7ae8ff);
          }
        }
      }
      this.time.delayedCall(160, () => {
        if (!this.active || this.endingWave) return;
        const first = this.findNearestEnemy(this.playerX, this.playerY, radius * 1.2);
        if (first) {
          this.castChainLightning(this.playerX, this.playerY, first, Math.round(dmg * 0.75), true, 12, 0x70d4ff);
        }
      });
      this.time.delayedCall(340, () => {
        if (!this.active || this.endingWave) return;
        sound.explosion();
        this.cameras.main.shake(180, 0.01);
        this.spawnRingEffect(this.playerX, this.playerY, radius * 0.9, 0xff6224, 0.42);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= radius * 0.9) {
            this.damageEnemy(e, dmg, true, 230, Math.atan2(e.y - this.playerY, e.x - this.playerX));
          }
        }
      });
    } else if (hero.specialTrait === 'ranger_haste') {
      this.rangerVolleyTimer = 2.8;
      this.rangerVolleyAccum = 0;
      this.spawnRingEffect(this.playerX, this.playerY, 150, 0x4be892, 0.32);
      this.spawnFloatingText(this.playerX, this.playerY - 42, '🏹 星陨追踪箭雨！', '#6bffab', 20, true);
    } else if (hero.specialTrait === 'assassin_crit') {
      this.bloodMoonTimer = 5.0;
      this.bloodMoonPulseAccum = 0;
      this.spawnRingEffect(this.playerX, this.playerY, 220, 0xff2e63, 0.42);
      this.spawnFloatingText(this.playerX, this.playerY - 42, '🌑 绯红血月领域！', '#ff4778', 20, true);
    }
  }

  private triggerManaSurgeRelic(spentMp: number): void {
    if (!this.runState || !this.effStats) return;
    const stacks = hasRelicSpecial(this.runState, 'mana_surge');
    if (stacks <= 0) return;
    const refund = Math.round(spentMp * 0.18 * stacks);
    this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + refund);
    const dmg = Math.round((30 + this.effStats.magicDamage * 2) * stacks * (1 + this.effStats.damagePct / 100));
    this.spawnRingEffect(this.playerX, this.playerY, 160, 0x5ed0ff, 0.26);
    for (const e of [...this.enemies]) {
      if (!e.alive) continue;
      if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= 160 + e.def.radius) {
        this.damageEnemy(e, dmg, false, 140, Math.atan2(e.y - this.playerY, e.x - this.playerX));
      }
    }
  }

  private updateActiveUltimates(dt: number): void {
    const stats = this.effStats!;
    const nowSec = this.time.now / 1000;

    if (this.paladinSwordsTimer > 0) {
      this.paladinSwordsTimer -= dt;
      const orbitR = 116 * (1 + stats.rangePct / 100);
      const swordDmg = Math.round((34 + stats.meleeDamage * 2.1 + stats.armor * 2) * (1 + stats.damagePct / 100));

      this.playerAuraGfx.lineStyle(2.5, 0xffd54a, 0.45);
      this.playerAuraGfx.strokeCircle(this.playerX, this.playerY, orbitR);

      for (const [eid, cd] of this.paladinSwordHitMap.entries()) {
        if (cd - dt <= 0) this.paladinSwordHitMap.delete(eid);
        else this.paladinSwordHitMap.set(eid, cd - dt);
      }

      this.paladinSwordSprites.forEach((s, i) => {
        const a = nowSec * 5.2 + (i / this.paladinSwordSprites.length) * Math.PI * 2;
        const sx = this.playerX + Math.cos(a) * orbitR;
        const sy = this.playerY + Math.sin(a) * orbitR;
        s.setPosition(sx, sy);
        s.setRotation(a + Math.PI / 2);

        for (const e of [...this.enemies]) {
          if (!e.alive || this.paladinSwordHitMap.has(e.id)) continue;
          if (Phaser.Math.Distance.Between(sx, sy, e.x, e.y) <= 28 + e.def.radius) {
            this.paladinSwordHitMap.set(e.id, 0.3);
            this.damageEnemy(e, swordDmg, Math.random() < 0.35, 185, Math.atan2(e.y - this.playerY, e.x - this.playerX));
          }
        }
      });

      if (this.paladinSwordsTimer <= 0) {
        this.paladinSwordSprites.forEach((s) => s.destroy());
        this.paladinSwordSprites = [];
      }
    }

    if (this.rangerVolleyTimer > 0) {
      this.rangerVolleyTimer -= dt;
      this.rangerVolleyAccum -= dt;
      if (this.rangerVolleyAccum <= 0) {
        this.rangerVolleyAccum = 0.11;
        sound.shoot();
        const target = this.enemies.length > 0 ? this.enemies[Math.floor(Math.random() * this.enemies.length)] : undefined;
        const angle =
          target && target.alive
            ? Math.atan2(target.y - this.playerY, target.x - this.playerX) + (Math.random() - 0.5) * 0.35
            : Math.random() * Math.PI * 2;
        const dmg = Math.round((26 + stats.rangedDamage * 2.1) * (1 + stats.damagePct / 100));
        this.spawnPlayerProjectile({
          x: this.playerX + (Math.random() - 0.5) * 20,
          y: this.playerY + (Math.random() - 0.5) * 20,
          angle,
          speed: 690,
          radius: 6,
          damage: dmg,
          crit: Math.random() * 100 < stats.critChance + 24,
          knockback: 90,
          pierce: 2,
          life: 1.1,
          color: 0x5effa1,
          homing: true
        });
      }
    }

    if (this.bloodMoonTimer > 0) {
      this.bloodMoonTimer -= dt;
      const radius = 195 * (1 + stats.rangePct / 100);
      this.playerAuraGfx.fillStyle(0xff1e56, 0.12);
      this.playerAuraGfx.fillCircle(this.playerX, this.playerY, radius);
      this.playerAuraGfx.lineStyle(3, 0xff4575, 0.78);
      this.playerAuraGfx.strokeCircle(this.playerX, this.playerY, radius);

      this.bloodMoonPulseAccum -= dt;
      if (this.bloodMoonPulseAccum <= 0) {
        this.bloodMoonPulseAccum = 0.68;
        const pulseDmg = Math.round((24 + stats.meleeDamage * 1.7) * (1 + stats.damagePct / 100));
        this.spawnRingEffect(this.playerX, this.playerY, radius, 0xff3b6b, 0.26);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= radius + e.def.radius) {
            this.damageEnemy(e, pulseDmg, true, 65, Math.atan2(e.y - this.playerY, e.x - this.playerX));
          }
        }
      }
    }
  }

  private updateChakrams(dt: number): void {
    for (let i = this.chakrams.length - 1; i >= 0; i--) {
      const c = this.chakrams[i];
      c.lifeLeft -= dt;
      c.angle += dt * 4.6;
      const cx = this.playerX + Math.cos(c.angle) * c.radius;
      const cy = this.playerY + Math.sin(c.angle) * c.radius;
      c.sprite.setPosition(cx, cy);
      c.sprite.setRotation(c.angle * 3);

      for (const [eid, cd] of c.hitMap.entries()) {
        if (cd - dt <= 0) c.hitMap.delete(eid);
        else c.hitMap.set(eid, cd - dt);
      }

      for (const e of [...this.enemies]) {
        if (!e.alive || c.hitMap.has(e.id)) continue;
        if (Phaser.Math.Distance.Between(cx, cy, e.x, e.y) <= 24 + e.def.radius) {
          c.hitMap.set(e.id, 0.35);
          this.damageEnemy(e, c.damage, c.crit, 95, Math.atan2(e.y - this.playerY, e.x - this.playerX));
        }
      }

      if (c.lifeLeft <= 0) {
        c.sprite.destroy();
        this.chakrams.splice(i, 1);
      }
    }
  }

  private spawnAfterimage(color: number): void {
    if (this.vfxParticles.length >= MAX_VFX_PARTICLES) return;
    this.vfxParticles.push({
      x: this.playerX,
      y: this.playerY,
      vx: 0,
      vy: 0,
      size: 14,
      color,
      elapsed: 0,
      duration: 0.22
    });
  }

  private getPointerWorld(): { x: number; y: number } {
    const p = this.input.activePointer;
    p.updateWorldPoint(this.cameras.main);
    return { x: p.worldX, y: p.worldY };
  }

  private drawAimReticle(): void {
    const g = this.aimReticle;
    g.clear();
    if (!this.runState || this.runState.aimMode !== 'manual') return;
    const pt = this.getPointerWorld();
    g.lineStyle(2, 0xffd54f, 0.88);
    g.strokeCircle(pt.x, pt.y, 12);
    g.lineBetween(pt.x - 18, pt.y, pt.x - 6, pt.y);
    g.lineBetween(pt.x + 6, pt.y, pt.x + 18, pt.y);
    g.lineBetween(pt.x, pt.y - 18, pt.x, pt.y - 6);
    g.lineBetween(pt.x, pt.y + 6, pt.x, pt.y + 18);
  }

  private updateWeapons(dt: number): void {
    const state = this.runState!;
    const stats = this.effStats!;
    const orbitRadius = 46;
    const frenzyAspd =
      (this.bloodMoonTimer > 0 ? 50 : 0) +
      (this.shrineFrenzyTimer > 0 ? 40 : 0) +
      (this.windBoostTimer > 0 ? 22 : 0);
    const atkSpeedMult = Math.max(0.35, 1 + (stats.attackSpeedPct + frenzyAspd) / 100);
    const rangeMult = Math.max(0.5, 1 + stats.rangePct / 100);
    const nowSec = this.time.now / 1000;

    for (const w of this.weapons) {
      w.cooldown -= dt;
      if (w.recoil > 0) w.recoil = Math.max(0, w.recoil - dt * 5.2);

      const orbitAngle = w.baseAngle + nowSec * 0.48;
      const hoverBob = Math.sin(nowSec * 3.5 + w.baseAngle) * 3;
      const anchorX = this.playerX + Math.cos(orbitAngle) * orbitRadius;
      const anchorY = this.playerY + Math.sin(orbitAngle) * (orbitRadius * 0.84) + hoverBob;

      const effRange = w.def.range * rangeMult;
      let aimAngle = orbitAngle;
      let targetEnemy: EnemyEntity | null = null;
      let targetInteractable: InteractableObject | null = null;

      if (state.aimMode === 'manual') {
        const pt = this.getPointerWorld();
        aimAngle = Math.atan2(pt.y - anchorY, pt.x - anchorX);
        targetEnemy = this.findEnemyNearRay(anchorX, anchorY, aimAngle, effRange * 1.18);
        if (!targetEnemy) {
          targetInteractable = this.findInteractableInRange(anchorX, anchorY, effRange, true);
        }
      } else {
        targetEnemy = this.findNearestEnemy(anchorX, anchorY, effRange);
        if (targetEnemy) {
          aimAngle = Math.atan2(targetEnemy.y - anchorY, targetEnemy.x - anchorX);
        } else {
          targetInteractable = this.findInteractableInRange(anchorX, anchorY, effRange, false);
          if (targetInteractable) {
            aimAngle = Math.atan2(targetInteractable.y - anchorY, targetInteractable.x - anchorX);
          }
        }
      }

      const lungeOffset = w.recoil * (w.def.category === 'melee' ? 28 : -8);
      const wx = anchorX + Math.cos(aimAngle) * lungeOffset;
      const wy = anchorY + Math.sin(aimAngle) * lungeOffset;

      w.shadow.setPosition(wx, wy + 22);
      w.sprite.setPosition(wx, wy);
      w.sprite.setRotation(aimAngle);
      w.sprite.setFlipY(Math.cos(aimAngle) < 0);

      if (w.instance.tier >= 3) {
        const tierCol = Phaser.Display.Color.HexStringToColor(TIER_META[w.instance.tier].color).color;
        this.fxGfx.fillStyle(tierCol, 0.14);
        this.fxGfx.fillCircle(wx, wy, 15);
      }

      const shouldFire =
        w.cooldown <= 0 &&
        (state.aimMode === 'manual'
          ? this.enemies.length > 0 || this.interactables.length > 0 || this.input.activePointer.leftButtonDown()
          : targetEnemy !== null || targetInteractable !== null);

      if (shouldFire) {
        const baseCd = getWeaponTierCooldown(w.def, w.instance.tier);
        w.cooldown = Math.max(0.12, baseCd / atkSpeedMult);
        w.recoil = 1;
        this.fireWeapon(w, anchorX, anchorY, aimAngle, targetEnemy, effRange);
      }
    }
  }

  private rollWeaponDamage(w: ActiveWeaponVisual): { damage: number; crit: boolean } {
    const stats = this.effStats!;
    const base = getWeaponTierDamage(w.def, w.instance.tier);
    const catBonus =
      w.def.category === 'melee'
        ? stats.meleeDamage
        : w.def.category === 'ranged'
        ? stats.rangedDamage
        : stats.magicDamage;

    const comboBonus = this.combo >= 40 ? 15 : 0;
    const raw = (base + catBonus) * (1 + (stats.damagePct + comboBonus) / 100);
    const bloodMoonCrit = this.bloodMoonTimer > 0 ? 38 : 0;
    const critChance = Math.min(98, stats.critChance + w.def.critBonus + bloodMoonCrit);
    const crit = Math.random() * 100 < critChance;
    const finalDmg = Math.max(1, Math.round(raw * (crit ? stats.critDamage / 100 : 1)));
    return { damage: finalDmg, crit };
  }

  private fireWeapon(
    w: ActiveWeaponVisual,
    originX: number,
    originY: number,
    angle: number,
    target: EnemyEntity | null,
    effRange: number
  ): void {
    const { damage, crit } = this.rollWeaponDamage(w);
    const color = Phaser.Display.Color.HexStringToColor(w.def.color).color;
    const tier = w.instance.tier;
    const stats = this.effStats!;

    if (w.def.category === 'melee') {
      if (w.def.behavior === 'spin') {
        this.damageInteractablesInRadius(this.playerX, this.playerY, effRange, damage);
      } else if (w.def.behavior === 'hammer') {
        const hx = originX + Math.cos(angle) * Math.min(effRange * 0.72, 95);
        const hy = originY + Math.sin(angle) * Math.min(effRange * 0.72, 95);
        this.damageInteractablesInRadius(hx, hy, (w.def.aoeRadius ?? 78) * (1 + stats.rangePct / 100), damage);
      } else {
        this.damageInteractablesInCone(originX, originY, angle, effRange, 1.15, damage);
      }
    }

    switch (w.def.behavior) {
      case 'sweep': {
        sound.swing();
        this.spawnArcSlash(originX, originY, angle, effRange, 1.5, color);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Phaser.Math.Distance.Between(originX, originY, e.x, e.y);
          if (d <= effRange + e.def.radius) {
            const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - originY, e.x - originX) - angle));
            if (diff <= 0.88 || d < 42) {
              this.damageEnemy(e, damage, crit, w.def.knockback, angle);
            }
          }
        }
        break;
      }

      case 'scythe': {
        sound.swing();
        this.spawnArcSlash(originX, originY, angle, effRange, 2.25, color);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Phaser.Math.Distance.Between(originX, originY, e.x, e.y);
          if (d <= effRange + e.def.radius) {
            const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - originY, e.x - originX) - angle));
            if (diff <= 1.2 || d < 48) {
              const harvestDmg = e.hp / e.maxHp <= 0.35 ? Math.round(damage * 1.4) : damage;
              this.damageEnemy(e, harvestDmg, crit, w.def.knockback, angle);
            }
          }
        }
        break;
      }

      case 'hammer': {
        sound.explosion();
        const impactX = originX + Math.cos(angle) * Math.min(effRange * 0.72, 95);
        const impactY = originY + Math.sin(angle) * Math.min(effRange * 0.72, 95);
        const aoe = (w.def.aoeRadius ?? 78) * (1 + stats.rangePct / 100);
        this.spawnRingEffect(impactX, impactY, aoe, color, 0.26);
        this.cameras.main.shake(90, 0.004);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(impactX, impactY, e.x, e.y) <= aoe + e.def.radius) {
            this.damageEnemy(e, damage, crit, w.def.knockback, Math.atan2(e.y - impactY, e.x - impactX));
            if (e.alive) {
              e.stunTimer = Math.max(e.stunTimer, e.def.role === 'boss' ? 0.25 : w.def.stunSec ?? 0.65);
            }
          }
        }
        break;
      }

      case 'katana': {
        sound.swing();
        this.spawnArcSlash(originX, originY, angle, effRange, 1.35, color);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Phaser.Math.Distance.Between(originX, originY, e.x, e.y);
          if (d <= effRange + e.def.radius) {
            const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - originY, e.x - originX) - angle));
            if (diff <= 0.8 || d < 40) {
              this.damageEnemy(e, damage, crit, w.def.knockback, angle);
            }
          }
        }
        this.spawnPlayerProjectile({
          x: originX + Math.cos(angle) * 20,
          y: originY + Math.sin(angle) * 20,
          angle,
          speed: w.def.projectileSpeed ?? 560,
          radius: 10,
          damage: Math.max(1, Math.round(damage * 0.72)),
          crit,
          knockback: 70,
          pierce: (w.def.pierce ?? 3) + (tier >= 3 ? 1 : 0),
          life: 0.58,
          color
        });
        break;
      }

      case 'flail': {
        sound.swing();
        const dist =
          target && target.alive
            ? Math.min(effRange, Phaser.Math.Distance.Between(originX, originY, target.x, target.y))
            : effRange * 0.82;
        const bx = originX + Math.cos(angle) * dist;
        const by = originY + Math.sin(angle) * dist;
        const aoe = (w.def.aoeRadius ?? 64) * (1 + stats.rangePct / 100);
        const flailDmg = damage + Math.round(Math.max(0, stats.armor) * 1.8);
        this.spawnLineSlash(originX, originY, angle, dist, 0xcbd5e1, 3);
        this.spawnRingEffect(bx, by, aoe, color, 0.21);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(bx, by, e.x, e.y) <= aoe + e.def.radius) {
            this.damageEnemy(e, flailDmg, crit, w.def.knockback, angle);
          }
        }
        break;
      }

      case 'thrust': {
        sound.swing();
        this.spawnLineSlash(originX, originY, angle, effRange, color, 5.5);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Phaser.Math.Distance.Between(originX, originY, e.x, e.y);
          if (d <= effRange + e.def.radius) {
            const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - originY, e.x - originX) - angle));
            if (diff <= 0.56 || d < 38) {
              this.damageEnemy(e, damage, crit, w.def.knockback, angle);
            }
          }
        }
        break;
      }

      case 'spin': {
        sound.swing();
        this.spawnRingEffect(this.playerX, this.playerY, effRange, color, 0.21);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= effRange + e.def.radius) {
            this.damageEnemy(e, damage, crit, w.def.knockback, Math.atan2(e.y - this.playerY, e.x - this.playerX));
          }
        }
        break;
      }

      case 'lance': {
        sound.swing();
        this.spawnLineSlash(originX, originY, angle, effRange, color, 8.5);
        const endX = originX + Math.cos(angle) * effRange;
        const endY = originY + Math.sin(angle) * effRange;
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (this.pointToSegmentDistance(e.x, e.y, originX, originY, endX, endY) <= e.def.radius + 17) {
            this.damageEnemy(e, damage, crit, w.def.knockback, angle);
          }
        }
        break;
      }

      case 'arrow': {
        sound.shoot();
        this.spawnPlayerProjectile({
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 680,
          radius: 6,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: (w.def.pierce ?? 2) + (tier >= 3 ? 1 : 0),
          life: 0.9,
          color
        });
        break;
      }

      case 'burst': {
        sound.shoot();
        const bolts = tier >= 4 ? 5 : 3;
        const spread = 0.24;
        for (let i = 0; i < bolts; i++) {
          const offset = (i - (bolts - 1) / 2) * spread;
          const rolled = i === 0 ? { damage, crit } : this.rollWeaponDamage(w);
          this.spawnPlayerProjectile({
            x: originX,
            y: originY,
            angle: angle + offset,
            speed: w.def.projectileSpeed ?? 600,
            radius: 5,
            damage: rolled.damage,
            crit: rolled.crit,
            knockback: w.def.knockback,
            pierce: tier >= 3 ? 1 : 0,
            life: 0.72,
            color
          });
        }
        break;
      }

      case 'shotgun': {
        sound.explosion();
        const pellets = 6 + (tier >= 4 ? 2 : 0);
        for (let i = 0; i < pellets; i++) {
          const spread = (Math.random() - 0.5) * 0.56;
          const rolled = i === 0 ? { damage, crit } : this.rollWeaponDamage(w);
          this.spawnPlayerProjectile({
            x: originX,
            y: originY,
            angle: angle + spread,
            speed: (w.def.projectileSpeed ?? 560) * (0.88 + Math.random() * 0.24),
            radius: 4.5,
            damage: rolled.damage,
            crit: rolled.crit,
            knockback: w.def.knockback,
            pierce: tier >= 3 ? 1 : 0,
            life: 0.45,
            color
          });
        }
        break;
      }

      case 'boomerang': {
        sound.shoot();
        this.spawnPlayerProjectile({
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 490,
          radius: 13,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: 99,
          life: 1.5,
          color,
          spriteKey: 'wpn_boomerang',
          spinSpeed: 15,
          boomerangState: 'out',
          boomerangMaxLife: 1.5
        });
        break;
      }

      case 'shuriken': {
        sound.shoot();
        this.spawnPlayerProjectile({
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 640,
          radius: 11,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: 0,
          bouncesLeft: (w.def.chainCount ?? 3) + (tier - 1),
          life: 1.35,
          color,
          spriteKey: 'wpn_shuriken',
          spinSpeed: 18
        });
        break;
      }

      case 'ballista': {
        sound.explosion();
        this.spawnPlayerProjectile({
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 820,
          radius: 10,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: 99,
          life: 0.95,
          color
        });
        break;
      }

      case 'poison_dagger': {
        sound.shoot();
        this.spawnPlayerProjectile({
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 630,
          radius: 5.5,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: (w.def.pierce ?? 1) + (tier >= 4 ? 1 : 0),
          life: 0.68,
          color,
          poisonDps: Math.round((w.def.poisonDps ?? 9) * TIER_META[tier].mult)
        });
        break;
      }

      case 'fireball': {
        sound.magic();
        this.spawnPlayerProjectile({
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 490,
          radius: 9.5,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: 0,
          life: 0.95,
          color,
          aoeRadius: (w.def.aoeRadius ?? 88) * (1 + stats.rangePct / 100) * (1 + (tier - 1) * 0.1)
        });
        break;
      }

      case 'ice_orb': {
        sound.magic();
        this.spawnPlayerProjectile({
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 455,
          radius: 9.5,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: 0,
          life: 1.0,
          color,
          aoeRadius: (w.def.aoeRadius ?? 96) * (1 + stats.rangePct / 100),
          slowPct: w.def.slowPct ?? 0.48
        });
        break;
      }

      case 'blackhole': {
        sound.magic();
        this.spawnPlayerProjectile({
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 155,
          radius: 15,
          damage,
          crit,
          knockback: 0,
          pierce: 99,
          life: 2.1,
          color,
          aoeRadius: (w.def.aoeRadius ?? 105) * (1 + stats.rangePct / 100),
          blackholeTick: 0.1,
          spriteKey: 'wpn_void_orb',
          spinSpeed: 8
        });
        break;
      }

      case 'soul_wand': {
        sound.magic();
        this.spawnPlayerProjectile({
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 520,
          radius: 7,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: tier >= 4 ? 1 : 0,
          life: 1.15,
          color,
          homing: true,
          soulManaGain: 1.5
        });
        break;
      }

      case 'chakram': {
        sound.magic();
        if (this.chakrams.length >= 12) {
          const oldest = this.chakrams.shift();
          oldest?.sprite.destroy();
        }
        const spr = this.add.image(this.playerX, this.playerY, 'wpn_chakram').setDepth(27).setScale(0.75);
        this.chakrams.push({
          sprite: spr,
          angle,
          radius: effRange,
          damage,
          crit,
          lifeLeft: 2.5,
          hitMap: new Map<number, number>()
        });
        break;
      }

      case 'dragon_breath': {
        sound.magic();
        for (let i = 0; i < 3; i++) {
          const spread = (i - 1) * 0.22 + (Math.random() - 0.5) * 0.14;
          this.spawnPlayerProjectile({
            x: originX + Math.cos(angle) * 14,
            y: originY + Math.sin(angle) * 14,
            angle: angle + spread,
            speed: (w.def.projectileSpeed ?? 420) * (0.85 + Math.random() * 0.25),
            radius: 10,
            damage,
            crit,
            knockback: w.def.knockback,
            pierce: 3,
            life: 0.44,
            color
          });
        }
        break;
      }

      case 'lightning': {
        sound.magic();
        const first = target && target.alive ? target : this.findNearestEnemy(originX, originY, effRange);
        if (!first) {
          const obj = this.findInteractableInRange(originX, originY, effRange, true);
          if (obj) {
            this.vfxLines.push({
              x1: originX,
              y1: originY,
              x2: obj.x,
              y2: obj.y,
              color,
              width: 3.5,
              elapsed: 0,
              duration: 0.16
            });
            this.damageInteractable(obj, damage);
          }
          return;
        }
        const maxChains = (w.def.chainCount ?? 4) + (tier - 1);
        this.castChainLightning(originX, originY, first, damage, crit, maxChains, color);
        break;
      }
    }
  }

  private castChainLightning(
    startX: number,
    startY: number,
    first: EnemyEntity,
    damage: number,
    crit: boolean,
    maxJumps: number,
    color: number
  ): void {
    const hitSet = new Set<number>();
    let currX = startX;
    let currY = startY;
    let currTarget: EnemyEntity | null = first;
    const points: Array<[number, number]> = [[startX, startY]];

    for (let jump = 0; jump < maxJumps && currTarget; jump++) {
      if (!currTarget.alive) break;
      hitSet.add(currTarget.id);
      const tx = currTarget.x;
      const ty = currTarget.y;

      // Subdivide jagged lightning points into pure-data bolt array
      for (let s = 1; s < 4; s++) {
        const t = s / 4;
        points.push([
          Phaser.Math.Linear(currX, tx, t) + (Math.random() - 0.5) * 16,
          Phaser.Math.Linear(currY, ty, t) + (Math.random() - 0.5) * 16
        ]);
      }
      points.push([tx, ty]);

      const jumpDmg = Math.max(1, Math.round(damage * Math.pow(0.89, jump)));
      this.damageEnemy(currTarget, jumpDmg, crit && jump === 0, 35, Math.atan2(ty - currY, tx - currX));

      currX = tx;
      currY = ty;
      let nextBest: EnemyEntity | null = null;
      let bestDist = 215;
      for (const cand of this.enemies) {
        if (!cand.alive || hitSet.has(cand.id) || cand.hp <= 0) continue;
        const d = Phaser.Math.Distance.Between(currX, currY, cand.x, cand.y);
        if (d < bestDist) {
          bestDist = d;
          nextBest = cand;
        }
      }
      currTarget = nextBest;
    }

    if (points.length > 1 && this.vfxBolts.length < 24) {
      this.vfxBolts.push({ points, color, elapsed: 0, duration: 0.18 });
    }
  }

  private spawnPlayerProjectile(opts: {
    x: number;
    y: number;
    angle: number;
    speed: number;
    radius: number;
    damage: number;
    crit: boolean;
    knockback: number;
    pierce: number;
    life: number;
    color: number;
    spriteKey?: string;
    spinSpeed?: number;
    bouncesLeft?: number;
    boomerangState?: 'out' | 'return';
    boomerangMaxLife?: number;
    blackholeTick?: number;
    soulManaGain?: number;
    homing?: boolean;
    aoeRadius?: number;
    slowPct?: number;
    poisonDps?: number;
  }): void {
    if (this.projectiles.length >= MAX_PROJECTILES) {
      const oldest = this.projectiles.shift();
      if (oldest) {
        oldest.alive = false;
        oldest.sprite.destroy();
      }
    }

    let sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Arc;
    if (opts.spriteKey) {
      sprite = this.add.image(opts.x, opts.y, opts.spriteKey).setDepth(32).setScale(0.62);
    } else {
      const arc = this.add.circle(opts.x, opts.y, opts.radius, opts.color, 1).setDepth(32);
      arc.setStrokeStyle(2, 0xffffff, 0.85);
      sprite = arc;
    }

    this.projectiles.push({
      alive: true,
      fromPlayer: true,
      x: opts.x,
      y: opts.y,
      prevX: opts.x,
      prevY: opts.y,
      vx: Math.cos(opts.angle) * opts.speed,
      vy: Math.sin(opts.angle) * opts.speed,
      radius: opts.radius,
      damage: opts.damage,
      crit: opts.crit,
      knockback: opts.knockback,
      pierceLeft: opts.pierce,
      bouncesLeft: opts.bouncesLeft,
      boomerangState: opts.boomerangState,
      boomerangMaxLife: opts.boomerangMaxLife,
      blackholeTick: opts.blackholeTick,
      soulManaGain: opts.soulManaGain,
      spinSpeed: opts.spinSpeed,
      hitIds: new Set<number>(),
      life: opts.life,
      color: opts.color,
      homing: opts.homing,
      aoeRadius: opts.aoeRadius,
      slowPct: opts.slowPct,
      poisonDps: opts.poisonDps,
      sprite
    });
  }

  private spawnEnemyProjectile(x: number, y: number, angle: number, speed: number, damage: number, color: number): void {
    if (this.projectiles.length >= MAX_PROJECTILES) {
      const oldest = this.projectiles.shift();
      if (oldest) {
        oldest.alive = false;
        oldest.sprite.destroy();
      }
    }

    const sprite = this.add.circle(x, y, 7.5, color, 0.96).setDepth(31);
    sprite.setStrokeStyle(2, 0xffffff, 0.85);
    this.projectiles.push({
      alive: true,
      fromPlayer: false,
      x,
      y,
      prevX: x,
      prevY: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 7.5,
      damage,
      crit: false,
      knockback: 0,
      pierceLeft: 0,
      hitIds: new Set<number>(),
      life: 2.8,
      color,
      sprite
    });
  }

  private updateSpawning(dt: number, isBossWave: boolean): void {
    const state = this.runState!;
    const map = this.mapDef!;
    const diff = this.diffDef!;

    if (!isBossWave && this.eliteSpawnedCount < this.elitesToSpawn) {
      const triggerTime = this.waveDuration * (this.eliteSpawnedCount === 0 ? 0.72 : 0.42);
      if (this.waveTimeLeft <= triggerTime) {
        this.eliteSpawnedCount += 1;
        const pos = this.pickSafeSpawnPos(320, 470);
        this.scheduleEnemySpawn(map.eliteId, pos.x, pos.y);
        sound.eliteAlert();
        this.showBanner(
          t(`⚠️ 精英现身：${locEnemy(ENEMIES[map.eliteId]).name}！`, `⚠️ Elite Appeared: ${locEnemy(ENEMIES[map.eliteId]).name}!`),
          2.8
        );
      }
    }

    if (!isBossWave && this.goblinsSpawnedCount < this.goblinsToSpawn) {
      const triggerFrac = this.goblinsSpawnedCount === 0 ? 0.62 : 0.34;
      if (this.waveTimeLeft <= this.waveDuration * triggerFrac) {
        this.goblinsSpawnedCount += 1;
        const pos = this.pickSafeSpawnPos(250, 410);
        this.scheduleEnemySpawn('treasure_goblin', pos.x, pos.y);
        sound.pickupGold();
        this.showBanner(
          t('💰 黄金宝藏哥布林出没！留意屏幕方向标追击宝藏！', '💰 Treasure Goblin spotted! Follow the arrow!'),
          2.8
        );
      }
    }

    if (!this.shrineSpawned && (isBossWave ? state.elapsedSeconds > 8 : this.waveTimeLeft <= this.waveDuration * 0.78)) {
      this.shrineSpawned = true;
      this.spawnAbyssShrine();
      if (this.waveEvent === 'twin_shrines') {
        this.spawnAbyssShrine();
      }
    }

    this.interactableRespawnTimer -= dt;
    if (this.interactableRespawnTimer <= 0) {
      this.interactableRespawnTimer = this.waveEvent === 'volatile_arena' ? 5.2 : 8.5;
      const maxBarrels = this.waveEvent === 'volatile_arena' ? 8 : 5;
      const activeBarrels = this.interactables.filter((o) => o.alive && o.kind === 'barrel').length;
      const activeCrystals = this.interactables.filter((o) => o.alive && o.kind === 'crystal').length;
      if (activeBarrels < maxBarrels) {
        this.spawnInteractable('barrel');
      }
      if (activeCrystals < 2) {
        this.spawnInteractable('crystal');
      }
    }

    this.spawnTimer -= dt;
    const maxEnemies = Math.min(82, Math.round((26 + state.wave * 6.5) * diff.spawnRateMult));
    if (this.spawnTimer <= 0 && this.enemies.length + this.spawnMarkers.length < maxEnemies) {
      const baseInterval = isBossWave ? 1.85 : Math.max(0.28, 1.04 - state.wave * 0.072);
      this.spawnTimer = baseInterval / diff.spawnRateMult;

      const batch = isBossWave ? 2 : state.wave >= 7 ? 4 : state.wave >= 4 ? 3 : 2;
      for (let i = 0; i < batch; i++) {
        this.spawnWaveEnemyFromPool();
      }
    }

    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      this.hazardTimer = Math.max(3.3, 6.2 - state.wave * 0.25);
      this.spawnMapHazard();
    }
  }

  private spawnAbyssShrine(): void {
    const map = this.mapDef!;
    const pos = this.pickSafeSpawnPos(210, 370);
    const blessings: Array<'thunder' | 'frenzy' | 'restore'> = ['thunder', 'frenzy', 'restore'];
    const blessing = blessings[Math.floor(Math.random() * blessings.length)];
    const names = {
      thunder: t('⚡ 雷罚祭坛', '⚡ Thunder Shrine'),
      frenzy: t('🔥 狂暴祭坛', '🔥 Frenzy Shrine'),
      restore: t('💧 圣泉祭坛', '💧 Spring Shrine')
    };
    const gfx = this.add.graphics().setDepth(10);
    const label = this.add
      .text(pos.x, pos.y - 54, t(`${names[blessing]} (站入充能)`, `${names[blessing]} (Stand to charge)`), {
        fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffe484',
        stroke: '#090b10',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(35);

    this.shrines.push({
      x: Phaser.Math.Clamp(pos.x, 130, map.arenaWidth - 130),
      y: Phaser.Math.Clamp(pos.y, 130, map.arenaHeight - 130),
      radius: 52,
      progress: 0,
      blessing,
      claimed: false,
      gfx,
      label
    });
  }

  private updateShrines(dt: number): void {
    for (let i = this.shrines.length - 1; i >= 0; i--) {
      const s = this.shrines[i];
      if (!s || s.claimed) continue;

      const inside = Phaser.Math.Distance.Between(this.playerX, this.playerY, s.x, s.y) <= s.radius + 14;
      if (inside) {
        s.progress = Math.min(1, s.progress + dt / 2.1);
      } else if (s.progress > 0) {
        s.progress = Math.max(0, s.progress - dt * 0.25);
      }

      const pulse = 1 + Math.sin(this.time.now / 200) * 0.06;
      const g = s.gfx;
      g.clear();
      g.fillStyle(0xffd54a, inside ? 0.24 : 0.11);
      g.fillCircle(s.x, s.y, s.radius * pulse);
      g.lineStyle(2.5, 0xffd54a, 0.85);
      g.strokeCircle(s.x, s.y, s.radius * pulse);

      if (s.progress > 0) {
        g.lineStyle(5, 0x6bffa8, 0.95);
        g.beginPath();
        g.arc(s.x, s.y, s.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.progress);
        g.strokePath();
      }

      if (s.progress >= 1) {
        s.claimed = true;
        s.gfx.destroy();
        s.label.destroy();
        this.shrines.splice(i, 1);
        sound.shrine();
        this.spawnRingEffect(s.x, s.y, 180, 0xffd54a, 0.38);

        if (s.blessing === 'thunder') {
          this.showBanner(t('⚡ 祭坛祝福：天雷轰顶，重创全场敌军！', '⚡ Shrine Blessing: Lightning strikes all foes!'), 2.4);
          const dmg = Math.round((75 + this.runState!.wave * 24) * (1 + this.effStats!.damagePct / 100));
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            this.damageEnemy(e, dmg, true, 120, 0);
          }
        } else if (s.blessing === 'frenzy') {
          this.shrineFrenzyTimer = 8.0;
          this.showBanner(t('🔥 祭坛祝福：8 秒狂暴（攻速+40% · 移速+18%）！', '🔥 Shrine Blessing: 8s Frenzy (+40% AtkSpd · +18% Spd)!'), 2.6);
        } else {
          const heal = Math.round(this.effStats!.maxHp * 0.45);
          this.runState!.hp = Math.min(this.effStats!.maxHp, this.runState!.hp + heal);
          this.runState!.mp = this.effStats!.maxMp;
          this.showBanner(t(`💧 祭坛祝福：恢复 +${heal} 生命并回满法力！`, `💧 Shrine Blessing: +${heal} HP & Full MP!`), 2.4);
        }
      }
    }
  }

  private spawnWaveEnemyFromPool(): void {
    const map = this.mapDef!;
    const wave = this.runState!.wave;
    const pool = map.enemyPool;

    let maxIdx = 1;
    if (wave >= 2) maxIdx = 2;
    if (wave >= 3) maxIdx = 3;
    const chosenId = pool[Math.floor(Math.random() * Math.min(pool.length, maxIdx + 1))];
    const pos = this.pickSafeSpawnPos(235, 560);
    this.scheduleEnemySpawn(chosenId, pos.x, pos.y);
  }

  private pickSafeSpawnPos(minDist: number, maxDist: number): { x: number; y: number } {
    const map = this.mapDef!;
    const pad = 74;
    for (let attempt = 0; attempt < 14; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const r = minDist + Math.random() * (maxDist - minDist);
      const x = Phaser.Math.Clamp(this.playerX + Math.cos(a) * r, pad, map.arenaWidth - pad);
      const y = Phaser.Math.Clamp(this.playerY + Math.sin(a) * r, pad, map.arenaHeight - pad);
      const clearOfPillars = !this.pillars.some((p) => Phaser.Math.Distance.Between(x, y, p.x, p.y) < p.radius + 42);
      if (clearOfPillars && Phaser.Math.Distance.Between(x, y, this.playerX, this.playerY) >= minDist * 0.72) {
        return { x, y };
      }
    }
    return this.resolvePillarCollisions(
      Phaser.Math.Clamp(this.playerX + 280, pad, map.arenaWidth - pad),
      Phaser.Math.Clamp(this.playerY, pad, map.arenaHeight - pad),
      28
    );
  }

  private resolvePillarCollisions(x: number, y: number, radius: number): { x: number; y: number } {
    let rx = x;
    let ry = y;
    for (const p of this.pillars) {
      const dx = rx - p.x;
      const dy = ry - p.y;
      const minD = p.radius + radius;
      const dSq = dx * dx + dy * dy;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.01;
        const push = minD - d;
        rx += (dx / d) * push;
        ry += (dy / d) * push;
      }
    }
    return { x: rx, y: ry };
  }

  private spawnInteractable(kind: 'barrel' | 'crystal'): void {
    if (!this.mapDef || !this.runState) return;
    const map = this.mapDef;
    const pad = 110;
    let x = 220;
    let y = 220;
    for (let attempt = 0; attempt < 16; attempt++) {
      const cx = pad + Math.random() * (map.arenaWidth - pad * 2);
      const cy = pad + Math.random() * (map.arenaHeight - pad * 2);
      const awayFromCenter = Phaser.Math.Distance.Between(cx, cy, map.arenaWidth / 2, map.arenaHeight / 2) > 115;
      const clearPillar = !this.pillars.some((p) => Phaser.Math.Distance.Between(cx, cy, p.x, p.y) < p.radius + 54);
      const clearOthers = !this.interactables.some((o) => o.alive && Phaser.Math.Distance.Between(cx, cy, o.x, o.y) < 130);
      if (awayFromCenter && clearPillar && clearOthers) {
        x = cx;
        y = cy;
        break;
      }
    }

    const texKey = kind === 'barrel' ? `barrel_${map.hazardType}` : 'interact_loot_crystal';
    const maxHp = kind === 'barrel' ? 32 + this.runState.wave * 10 : 38 + this.runState.wave * 9;
    const ringCol =
      kind === 'crystal'
        ? 0xffd54a
        : map.hazardType === 'spores'
        ? 0x6bff7b
        : map.hazardType === 'lava'
        ? 0xff6a24
        : map.hazardType === 'frost'
        ? 0x63e6ff
        : 0xd975ff;

    const shadow = this.add.ellipse(x, y + 20, 40, 14, 0x000000, 0.42).setDepth(13);
    const ring = this.add.circle(x, y + 8, 26, ringCol, 0.1).setDepth(13);
    ring.setStrokeStyle(1.6, ringCol, 0.52);
    const sprite = this.add.image(x, y, texKey).setDepth(19).setScale(0.92);

    this.interactables.push({
      id: this.nextInteractableUid++,
      alive: true,
      kind,
      x,
      y,
      radius: 23,
      hp: maxHp,
      maxHp,
      hitFlash: 0,
      bobOffset: Math.random() * Math.PI * 2,
      sprite,
      shadow,
      ring
    });
  }

  private updateWindPads(dt: number): void {
    const g = this.padGfx;
    g.clear();
    const now = this.time.now / 240;

    for (const pad of this.windPads) {
      if (pad.cooldown > 0) {
        pad.cooldown = Math.max(0, pad.cooldown - dt);
      }
      const ready = pad.cooldown <= 0;
      const col = ready ? 0x63f2ff : 0x475569;
      const pulse = ready ? 1 + Math.sin(now) * 0.06 : 1;

      g.fillStyle(col, ready ? 0.14 : 0.05);
      g.fillCircle(pad.x, pad.y, pad.radius * pulse);
      g.lineStyle(2.2, col, ready ? 0.78 : 0.3);
      g.strokeCircle(pad.x, pad.y, pad.radius * pulse);

      g.lineStyle(2, ready ? 0xb8fbff : 0x64748b, ready ? 0.85 : 0.3);
      for (const oy of [-7, 5]) {
        g.beginPath();
        g.moveTo(pad.x - 10, pad.y + oy + 5);
        g.lineTo(pad.x, pad.y + oy - 4);
        g.lineTo(pad.x + 10, pad.y + oy + 5);
        g.strokePath();
      }

      if (ready && Phaser.Math.Distance.Between(this.playerX, this.playerY, pad.x, pad.y) <= pad.radius + 12) {
        pad.cooldown = pad.maxCooldown;
        this.windBoostTimer = 3.8;
        sound.dash();
        this.spawnRingEffect(pad.x, pad.y, 92, 0x63f2ff, 0.28);
        this.spawnFloatingText(this.playerX, this.playerY - 34, t('🌀 疾风符文 (+32%移速 +22%攻速)', '🌀 Wind Rune (+32% Spd +22% AtkSpd)'), '#7af5ff', 15, true);
      }
    }
  }

  private updateInteractables(dt: number): void {
    const now = this.time.now / 300;
    for (const obj of this.interactables) {
      if (!obj.alive) continue;
      if (obj.hitFlash > 0) {
        obj.hitFlash -= dt;
        if (obj.hitFlash <= 0 && obj.sprite.active) {
          obj.sprite.clearTint();
        }
      }
      const bob = Math.sin(now + obj.bobOffset) * 2.2;
      obj.sprite.setPosition(obj.x, obj.y + bob);

      if (obj.hp < obj.maxHp) {
        const bw = 34;
        const bx = obj.x - bw / 2;
        const by = obj.y - 31;
        this.enemyHpGfx.fillStyle(0x090b12, 0.85);
        this.enemyHpGfx.fillRect(bx - 1, by - 1, bw + 2, 6);
        this.enemyHpGfx.fillStyle(obj.kind === 'barrel' ? 0xff8c38 : 0xffd54a, 1);
        this.enemyHpGfx.fillRect(bx, by, bw * Math.max(0, obj.hp / obj.maxHp), 4);
      }
    }
  }

  private findInteractableInRange(
    x: number,
    y: number,
    maxRange: number,
    allowEmptyBarrels: boolean
  ): InteractableObject | null {
    let best: InteractableObject | null = null;
    let bestD = maxRange;
    for (const obj of this.interactables) {
      if (!obj.alive) continue;
      const d = Phaser.Math.Distance.Between(x, y, obj.x, obj.y) - obj.radius;
      if (d > bestD) continue;
      if (obj.kind === 'barrel' && !allowEmptyBarrels) {
        const hasEnemyNear = this.enemies.some(
          (e) => e.alive && Phaser.Math.Distance.Between(obj.x, obj.y, e.x, e.y) <= 165
        );
        if (!hasEnemyNear) continue;
      }
      bestD = d;
      best = obj;
    }
    return best;
  }

  private damageInteractablesInRadius(x: number, y: number, radius: number, dmg: number): void {
    for (const obj of [...this.interactables]) {
      if (!obj.alive) continue;
      if (Phaser.Math.Distance.Between(x, y, obj.x, obj.y) <= radius + obj.radius) {
        this.damageInteractable(obj, dmg);
      }
    }
  }

  private damageInteractablesInCone(
    ox: number,
    oy: number,
    angle: number,
    range: number,
    halfSpread: number,
    dmg: number
  ): void {
    for (const obj of [...this.interactables]) {
      if (!obj.alive) continue;
      const d = Phaser.Math.Distance.Between(ox, oy, obj.x, obj.y);
      if (d <= range + obj.radius) {
        const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(obj.y - oy, obj.x - ox) - angle));
        if (diff <= halfSpread || d < 42) {
          this.damageInteractable(obj, dmg);
        }
      }
    }
  }

  private damageInteractable(obj: InteractableObject, dmg: number): void {
    if (!obj.alive || !this.runState || !this.effStats || !this.mapDef) return;
    obj.hp -= dmg;
    obj.hitFlash = 0.08;
    if (obj.sprite.active) obj.sprite.setTintFill(0xffffff);

    if (obj.hp <= 0) {
      obj.alive = false;
      const idx = this.interactables.indexOf(obj);
      if (idx !== -1) this.interactables.splice(idx, 1);
      obj.sprite.destroy();
      obj.shadow.destroy();
      obj.ring.destroy();

      if (obj.kind === 'crystal') {
        sound.pickupGold();
        this.spawnRingEffect(obj.x, obj.y, 82, 0xffd54a, 0.25);
        this.spawnDeathBurst(obj.x, obj.y, 0x6be8ff, 10);
        this.spawnFloatingText(obj.x, obj.y - 22, t('💎 秘晶碎裂！', '💎 Geode Shattered!'), '#ffe066', 15, true);
        for (let k = 0; k < 3; k++) {
          this.spawnPickup('gold', obj.x + (Math.random() - 0.5) * 42, obj.y + (Math.random() - 0.5) * 42, 4 + this.runState.wave);
        }
        for (let k = 0; k < 2; k++) {
          this.spawnPickup('mana', obj.x + (Math.random() - 0.5) * 38, obj.y + (Math.random() - 0.5) * 38, 18);
        }
        this.spawnPickup('xp', obj.x, obj.y, 10 + this.runState.wave * 2);
        if (Math.random() < 0.28) {
          this.spawnPickup('heart', obj.x, obj.y, 12);
        }
      } else {
        sound.explosion();
        this.cameras.main.shake(170, 0.009);
        const map = this.mapDef;
        const blastR = 175;
        const baseBlastDmg = Math.round((95 + this.runState.wave * 32) * (1 + this.effStats.damagePct / 100));

        const col =
          map.hazardType === 'spores'
            ? 0x6bff7b
            : map.hazardType === 'lava'
            ? 0xff5e24
            : map.hazardType === 'frost'
            ? 0x63ecff
            : 0xd975ff;

        this.spawnRingEffect(obj.x, obj.y, blastR, col, 0.34);
        this.spawnDeathBurst(obj.x, obj.y, col, 16);

        if (map.hazardType === 'spores') {
          this.spawnFloatingText(obj.x, obj.y - 26, t('☠️ 剧毒孢爆！', '☠️ Spore Blast!'), '#7eff8a', 17, true);
        } else if (map.hazardType === 'lava') {
          this.spawnFloatingText(obj.x, obj.y - 26, t('💥 炼狱轰爆！', '💥 Inferno Blast!'), '#ff8547', 17, true);
          this.zones.push({
            alive: true,
            kind: 'player_meteor',
            x: obj.x,
            y: obj.y,
            radius: 105,
            warnLeft: 0,
            warnTotal: 0.1,
            activeLeft: 2.8,
            tickAccum: 0,
            damage: Math.round(baseBlastDmg * 0.7),
            triggered: true,
            gfx: this.add.graphics().setDepth(14)
          });
        } else if (map.hazardType === 'frost') {
          this.spawnFloatingText(obj.x, obj.y - 26, t('❄️ 极寒冰爆！', '❄️ Frost Shatter!'), '#80f2ff', 17, true);
        } else {
          this.spawnFloatingText(obj.x, obj.y - 26, t('🌌 虚空坍缩！', '🌌 Void Implosion!'), '#e599ff', 17, true);
        }

        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const dist = Phaser.Math.Distance.Between(obj.x, obj.y, e.x, e.y);
          const checkR = map.hazardType === 'void' ? blastR * 1.25 : blastR;
          if (dist <= checkR + e.def.radius) {
            if (map.hazardType === 'void') {
              const toCenter = Math.atan2(obj.y - e.y, obj.x - e.x);
              e.x += Math.cos(toCenter) * Math.min(dist * 0.65, 95);
              e.y += Math.sin(toCenter) * Math.min(dist * 0.65, 95);
              this.damageEnemy(e, baseBlastDmg, true, 40, toCenter);
            } else {
              const finalDmg = map.hazardType === 'lava' ? Math.round(baseBlastDmg * 1.28) : baseBlastDmg;
              const kb = map.hazardType === 'lava' ? 270 : 160;
              this.damageEnemy(e, finalDmg, true, kb, Math.atan2(e.y - obj.y, e.x - obj.x));
              if (e.alive && e.sprite.active) {
                if (map.hazardType === 'spores') {
                  e.poisonTimer = 5.0;
                  e.poisonDps = Math.max(e.poisonDps, 20 + this.runState.wave * 5);
                  e.sprite.setTint(0x7ef569);
                } else if (map.hazardType === 'frost') {
                  e.stunTimer = Math.max(e.stunTimer, e.def.role === 'boss' ? 0.45 : 1.0);
                  e.slowTimer = Math.max(e.slowTimer, 4.0);
                  e.slowFactor = 0.35;
                  e.sprite.setTint(0x7ae8ff);
                }
              }
            }
          }
        }

        if (this.reactionDepth < 2) {
          this.reactionDepth += 1;
          this.damageInteractablesInRadius(obj.x, obj.y, 130, 999);
          this.reactionDepth -= 1;
        }
      }
    }
  }

  private scheduleEnemySpawn(enemyId: string, x: number, y: number): void {
    this.spawnMarkers.push({ x, y, enemyId, timer: 0.8 });
  }

  private updateSpawnMarkers(dt: number): void {
    const g = this.spawnMarkerGfx;
    g.clear();

    for (let i = this.spawnMarkers.length - 1; i >= 0; i--) {
      const m = this.spawnMarkers[i];
      m.timer -= dt;
      if (m.timer <= 0) {
        this.spawnMarkers.splice(i, 1);
        const def = ENEMIES[m.enemyId];
        if (def) this.createEnemy(def, m.x, m.y);
        continue;
      }

      const def = ENEMIES[m.enemyId];
      if (!def) continue;
      const isSpecial = def.role === 'elite' || def.role === 'boss' || def.role === 'goblin_loot';
      const pulse = 1 + Math.sin(m.timer * 18) * 0.14;
      const r = (isSpecial ? 32 : 16) * pulse;
      const col = def.role === 'goblin_loot' ? 0xffe047 : isSpecial ? 0xffbe3d : 0xff4252;

      g.lineStyle(isSpecial ? 3 : 2, col, 0.88);
      g.strokeCircle(m.x, m.y, r);
      g.lineBetween(m.x - r * 0.58, m.y - r * 0.58, m.x + r * 0.58, m.y + r * 0.58);
      g.lineBetween(m.x + r * 0.58, m.y - r * 0.58, m.x - r * 0.58, m.y + r * 0.58);
    }
  }

  private createEnemy(def: EnemyDef, x: number, y: number): void {
    const state = this.runState!;
    const diff = this.diffDef!;
    const waveScaleHp = 1 + (state.wave - 1) * 0.34 + Math.pow(state.wave - 1, 1.7) * 0.075;
    const rawHp = def.hp * (def.role === 'boss' ? 1.15 : waveScaleHp);
    const maxHp = Math.round(rawHp * diff.enemyHpMult);

    const shadow = this.add.ellipse(x, y + def.radius * 0.9, def.radius * 1.9, def.radius * 0.72, 0x000000, 0.46).setDepth(16);
    let aura: Phaser.GameObjects.Arc | undefined;
    if (def.role === 'elite' || def.role === 'boss' || def.role === 'goblin_loot') {
      const auraColor = def.role === 'boss' ? 0xff3b4d : 0xffcf40;
      aura = this.add.circle(x, y + 10, def.radius * 1.25, auraColor, 0.16).setDepth(17);
      aura.setStrokeStyle(2.6, auraColor, 0.85);
    }

    const sprite = this.add.image(x, y, `${def.spriteKey}_0`).setDepth(21).setScale(def.scale);

    this.enemies.push({
      id: this.nextEnemyUid++,
      alive: true,
      def,
      sprite,
      shadow,
      aura,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: maxHp,
      displayHp: maxHp,
      maxHp,
      enraged: false,
      animOffset: Math.random() * 10,
      lastFrame: 0,
      lastTextTime: 0,
      hitFlash: 0,
      stunTimer: 0,
      slowTimer: 0,
      slowFactor: 1,
      poisonTimer: 0,
      poisonDps: 0,
      poisonTickAccum: 0,
      aiTimer: 1.2 + Math.random() * 1.4,
      lifeLeft: def.role === 'goblin_loot' ? 15 : undefined,
      state: 'chase',
      stateTimer: 0,
      chargeDirX: 0,
      chargeDirY: 0
    });
  }

  private drawAllEnemyHpBars(dt: number): void {
    const g = this.enemyHpGfx;
    g.clear();

    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.displayHp > e.hp) {
        e.displayHp = Math.max(e.hp, e.displayHp - e.maxHp * 1.4 * dt);
      } else {
        e.displayHp = e.hp;
      }

      const alwaysShow = e.def.role === 'tank' || e.def.role === 'elite' || e.def.role === 'boss' || e.def.role === 'goblin_loot';
      if (!alwaysShow && e.hp >= e.maxHp) continue;

      const bw = Math.max(30, e.def.radius * 2.2);
      const bh = e.def.role === 'boss' ? 7 : e.def.role === 'elite' ? 6 : 5;
      const bx = e.x - bw / 2;
      const by = e.y - e.def.radius - 18;

      g.fillStyle(0x090b12, 0.9);
      g.fillRoundedRect(bx - 1.5, by - 1.5, bw + 3, bh + 3, 2);

      const dispRatio = Phaser.Math.Clamp(e.displayHp / Math.max(1, e.maxHp), 0, 1);
      if (dispRatio > 0) {
        g.fillStyle(0xffffff, 0.85);
        g.fillRect(bx, by, bw * dispRatio, bh);
      }

      const ratio = Phaser.Math.Clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
      const fillCol =
        e.def.role === 'goblin_loot'
          ? 0xffd54a
          : e.enraged
          ? 0xff1e42
          : e.def.role === 'boss'
          ? 0xff3b54
          : e.def.role === 'elite'
          ? 0xff9f2e
          : 0xef4459;
      if (ratio > 0) {
        g.fillStyle(fillCol, 1);
        g.fillRect(bx, by, bw * ratio, bh);
      }

      if (e.poisonTimer > 0) {
        g.fillStyle(0x7df542, 1);
        g.fillCircle(bx - 5, by + bh / 2, 2.5);
      }
      if (e.slowTimer > 0) {
        g.fillStyle(0x66e8ff, 1);
        g.fillCircle(bx + bw + 5, by + bh / 2, 2.5);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const map = this.mapDef!;
    const diff = this.diffDef!;
    const waveDmgScale = (1 + (this.runState!.wave - 1) * 0.14) * diff.enemyDmgMult;
    const nowSec = this.time.now / 1000;

    // CRITICAL STABILITY FIX: Iterate over a shallow snapshot `[...this.enemies]` and guard `e.alive`!
    // Nested thorns / explosive_death / skills splicing `this.enemies` can NEVER cause out-of-bounds undefined crashes!
    const snapshot = [...this.enemies];

    for (let idx = 0; idx < snapshot.length; idx++) {
      const e = snapshot[idx];
      if (!e || !e.alive || !this.active) continue;

      if (e.lifeLeft !== undefined) {
        e.lifeLeft -= dt;
        if (e.lifeLeft <= 0) {
          this.spawnFloatingText(e.x, e.y - 22, t('哥布林溜走了！', 'Goblin escaped!'), '#ffd54a', 14, true);
          this.removeEnemyAt(e);
          continue;
        }
      }

      if (!e.enraged && (e.def.role === 'elite' || e.def.role === 'boss') && e.hp <= e.maxHp * 0.5) {
        e.enraged = true;
        sound.eliteAlert();
        this.spawnRingEffect(e.x, e.y, 145, 0xff2946, 0.34);
        this.spawnFloatingText(e.x, e.y - e.def.radius - 20, t('💢 狂暴二阶段！', '💢 ENRAGED!'), '#ff425b', 18, true);
        e.aura?.setStrokeStyle(3.5, 0xff1f44, 1);
        if (e.def.role === 'boss' && this.mapDef) {
          for (let k = 0; k < 3; k++) {
            const sa = (k / 3) * Math.PI * 2;
            const pool = this.mapDef.enemyPool;
            this.scheduleEnemySpawn(
              pool[Math.min(pool.length - 1, k + 1)],
              Phaser.Math.Clamp(e.x + Math.cos(sa) * 110, 70, this.mapDef.arenaWidth - 70),
              Phaser.Math.Clamp(e.y + Math.sin(sa) * 110, 70, this.mapDef.arenaHeight - 70)
            );
          }
        }
      }

      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        e.poisonTickAccum += dt;
        if (e.poisonTickAccum >= 0.5) {
          e.poisonTickAccum -= 0.5;
          const tickDmg = Math.max(1, Math.round(e.poisonDps * 0.5));
          this.damageEnemy(e, tickDmg, false, 0, 0, true);
          if (!e.alive || e.hp <= 0) continue;
        }
      }

      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowFactor = 1;
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0 && e.sprite.active) {
          if (e.poisonTimer > 0) e.sprite.setTint(0x7ef569);
          else if (e.slowTimer > 0) e.sprite.setTint(0x7ae8ff);
          else e.sprite.clearTint();
        }
      }

      e.vx *= Math.pow(0.06, dt);
      e.vy *= Math.pow(0.06, dt);

      const dx = this.playerX - e.x;
      const dy = this.playerY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
      } else {
        const enrageSpd = e.enraged ? 1.22 : 1.0;
        const effSpeed = e.def.speed * diff.enemySpeedMult * enrageSpd * e.slowFactor;
        e.aiTimer -= dt;

        if (e.def.role === 'goblin_loot') {
          const fleeAngle = Math.atan2(e.y - this.playerY, e.x - this.playerX) + Math.sin(this.time.now / 400) * 0.85;
          e.x += Math.cos(fleeAngle) * effSpeed * dt;
          e.y += Math.sin(fleeAngle) * effSpeed * dt;
        } else if (e.state === 'telegraph') {
          e.stateTimer -= dt;
          if (e.telegraphGfx) {
            e.telegraphGfx.clear();
            e.telegraphGfx.lineStyle(4, 0xff3b4d, 0.82);
            e.telegraphGfx.lineBetween(e.x, e.y, e.x + e.chargeDirX * 310, e.y + e.chargeDirY * 310);
          }
          if (e.stateTimer <= 0) {
            e.telegraphGfx?.destroy();
            e.telegraphGfx = undefined;
            e.state = 'charge';
            e.stateTimer = e.def.role === 'boss' ? 0.54 : 0.44;
          }
        } else if (e.state === 'charge') {
          e.stateTimer -= dt;
          const mult = e.def.role === 'boss' ? 3.2 : 2.65;
          e.x += e.chargeDirX * effSpeed * mult * dt;
          e.y += e.chargeDirY * effSpeed * mult * dt;
          if (e.stateTimer <= 0) {
            e.state = 'chase';
            e.aiTimer = (e.def.role === 'boss' ? 2.0 : 2.9) * (e.enraged ? 0.72 : 1);
          }
        } else {
          if (e.def.role === 'shooter') {
            if (dist > 265) {
              e.x += dirX * effSpeed * dt;
              e.y += dirY * effSpeed * dt;
            } else if (dist < 155) {
              e.x -= dirX * effSpeed * 0.6 * dt;
              e.y -= dirY * effSpeed * 0.6 * dt;
            }
            if (e.aiTimer <= 0 && dist < 470) {
              e.aiTimer = 2.1 + Math.random() * 0.7;
              this.spawnEnemyProjectile(
                e.x,
                e.y,
                Math.atan2(dy, dx),
                275 * diff.enemySpeedMult,
                Math.round(e.def.damage * waveDmgScale),
                e.def.projectileColor ?? 0xd46bff
              );
            }
          } else if (e.def.role === 'charger') {
            e.x += dirX * effSpeed * dt;
            e.y += dirY * effSpeed * dt;
            if (e.aiTimer <= 0 && dist < 285 && dist > 72) {
              e.state = 'telegraph';
              e.stateTimer = 0.5;
              e.chargeDirX = dirX;
              e.chargeDirY = dirY;
              e.telegraphGfx?.destroy();
              e.telegraphGfx = this.add.graphics().setDepth(15);
            }
          } else if (e.def.role === 'bomber') {
            e.x += dirX * effSpeed * dt;
            e.y += dirY * effSpeed * dt;
            if (dist < 66) {
              this.triggerBomberExplosion(e);
              continue;
            }
          } else if (e.def.role === 'elite' || e.def.role === 'boss') {
            e.x += dirX * effSpeed * dt;
            e.y += dirY * effSpeed * dt;
            if (e.aiTimer <= 0) {
              const cdScale = e.enraged ? 0.72 : 1.0;
              const roll = Math.random();
              if (roll < 0.35) {
                e.state = 'telegraph';
                e.stateTimer = e.enraged ? 0.62 : 0.75;
                e.chargeDirX = dirX;
                e.chargeDirY = dirY;
                e.telegraphGfx?.destroy();
                e.telegraphGfx = this.add.graphics().setDepth(15);
              } else if (roll < 0.7) {
                const count = (e.def.role === 'boss' ? 14 : 9) + (e.enraged ? 4 : 0);
                const baseA = Math.atan2(dy, dx);
                for (let k = 0; k < count; k++) {
                  const a = baseA + (k / count) * Math.PI * 2;
                  this.spawnEnemyProjectile(
                    e.x,
                    e.y,
                    a,
                    (e.def.role === 'boss' ? 265 : 235) * diff.enemySpeedMult,
                    Math.round(e.def.damage * waveDmgScale),
                    e.def.projectileColor ?? 0xff5a36
                  );
                }
                this.spawnRingEffect(e.x, e.y, 78, e.def.color, 0.26);
                e.aiTimer = (e.def.role === 'boss' ? 2.2 : 3.1) * cdScale;
              } else {
                const rings = (e.def.role === 'boss' ? 4 : 2) + (e.enraged ? 2 : 0);
                for (let k = 0; k < rings; k++) {
                  const ox = k === 0 ? 0 : (Math.random() - 0.5) * 210;
                  const oy = k === 0 ? 0 : (Math.random() - 0.5) * 210;
                  this.zones.push({
                    alive: true,
                    kind: 'enemy_slam',
                    x: Phaser.Math.Clamp(this.playerX + ox, 75, map.arenaWidth - 75),
                    y: Phaser.Math.Clamp(this.playerY + oy, 75, map.arenaHeight - 75),
                    radius: e.def.role === 'boss' ? 78 : 66,
                    warnLeft: e.enraged ? 0.88 : 1.02,
                    warnTotal: e.enraged ? 0.88 : 1.02,
                    activeLeft: 0.12,
                    tickAccum: 0,
                    damage: Math.round(e.def.damage * 1.2 * waveDmgScale),
                    triggered: false,
                    gfx: this.add.graphics().setDepth(14)
                  });
                }
                e.aiTimer = (e.def.role === 'boss' ? 2.3 : 3.2) * cdScale;
              }
            }
          } else {
            e.x += dirX * effSpeed * dt;
            e.y += dirY * effSpeed * dt;
          }
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;

      // Soft separation against alive neighbors in snapshot
      for (let j = Math.max(0, idx - 6); j < idx; j++) {
        const other = snapshot[j];
        if (!other || !other.alive) continue;
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const minD = (e.def.radius + other.def.radius) * 0.74;
        const dSq = sdx * sdx + sdy * sdy;
        if (dSq > 0.1 && dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const push = (minD - d) * 0.35;
          e.x += (sdx / d) * push;
          e.y += (sdy / d) * push;
        }
      }

      const resolvedE = this.resolvePillarCollisions(e.x, e.y, e.def.radius * 0.85);
      e.x = Phaser.Math.Clamp(resolvedE.x, 46, map.arenaWidth - 46);
      e.y = Phaser.Math.Clamp(resolvedE.y, 46, map.arenaHeight - 46);

      // Only update texture when frame actually changes!
      const frame = Math.floor((nowSec + e.animOffset) * 7.5) % 4;
      if (frame !== e.lastFrame) {
        e.lastFrame = frame;
        e.sprite.setTexture(`${e.def.spriteKey}_${frame}`);
      }
      e.sprite.setPosition(e.x, e.y);
      e.sprite.setFlipX(this.playerX < e.x);
      e.shadow.setPosition(e.x, e.y + e.def.radius * 0.92);
      e.aura?.setPosition(e.x, e.y + 10);

      if (e.def.damage > 0 && Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= e.def.radius + 16) {
        this.damagePlayer(Math.round(e.def.damage * waveDmgScale), e.x, e.y);
      }
    }
  }

  private triggerBomberExplosion(e: EnemyEntity): void {
    const x = e.x;
    const y = e.y;
    const dmg = Math.round(e.def.damage * (1 + (this.runState!.wave - 1) * 0.14) * this.diffDef!.enemyDmgMult);
    this.removeEnemyAt(e);
    this.zones.push({
      alive: true,
      kind: 'enemy_slam',
      x,
      y,
      radius: 78,
      warnLeft: 0.45,
      warnTotal: 0.45,
      activeLeft: 0.1,
      tickAccum: 0,
      damage: dmg,
      triggered: false,
      gfx: this.add.graphics().setDepth(14)
    });
  }

  private damageEnemy(
    e: EnemyEntity,
    rawDamage: number,
    crit: boolean,
    knockback: number,
    angle: number,
    isDot = false
  ): void {
    if (!e.alive || e.hp <= 0 || !this.runState || !this.effStats) return;

    let dmg = rawDamage;
    if (e.def.role === 'elite' || e.def.role === 'boss') {
      const slayerStacks = hasRelicSpecial(this.runState, 'boss_slayer');
      if (slayerStacks > 0) dmg = Math.round(dmg * (1 + 0.45 * slayerStacks));
    }

    const executeStacks = hasRelicSpecial(this.runState, 'execute_low_hp');
    let executed = false;
    if (!isDot && executeStacks > 0 && e.def.role !== 'boss' && e.hp / e.maxHp <= 0.2) {
      dmg = e.hp;
      executed = true;
    }

    e.hp -= dmg;
    this.runState.damageDealt += dmg;

    if (!isDot) {
      e.hitFlash = 0.085;
      if (e.sprite.active) e.sprite.setTintFill(0xffffff);
      sound.hit(crit);

      if (crit) {
        const hero = getHeroById(this.runState.heroId);
        const mpGain = hero.specialTrait === 'assassin_crit' ? 3 : 1.5;
        this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + mpGain);
      }

      const kbResist = e.def.role === 'boss' ? 0.07 : e.def.role === 'elite' ? 0.2 : e.def.role === 'tank' ? 0.4 : 1.0;
      if (knockback > 0) {
        e.vx += Math.cos(angle) * knockback * kbResist;
        e.vy += Math.sin(angle) * knockback * kbResist;
      }

      const lsRate = this.bloodMoonTimer > 0 ? this.effStats.lifesteal * 2 : this.effStats.lifesteal;
      if (lsRate > 0 && this.lifestealCooldown <= 0 && this.runState.hp < this.effStats.maxHp) {
        if (Math.random() * 100 < lsRate) {
          this.lifestealCooldown = 0.36;
          this.runState.hp = Math.min(this.effStats.maxHp, this.runState.hp + (this.bloodMoonTimer > 0 ? 2 : 1));
        }
      }

      if (
        this.reactionDepth < 2 &&
        crit &&
        hasRelicSpecial(this.runState, 'chain_spark') > 0 &&
        Math.random() < 0.38
      ) {
        this.reactionDepth += 1;
        const sparkDmg = Math.max(6, Math.round(dmg * 0.45));
        this.castChainLightning(e.x, e.y, e, sparkDmg, false, 3, 0x73e0ff);
        this.reactionDepth -= 1;
      }
    }

    // Throttle minor non-crit/DOT damage popups per enemy so screen & GPU stay buttery smooth!
    const now = this.time.now;
    if (executed) {
      this.spawnFloatingText(e.x, e.y - e.def.radius, t('斩杀!', 'EXEC!'), '#d580ff', 16, true);
    } else if (crit) {
      this.spawnFloatingText(e.x, e.y - e.def.radius, `${dmg}!`, '#ffd94d', 17, true);
    } else if (now - e.lastTextTime >= (isDot ? 280 : 120)) {
      e.lastTextTime = now;
      this.spawnFloatingText(e.x, e.y - e.def.radius, `${dmg}`, isDot ? '#7df542' : '#f1f5f9', isDot ? 11 : 12, false);
    }

    if (e.alive && e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity): void {
    if (!e.alive || !this.runState) return;
    const x = e.x;
    const y = e.y;
    const def = e.def;

    // Mark dead & remove FIRST so no recursive explosion can ever re-kill the same enemy!
    this.removeEnemyAt(e);

    this.runState.kills += 1;
    this.combo += 1;
    this.comboTimer = this.comboMaxTime;
    if (this.combo > this.runState.maxCombo) {
      this.runState.maxCombo = this.combo;
    }

    if (def.role === 'elite' || def.role === 'boss') {
      this.runState.elitesKilled += 1;
      this.cameras.main.shake(240, 0.012);
      sound.explosion();
    }

    this.spawnDeathBurst(x, y, def.color, def.role === 'elite' || def.role === 'boss' || def.role === 'goblin_loot' ? 16 : 6);

    const explodeStacks = hasRelicSpecial(this.runState, 'explosive_death');
    if (this.reactionDepth < 2 && explodeStacks > 0 && Math.random() < 0.38) {
      this.reactionDepth += 1;
      const boomR = 88;
      const boomDmg = Math.round((26 + this.runState.wave * 5) * explodeStacks);
      this.spawnRingEffect(x, y, boomR, 0xff6229, 0.23);
      sound.explosion();
      for (const other of [...this.enemies]) {
        if (!other.alive || other.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(x, y, other.x, other.y) <= boomR + other.def.radius) {
          this.damageEnemy(other, boomDmg, false, 90, Math.atan2(other.y - y, other.x - x), true);
        }
      }
      this.reactionDepth -= 1;
    }

    if (def.role === 'goblin_loot') {
      sound.shrine();
      this.spawnFloatingText(x, y - 30, '💰 宝藏爆仓！', '#ffe047', 19, true);
      for (let k = 0; k < 8; k++) {
        this.spawnPickup('gold', x + (Math.random() - 0.5) * 65, y + (Math.random() - 0.5) * 65, 6);
      }
      for (let k = 0; k < 3; k++) {
        this.spawnPickup('mana', x + (Math.random() - 0.5) * 50, y + (Math.random() - 0.5) * 50, 20);
      }
      this.spawnPickup('heart', x, y, 18);
    } else {
      const goldVal = this.waveEvent === 'bounty' ? Math.ceil(def.goldValue * 1.5) : def.goldValue;
      this.spawnPickup('xp', x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 14, def.xpValue);
      this.spawnPickup('gold', x + (Math.random() - 0.5) * 18, y + (Math.random() - 0.5) * 18, goldVal);

      const manaDropChance = this.waveEvent === 'mana_storm' ? 0.38 : 0.18;
      if (Math.random() < manaDropChance || def.role === 'elite') {
        this.spawnPickup('mana', x + (Math.random() - 0.5) * 22, y + (Math.random() - 0.5) * 22, 16);
      }
      if (Math.random() < 0.035) {
        this.spawnPickup('heart', x, y, 12);
      }
      if (def.role === 'elite') {
        this.spawnPickup('chest', x, y, 1);
        this.spawnFloatingText(x, y - 28, '🎁 掉落黄金秘宝箱！', '#ffcf40', 17, true);
      }
    }
  }

  private removeEnemyAt(e: EnemyEntity): void {
    if (!e.alive) return;
    e.alive = false;
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);
    e.sprite.destroy();
    e.shadow.destroy();
    e.aura?.destroy();
    e.telegraphGfx?.destroy();
    e.telegraphGfx = undefined;
  }

  private damagePlayer(rawDmg: number, sourceX: number, sourceY: number): void {
    if (!this.active || !this.runState || !this.effStats || this.playerInvuln > 0) return;

    if (Math.random() * 100 < this.effStats.dodge) {
      this.playerInvuln = 0.25;
      this.spawnFloatingText(this.playerX, this.playerY - 28, t('闪避!', 'DODGE!'), '#80f0ff', 15, true);
      return;
    }

    const armor = this.effStats.armor;
    let mult = armor >= 0 ? 100 / (100 + armor * 8) : 1 + Math.abs(armor) * 0.08;
    if (this.paladinSwordsTimer > 0) mult *= 0.7;
    const dmg = Math.max(1, Math.round(rawDmg * mult));

    this.runState.hp = Math.max(0, this.runState.hp - dmg);
    this.playerInvuln = 0.52;
    sound.playerHurt();
    this.cameras.main.shake(120, 0.007);
    this.spawnFloatingText(this.playerX, this.playerY - 28, `-${dmg}`, '#ff4d63', 17, true);

    const hero = getHeroById(this.runState.heroId);
    const thornStacks = hasRelicSpecial(this.runState, 'thorns');
    if (hero.specialTrait === 'paladin_thorns' || thornStacks > 0) {
      const thornDmg = Math.max(10, Math.round(this.effStats.armor * (2.5 * Math.max(1, thornStacks)) + 14));
      this.spawnRingEffect(this.playerX, this.playerY, 130, 0xffd54f, 0.22);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= 130 + e.def.radius) {
          this.damageEnemy(e, thornDmg, false, 200, Math.atan2(e.y - this.playerY, e.x - this.playerX));
        }
      }
    }

    if (hasRelicSpecial(this.runState, 'frost_nova_hit') > 0) {
      this.spawnRingEffect(this.playerX, this.playerY, 175, 0x70ecff, 0.26);
      for (const e of this.enemies) {
        if (!e.alive || !e.sprite.active) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= 175 + e.def.radius) {
          e.slowTimer = Math.max(e.slowTimer, 2.5);
          e.slowFactor = 0.45;
          e.sprite.setTint(0x7ae8ff);
        }
      }
    }

    const away = Math.atan2(this.playerY - sourceY, this.playerX - sourceX);
    this.playerX = Phaser.Math.Clamp(this.playerX + Math.cos(away) * 14, 48, this.mapDef!.arenaWidth - 48);
    this.playerY = Phaser.Math.Clamp(this.playerY + Math.sin(away) * 14, 48, this.mapDef!.arenaHeight - 48);

    if (this.runState.hp <= 0) {
      this.active = false;
      sound.gameOver();
      this.pushHudSnapshot();
      this.callbacks?.onPlayerDefeated();
    }
  }

  private removeProjectile(p: ProjectileEntity): void {
    if (!p.alive) return;
    p.alive = false;
    const idx = this.projectiles.indexOf(p);
    if (idx !== -1) this.projectiles.splice(idx, 1);
    p.sprite.destroy();
  }

  private updateProjectiles(dt: number): void {
    const map = this.mapDef!;
    const snapshot = [...this.projectiles];

    for (const p of snapshot) {
      if (!p || !p.alive || !this.active) continue;

      p.life -= dt;
      p.prevX = p.x;
      p.prevY = p.y;

      if (p.spinSpeed) {
        p.sprite.rotation += p.spinSpeed * dt;
      }

      if (p.boomerangState && p.boomerangMaxLife) {
        if (p.boomerangState === 'out' && p.life <= p.boomerangMaxLife * 0.55) {
          p.boomerangState = 'return';
          p.hitIds.clear();
        }
        if (p.boomerangState === 'return') {
          const toPlayer = Math.atan2(this.playerY - p.y, this.playerX - p.x);
          p.vx = Math.cos(toPlayer) * 580;
          p.vy = Math.sin(toPlayer) * 580;
          if (Phaser.Math.Distance.Between(p.x, p.y, this.playerX, this.playerY) <= 28) {
            this.removeProjectile(p);
            continue;
          }
        }
      }

      if (p.blackholeTick !== undefined && p.aoeRadius) {
        const pullR = p.aoeRadius;
        this.fxGfx.lineStyle(2, 0xc77dff, 0.5);
        this.fxGfx.strokeCircle(p.x, p.y, pullR * (0.85 + Math.sin(this.time.now / 90) * 0.12));
        for (const e of this.enemies) {
          if (!e.alive || e.hp <= 0) continue;
          const d = Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y);
          if (d <= pullR && d > 8) {
            const pullStrength = e.def.role === 'boss' ? 40 : e.def.role === 'elite' ? 95 : 195;
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            e.x += Math.cos(ang) * pullStrength * dt;
            e.y += Math.sin(ang) * pullStrength * dt;
          }
        }
        p.blackholeTick -= dt;
        if (p.blackholeTick <= 0) {
          p.blackholeTick = 0.34;
          this.damageInteractablesInRadius(p.x, p.y, pullR, p.damage);
          for (const e of [...this.enemies]) {
            if (!e.alive || e.hp <= 0) continue;
            if (Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y) <= pullR + e.def.radius) {
              this.damageEnemy(e, p.damage, p.crit, 0, 0, true);
            }
          }
        }
      }

      if (p.homing && p.fromPlayer) {
        const nearest = this.findNearestEnemy(p.x, p.y, 430);
        if (nearest) {
          const spd = Math.hypot(p.vx, p.vy) || 600;
          const desired = Math.atan2(nearest.y - p.y, nearest.x - p.x);
          const curr = Math.atan2(p.vy, p.vx);
          const next = Phaser.Math.Angle.RotateTo(curr, desired, 6.8 * dt);
          p.vx = Math.cos(next) * spd;
          p.vy = Math.sin(next) * spd;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.sprite.setPosition(p.x, p.y);

      if (!p.spinSpeed) {
        this.fxGfx.lineStyle(p.radius * 1.15, p.color, 0.45);
        this.fxGfx.lineBetween(p.prevX, p.prevY, p.x, p.y);
      }

      const out =
        p.life <= 0 ||
        (!p.boomerangState &&
          (p.x < 26 || p.x > map.arenaWidth - 26 || p.y < 26 || p.y > map.arenaHeight - 26));

      if (out) {
        if (p.blackholeTick !== undefined && p.aoeRadius) {
          sound.explosion();
          this.spawnRingEffect(p.x, p.y, p.aoeRadius * 0.9, 0xc77dff, 0.24);
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y) <= p.aoeRadius) {
              this.damageEnemy(e, Math.round(p.damage * 1.6), p.crit, 120, Math.atan2(p.y - e.y, p.x - e.x));
            }
          }
        }
        this.removeProjectile(p);
        continue;
      }

      if (p.blackholeTick !== undefined) continue;

      if (!p.boomerangState) {
        let hitPillar = false;
        for (const pil of this.pillars) {
          if (Phaser.Math.Distance.Between(p.x, p.y, pil.x, pil.y) <= pil.radius + p.radius * 0.7) {
            if (!p.fromPlayer || p.pierceLeft <= 2) {
              this.spawnDeathBurst(p.x, p.y, p.color, 3);
              this.removeProjectile(p);
              hitPillar = true;
              break;
            }
          }
        }
        if (hitPillar) continue;
      }

      if (p.fromPlayer) {
        let hitObj = false;
        for (const obj of [...this.interactables]) {
          if (!obj.alive) continue;
          if (Phaser.Math.Distance.Between(p.x, p.y, obj.x, obj.y) <= p.radius + obj.radius) {
            this.damageInteractable(obj, p.damage);
            if (p.aoeRadius) {
              sound.explosion();
              this.spawnRingEffect(p.x, p.y, p.aoeRadius, p.color, 0.24);
              this.damageInteractablesInRadius(p.x, p.y, p.aoeRadius, p.damage);
            }
            if (!p.boomerangState && p.pierceLeft <= 0) {
              this.removeProjectile(p);
              hitObj = true;
            } else if (p.pierceLeft > 0) {
              p.pierceLeft -= 1;
            }
            break;
          }
        }
        if (hitObj) continue;

        let destroyed = false;
        for (const e of [...this.enemies]) {
          if (!e.alive || e.hp <= 0 || p.hitIds.has(e.id)) continue;
          if (Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y) <= p.radius + e.def.radius) {
            p.hitIds.add(e.id);
            const hitAngle = Math.atan2(p.vy, p.vx);

            if (p.soulManaGain && this.runState && this.effStats) {
              this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + p.soulManaGain);
            }

            if (p.aoeRadius) {
              sound.explosion();
              this.spawnRingEffect(p.x, p.y, p.aoeRadius, p.color, 0.24);
              for (const ao of [...this.enemies]) {
                if (!ao.alive || ao.hp <= 0) continue;
                if (Phaser.Math.Distance.Between(p.x, p.y, ao.x, ao.y) <= p.aoeRadius + ao.def.radius) {
                  this.damageEnemy(ao, p.damage, p.crit, p.knockback, Math.atan2(ao.y - p.y, ao.x - p.x));
                  if (p.slowPct && ao.alive && ao.hp > 0 && ao.sprite.active) {
                    ao.slowTimer = Math.max(ao.slowTimer, 2.7);
                    ao.slowFactor = 1 - p.slowPct;
                    ao.sprite.setTint(0x7ae8ff);
                  }
                }
              }
              destroyed = true;
              break;
            } else {
              this.damageEnemy(e, p.damage, p.crit, p.knockback, hitAngle);
              if (p.poisonDps && e.alive && e.hp > 0) {
                e.poisonTimer = 3.0;
                e.poisonDps = Math.max(e.poisonDps, p.poisonDps);
              }

              if (p.bouncesLeft && p.bouncesLeft > 0) {
                let nextTarget: EnemyEntity | null = null;
                let bestD = 240;
                for (const cand of this.enemies) {
                  if (!cand.alive || cand.hp <= 0 || p.hitIds.has(cand.id)) continue;
                  const cd = Phaser.Math.Distance.Between(p.x, p.y, cand.x, cand.y);
                  if (cd < bestD) {
                    bestD = cd;
                    nextTarget = cand;
                  }
                }
                if (nextTarget) {
                  p.bouncesLeft -= 1;
                  const spd = Math.hypot(p.vx, p.vy) || 640;
                  const ba = Math.atan2(nextTarget.y - p.y, nextTarget.x - p.x);
                  p.vx = Math.cos(ba) * spd;
                  p.vy = Math.sin(ba) * spd;
                  p.life = Math.max(p.life, 0.55);
                  break;
                } else {
                  destroyed = true;
                  break;
                }
              } else if (p.pierceLeft > 0) {
                p.pierceLeft -= 1;
              } else {
                destroyed = true;
                break;
              }
            }
          }
        }
        if (destroyed) {
          this.removeProjectile(p);
        }
      } else {
        if (Phaser.Math.Distance.Between(p.x, p.y, this.playerX, this.playerY) <= p.radius + 15) {
          this.removeProjectile(p);
          this.damagePlayer(p.damage, p.x, p.y);
        }
      }
    }
  }

  private spawnMapHazard(): void {
    const map = this.mapDef!;
    const pad = 115;
    const angle = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 210;
    const x = Phaser.Math.Clamp(this.playerX + Math.cos(angle) * dist, pad, map.arenaWidth - pad);
    const y = Phaser.Math.Clamp(this.playerY + Math.sin(angle) * dist, pad, map.arenaHeight - pad);
    const waveDmg = (9 + this.runState!.wave * 2.2) * this.diffDef!.enemyDmgMult;

    if (map.hazardType === 'spores') {
      this.zones.push({
        alive: true,
        kind: 'hazard_spores',
        x, y, radius: 84, warnLeft: 1.3, warnTotal: 1.3, activeLeft: 4.2, tickAccum: 0,
        damage: Math.round(waveDmg * 0.75), triggered: false, gfx: this.add.graphics().setDepth(11)
      });
    } else if (map.hazardType === 'lava') {
      this.zones.push({
        alive: true,
        kind: 'hazard_lava',
        x, y, radius: 82, warnLeft: 1.35, warnTotal: 1.35, activeLeft: 0.35, tickAccum: 0,
        damage: Math.round(waveDmg * 1.5), triggered: false, gfx: this.add.graphics().setDepth(11)
      });
    } else if (map.hazardType === 'frost') {
      this.zones.push({
        alive: true,
        kind: 'hazard_frost',
        x, y, radius: 98, warnLeft: 1.15, warnTotal: 1.15, activeLeft: 4.6, tickAccum: 0,
        damage: Math.round(waveDmg * 0.6), triggered: false, gfx: this.add.graphics().setDepth(11)
      });
    } else {
      this.zones.push({
        alive: true,
        kind: 'hazard_void',
        x, y, radius: 112, warnLeft: 1.2, warnTotal: 1.2, activeLeft: 4.2, tickAccum: 0,
        damage: Math.round(waveDmg * 0.85), triggered: false, gfx: this.add.graphics().setDepth(11)
      });
    }
  }

  private updateZones(dt: number): void {
    const snapshot = [...this.zones];

    for (const z of snapshot) {
      if (!z || !z.alive || !this.active) continue;
      z.gfx.clear();

      if (z.warnLeft > 0) {
        z.warnLeft -= dt;
        const progress = 1 - Math.max(0, z.warnLeft) / z.warnTotal;
        const warnColor =
          z.kind === 'player_meteor'
            ? 0xc46bff
            : z.kind === 'player_trap'
            ? 0x5be892
            : z.kind === 'hazard_spores'
            ? 0x62f562
            : z.kind === 'hazard_frost'
            ? 0x6be4ff
            : z.kind === 'hazard_void'
            ? 0xd975ff
            : 0xff3b4d;
        z.gfx.lineStyle(2.5, warnColor, 0.88);
        z.gfx.strokeCircle(z.x, z.y, z.radius);
        z.gfx.fillStyle(warnColor, 0.18);
        z.gfx.fillCircle(z.x, z.y, z.radius * progress);
        continue;
      }

      if (!z.triggered) {
        z.triggered = true;
        if (z.kind === 'player_meteor') {
          sound.explosion();
          this.cameras.main.shake(125, 0.007);
          this.spawnRingEffect(z.x, z.y, z.radius, 0xff7b38, 0.28);
          this.damageInteractablesInRadius(z.x, z.y, z.radius, z.damage);
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(z.x, z.y, e.x, e.y) <= z.radius + e.def.radius) {
              this.damageEnemy(e, z.damage, true, 165, Math.atan2(e.y - z.y, e.x - z.x));
            }
          }
        } else if (z.kind === 'player_trap') {
          sound.explosion();
          this.spawnRingEffect(z.x, z.y, z.radius, 0x5be892, 0.22);
          this.damageInteractablesInRadius(z.x, z.y, z.radius, z.damage);
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(z.x, z.y, e.x, e.y) <= z.radius + e.def.radius) {
              this.damageEnemy(e, z.damage, true, 180, Math.atan2(e.y - z.y, e.x - z.x));
            }
          }
        } else if (z.kind === 'enemy_slam' || z.kind === 'hazard_lava') {
          sound.explosion();
          this.spawnRingEffect(z.x, z.y, z.radius, 0xff4d29, 0.26);
          if (Phaser.Math.Distance.Between(z.x, z.y, this.playerX, this.playerY) <= z.radius + 10) {
            this.damagePlayer(z.damage, z.x, z.y);
            if (!this.active) return;
          }
        }
      }

      z.activeLeft -= dt;

      if (z.kind === 'player_meteor') {
        z.gfx.fillStyle(0xff5e1f, 0.24);
        z.gfx.fillCircle(z.x, z.y, z.radius * 0.85);
        z.gfx.lineStyle(2, 0xffaa33, 0.5);
        z.gfx.strokeCircle(z.x, z.y, z.radius * 0.85);
        z.tickAccum += dt;
        if (z.tickAccum >= 0.45) {
          z.tickAccum -= 0.45;
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(z.x, z.y, e.x, e.y) <= z.radius * 0.85 + e.def.radius) {
              this.damageEnemy(e, Math.max(5, Math.round(z.damage * 0.24)), false, 0, 0, true);
            }
          }
        }
      } else if (z.kind === 'hazard_spores') {
        z.gfx.fillStyle(0x3ddb52, 0.2);
        z.gfx.fillCircle(z.x, z.y, z.radius);
        z.gfx.lineStyle(2, 0x7eff6e, 0.55);
        z.gfx.strokeCircle(z.x, z.y, z.radius);
        if (Phaser.Math.Distance.Between(z.x, z.y, this.playerX, this.playerY) <= z.radius) {
          z.tickAccum += dt;
          if (z.tickAccum >= 0.65) {
            z.tickAccum -= 0.65;
            this.damagePlayer(z.damage, z.x, z.y);
            if (!this.active) return;
          }
        }
      } else if (z.kind === 'hazard_frost') {
        z.gfx.fillStyle(0x45c4ff, 0.22);
        z.gfx.fillCircle(z.x, z.y, z.radius);
        z.gfx.lineStyle(2, 0x99f2ff, 0.6);
        z.gfx.strokeCircle(z.x, z.y, z.radius);
        if (Phaser.Math.Distance.Between(z.x, z.y, this.playerX, this.playerY) <= z.radius) {
          this.playerSlowTimer = 0.25;
          z.tickAccum += dt;
          if (z.tickAccum >= 0.9) {
            z.tickAccum -= 0.9;
            this.damagePlayer(z.damage, z.x, z.y);
            if (!this.active) return;
          }
        }
      } else if (z.kind === 'hazard_void') {
        const spinR = z.radius * (0.7 + Math.sin(this.time.now / 120) * 0.12);
        z.gfx.fillStyle(0x9d4edd, 0.2);
        z.gfx.fillCircle(z.x, z.y, z.radius);
        z.gfx.lineStyle(2.4, 0xe07aff, 0.72);
        z.gfx.strokeCircle(z.x, z.y, z.radius);
        z.gfx.lineStyle(1.6, 0xffd54a, 0.55);
        z.gfx.strokeCircle(z.x, z.y, spinR * 0.55);

        const dToPlayer = Phaser.Math.Distance.Between(z.x, z.y, this.playerX, this.playerY);
        if (dToPlayer <= z.radius * 1.35 && dToPlayer > 10 && this.playerDashTimer <= 0) {
          const pullA = Math.atan2(z.y - this.playerY, z.x - this.playerX);
          this.playerX += Math.cos(pullA) * 78 * dt;
          this.playerY += Math.sin(pullA) * 78 * dt;
        }
        if (dToPlayer <= z.radius * 0.75) {
          z.tickAccum += dt;
          if (z.tickAccum >= 0.75) {
            z.tickAccum -= 0.75;
            this.damagePlayer(z.damage, z.x, z.y);
            if (!this.active) return;
          }
        }
      }

      if (z.activeLeft <= 0 && z.alive) {
        z.alive = false;
        z.gfx.destroy();
        const idx = this.zones.indexOf(z);
        if (idx !== -1) this.zones.splice(idx, 1);
      }
    }
  }

  private spawnPickup(kind: 'xp' | 'gold' | 'heart' | 'mana' | 'chest', x: number, y: number, value: number): void {
    // If ground pickups exceed cap, merge value into an existing pickup of the same kind so ZERO loot is lost and FPS stays 120!
    if (kind !== 'chest' && this.pickups.length >= MAX_GROUND_PICKUPS) {
      const existing = this.pickups.find((p) => p.alive && p.kind === kind);
      if (existing) {
        existing.value += value;
        return;
      }
    }

    const key =
      kind === 'xp'
        ? 'pickup_xp'
        : kind === 'gold'
        ? 'pickup_gold'
        : kind === 'mana'
        ? 'pickup_mana'
        : kind === 'heart'
        ? 'pickup_heart'
        : 'pickup_chest';
    const sprite = this.add.image(x, y, key).setDepth(15).setScale(kind === 'chest' ? 0.95 : 0.85);
    this.pickups.push({
      alive: true,
      kind,
      x,
      y,
      value,
      sprite,
      magnetized: false,
      bobOffset: Math.random() * Math.PI * 2
    });
  }

  private updatePickups(dt: number, magnetAll: boolean): void {
    const state = this.runState!;
    const stats = this.effStats!;
    const now = this.time.now / 260;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (!p || !p.alive) continue;

      const dist = Phaser.Math.Distance.Between(p.x, p.y, this.playerX, this.playerY);
      if (magnetAll || dist <= stats.pickupRange) {
        p.magnetized = true;
      }

      if (p.magnetized) {
        const pullSpeed = magnetAll ? 780 : 520;
        const a = Math.atan2(this.playerY - p.y, this.playerX - p.x);
        p.x += Math.cos(a) * pullSpeed * dt;
        p.y += Math.sin(a) * pullSpeed * dt;
      }

      p.sprite.setPosition(p.x, p.y + Math.sin(now + p.bobOffset) * 2.6);

      if (dist <= 28) {
        if (p.kind === 'xp') {
          sound.pickupXp();
          const leveled = grantXp(state, p.value);
          if (leveled) {
            sound.levelUp();
            this.spawnRingEffect(this.playerX, this.playerY, 105, 0x5be3ff, 0.34);
            this.spawnFloatingText(this.playerX, this.playerY - 38, `⬆️ 升级！Lv.${state.level}`, '#63e8ff', 18, true);
          }
        } else if (p.kind === 'gold') {
          sound.pickupGold();
          const comboBonus = this.combo >= 25 && Math.random() < 0.25 ? 1 : 0;
          const luckBonus = Math.random() * 100 < stats.luck ? 1 : 0;
          const total = p.value + luckBonus + comboBonus;
          state.gold += total;
          state.totalGoldEarned += total;
        } else if (p.kind === 'mana') {
          sound.pickupMana();
          state.mp = Math.min(stats.maxMp, state.mp + p.value);
          this.spawnFloatingText(this.playerX, this.playerY - 26, `+${p.value} MP`, '#6bb8ff', 13, false);
        } else if (p.kind === 'heart') {
          sound.pickupGold();
          const heal = Math.round(stats.maxHp * 0.14);
          state.hp = Math.min(stats.maxHp, state.hp + heal);
          this.spawnFloatingText(this.playerX, this.playerY - 26, `+${heal} HP`, '#61ff8e', 14, true);
        } else if (p.kind === 'chest') {
          sound.levelUp();
          state.pendingChestBonuses += 1;
          this.spawnFloatingText(this.playerX, this.playerY - 36, '🎁 获得黄金秘宝箱！', '#ffd54a', 18, true);
        }

        p.alive = false;
        p.sprite.destroy();
        this.pickups.splice(i, 1);
      }
    }
  }

  private beginWaveClear(victory: boolean): void {
    this.endingWave = true;
    this.waveVictory = victory;
    this.endWaveDelay = 0.9;
    this.input.keyboard?.resetKeys();
    sound.waveClear();

    for (const e of [...this.enemies]) {
      this.spawnDeathBurst(e.x, e.y, e.def.color, 4);
      this.removeEnemyAt(e);
    }
    this.spawnMarkers = [];
    this.spawnMarkerGfx.clear();

    this.projectiles.forEach((p) => {
      p.alive = false;
      p.sprite.destroy();
    });
    this.projectiles = [];

    this.chakrams.forEach((c) => c.sprite.destroy());
    this.chakrams = [];

    this.zones.forEach((z) => {
      z.alive = false;
      z.gfx.destroy();
    });
    this.zones = [];

    for (const s of this.shrines) {
      s.gfx.destroy();
      s.label.destroy();
    }
    this.shrines = [];

    this.interactables.forEach((obj) => {
      obj.alive = false;
      obj.sprite.destroy();
      obj.shadow.destroy();
      obj.ring.destroy();
    });
    this.interactables = [];

    if (this.runState) {
      const greedStacks = hasRelicSpecial(this.runState, 'gold_interest');
      if (greedStacks > 0) {
        const interest = Math.min(40 * greedStacks, Math.floor(this.runState.gold * 0.15 * greedStacks));
        if (interest > 0) {
          this.runState.gold += interest;
          this.runState.totalGoldEarned += interest;
          this.spawnFloatingText(this.playerX, this.playerY - 42, `魔戒利息 +${interest} 金币`, '#ffd54a', 16, true);
        }
      }
    }

    this.showBanner(
      victory
        ? t('🏆 地图征服！终极 BOSS 已陨落！', '🏆 VICTORY! Boss Defeated!')
        : t(`✨ 第 ${this.runState!.wave} 波清除！`, `✨ Wave ${this.runState!.wave} Cleared!`),
      1.5
    );
  }

  // =========================================================
  // ZERO-ALLOCATION PURE-DATA VFX & POOLED FLOATING TEXTS
  // =========================================================
  private updatePooledVfxAndTexts(dt: number): void {
    const g = this.fxGfx;

    // 1. Expanding Rings
    for (let i = this.vfxRings.length - 1; i >= 0; i--) {
      const r = this.vfxRings[i];
      r.elapsed += dt;
      if (r.elapsed >= r.duration) {
        this.vfxRings.splice(i, 1);
        continue;
      }
      const t = r.elapsed / r.duration;
      const ease = 1 - Math.pow(1 - t, 3);
      const rad = 10 + (r.maxRadius - 10) * ease;
      const alpha = 1 - t;
      g.fillStyle(r.color, 0.2 * alpha);
      g.fillCircle(r.x, r.y, rad);
      g.lineStyle(3.2, r.color, 0.9 * alpha);
      g.strokeCircle(r.x, r.y, rad);
    }

    // 2. Crescent Arc Slashes
    for (let i = this.vfxArcs.length - 1; i >= 0; i--) {
      const a = this.vfxArcs[i];
      a.elapsed += dt;
      if (a.elapsed >= a.duration) {
        this.vfxArcs.splice(i, 1);
        continue;
      }
      const alpha = 1 - a.elapsed / a.duration;
      g.lineStyle(14, a.color, 0.55 * alpha);
      g.beginPath();
      g.arc(a.x, a.y, a.radius * 0.78, a.angle - a.spread / 2, a.angle + a.spread / 2);
      g.strokePath();
      g.lineStyle(4.2, 0xffffff, 0.92 * alpha);
      g.beginPath();
      g.arc(a.x, a.y, a.radius * 0.85, a.angle - a.spread / 2, a.angle + a.spread / 2);
      g.strokePath();
    }

    // 3. Thrust / Lance / Chain Lines
    for (let i = this.vfxLines.length - 1; i >= 0; i--) {
      const l = this.vfxLines[i];
      l.elapsed += dt;
      if (l.elapsed >= l.duration) {
        this.vfxLines.splice(i, 1);
        continue;
      }
      const alpha = 1 - l.elapsed / l.duration;
      g.lineStyle(l.width + 5, l.color, 0.52 * alpha);
      g.lineBetween(l.x1, l.y1, l.x2, l.y2);
      g.lineStyle(l.width * 0.55, 0xffffff, 0.94 * alpha);
      g.lineBetween(l.x1, l.y1, l.x2, l.y2);
    }

    // 4. Chain Lightning Bolts
    for (let i = this.vfxBolts.length - 1; i >= 0; i--) {
      const b = this.vfxBolts[i];
      b.elapsed += dt;
      if (b.elapsed >= b.duration) {
        this.vfxBolts.splice(i, 1);
        continue;
      }
      const alpha = 1 - b.elapsed / b.duration;
      g.lineStyle(5, b.color, 0.36 * alpha);
      g.beginPath();
      g.moveTo(b.points[0][0], b.points[0][1]);
      for (let k = 1; k < b.points.length; k++) g.lineTo(b.points[k][0], b.points[k][1]);
      g.strokePath();

      g.lineStyle(2.2, 0xffffff, 0.94 * alpha);
      g.beginPath();
      g.moveTo(b.points[0][0], b.points[0][1]);
      for (let k = 1; k < b.points.length; k++) g.lineTo(b.points[k][0], b.points[k][1]);
      g.strokePath();
    }

    // 5. Death Particles & Dash Afterimages
    for (let i = this.vfxParticles.length - 1; i >= 0; i--) {
      const p = this.vfxParticles[i];
      p.elapsed += dt;
      if (p.elapsed >= p.duration) {
        this.vfxParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const t = p.elapsed / p.duration;
      g.fillStyle(p.color, 0.9 * (1 - t));
      g.fillCircle(p.x, p.y, p.size * (1 - t * 0.65));
    }

    // 6. Pooled Floating Damage / Heal Texts
    for (const ft of this.textPool) {
      if (!ft.inUse) continue;
      ft.elapsed += dt;
      if (ft.elapsed >= ft.duration) {
        ft.inUse = false;
        ft.obj.setVisible(false);
        continue;
      }
      const t = ft.elapsed / ft.duration;
      ft.obj.setPosition(ft.x, ft.y - t * 32);
      ft.obj.setAlpha(1 - t * t);
    }
  }

  private spawnRingEffect(x: number, y: number, radius: number, color: number, durationSec: number): void {
    if (this.vfxRings.length >= 28) this.vfxRings.shift();
    const dur = durationSec > 5 ? durationSec / 1000 : durationSec;
    this.vfxRings.push({ x, y, maxRadius: radius, color, elapsed: 0, duration: dur });
  }

  private spawnArcSlash(x: number, y: number, angle: number, radius: number, spread: number, color: number): void {
    if (this.vfxArcs.length >= 24) this.vfxArcs.shift();
    this.vfxArcs.push({ x, y, angle, radius, spread, color, elapsed: 0, duration: 0.16 });
  }

  private spawnLineSlash(x: number, y: number, angle: number, length: number, color: number, width: number): void {
    if (this.vfxLines.length >= 24) this.vfxLines.shift();
    this.vfxLines.push({
      x1: x,
      y1: y,
      x2: x + Math.cos(angle) * length,
      y2: y + Math.sin(angle) * length,
      color,
      width,
      elapsed: 0,
      duration: 0.15
    });
  }

  private spawnDeathBurst(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.vfxParticles.length >= MAX_VFX_PARTICLES) break;
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 140;
      this.vfxParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 2,
        color,
        elapsed: 0,
        duration: 0.28 + Math.random() * 0.12
      });
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    fontSize: number,
    highPriority = false
  ): void {
    let slot = this.textPool.find((s) => !s.inUse);
    if (!slot) {
      if (!highPriority) return;
      // Recycle oldest active slot for high-priority crits/skills/heals
      slot = this.textPool.reduce((best, cur) => (cur.elapsed > best.elapsed ? cur : best), this.textPool[0]);
    }
    slot.inUse = true;
    slot.x = x + (Math.random() - 0.5) * 14;
    slot.y = y;
    slot.elapsed = 0;
    slot.duration = highPriority ? 0.65 : 0.48;
    slot.obj.setText(text);
    slot.obj.setColor(color);
    slot.obj.setFontSize(fontSize);
    slot.obj.setPosition(slot.x, slot.y);
    slot.obj.setAlpha(1);
    slot.obj.setVisible(true);
  }

  private findEnemyNearRay(ox: number, oy: number, aimAngle: number, maxRange: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;
    for (const e of this.enemies) {
      if (!e.alive || e.hp <= 0) continue;
      const d = Phaser.Math.Distance.Between(ox, oy, e.x, e.y) - e.def.radius;
      if (d > maxRange) continue;
      const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - oy, e.x - ox) - aimAngle));
      const score = d + diff * 210;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private drawOffscreenObjectivePointers(): void {
    const cam = this.cameras.main;
    const view = cam.worldView;
    if (!view || view.width <= 0) return;

    const margin = 66;
    const minX = view.x + margin;
    const maxX = view.right - margin;
    const minY = view.y + 92;
    const maxY = view.bottom - 92;
    const g = this.fxGfx;
    const pulse = 1 + Math.sin(this.time.now / 150) * 0.14;

    const targets: Array<{ x: number; y: number; color: number }> = [];
    for (const s of this.shrines) {
      if (!s.claimed) targets.push({ x: s.x, y: s.y, color: 0x63f5ff });
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.def.role === 'goblin_loot') targets.push({ x: e.x, y: e.y, color: 0xffe047 });
      else if (e.def.role === 'boss' || e.def.role === 'elite') targets.push({ x: e.x, y: e.y, color: 0xff4d68 });
    }
    for (const p of this.pickups) {
      if (p.alive && p.kind === 'chest') targets.push({ x: p.x, y: p.y, color: 0xffcf40 });
    }

    for (const t of targets) {
      if (t.x >= view.x + 28 && t.x <= view.right - 28 && t.y >= view.y + 28 && t.y <= view.bottom - 28) {
        continue;
      }
      const angle = Math.atan2(t.y - this.playerY, t.x - this.playerX);
      const ix = Phaser.Math.Clamp(t.x, minX, maxX);
      const iy = Phaser.Math.Clamp(t.y, minY, maxY);
      const sz = 11 * pulse;

      g.fillStyle(0x090b12, 0.82);
      g.fillCircle(ix, iy, sz + 5);
      g.lineStyle(2.2, t.color, 0.95);
      g.strokeCircle(ix, iy, sz + 5);

      g.fillStyle(t.color, 1);
      g.beginPath();
      g.moveTo(ix + Math.cos(angle) * sz, iy + Math.sin(angle) * sz);
      g.lineTo(ix + Math.cos(angle + 2.35) * (sz * 0.8), iy + Math.sin(angle + 2.35) * (sz * 0.8));
      g.lineTo(ix + Math.cos(angle - 2.35) * (sz * 0.8), iy + Math.sin(angle - 2.35) * (sz * 0.8));
      g.closePath();
      g.fillPath();
    }
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (!e.alive || e.hp <= 0) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y) - e.def.radius;
      if (d <= bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private pointToSegmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    const t = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Phaser.Math.Distance.Between(px, py, x1 + t * dx, y1 + t * dy);
  }

  private showBanner(text: string, duration: number): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private pushHudSnapshot(): void {
    if (!this.runState || !this.effStats || !this.diffDef || !this.mapDef) return;
    const hero = locHero(getHeroById(this.runState.heroId));
    const diff = locDifficulty(this.diffDef);
    const cdrMult = Math.max(0.35, 1 - this.effStats.cooldownReduction / 100);
    const bossOrElite =
      this.enemies.find((e) => e.alive && e.def.role === 'boss') ??
      this.enemies.find((e) => e.alive && e.def.role === 'elite') ??
      this.enemies.find((e) => e.alive && e.def.role === 'goblin_loot');

    const ultActiveLeft = Math.max(this.paladinSwordsTimer, this.rangerVolleyTimer, this.bloodMoonTimer);

    const waveEventNames: Record<WaveEventId, string | undefined> = {
      none: undefined,
      bounty: t('💰 黄金赏金潮', '💰 Golden Bounty'),
      mana_storm: t('⚡ 秘能涌动潮', '⚡ Mana Storm'),
      twin_shrines: t('⛩️ 双重祭坛', '⛩️ Twin Shrines'),
      volatile_arena: t('💥 爆裂战场潮', '💥 Volatile Arena')
    };

    const blips: RadarBlip[] = [];
    for (const p of this.pillars) {
      blips.push({ x: p.x, y: p.y, kind: 'pillar' });
    }
    for (const wp of this.windPads) {
      if (wp.cooldown <= 0) blips.push({ x: wp.x, y: wp.y, kind: 'wind' });
    }
    for (const s of this.shrines) {
      if (!s.claimed) blips.push({ x: s.x, y: s.y, kind: 'shrine' });
    }
    for (const obj of this.interactables) {
      if (obj.alive) blips.push({ x: obj.x, y: obj.y, kind: obj.kind });
    }
    for (const pk of this.pickups) {
      if (pk.alive && pk.kind === 'chest') blips.push({ x: pk.x, y: pk.y, kind: 'chest' });
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const kind: RadarBlip['kind'] =
        e.def.role === 'boss'
          ? 'boss'
          : e.def.role === 'elite'
          ? 'elite'
          : e.def.role === 'goblin_loot'
          ? 'goblin'
          : 'enemy';
      blips.push({ x: e.x, y: e.y, kind });
    }

    const effMpRegen = Number((this.effStats.mpRegen + (this.waveEvent === 'mana_storm' ? 4 : 0)).toFixed(1));

    this.callbacks?.onHudUpdate({
      hp: Math.ceil(this.runState.hp),
      maxHp: this.effStats.maxHp,
      mp: Math.floor(this.runState.mp),
      maxMp: this.effStats.maxMp,
      mpRegen: effMpRegen,
      xp: Math.floor(this.runState.xp),
      xpToNext: this.runState.xpToNext,
      level: this.runState.level,
      pendingLevelUps: this.runState.pendingLevelUps,
      gold: this.runState.gold,
      wave: this.runState.wave,
      totalWaves: this.runState.totalWaves,
      waveTimeLeft: Math.max(0, Math.ceil(this.waveTimeLeft)),
      isBossWave: this.runState.wave >= this.runState.totalWaves,
      difficultyName: diff.name,
      difficultyColor: diff.color,
      waveEventLabel: waveEventNames[this.waveEvent],
      kills: this.runState.kills,
      combo: this.combo,
      comboTimerPct: this.combo > 0 ? Math.max(0, Math.min(100, (this.comboTimer / this.comboMaxTime) * 100)) : 0,
      aimMode: this.runState.aimMode,
      dodgeCooldownLeft: this.dodgeCooldownLeft,
      dodgeCooldownMax: this.getDodgeCooldownMax(),
      skillCooldownLeft: this.skillCooldownLeft,
      skillCooldownMax: Number((hero.skillCooldown * cdrMult).toFixed(2)),
      skillManaCost: hero.skillManaCost,
      skillName: hero.skillName,
      ultCooldownLeft: this.ultCooldownLeft,
      ultCooldownMax: Number((hero.ultCooldown * cdrMult).toFixed(2)),
      ultManaCost: hero.ultManaCost,
      ultName: hero.ultName,
      ultActiveLeft,
      frenzyBuffLeft: Math.max(this.shrineFrenzyTimer, this.windBoostTimer),
      bossBar: bossOrElite
        ? (() => {
            const le = locEnemy(bossOrElite.def);
            return {
              name: le.name,
              title: bossOrElite.enraged
                ? `💢 ${t('狂暴', 'ENRAGED')} · ${le.title ?? ''}`
                : le.title ?? '',
              hp: Math.max(0, Math.ceil(bossOrElite.hp)),
              maxHp: bossOrElite.maxHp,
              isBoss: bossOrElite.def.role === 'boss'
            };
          })()
        : undefined,
      banner: this.bannerTimer > 0 ? this.bannerText : undefined,
      radar: {
        arenaW: this.mapDef.arenaWidth,
        arenaH: this.mapDef.arenaHeight,
        px: this.playerX,
        py: this.playerY,
        blips
      }
    });
  }
}
