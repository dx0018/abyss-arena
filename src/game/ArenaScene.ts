import Phaser from 'phaser';
import {
  BossSkillId,
  DifficultyDef,
  ENCHANTS,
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
import { evaluateSynergies } from '../data/synergies';
import { ENEMIES } from '../data/enemies';
import {
  computeEffectiveStats,
  grantXp,
  hasRelicSpecial
} from './RunStateManager';
import {
  drawGrandArenaArchitecture,
  generateAllPixelTextures,
  generateMapGroundTexture,
  preloadAllHdAssets
} from './PixelTextures';
import { sound } from './SoundEngine';
import { getSettings } from './SettingsManager';
import { MONETIZATION_RULES } from './AdConfig';
import { locDifficulty, locEnemy, locHero, locMap, t } from './i18n';
import { VfxEngine } from './VfxEngine';
import { generateVfxTextures } from './VfxTextures';
import { LightingQualityTier, PixelLightingEngine, ShadowCaster } from './PixelLightingEngine';
import { GroundScarKind, LivingWorldEngine } from './LivingWorldEngine';
import { SpatialHash } from './SpatialHash';

export type WaveEventId =
  | 'none'
  | 'bounty'
  | 'mana_storm'
  | 'twin_shrines'
  | 'volatile_arena'
  | 'blood_moon'
  | 'mana_drought';

export interface RadarBlip {
  x: number;
  y: number;
  kind:
    | 'enemy'
    | 'elite'
    | 'boss'
    | 'goblin'
    | 'shrine'
    | 'barrel'
    | 'crystal'
    | 'chest'
    | 'pillar'
    | 'wind'
    | 'gold'
    | 'seal'
    | 'alchemist'
    | 'ally';
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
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
  isEndless: boolean;
  waveTimeLeft: number;
  isBossWave: boolean;
  isFinalFiveSec: boolean;
  lowHpWarning: boolean;
  uncollectedGold: number;
  uncollectedChests: number;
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
    isMiniBoss?: boolean;
    cloneCount?: number;
  };
  banner?: string;
  fps?: number;
  activeQuality?: 'high' | 'medium' | 'low';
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
  squashTimer: number;
  hitTilt: number;
  hpShake: number;
  lastHitAngle: number;
  stunTimer: number;
  slowTimer: number;
  slowFactor: number;
  poisonTimer: number;
  poisonDps: number;
  poisonTickAccum: number;
  shockTimer: number;
  shockSparkAccum: number;
  aiTimer: number;
  lifeLeft?: number;
  state: 'chase' | 'telegraph' | 'charge' | 'blink_prep';
  stateTimer: number;
  chargeDirX: number;
  chargeDirY: number;
  telegraphGfx?: Phaser.GameObjects.Graphics;
  isClone?: boolean;
  isSplitChild?: boolean;
  ownerBossId?: number;
  skillIndex?: number;
  spiralLeft?: number;
  spiralAccum?: number;
  spiralAngle?: number;
  blinkTargetX?: number;
  blinkTargetY?: number;
}

interface AlliedUnit {
  alive: boolean;
  kind: 'skeleton' | 'turret' | 'totem' | 'mirage' | 'mini_slime' | 'cyber_drone';
  x: number;
  y: number;
  damage: number;
  lifeLeft: number;
  fireCd: number;
  lastFrame: number;
  animOffset: number;
  sourceKey: string;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
}

interface ProjectileEntity {
  alive: boolean;
  fromPlayer: boolean;
  sourceKey: string;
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
  spawnAcidPool?: boolean;
  spinSpeed?: number;
  hitIds: Set<number>;
  life: number;
  color: number;
  homing?: boolean;
  aoeRadius?: number;
  slowPct?: number;
  poisonDps?: number;
  sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Arc;
  autoOrient?: boolean;
}

interface OrbitingChakram {
  sprite: Phaser.GameObjects.Image;
  angle: number;
  radius: number;
  damage: number;
  crit: boolean;
  lifeLeft: number;
  sourceKey: string;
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
    | 'player_acid'
    | 'player_sanctuary'
    | 'player_trap'
    | 'hazard_spores'
    | 'hazard_lava'
    | 'hazard_frost'
    | 'hazard_void'
    | 'hazard_sand'
    | 'hazard_blood'
    | 'boss_gravity'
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
  sourceKey: string;
  triggered: boolean;
  gfx?: Phaser.GameObjects.Graphics;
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

interface CursedSeal {
  x: number;
  y: number;
  radius: number;
  state: 'idle' | 'active' | 'done';
  charge: number;
  surviveLeft: number;
  spawnAccum: number;
  sprite: Phaser.GameObjects.Image;
  gfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

interface WanderingAlchemist {
  x: number;
  y: number;
  radius: number;
  cost: number;
  lifeLeft: number;
  charge: number;
  used: boolean;
  sprite: Phaser.GameObjects.Image;
  gfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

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

const MAX_FLOATING_TEXTS = 48;
const MAX_GROUND_PICKUPS = 160;
const MAX_PROJECTILES = 190;
const MAX_VFX_PARTICLES = 175;
const MAX_ALLIES = 16;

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
  private hitstopTimer = 0;
  private microHitstopCd = 0;
  private heroLeanRot = 0;
  private heroSquashX = 1;
  private heroSquashY = 1;
  private prevGamepadBtns = { dodge: false, skill: false, ult: false, pause: false };

  // Adaptive 60 FPS & Quality Governor
  private avgFrameMs = 16.67;
  private measuredFps = 60;
  private perfPoorAccum = 0;
  private perfGoodAccum = 0;
  private activeQuality: LightingQualityTier = 'high';

  // Player
  private playerSprite!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private playerRing!: Phaser.GameObjects.Ellipse;
  private playerAuraGfx!: Phaser.GameObjects.Graphics;
  private aimReticle!: Phaser.GameObjects.Graphics;
  private playerX = 1400;
  private playerY = 1000;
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
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private walkAnimTime = 0;

  // Skills, Dodge Roll, Mana & Ultimates
  private dodgeCooldownLeft = 0;
  private skillCooldownLeft = 0;
  private ultCooldownLeft = 0;
  private perfectDodgeWindow = 0;
  private perfectDodgeBuffTimer = 0;
  private critMpCooldown = 0;
  private arcaneEnchantMpCd = 0;
  private meleeSwingCounter = 0;
  private activeSynergyCounts: Record<string, number> = {};
  private paladinSwordsTimer = 0;
  private paladinSwordSprites: Phaser.GameObjects.Image[] = [];
  private paladinSwordHitMap = new Map<number, number>();
  private rangerVolleyTimer = 0;
  private rangerVolleyAccum = 0;
  private bloodMoonTimer = 0;
  private bloodMoonPulseAccum = 0;
  private undyingTimer = 0;
  private turretOverdriveTimer = 0;
  private midasTouchTimer = 0;
  private chronoRiftTimer = 0;
  private scarletFeastTimer = 0;
  private scarletFeastPulseAccum = 0;
  private colossusAvatarTimer = 0;
  private moltenFurnaceTimer = 0;
  private moltenFurnaceAccum = 0;
  private starfallUltTimer = 0;
  private starfallUltAccum = 0;
  private arcanistAutoTimer = 0;
  private highNoonTimer = 0;
  private highNoonAccum = 0;
  private standStillTimer = 0;
  private shrineFrenzyTimer = 0;
  private windBoostTimer = 0;
  private handlessAutoTimer = 0;
  private handlessLotusTimer = 0;
  private handlessLotusAccum = 0;
  private pacifistPulseTimer = 0;
  private pacifistUltTimer = 0;
  private pacifistUltAccum = 0;
  private slimePickupCounter = 0;
  private cyberCritCounter = 0;
  private cyberOverclockTimer = 0;
  private cyberOverclockAccum = 0;
  private cyberOverheatTimer = 0;
  private reaperDrainAccum = 0;
  private reaperDomainTimer = 0;
  private golemCoinCounter = 0;
  private golemOverdriveTimer = 0;
  private golemOverdriveAccum = 0;
  private starfallRelicTimer = 4.0;
  private fireAuraRelicTimer = 1.6;
  private killCdrCounter = 0;
  private feverTimer = 0;

  private regenAccum = 0;
  private playerSlowTimer = 0;
  private lifestealCooldown = 0;

  // Combo Streak & Wave Loot Ledger Counters
  private combo = 0;
  private comboTimer = 0;
  private readonly comboMaxTime = 3.2;
  private waveGoldCollected = 0;
  private waveXpCollected = 0;
  private waveChestsCollected = 0;
  private waveBankedReturned = 0;
  private waveKills = 0;
  private waveDamageTaken = 0;
  private finalFiveAlerted = false;

  // World layers
  private groundTile?: Phaser.GameObjects.TileSprite;
  private borderGfx?: Phaser.GameObjects.Graphics;
  private padGfx!: Phaser.GameObjects.Graphics;
  private zonesGfx!: Phaser.GameObjects.Graphics;
  private telegraphGfx!: Phaser.GameObjects.Graphics;
  private mapProps: Phaser.GameObjects.GameObject[] = [];
  private pillars: ObstaclePillar[] = [];
  private interactables: InteractableObject[] = [];
  private windPads: WindPad[] = [];
  private cursedSeal: CursedSeal | null = null;
  private alchemist: WanderingAlchemist | null = null;
  private nextInteractableUid = 1;
  private spawnMarkerGfx!: Phaser.GameObjects.Graphics;
  private fxGfx!: Phaser.GameObjects.Graphics;
  private fxGlowGfx!: Phaser.GameObjects.Graphics;
  private enemyHpGfx!: Phaser.GameObjects.Graphics;
  private ambientDots: Array<{ x: number; y: number; vx: number; vy: number; size: number; alpha: number; color: number }> = [];
  private ambientGfx!: Phaser.GameObjects.Graphics;

  // Zero-allocation VFX, Pixel Lighting, Living World & Spatial Hash
  private vfx = new VfxEngine();
  private pixelLighting = new PixelLightingEngine();
  private livingWorld = new LivingWorldEngine();
  private enemyHash = new SpatialHash<EnemyEntity>(2800, 2000, 100);
  private readonly scratchEnemies: EnemyEntity[] = [];
  private readonly scratchAoE: EnemyEntity[] = [];
  private readonly scratchShadowCasters: ShadowCaster[] = [];
  private readonly scratchPillarCasters: ShadowCaster[] = [];
  private readonly scratchOccludePts: Array<{ x: number; y: number }> = [];

  // Sprite/Shadow Pools (Zero GC churn during waves!)
  private projSpritePool: Phaser.GameObjects.Image[] = [];
  private pickupSpritePool: Phaser.GameObjects.Image[] = [];
  private enemySpritePool: Phaser.GameObjects.Image[] = [];
  private enemyShadowPool: Phaser.GameObjects.Ellipse[] = [];

  private vfxRings: VfxRing[] = [];
  private vfxArcs: VfxArcSlash[] = [];
  private vfxLines: VfxLine[] = [];
  private vfxParticles: VfxParticle[] = [];
  private vfxBolts: VfxBolt[] = [];
  private textPool: PooledFloatingText[] = [];

  // Entities
  private weapons: ActiveWeaponVisual[] = [];
  private chakrams: OrbitingChakram[] = [];
  private allies: AlliedUnit[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];
  private zones: GroundZone[] = [];
  private spawnMarkers: SpawnMarker[] = [];
  private shrines: AbyssShrine[] = [];
  private nextEnemyUid = 1;

  // Timers & Wave management
  private waveDuration = 28;
  private waveTimeLeft = 28;
  private waveEvent: WaveEventId = 'none';
  private spawnTimer = 0;
  private hazardTimer = 4.5;
  private interactableRespawnTimer = 8.0;
  private eliteSpawnedCount = 0;
  private elitesToSpawn = 0;
  private goblinsSpawnedCount = 0;
  private goblinsToSpawn = 0;
  private shrineSpawned = false;
  private sealSpawned = false;
  private alchemistSpawned = false;
  private bossSpawned = false;
  private miniBossSpawned = false;
  private activeMiniBossId = '';
  private activeMajorBossId = '';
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

  private yDepth(y: number): number {
    const h = this.mapDef ? this.mapDef.arenaHeight : 2000;
    return 20 + Phaser.Math.Clamp(y / h, 0, 1) * 18;
  }

  private recordDamage(sourceKey: string, amount: number): void {
    if (!this.runState || amount <= 0) return;
    if (
      sourceKey !== 'skill' &&
      sourceKey !== 'relic' &&
      sourceKey !== 'barrel' &&
      sourceKey !== 'shrine' &&
      sourceKey !== 'poison'
    ) {
      this.runState.usedWeaponInRun = true;
    }
    this.runState.damageDealt += amount;
    this.runState.damageBySource[sourceKey] = (this.runState.damageBySource[sourceKey] ?? 0) + amount;
    this.runState.waveDamageBySource[sourceKey] = (this.runState.waveDamageBySource[sourceKey] ?? 0) + amount;
  }

  private healPlayer(amount: number, showText = false, label = ''): void {
    if (!this.runState || !this.effStats || amount <= 0) return;
    const hero = getHeroById(this.runState.heroId);
    const maxHp = this.effStats.maxHp;
    const prevHp = this.runState.hp;
    const newHp = Math.min(maxHp, prevHp + amount);
    const overflow = Math.max(0, prevHp + amount - maxHp);
    this.runState.hp = newHp;

    if (overflow > 0 && hero.specialTrait === 'seraph_shield') {
      const maxShield = Math.round(maxHp * 0.45);
      this.runState.shield = Math.min(maxShield, this.runState.shield + overflow);
    }

    if (showText) {
      const txt = label || `+${Math.round(amount)} HP`;
      this.spawnFloatingText(this.playerX, this.playerY - 30, txt, '#6bff9c', 15, true);
    }
  }

  public preload(): void {
    const uiRoot = document.getElementById('ui-root');
    if (uiRoot) {
      uiRoot.innerHTML = `
        <div class="screen-overlay">
          <div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px;">
            <div class="title-kicker">DARK FANTASY 2.5D HD EDITION</div>
            <div class="title-main" style="font-size:26px;">深渊裂隙 · ABYSS ARENA</div>
            <div style="width:260px;height:8px;border-radius:99px;background:rgba(255,255,255,0.1);overflow:hidden;border:1px solid rgba(255,215,87,0.35);">
              <div id="hd-load-bar" style="width:8%;height:100%;background:linear-gradient(90deg,#c97f14,#ffd757);transition:width 0.1s linear;"></div>
            </div>
            <div class="card-sub" id="hd-load-txt">Loading HD 2.5D Art Assets...</div>
          </div>
        </div>
      `;
    }
    this.load.on('progress', (val: number) => {
      const bar = document.getElementById('hd-load-bar');
      if (bar) bar.style.width = `${Math.max(8, Math.round(val * 100))}%`;
    });
    preloadAllHdAssets(this);
  }

  private shakeCamera(duration: number, intensity: number): void {
    if (!getSettings().screenShake) return;
    this.cameras.main.shake(duration, intensity);
  }

  public create(): void {
    generateAllPixelTextures(this);
    generateVfxTextures(this);
    this.vfx.bindScene(this);
    this.pixelLighting.bindScene(this);
    this.livingWorld.bindScene(this);

    // Couple every spell/explosion/lightning/slash VFX into pixel lighting & foliage shockwaves!
    this.vfx.onLightPulse = (x, y, radius, color, intensity, duration) => {
      this.pixelLighting.addFlash(x, y, radius, color, intensity, duration);
    };
    this.vfx.onShockwave = (x, y, radius, strength) => {
      this.livingWorld.applyShockwaveImpulse(x, y, radius, strength);
    };

    this.padGfx = this.add.graphics().setDepth(5);
    this.spawnMarkerGfx = this.add.graphics().setDepth(12);
    this.zonesGfx = this.add.graphics().setDepth(13);
    this.telegraphGfx = this.add.graphics().setDepth(15);
    this.fxGfx = this.add.graphics().setDepth(44);
    this.fxGlowGfx = this.add.graphics().setDepth(46).setBlendMode(Phaser.BlendModes.ADD);
    this.enemyHpGfx = this.add.graphics().setDepth(49);
    this.playerAuraGfx = this.add.graphics().setDepth(17);
    this.ambientGfx = this.add.graphics().setDepth(41);
    this.aimReticle = this.add.graphics().setDepth(60);

    // Determine initial platform quality tier (mobile/touch starts on medium in Auto mode to lock 60 FPS)
    const isTouchOrSmall =
      (typeof window !== 'undefined' && (window.innerWidth <= 900 || 'ontouchstart' in window)) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
    this.activeQuality = isTouchOrSmall ? 'medium' : 'high';
    this.applyGraphicsSettings();

    const textDpr = Math.min(Math.max(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1), 2);
    this.textPool = [];
    for (let i = 0; i < MAX_FLOATING_TEXTS; i++) {
      const obj = this.add
        .text(-9999, -9999, '', {
          fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#090b12',
          strokeThickness: 4,
          resolution: textDpr
        })
        .setOrigin(0.5)
        .setDepth(55)
        .setVisible(false);
      this.textPool.push({ obj, inUse: false, x: 0, y: 0, elapsed: 0, duration: 0.55 });
    }

    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.active || this.paused || this.endingWave) return;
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

    kb.on('keydown-P', () => {
      if (!this.active || this.endingWave) return;
      this.callbacks?.onPauseRequested();
    });

    const onWindowKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && this.active && !this.endingWave) {
        ev.preventDefault();
        this.callbacks?.onPauseRequested();
      }
    };
    window.addEventListener('keydown', onWindowKeyDown);

    const onSettingsChanged = () => {
      this.applyGraphicsSettings();
    };
    window.addEventListener('abyss-settings-changed', onSettingsChanged);

    const resetInputKeys = () => {
      this.input.keyboard?.resetKeys();
    };
    window.addEventListener('blur', resetInputKeys);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) resetInputKeys();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onWindowKeyDown);
      window.removeEventListener('abyss-settings-changed', onSettingsChanged);
      window.removeEventListener('blur', resetInputKeys);
      this.destroyObjectPools();
      this.pixelLighting.destroy();
      this.livingWorld.destroy();
    });

    this.scale.on('resize', () => {
      this.updateResponsiveCameraZoom();
    });

    this.callbacks?.onTexturesReady();
  }

  private applyGraphicsSettings(): void {
    const s = getSettings();
    const tier: LightingQualityTier = s.graphicsQuality === 'auto' ? this.activeQuality : s.graphicsQuality;
    this.activeQuality = tier;
    this.pixelLighting.setConfig(s.pixelLighting, tier);
    this.livingWorld.setConfig(s.dynamicFoliage, tier);
    this.vfx.setQualityTier(tier);
  }

  private updateAdaptiveQuality(deltaMs: number): void {
    const clampedMs = Math.max(4, Math.min(80, deltaMs));
    this.avgFrameMs = this.avgFrameMs * 0.92 + clampedMs * 0.08;
    this.measuredFps = Math.max(1, Math.min(120, Math.round(1000 / Math.max(8, this.avgFrameMs))));

    const s = getSettings();
    if (s.graphicsQuality !== 'auto') return;

    const dt = clampedMs / 1000;
    if (this.avgFrameMs > 19.8) {
      this.perfPoorAccum += dt;
      this.perfGoodAccum = 0;
      if (this.perfPoorAccum >= 2.2) {
        this.perfPoorAccum = 0;
        if (this.activeQuality === 'high') {
          this.activeQuality = 'medium';
          this.applyGraphicsSettings();
        } else if (this.activeQuality === 'medium') {
          this.activeQuality = 'low';
          this.applyGraphicsSettings();
        }
      }
    } else if (this.avgFrameMs < 15.2) {
      this.perfGoodAccum += dt;
      this.perfPoorAccum = 0;
      if (this.perfGoodAccum >= 7.5 && this.activeQuality === 'low') {
        this.perfGoodAccum = 0;
        this.activeQuality = 'medium';
        this.applyGraphicsSettings();
      }
    } else {
      this.perfPoorAccum = Math.max(0, this.perfPoorAccum - dt * 0.5);
    }
  }

  private acquireProjSprite(x: number, y: number, texKey: string): Phaser.GameObjects.Image {
    const pooled = this.projSpritePool.pop();
    if (pooled && pooled.scene) {
      pooled
        .setTexture(texKey)
        .setPosition(x, y)
        .setRotation(0)
        .setScale(1)
        .setAlpha(1)
        .setFlip(false, false)
        .clearTint()
        .setBlendMode(Phaser.BlendModes.NORMAL)
        .setActive(true)
        .setVisible(true);
      return pooled;
    }
    return this.add.image(x, y, texKey);
  }

  private releaseProjSprite(sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Arc): void {
    if (sprite instanceof Phaser.GameObjects.Image && this.projSpritePool.length < MAX_PROJECTILES) {
      sprite.setActive(false).setVisible(false).setPosition(-9999, -9999);
      this.projSpritePool.push(sprite);
    } else {
      sprite.destroy();
    }
  }

  private acquirePickupSprite(x: number, y: number, texKey: string, scale: number): Phaser.GameObjects.Image {
    const pooled = this.pickupSpritePool.pop();
    if (pooled && pooled.scene) {
      pooled
        .setTexture(texKey)
        .setPosition(x, y)
        .setDepth(15)
        .setScale(scale)
        .setAlpha(1)
        .setActive(true)
        .setVisible(true);
      return pooled;
    }
    return this.add.image(x, y, texKey).setDepth(15).setScale(scale);
  }

  private releasePickupSprite(sprite: Phaser.GameObjects.Image): void {
    if (this.pickupSpritePool.length < MAX_GROUND_PICKUPS) {
      sprite.setActive(false).setVisible(false).setPosition(-9999, -9999);
      this.pickupSpritePool.push(sprite);
    } else {
      sprite.destroy();
    }
  }

  private acquireEnemySprite(x: number, y: number, texKey: string, scale: number): Phaser.GameObjects.Image {
    const pooled = this.enemySpritePool.pop();
    if (pooled && pooled.scene) {
      pooled
        .setTexture(texKey)
        .setPosition(x, y)
        .setDepth(this.yDepth(y))
        .setScale(scale)
        .setRotation(0)
        .setAlpha(1)
        .setFlip(false, false)
        .clearTint()
        .setActive(true)
        .setVisible(true);
      return pooled;
    }
    return this.add.image(x, y, texKey).setDepth(this.yDepth(y)).setScale(scale);
  }

  private releaseEnemySprite(sprite: Phaser.GameObjects.Image): void {
    if (this.enemySpritePool.length < 165) {
      sprite.setActive(false).setVisible(false).setPosition(-9999, -9999).clearTint();
      this.enemySpritePool.push(sprite);
    } else {
      sprite.destroy();
    }
  }

  private acquireEnemyShadow(x: number, y: number, w: number, h: number, alpha: number): Phaser.GameObjects.Ellipse {
    const pooled = this.enemyShadowPool.pop();
    if (pooled && pooled.scene) {
      pooled
        .setPosition(x, y)
        .setSize(w, h)
        .setFillStyle(0x000000, alpha)
        .setDepth(16)
        .setActive(true)
        .setVisible(true);
      return pooled;
    }
    return this.add.ellipse(x, y, w, h, 0x000000, alpha).setDepth(16);
  }

  private releaseEnemyShadow(shadow: Phaser.GameObjects.Ellipse): void {
    if (this.enemyShadowPool.length < 165) {
      shadow.setActive(false).setVisible(false).setPosition(-9999, -9999);
      this.enemyShadowPool.push(shadow);
    } else {
      shadow.destroy();
    }
  }

  private destroyObjectPools(): void {
    for (const s of this.projSpritePool) s.destroy();
    this.projSpritePool.length = 0;
    for (const s of this.pickupSpritePool) s.destroy();
    this.pickupSpritePool.length = 0;
    for (const s of this.enemySpritePool) s.destroy();
    this.enemySpritePool.length = 0;
    for (const s of this.enemyShadowPool) s.destroy();
    this.enemyShadowPool.length = 0;
  }

  private rebuildEnemyHash(): void {
    this.enemyHash.clear();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.alive) this.enemyHash.insert(e);
    }
  }

  private triggerMicroHitstop(sec: number): void {
    if (this.microHitstopCd > 0) return;
    this.microHitstopCd = 0.28;
    this.hitstopTimer = Math.max(this.hitstopTimer, sec);
  }

  private updateResponsiveCameraZoom(): void {
    const cam = this.cameras?.main;
    if (!cam) return;
    const dpr = Math.min(Math.max(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1), 2);
    const w = this.scale.width || Math.round(window.innerWidth * dpr);
    const h = this.scale.height || Math.round(window.innerHeight * dpr);
    const cssW = w / dpr;
    const cssH = h / dpr;
    cam.setViewport(0, 0, w, h);

    let baseZoom = 1;
    if (cssW >= 1060 && cssH >= 620) {
      baseZoom = 1;
    } else if (cssH > cssW) {
      // Mobile portrait fallback: crisp hero readability + generous surrounding view
      baseZoom = Phaser.Math.Clamp(Math.min(cssW / 580, cssH / 840), 0.62, 0.9);
    } else {
      // Mobile landscape (e.g. 740x360, 844x390, 915x412): keep heroes & enemies crisp and readable (0.72~1.0)
      baseZoom = Phaser.Math.Clamp(Math.min(cssW / 960, cssH / 470), 0.72, 1.0);
    }
    cam.setZoom(baseZoom * dpr);
  }

  public setVirtualMove(vx: number, vy: number): void {
    this.virtualMoveX = Phaser.Math.Clamp(vx, -1, 1);
    this.virtualMoveY = Phaser.Math.Clamp(vy, -1, 1);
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
    if (this.cursedSeal && this.cursedSeal.state === 'idle') {
      this.cursedSeal.label.setText(t('🗿 封印魔碑 (靠近开启精英试炼)', '🗿 Cursed Seal (Stand to activate)'));
    }
    if (this.alchemist && !this.alchemist.used) {
      this.alchemist.label.setText(t(`🧪 流浪炼金师 (-${this.alchemist.cost}金 回血+回蓝)`, `🧪 Alchemist (-${this.alchemist.cost}g Heal)`));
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

  /**
   * 玩家原地复活（金币/魂晶/激励广告触发）：
   * 满血满蓝 + 25% 圣光护盾 + 3.5 秒无敌 + 清弹幕 + 震飞周围敌群，无缝继续本波战斗！
   */
  public revivePlayer(): void {
    if (!this.runState || !this.effStats || !this.mapDef) return;
    this.effStats = computeEffectiveStats(this.runState);
    this.runState.hp = this.effStats.maxHp;
    this.runState.mp = this.effStats.maxMp;
    this.runState.shield = Math.max(this.runState.shield, Math.round(this.effStats.maxHp * 0.25));
    this.playerInvuln = MONETIZATION_RULES.REVIVE_INVULN_SEC;
    this.dodgeCooldownLeft = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.input.keyboard?.resetKeys();

    // Clear all enemy projectiles
    for (const p of [...this.projectiles]) {
      if (!p.fromPlayer) {
        this.removeProjectile(p);
      }
    }

    // Clear active enemy slam telegraphs nearby
    for (const z of this.zones) {
      if (z.alive && z.kind === 'enemy_slam') {
        z.alive = false;
        z.gfx?.destroy();
      }
    }

    // Holy shockwave: push & stun surrounding enemies for breathing room
    const shockRadius = 420;
    for (const e of this.enemies) {
      if (!e.alive || !e.sprite.active) continue;
      const dist = Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y);
      if (dist <= shockRadius + e.def.radius) {
        const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
        const isBoss = e.def.role === 'boss';
        const push = isBoss ? 110 : 260;
        e.x = Phaser.Math.Clamp(e.x + Math.cos(ang) * push, 48, this.mapDef.arenaWidth - 48);
        e.y = Phaser.Math.Clamp(e.y + Math.sin(ang) * push, 48, this.mapDef.arenaHeight - 48);
        e.stunTimer = Math.max(e.stunTimer, isBoss ? 0.9 : 1.9);
        e.sprite.setPosition(e.x, e.y);
        e.shadow.setPosition(e.x, e.y + e.def.radius * 0.65);
      }
    }

    this.spawnRingEffect(this.playerX, this.playerY, shockRadius, 0xffe46b, 0.45);
    this.spawnRingEffect(this.playerX, this.playerY, 240, 0x70f8ff, 0.35);
    this.spawnDeathBurst(this.playerX, this.playerY, 0xffe46b, 26);
    this.pixelLighting.addFlash(this.playerX, this.playerY, 340, 0xffe46b, 1.05, 0.55);
    this.shakeCamera(220, 0.01);
    sound.levelUp();
    this.showBanner(
      t('✨ 圣光复苏！满血满蓝 + 3.5 秒无敌护佑！', '✨ REVIVED! Full HP/MP + 3.5s Invulnerability!'),
      3.2
    );

    this.active = true;
    this.paused = false;
    this.pushHudSnapshot();
  }

  public stopCombat(): void {
    this.active = false;
    this.paused = false;
    this.input.keyboard?.resetKeys();
    this.clearArenaEntities();
    this.padGfx.clear();
    this.aimReticle.clear();
    this.spawnMarkerGfx.clear();
    this.zonesGfx.clear();
    this.telegraphGfx.clear();
    this.fxGfx.clear();
    this.fxGlowGfx?.clear();
    this.enemyHpGfx.clear();
    this.playerAuraGfx.clear();
    this.ambientGfx.clear();
    this.pixelLighting.clear();
    this.livingWorld.clearTransient();
  }

  private getWaveStage(wave: number): number {
    return Math.max(0, Math.floor((wave - 1) / 5));
  }

  private getWaveHpScale(wave: number): number {
    if (wave <= 1) return 0.62;
    const stage = this.getWaveStage(wave);
    const stageMult = Math.pow(1.32, stage);
    let base = 0.76 + (wave - 1) * 0.34 + Math.pow(wave - 1, 1.68) * 0.072;
    if (wave > 20) base *= Math.pow(1.16, wave - 20);
    return base * stageMult;
  }

  private getWaveDmgScale(wave: number): number {
    if (wave <= 1) return 0.7;
    const stage = this.getWaveStage(wave);
    const stageMult = Math.pow(1.18, stage);
    let base = 0.8 + (wave - 1) * 0.115 + Math.pow(Math.max(0, wave - 4), 1.36) * 0.032;
    if (wave > 20) base *= Math.pow(1.1, wave - 20);
    return base * stageMult;
  }

  private getWaveSpeedScale(wave: number): number {
    const stage = this.getWaveStage(wave);
    return 1 + Math.min(0.46, (wave - 1) * 0.018 + stage * 0.04);
  }

  private isCurrentWaveBoss(state: RunState): boolean {
    if (state.isEndless) return state.wave % 10 === 0;
    if (state.runMode === 'expedition_20') {
      return state.wave === 10 || state.wave >= 20;
    }
    return state.wave >= state.totalWaves;
  }

  private isCurrentWaveMiniBoss(state: RunState): boolean {
    return !this.isCurrentWaveBoss(state) && state.wave % 5 === 0;
  }

  private resolveMajorBossId(state: RunState, map: MapDef): string {
    const allMajor = [
      'boss_forest_lord',
      'boss_balrog',
      'boss_sun_emperor',
      'boss_lich_king',
      'boss_crimson_queen',
      'boss_void_emperor'
    ];
    const pool = map.bossPoolIds && map.bossPoolIds.length > 0 ? map.bossPoolIds : [map.bossId];
    const tierIdx = Math.max(0, Math.floor(state.wave / 10) - 1);
    if (tierIdx < pool.length) return pool[tierIdx];
    return allMajor[(tierIdx + map.difficulty) % allMajor.length];
  }

  private resolveMiniBossId(state: RunState, map: MapDef): string {
    const allMini = [
      'miniboss_forest_fox',
      'miniboss_magma_twins',
      'miniboss_pharaoh',
      'miniboss_frost_siren',
      'miniboss_vampire_duke',
      'miniboss_void_phantom'
    ];
    const pool = map.miniBossIds && map.miniBossIds.length > 0 ? map.miniBossIds : allMini;
    // Wave 5 -> idx 0, Wave 15 -> idx 1, Wave 25 -> idx 2...
    const stepIdx = Math.max(0, Math.floor(state.wave / 10));
    if (stepIdx < pool.length) return pool[stepIdx];
    return allMini[(stepIdx + map.difficulty) % allMini.length];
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
    this.hitstopTimer = 0;

    state.waveDamageBySource = {};
    this.waveGoldCollected = 0;
    this.waveXpCollected = 0;
    this.waveChestsCollected = 0;
    this.waveBankedReturned = 0;
    this.waveKills = 0;
    this.waveDamageTaken = 0;
    this.finalFiveAlerted = false;

    const map = this.mapDef;
    this.cameras.main.setBackgroundColor(map.palette.bgHex);
    this.cameras.main.setBounds(0, 0, map.arenaWidth, map.arenaHeight);
    this.updateResponsiveCameraZoom();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;

    const groundKey = generateMapGroundTexture(this, map);
    this.groundTile = this.add
      .tileSprite(0, 0, map.arenaWidth, map.arenaHeight, groundKey)
      .setOrigin(0, 0)
      .setDepth(0);

    this.borderGfx = this.add.graphics().setDepth(4);
    drawGrandArenaArchitecture(this.borderGfx, map);
    this.buildTacticalArenaLayout(map);

    this.ambientDots = [];
    for (let i = 0; i < 68; i++) {
      this.ambientDots.push({
        x: Math.random() * map.arenaWidth,
        y: Math.random() * map.arenaHeight,
        vx: map.hazardType === 'frost' ? -28 - Math.random() * 22 : (Math.random() - 0.5) * 20,
        vy: map.hazardType === 'lava' ? -24 - Math.random() * 28 : map.hazardType === 'frost' ? 28 + Math.random() * 22 : (Math.random() - 0.5) * 18,
        size: 2 + Math.random() * 2.8,
        alpha: 0.25 + Math.random() * 0.48,
        color: map.palette.particleColor
      });
    }

    this.playerX = map.arenaWidth / 2;
    this.playerY = map.arenaHeight / 2;
    this.playerLastFrame = 0;
    this.playerInvuln = 0.85;
    this.playerDashTimer = 0;
    this.shadowDanceTimer = 0;
    this.paladinSwordsTimer = 0;
    this.rangerVolleyTimer = 0;
    this.bloodMoonTimer = 0;
    this.undyingTimer = 0;
    this.turretOverdriveTimer = 0;
    this.midasTouchTimer = 0;
    this.chronoRiftTimer = 0;
    this.scarletFeastTimer = 0;
    this.scarletFeastPulseAccum = 0;
    this.colossusAvatarTimer = 0;
    this.moltenFurnaceTimer = 0;
    this.moltenFurnaceAccum = 0;
    this.starfallUltTimer = 0;
    this.starfallUltAccum = 0;
    this.arcanistAutoTimer = 0.6;
    this.highNoonTimer = 0;
    this.highNoonAccum = 0;
    this.standStillTimer = 0;
    this.shrineFrenzyTimer = 0;
    this.windBoostTimer = 0;
    this.handlessAutoTimer = 0.7;
    this.handlessLotusTimer = 0;
    this.handlessLotusAccum = 0;
    this.pacifistPulseTimer = 1.1;
    this.pacifistUltTimer = 0;
    this.pacifistUltAccum = 0;
    this.slimePickupCounter = 0;
    this.cyberCritCounter = 0;
    this.cyberOverclockTimer = 0;
    this.cyberOverclockAccum = 0;
    this.cyberOverheatTimer = 0;
    this.reaperDrainAccum = 0;
    this.reaperDomainTimer = 0;
    this.golemCoinCounter = 0;
    this.golemOverdriveTimer = 0;
    this.golemOverdriveAccum = 0;
    this.starfallRelicTimer = 3.5;
    this.fireAuraRelicTimer = 1.6;
    this.killCdrCounter = 0;
    this.feverTimer = 0;
    this.dodgeCooldownLeft = 0;
    this.skillCooldownLeft = 0;
    this.ultCooldownLeft = 0;
    this.perfectDodgeWindow = 0;
    this.perfectDodgeBuffTimer = 0;
    this.critMpCooldown = 0;
    this.arcaneEnchantMpCd = 0;
    this.meleeSwingCounter = 0;
    this.activeSynergyCounts = {};
    for (const s of evaluateSynergies(state.weapons)) {
      this.activeSynergyCounts[s.def.id] = s.count;
    }
    this.regenAccum = 0;
    this.playerSlowTimer = 0;
    this.combo = 0;
    this.comboTimer = 0;

    if (state.wave === 1) {
      state.hp = this.effStats.maxHp;
      state.mp = this.effStats.maxMp;
      state.shield = getHeroById(state.heroId).specialTrait === 'seraph_shield' ? Math.round(this.effStats.maxHp * 0.2) : 0;
    } else {
      const recRatio = state.waveRecoveryRatio || 0.4;
      const missingHp = Math.max(0, this.effStats.maxHp - state.hp);
      state.hp = Math.min(this.effStats.maxHp, state.hp + Math.round(missingHp * recRatio));
      const missingMp = Math.max(0, this.effStats.maxMp - state.mp);
      state.mp = Math.min(this.effStats.maxMp, state.mp + Math.round(missingMp * recRatio));
      if (getHeroById(state.heroId).specialTrait === 'seraph_shield') {
        state.shield = Math.max(state.shield, Math.round(this.effStats.maxHp * 0.18));
      } else {
        state.shield = 0;
      }
    }

    const hero = getHeroById(state.heroId);
    const heroColor = Phaser.Display.Color.HexStringToColor(hero.accentColor).color;
    this.heroLeanRot = 0;
    this.heroSquashX = 1;
    this.heroSquashY = 1;
    this.microHitstopCd = 0;

    // Configure dynamic pixel lighting, biome LUT, interactive foliage & pillar see-through!
    this.pixelLighting.configureMap(map, this.pillars);
    this.livingWorld.configureMap(map, this.pillars, hero.spriteKey, heroColor, this.playerX, this.playerY);
    this.applyGraphicsSettings();
    this.scratchPillarCasters.length = 0;
    for (let i = 0; i < this.pillars.length; i++) {
      const p = this.pillars[i];
      this.scratchPillarCasters.push({ x: p.x, y: p.y, radius: p.radius, height: 64 });
    }

    this.playerShadow = this.add.ellipse(this.playerX, this.playerY + 34, 48, 18, 0x000000, 0.58).setDepth(16);
    this.playerRing = this.add.ellipse(this.playerX, this.playerY + 31, 52, 21, heroColor, 0.16).setDepth(16);
    this.playerRing.setStrokeStyle(2, heroColor, 0.72);

    this.playerSprite = this.add
      .image(this.playerX, this.playerY, `${hero.spriteKey}_0`)
      .setDepth(this.yDepth(this.playerY))
      .setScale(0.86);
    this.cameras.main.startFollow(this.playerSprite, true, 0.13, 0.13);

    this.weapons = [];
    const totalW = state.weapons.length;
    state.weapons.forEach((inst, idx) => {
      const def = getWeaponById(inst.defId);
      const baseAngle = (idx / Math.max(1, totalW)) * Math.PI * 2;
      const shadow = this.add.ellipse(this.playerX, this.playerY + 22, 22, 8, 0x000000, 0.32).setDepth(16);
      const sprite = this.add
        .image(this.playerX, this.playerY, def.spriteKey)
        .setDepth(39)
        .setScale(0.74 + (inst.tier - 1) * 0.04);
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

    const isBossWave = this.isCurrentWaveBoss(state);
    const isMiniBossWave = this.isCurrentWaveMiniBoss(state);
    this.activeMajorBossId = isBossWave ? this.resolveMajorBossId(state, map) : map.bossId;
    this.activeMiniBossId = isMiniBossWave ? this.resolveMiniBossId(state, map) : '';
    this.waveDuration = isBossWave
      ? 999
      : isMiniBossWave
      ? Math.min(48, 36 + Math.min(10, state.wave) * 0.9)
      : Math.min(44, 24 + Math.min(12, state.wave) * 1.65);
    this.waveTimeLeft = this.waveDuration;
    this.spawnTimer = state.wave === 1 ? 0.65 : 0.35;
    this.hazardTimer = 4.6;
    this.interactableRespawnTimer = 7.5;
    this.eliteSpawnedCount = 0;
    this.elitesToSpawn = isBossWave || isMiniBossWave
      ? 0
      : state.wave === 3 || state.wave === 7
      ? 1
      : state.wave === 8 || state.wave === 9 || state.wave === 11 || state.wave === 12
      ? 2
      : state.wave === 13 || state.wave === 14 || state.wave === 16 || state.wave === 17
      ? 3
      : state.wave >= 18
      ? 4
      : 0;

    this.waveEvent = 'none';
    if (!isBossWave && !isMiniBossWave && state.wave >= 2) {
      if (state.wave % 2 === 0) {
        const events: WaveEventId[] = ['bounty', 'mana_storm', 'twin_shrines', 'volatile_arena'];
        this.waveEvent = events[(state.wave / 2 + map.difficulty) % events.length];
      } else if (state.wave >= 3 && state.wave % 2 === 1) {
        this.waveEvent = (state.wave + map.difficulty) % 4 === 1 ? 'blood_moon' : 'mana_drought';
      }
    }

    this.goblinsSpawnedCount = 0;
    this.goblinsToSpawn = isBossWave ? 0 : state.wave >= 2 ? (this.waveEvent === 'bounty' ? 2 : 1) : 0;
    this.shrineSpawned = false;
    this.sealSpawned = false;
    this.alchemistSpawned = false;
    this.bossSpawned = false;
    this.miniBossSpawned = false;

    if (hero.specialTrait === 'shaman_totem') {
      const startTotemDmg = Math.round((28 + this.effStats.magicDamage * 2.2) * (1 + this.effStats.damagePct / 100));
      this.spawnAlly('totem', this.playerX + 64, this.playerY + 18, startTotemDmg, 14, 'skill');
    } else if (hero.specialTrait === 'cyber_overclock') {
      const droneDmg = Math.round((22 + this.effStats.rangedDamage * 1.6 + this.effStats.magicDamage * 1.4) * (1 + this.effStats.damagePct / 100));
      this.spawnAlly('cyber_drone', this.playerX + 54, this.playerY - 28, droneDmg, 999, 'skill');
    }

    const initialBarrels = this.waveEvent === 'volatile_arena' ? 11 : 7;
    for (let i = 0; i < initialBarrels; i++) {
      this.spawnInteractable('barrel');
    }
    for (let i = 0; i < 3; i++) {
      this.spawnInteractable('crystal');
    }

    const eventBannerMap: Record<WaveEventId, string> = {
      none: '',
      bounty: t('💰 特殊波次：黄金赏金潮（金币掉落+28% · 双倍宝藏哥布林）！', '💰 Event Wave: Golden Bounty (+28% Gold · 2x Goblins)!'),
      mana_storm: t('⚡ 特殊波次：秘能涌动潮（回蓝加速 · 技能冷却加快12%）！', '⚡ Event Wave: Mana Storm (Bonus MP Regen · 12% faster CDs)!'),
      twin_shrines: t('⛩️ 特殊波次：双重祭坛赐福（双祭坛同时降临战场）！', '⛩️ Event Wave: Twin Shrines (2 Shrines spawn at once)!'),
      volatile_arena: t('💥 特殊波次：爆裂战场潮（海量元素爆裂桶高频刷新）！', '💥 Event Wave: Volatile Arena (Extra blast barrels)!'),
      blood_moon: t('🩸 险境词缀：血月狂潮（敌速+14% 敌伤+15% · 金币+30% 暴伤+35%）！', '🩸 Mutator: Blood Moon (Foes +14% Spd/+15% DMG · +30% Gold & +35% Crit DMG)!'),
      mana_drought: t('🌑 险境词缀：秘法枯竭（自然回蓝-40% · 武器伤+25% · 极限闪避回+24MP）！', '🌑 Mutator: Mana Drought (-40% MP Regen · +25% Weapon DMG · Perfect Dodge +24 MP)!')
    };

    const localizedMap = locMap(map);
    const localizedDiff = locDifficulty(this.diffDef);
    if (isBossWave) {
      const isMidBoss = state.runMode === 'expedition_20' && state.wave === 10 && !state.isEndless;
      const chosenBossDef = ENEMIES[this.activeMajorBossId] ?? ENEMIES[map.bossId];
      const bossName = locEnemy(chosenBossDef).name;
      this.showBanner(
        isMidBoss
          ? t(`👑 第 10 波大首领降临 · 击败 ${bossName} 迈向深渊深层！`, `👑 WAVE 10 MAJOR BOSS · Defeat ${bossName}!`)
          : t(`👑 第 ${state.wave} 波终极首领 · 击败 ${bossName}！`, `👑 WAVE ${state.wave} BOSS · Defeat ${bossName}!`),
        3.6
      );
      sound.eliteAlert();
      const bossPos = this.pickSafeSpawnPos(360, 480);
      this.scheduleEnemySpawn(chosenBossDef.id, bossPos.x, bossPos.y);
      this.bossSpawned = true;
    } else if (isMiniBossWave) {
      const mbDef = ENEMIES[this.activeMiniBossId];
      const mbName = mbDef ? locEnemy(mbDef).name : t('深渊小首领', 'Abyss Mini-Boss');
      this.showBanner(
        t(`⚔️ 第 ${state.wave} 波小首领突袭：${mbName} 即将现身（击败必掉黄金宝箱）！`, `⚔️ Wave ${state.wave} Mini-Boss: ${mbName} incoming (Drops Golden Chest)!`),
        3.4
      );
    } else if (state.wave >= 6 && (state.wave - 1) % 5 === 0) {
      const stageNum = this.getWaveStage(state.wave) + 1;
      this.showBanner(
        t(
          `🔥 进入第 ${stageNum} 阶段 · 怪物全面强化、怪潮规模与刷新速度大幅飙升！`,
          `🔥 STAGE ${stageNum} ESCALATION · Stronger Foes, Faster & Larger Swarms!`
        ),
        3.4
      );
    } else if (this.elitesToSpawn > 0) {
      this.showBanner(
        t(`⚔️ 第 ${state.wave} 波 · 强敌预警：${this.elitesToSpawn} 名精英即将压境！`, `⚔️ Wave ${state.wave} · ${this.elitesToSpawn} Elites Incoming!`),
        2.8
      );
    } else if (this.waveEvent !== 'none') {
      this.showBanner(eventBannerMap[this.waveEvent], 3.2);
    } else {
      this.showBanner(
        t(
          `⚔️ 第 ${state.wave} ${state.isEndless ? '(无尽)' : `/ ${state.totalWaves}`} 波 · ${localizedMap.name} (${localizedDiff.name})`,
          `⚔️ Wave ${state.wave} ${state.isEndless ? '(Endless)' : `/ ${state.totalWaves}`} · ${localizedMap.name} (${localizedDiff.name})`
        ),
        2.2
      );
    }

    // Uniform opening swarm across all difficulties — scales purely by Wave & Stage!
    const stage = this.getWaveStage(state.wave);
    const openingCount =
      state.wave === 1 ? 5 : Math.min(28, Math.round(5 + state.wave * 1.15 + stage * 2));
    for (let i = 0; i < openingCount; i++) {
      this.spawnWaveEnemyFromPool();
    }

    this.pushHudSnapshot();
  }

  private buildTacticalArenaLayout(map: MapDef): void {
    const cx = map.arenaWidth / 2;
    const cy = map.arenaHeight / 2;
    const keyA = `pillar_${map.hazardType}_a`;
    const keyB = `pillar_${map.hazardType}_b`;

    // 14 spacious 2.5D architectural obstacles across 2800x2000 arena!
    const pillarCoords: Array<[number, number]> = [
      // Inner sanctuary ring (4 pillars)
      [cx - 380, cy - 260],
      [cx + 380, cy - 260],
      [cx - 380, cy + 260],
      [cx + 380, cy + 260],
      // Cardinal boulevard pillars (4)
      [cx - 860, cy],
      [cx + 860, cy],
      [cx, cy - 580],
      [cx, cy + 580],
      // Outer biome zone landmarks (6)
      [cx - 980, cy - 640],
      [cx + 980, cy - 640],
      [cx - 980, cy + 640],
      [cx + 980, cy + 640],
      [cx - 560, cy - 720],
      [cx + 560, cy + 720]
    ];

    this.pillars = [];
    pillarCoords.forEach(([px, py], idx) => {
      const texKey = idx % 2 === 0 ? keyA : keyB;
      const shadow = this.add.ellipse(px, py + 32, 74, 26, 0x000000, 0.5).setDepth(6);
      const glow = this.add.circle(px, py + 16, 40, map.palette.glowHex, 0.1).setDepth(7);
      glow.setStrokeStyle(1.5, map.palette.glowHex, 0.28);
      // Anchor near base so Y-Sorting creates crisp 2.5D overlap when walking behind canopy/column top!
      const sprite = this.add
        .image(px, py + 28, texKey)
        .setOrigin(0.5, 0.84)
        .setDepth(this.yDepth(py + 16));
      this.pillars.push({ x: px, y: py + 16, radius: 31, sprite, shadow, glow });
    });

    // 6 Wind Dash Rune Pads across the 2800x2000 battlefield!
    this.windPads = [
      { x: cx - 760, y: cy - 520, radius: 42, cooldown: 0, maxCooldown: 9 },
      { x: cx + 760, y: cy - 520, radius: 42, cooldown: 0, maxCooldown: 9 },
      { x: cx - 760, y: cy + 520, radius: 42, cooldown: 0, maxCooldown: 9 },
      { x: cx + 760, y: cy + 520, radius: 42, cooldown: 0, maxCooldown: 9 },
      { x: cx - 440, y: cy, radius: 38, cooldown: 0, maxCooldown: 10 },
      { x: cx + 440, y: cy, radius: 38, cooldown: 0, maxCooldown: 10 }
    ];

    if (map.hazardType === 'spores') {
      for (const [mx, my] of [
        [200, 190], [map.arenaWidth - 200, 190],
        [200, map.arenaHeight - 190], [map.arenaWidth - 200, map.arenaHeight - 190],
        [cx - 260, cy - 420], [cx + 260, cy + 420]
      ]) {
        const m = this.add.image(mx, my, 'prop_forest_mushrooms').setDepth(6).setAlpha(0.88);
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

    if (this.cursedSeal) {
      this.cursedSeal.sprite.destroy();
      this.cursedSeal.gfx.destroy();
      this.cursedSeal.label.destroy();
      this.cursedSeal = null;
    }

    if (this.alchemist) {
      this.alchemist.sprite.destroy();
      this.alchemist.gfx.destroy();
      this.alchemist.label.destroy();
      this.alchemist = null;
    }

    this.playerSprite?.destroy();
    this.playerShadow?.destroy();
    this.playerRing?.destroy();

    this.paladinSwordSprites.forEach((s) => s.destroy());
    this.paladinSwordSprites = [];
    this.paladinSwordHitMap.clear();

    this.chakrams.forEach((c) => c.sprite.destroy());
    this.chakrams = [];

    this.allies.forEach((a) => {
      a.alive = false;
      a.sprite.destroy();
      a.shadow.destroy();
    });
    this.allies = [];

    this.weapons.forEach((w) => {
      w.sprite.destroy();
      w.shadow.destroy();
    });
    this.weapons = [];

    this.enemies.forEach((e) => {
      e.alive = false;
      this.releaseEnemySprite(e.sprite);
      this.releaseEnemyShadow(e.shadow);
      e.aura?.destroy();
      e.telegraphGfx?.destroy();
    });
    this.enemies = [];

    this.projectiles.forEach((p) => {
      p.alive = false;
      this.releaseProjSprite(p.sprite);
    });
    this.projectiles = [];

    this.pickups.forEach((p) => {
      p.alive = false;
      this.releasePickupSprite(p.sprite);
    });
    this.pickups = [];

    this.zones.forEach((z) => {
      z.alive = false;
      z.gfx?.destroy();
    });
    this.zones = [];

    this.spawnMarkers = [];
    this.spawnMarkerGfx?.clear();
    this.zonesGfx?.clear();
    this.telegraphGfx?.clear();
    this.pixelLighting.clear();
    this.livingWorld.clearTransient();

    this.vfx.clear();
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
      this.updateAdaptiveQuality(deltaMs);
      const dt = Math.min(0.05, deltaMs / 1000);
      if (this.microHitstopCd > 0) this.microHitstopCd = Math.max(0, this.microHitstopCd - dt);
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        return;
      }

      this.runState.elapsedSeconds += dt;
      this.reactionDepth = 0;

      this.fxGfx.clear();
      this.fxGlowGfx.clear();
      this.enemyHpGfx.clear();
      this.playerAuraGfx.clear();
      this.zonesGfx.clear();
      this.telegraphGfx.clear();

      const camView = this.cameras.main.worldView;
      this.updateAmbientParticles(dt, camView);

      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) this.bannerText = '';
      }

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      if (this.endingWave) {
        // V5 Brotato-style: uncollected pickups already dissipated on wave clear!
        this.updatePooledVfxAndTexts(dt);
        this.updateLightingAndLivingWorld(dt, camView);
        this.endWaveDelay -= dt;
        if (this.endWaveDelay <= 0) {
          this.active = false;
          this.callbacks?.onWaveCompleted(this.waveVictory);
        }
        this.pushHudSnapshot();
        return;
      }

      const isBossWave = this.isCurrentWaveBoss(this.runState);
      if (!isBossWave) {
        this.waveTimeLeft -= dt;
        if (this.waveTimeLeft <= 5.0 && !this.finalFiveAlerted) {
          this.finalFiveAlerted = true;
          sound.pickupGold();
          this.showBanner(
            t('⏰ 最后 5 秒！快抢收地上金币、经验与宝箱（未捡将损失）！', '⏰ Final 5s! Grab ground Gold, XP & Chests before they vanish!'),
            2.4
          );
        }
        if (this.waveTimeLeft <= 0) {
          this.waveTimeLeft = 0;
          this.beginWaveClear(false);
          return;
        }
      }

      this.updatePlayer(dt);
      if (!this.active) return;

      this.rebuildEnemyHash();
      this.updateActiveUltimates(dt);
      this.updateChakrams(dt);
      this.updateAllies(dt);
      this.updateWeapons(dt);
      this.updateSpawning(dt, isBossWave);
      this.updateSpawnMarkers(dt);
      this.rebuildEnemyHash();
      this.updateEnemies(dt);
      if (!this.active) return;

      this.rebuildEnemyHash();
      this.drawAllEnemyHpBars(dt, camView);
      this.updateProjectiles(dt);
      if (!this.active) return;

      this.updateZones(dt);
      if (!this.active) return;

      this.updateShrines(dt);
      this.updateCursedSeal(dt);
      this.updateAlchemist(dt);
      this.updateWindPads(dt);
      this.updateInteractables(dt);
      this.updatePickups(dt);
      this.updatePooledVfxAndTexts(dt);
      this.updateLightingAndLivingWorld(dt, camView);
      this.drawOffscreenObjectivePointers();
      this.drawAimReticle();

      if (isBossWave && this.bossSpawned) {
        const bossAlive =
          this.enemies.some((e) => e.alive && e.def.role === 'boss' && !e.isClone) ||
          this.spawnMarkers.some((m) => ENEMIES[m.enemyId]?.role === 'boss');
        if (!bossAlive) {
          const isFinalClear =
            !this.runState.isEndless &&
            ((this.runState.runMode === 'standard_10' && this.runState.wave >= 10) ||
              (this.runState.runMode === 'expedition_20' && this.runState.wave >= 20));
          this.beginWaveClear(isFinalClear);
          return;
        }
      }

      this.hudThrottle -= dt;
      if (this.hudThrottle <= 0) {
        this.hudThrottle = 0.08;
        this.pushHudSnapshot();
      }
    } catch (err) {
      console.error('[ArenaScene] Recovered from frame error:', err);
    }
  }

  private updateAmbientParticles(dt: number, camView: Phaser.Geom.Rectangle): void {
    if (!this.mapDef) return;
    const g = this.ambientGfx;
    g.clear();
    const w = this.mapDef.arenaWidth;
    const h = this.mapDef.arenaHeight;
    const minX = camView.x - 32;
    const maxX = camView.right + 32;
    const minY = camView.y - 32;
    const maxY = camView.bottom + 32;
    const step = this.activeQuality === 'low' ? 2 : 1;

    for (let i = 0; i < this.ambientDots.length; i += step) {
      const d = this.ambientDots[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < 0) d.x += w;
      if (d.x > w) d.x -= w;
      if (d.y < 0) d.y += h;
      if (d.y > h) d.y -= h;
      if (d.x < minX || d.x > maxX || d.y < minY || d.y > maxY) continue;
      // Crisp pixel-art square motes (faster than fillCircle tessellation & authentic pixel feel!)
      const sz = Math.max(2, Math.round(d.size));
      g.fillStyle(d.color, d.alpha);
      g.fillRect(Math.round(d.x), Math.round(d.y), sz, sz);
    }
  }

  private updateLightingAndLivingWorld(dt: number, camView: Phaser.Geom.Rectangle): void {
    if (!this.runState || !this.mapDef || !this.effStats) return;
    const nowSec = this.time.now * 0.001;
    const hero = getHeroById(this.runState.heroId);
    const heroColor = Phaser.Display.Color.HexStringToColor(hero.accentColor).color;

    // 1. Living World: Interactive wind-swept grass, footprints, ground scars, sanctuary ripples & 2.5D debris
    let occCount = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive || e.isClone) continue;
      if (e.def.role === 'boss' || e.def.role === 'miniboss') {
        if (occCount < this.scratchOccludePts.length) {
          this.scratchOccludePts[occCount].x = e.x;
          this.scratchOccludePts[occCount].y = e.y;
        } else {
          this.scratchOccludePts.push({ x: e.x, y: e.y });
        }
        occCount++;
      }
    }
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (p.alive && p.kind === 'chest') {
        if (occCount < this.scratchOccludePts.length) {
          this.scratchOccludePts[occCount].x = p.x;
          this.scratchOccludePts[occCount].y = p.y;
        } else {
          this.scratchOccludePts.push({ x: p.x, y: p.y });
        }
        occCount++;
      }
    }

    this.livingWorld.updatePillarOcclusion(
      dt,
      this.pillars,
      this.playerSprite,
      this.playerX,
      this.playerY,
      this.scratchOccludePts,
      occCount
    );
    this.livingWorld.updateAndDraw(
      dt,
      nowSec,
      camView,
      this.playerX,
      this.playerY,
      this.playerDashTimer > 0,
      this.enemyHash
    );

    // 2. Pixel Lighting: Populate dynamic frame lights (hero lantern, shrines, barrels, bosses, active spells)
    this.pixelLighting.clearDynamicFrame();

    const heroFlicker = 0.94 + Math.sin(nowSec * 5.2) * 0.06;
    const heroStamp = PixelLightingEngine.colorToStamp(heroColor);
    // Warm personal lantern core + hero elemental aura rim
    this.pixelLighting.pushDynamicLight(this.playerX, this.playerY, 275 * heroFlicker, 'white', 0.72);
    this.pixelLighting.pushDynamicLight(this.playerX, this.playerY, 175 * heroFlicker, heroStamp, 0.45);

    let hasBoss = false;
    let shadowCount = 0;
    const pushShadow = (x: number, y: number, radius: number, height: number, alpha?: number) => {
      if (shadowCount < this.scratchShadowCasters.length) {
        const s = this.scratchShadowCasters[shadowCount];
        s.x = x;
        s.y = y;
        s.radius = radius;
        s.height = height;
        s.alpha = alpha;
      } else {
        this.scratchShadowCasters.push({ x, y, radius, height, alpha });
      }
      shadowCount++;
    };

    // Hero directional ground shadow
    pushShadow(this.playerX, this.playerY + 6, 25, 34, 0.46);

    for (let i = 0; i < this.shrines.length; i++) {
      const s = this.shrines[i];
      if (!s.claimed) {
        this.pixelLighting.pushDynamicLight(s.x, s.y, 195, 'cyan', 0.7);
      }
    }
    if (this.cursedSeal && this.cursedSeal.state !== 'done') {
      this.pixelLighting.pushDynamicLight(this.cursedSeal.x, this.cursedSeal.y, 210, 'crimson', 0.72);
    }
    if (this.alchemist && !this.alchemist.used) {
      this.pixelLighting.pushDynamicLight(this.alchemist.x, this.alchemist.y, 185, 'emerald', 0.65);
    }

    for (let i = 0; i < this.interactables.length; i++) {
      const obj = this.interactables[i];
      if (!obj.alive) continue;
      if (obj.x < camView.x - 160 || obj.x > camView.right + 160 || obj.y < camView.y - 160 || obj.y > camView.bottom + 160) continue;
      pushShadow(obj.x, obj.y + 4, obj.radius * 0.9, 24, 0.36);
      const stamp = obj.kind === 'crystal' ? 'gold' : PixelLightingEngine.colorToStamp(this.mapDef.palette.glowHex);
      this.pixelLighting.pushDynamicLight(obj.x, obj.y, 118, stamp, 0.46);
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const isMajor = e.def.role === 'boss' || e.def.role === 'miniboss' || e.def.role === 'elite';
      if (e.def.role === 'boss' && !e.isClone) hasBoss = true;
      if (e.x < camView.x - 160 || e.x > camView.right + 160 || e.y < camView.y - 160 || e.y > camView.bottom + 160) continue;
      if (isMajor || e.def.role === 'tank') {
        pushShadow(e.x, e.y + 4, e.def.radius * 1.05, e.def.role === 'boss' ? 52 : 34, 0.46);
      }
      if (isMajor || e.def.role === 'goblin_loot' || e.def.role === 'totem_ward') {
        const stamp = e.def.role === 'goblin_loot' ? 'gold' : PixelLightingEngine.colorToStamp(e.def.color);
        this.pixelLighting.pushDynamicLight(e.x, e.y, e.def.role === 'boss' ? 235 : 148, stamp, e.def.role === 'boss' ? 0.72 : 0.48);
      }
    }

    // Traveling pixel lights for brightest visible player projectiles (strictly capped at 6!)
    let projLights = 0;
    for (let i = 0; i < this.projectiles.length && projLights < 6; i++) {
      const p = this.projectiles[i];
      if (!p.alive || !p.fromPlayer) continue;
      if (p.x < camView.x - 90 || p.x > camView.right + 90 || p.y < camView.y - 90 || p.y > camView.bottom + 90) continue;
      if (p.aoeRadius || p.radius >= 8 || p.sourceKey === 'flame_staff' || p.sourceKey === 'dragon_breath') {
        this.pixelLighting.pushDynamicLight(p.x, p.y, 96, PixelLightingEngine.colorToStamp(p.color), 0.48);
        projLights++;
      }
    }

    // Active glowing ground zones (fire, sanctuary, frost, acid, void)
    let zoneLights = 0;
    for (let i = 0; i < this.zones.length && zoneLights < 5; i++) {
      const z = this.zones[i];
      if (!z.alive || z.warnLeft > 0) continue;
      const zCol =
        z.kind === 'player_meteor' || z.kind === 'hazard_lava'
          ? 0xff6224
          : z.kind === 'player_sanctuary'
          ? 0xffe570
          : z.kind === 'player_acid' || z.kind === 'hazard_spores'
          ? 0x59e88c
          : z.kind === 'hazard_frost'
          ? 0x63dcff
          : 0xc77dff;
      this.pixelLighting.pushDynamicLight(z.x, z.y, z.radius * 1.4, PixelLightingEngine.colorToStamp(zCol), 0.52);
      zoneLights++;
    }

    const lowHp = this.runState.hp / Math.max(1, this.effStats.maxHp) <= 0.28;
    this.pixelLighting.setAtmosphereModifier(this.waveEvent, hasBoss, lowHp);
    this.pixelLighting.drawDirectionalShadows(
      camView,
      this.scratchPillarCasters,
      this.scratchShadowCasters,
      shadowCount,
      this.playerX,
      this.playerY
    );
    this.pixelLighting.update(dt, nowSec, camView, this.playerX, this.playerY);
  }

  private getBerserkerRageBonuses(): { dmgPct: number; aspdPct: number } {
    if (!this.runState || !this.effStats) return { dmgPct: 0, aspdPct: 0 };
    if (getHeroById(this.runState.heroId).specialTrait !== 'berserker_rage') {
      return { dmgPct: 0, aspdPct: 0 };
    }
    const missingPct = Math.max(0, Math.min(95, ((this.effStats.maxHp - this.runState.hp) / Math.max(1, this.effStats.maxHp)) * 100));
    return {
      dmgPct: Math.round(missingPct * 0.85),
      aspdPct: Math.round(missingPct * 0.9)
    };
  }

  private updatePlayer(dt: number): void {
    const state = this.runState!;
    const stats = this.effStats!;
    const map = this.mapDef!;
    const hero = getHeroById(state.heroId);

    const cdTick = this.waveEvent === 'mana_storm' ? dt * 1.12 : dt;
    const isSkillActive = this.shadowDanceTimer > 0 || this.zones.some((z) => z.alive && z.kind === 'player_sanctuary');
    const isUltActive =
      this.paladinSwordsTimer > 0 ||
      this.rangerVolleyTimer > 0 ||
      this.bloodMoonTimer > 0 ||
      this.undyingTimer > 0 ||
      this.turretOverdriveTimer > 0 ||
      this.midasTouchTimer > 0 ||
      this.chronoRiftTimer > 0 ||
      this.scarletFeastTimer > 0 ||
      this.colossusAvatarTimer > 0 ||
      this.moltenFurnaceTimer > 0 ||
      this.starfallUltTimer > 0 ||
      this.highNoonTimer > 0 ||
      this.handlessLotusTimer > 0 ||
      this.pacifistUltTimer > 0 ||
      this.cyberOverclockTimer > 0 ||
      this.reaperDomainTimer > 0 ||
      this.golemOverdriveTimer > 0;

    if (this.playerInvuln > 0) this.playerInvuln -= dt;
    if (this.perfectDodgeWindow > 0) this.perfectDodgeWindow = Math.max(0, this.perfectDodgeWindow - dt);
    if (this.perfectDodgeBuffTimer > 0) this.perfectDodgeBuffTimer = Math.max(0, this.perfectDodgeBuffTimer - dt);
    if (this.critMpCooldown > 0) this.critMpCooldown = Math.max(0, this.critMpCooldown - dt);
    if (this.arcaneEnchantMpCd > 0) this.arcaneEnchantMpCd = Math.max(0, this.arcaneEnchantMpCd - dt);
    if (this.dodgeCooldownLeft > 0) this.dodgeCooldownLeft = Math.max(0, this.dodgeCooldownLeft - dt);
    // Cooldowns pause while active buff/channel is running — prevents infinite uptime!
    if (this.skillCooldownLeft > 0 && !isSkillActive) {
      this.skillCooldownLeft = Math.max(0, this.skillCooldownLeft - cdTick);
    }
    if (this.ultCooldownLeft > 0 && !isUltActive) {
      this.ultCooldownLeft = Math.max(0, this.ultCooldownLeft - cdTick);
    }
    if (this.playerSlowTimer > 0) this.playerSlowTimer -= dt;
    if (this.lifestealCooldown > 0) this.lifestealCooldown -= dt;
    if (this.shrineFrenzyTimer > 0) this.shrineFrenzyTimer = Math.max(0, this.shrineFrenzyTimer - dt);
    if (this.windBoostTimer > 0) this.windBoostTimer = Math.max(0, this.windBoostTimer - dt);
    if (this.undyingTimer > 0) this.undyingTimer = Math.max(0, this.undyingTimer - dt);
    if (this.turretOverdriveTimer > 0) this.turretOverdriveTimer = Math.max(0, this.turretOverdriveTimer - dt);
    if (this.midasTouchTimer > 0) this.midasTouchTimer = Math.max(0, this.midasTouchTimer - dt);
    if (this.chronoRiftTimer > 0) this.chronoRiftTimer = Math.max(0, this.chronoRiftTimer - dt);
    if (this.colossusAvatarTimer > 0) this.colossusAvatarTimer = Math.max(0, this.colossusAvatarTimer - dt);
    if (this.cyberOverheatTimer > 0) this.cyberOverheatTimer = Math.max(0, this.cyberOverheatTimer - dt);
    if (this.reaperDomainTimer > 0) this.reaperDomainTimer = Math.max(0, this.reaperDomainTimer - dt);
    if (this.feverTimer > 0) this.feverTimer = Math.max(0, this.feverTimer - dt);
    if (this.afterimageAccum > 0) this.afterimageAccum -= dt;

    // Periodic Mythic Relic Effects: Expedition Astrolabe & Hellfire Ring Core
    const starfallStacks = hasRelicSpecial(state, 'starfall_periodic');
    if (starfallStacks > 0) {
      this.starfallRelicTimer -= dt;
      if (this.starfallRelicTimer <= 0) {
        this.starfallRelicTimer = Math.max(5.5, 10.0 - (starfallStacks - 1) * 1.6);
        const starTargets = this.enemies
          .filter((e) => e.alive)
          .sort((a, b) => Phaser.Math.Distance.Between(this.playerX, this.playerY, a.x, a.y) - Phaser.Math.Distance.Between(this.playerX, this.playerY, b.x, b.y))
          .slice(0, 3);
        const starDmg = Math.round((56 + state.wave * 10 + stats.magicDamage * 2.4) * (1 + stats.damagePct / 100) * (1 + (starfallStacks - 1) * 0.45));
        for (let k = 0; k < 3; k++) {
          const tg = starTargets[k];
          const tx = tg ? tg.x : this.playerX + Math.cos(k * 2.1 + this.time.now * 0.001) * 185;
          const ty = tg ? tg.y : this.playerY + Math.sin(k * 2.1 + this.time.now * 0.001) * 185;
          this.zones.push({
            alive: true,
            kind: 'player_meteor',
            x: Phaser.Math.Clamp(tx, 64, map.arenaWidth - 64),
            y: Phaser.Math.Clamp(ty, 64, map.arenaHeight - 64),
            radius: 92 * (1 + stats.rangePct / 100),
            warnLeft: 0.34 + k * 0.1,
            warnTotal: 0.34 + k * 0.1,
            activeLeft: 1.8,
            tickAccum: 0,
            damage: starDmg,
            sourceKey: 'relic',
            triggered: false
          });
        }
      }
    }

    const fireAuraStacks = hasRelicSpecial(state, 'fire_aura');
    if (fireAuraStacks > 0) {
      this.fireAuraRelicTimer -= dt;
      if (this.fireAuraRelicTimer <= 0) {
        this.fireAuraRelicTimer = 3.2;
        const rad = Math.round(175 * (1 + stats.rangePct / 100));
        const fireDmg = Math.round((42 + state.wave * 8 + stats.maxHp * 0.22) * (1 + stats.damagePct / 100) * fireAuraStacks);
        const hasNear = this.enemies.some(
          (e) => e.alive && Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius + 35
        );
        if (hasNear) {
          sound.explosion();
          this.vfx.spawnEffect('solar_nova', this.playerX, this.playerY, rad, 0xff6224, 0.38);
          this.damageInteractablesInRadius(this.playerX, this.playerY, rad, fireDmg);
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
              this.damageEnemy(e, fireDmg, false, 185, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'relic', 'fire');
            }
          }
        }
      }
    }

    // Reaper passive: Soul Drain loses 1 HP every 4s (cannot kill, min 1 HP)
    if (hero.specialTrait === 'reaper_execute' && state.hp > 1) {
      this.reaperDrainAccum += dt;
      if (this.reaperDrainAccum >= 4.0) {
        this.reaperDrainAccum -= 4.0;
        state.hp = Math.max(1, state.hp - 1);
      }
    }

    if (stats.hpRegen > 0) {
      this.regenAccum += stats.hpRegen * dt;
      if (this.regenAccum >= 1) {
        const heal = Math.floor(this.regenAccum);
        this.regenAccum -= heal;
        this.healPlayer(heal, false);
      }
    }

    const baseMpRegen =
      this.cyberOverheatTimer > 0 ? 0 : stats.mpRegen * (this.waveEvent === 'mana_drought' ? 0.6 : 1);
    const effMpRegen = baseMpRegen + (this.waveEvent === 'mana_storm' ? 1.8 : 0);
    if (state.mp < stats.maxMp && effMpRegen > 0) {
      state.mp = Math.min(stats.maxMp, state.mp + effMpRegen * dt);
    }

    let ix = 0;
    let iy = 0;
    let kbMoved = false;
    if (this.keys.a.isDown || this.keys.left.isDown) { ix -= 1; kbMoved = true; }
    if (this.keys.d.isDown || this.keys.right.isDown) { ix += 1; kbMoved = true; }
    if (this.keys.w.isDown || this.keys.up.isDown) { iy -= 1; kbMoved = true; }
    if (this.keys.s.isDown || this.keys.down.isDown) { iy += 1; kbMoved = true; }
    if (kbMoved) {
      window.dispatchEvent(new Event('abyss-keyboard-move'));
    }
    // Forbidden Arcanist passive: auto-cast chain lightning every 1.3s!
    if (hero.specialTrait === 'arcanist_spellonly') {
      this.arcanistAutoTimer -= dt;
      if (this.arcanistAutoTimer <= 0) {
        this.arcanistAutoTimer = this.starfallUltTimer > 0 ? 0.72 : 1.3;
        const tg = this.findNearestEnemy(this.playerX, this.playerY, 480 * (1 + stats.rangePct / 100));
        if (tg) {
          const boltDmg = Math.round((42 + stats.magicDamage * 2.8) * (1 + stats.damagePct / 100));
          this.castChainLightning(this.playerX, this.playerY, tg, boltDmg, Math.random() * 100 < stats.critChance, 5, 0xb878ff, 'skill');
        }
      }
    } else if (hero.specialTrait === 'handless_chi') {
      // Armless Monk passive: auto-release Spirit Chi shockwave every 1.15s!
      this.handlessAutoTimer -= dt;
      if (this.handlessAutoTimer <= 0) {
        this.handlessAutoTimer = this.handlessLotusTimer > 0 ? 0.65 : 1.15;
        const rad = Math.round(188 * (1 + stats.rangePct / 100));
        const chiDmg = Math.round(
          (34 + stats.maxHp * 0.28 + stats.armor * 3.8 + stats.moveSpeed * 0.16 + stats.meleeDamage * 2.1 + stats.magicDamage * 1.8) *
            (1 + stats.damagePct / 100)
        );
        const hasNear = this.enemies.some(
          (e) => e.alive && Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius + 30
        );
        if (hasNear) {
          this.vfx.spawnEffect('lotus_chi', this.playerX, this.playerY, rad, 0xffd966, 0.36);
          this.damageInteractablesInRadius(this.playerX, this.playerY, rad, chiDmg);
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
              this.damageEnemy(e, chiDmg, Math.random() * 100 < stats.critChance, 220, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
            }
          }
        }
      }
    } else if (hero.specialTrait === 'pacifist_song') {
      // Pacifist passive: gentle serene aura repels & slows nearby mobs every 1.8s!
      this.pacifistPulseTimer -= dt;
      if (this.pacifistPulseTimer <= 0) {
        this.pacifistPulseTimer = 1.8;
        const rad = Math.round(175 * (1 + stats.rangePct / 100));
        const hasNear = this.enemies.some(
          (e) => e.alive && Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius
        );
        if (hasNear) {
          this.vfx.spawnEffect('peace_symphony', this.playerX, this.playerY, rad, 0x7dffcb, 0.42);
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
              const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
              const isBossy = e.def.role === 'boss' || e.def.role === 'miniboss';
              if (isBossy) {
                const sonicDmg = Math.round((32 + stats.magicDamage * 2.2 + stats.armor * 2.5));
                this.damageEnemy(e, sonicDmg, false, 90, ang, false, 'skill');
              } else {
                e.vx += Math.cos(ang) * 290;
                e.vy += Math.sin(ang) * 290;
                e.slowTimer = Math.max(e.slowTimer, 2.0);
                e.slowFactor = Math.min(e.slowFactor || 1, 0.55);
              }
            }
          }
        }
      }
    }

    if (ix === 0 && iy === 0 && (Math.abs(this.virtualMoveX) > 0.08 || Math.abs(this.virtualMoveY) > 0.08)) {
      ix = this.virtualMoveX;
      iy = this.virtualMoveY;
    }

    // Plug-and-play Gamepad support (Steam Deck / PC controllers / Android Bluetooth gamepads)
    const pad = this.input.gamepad?.pad1;
    if (pad && pad.connected) {
      if (ix === 0 && iy === 0) {
        const ax = pad.axes.length > 0 ? pad.axes[0].getValue() : 0;
        const ay = pad.axes.length > 1 ? pad.axes[1].getValue() : 0;
        if (Math.abs(ax) > 0.16) ix = ax;
        if (Math.abs(ay) > 0.16) iy = ay;
        if (pad.left) ix = -1;
        else if (pad.right) ix = 1;
        if (pad.up) iy = -1;
        else if (pad.down) iy = 1;
      }
      const btnDodge = Boolean(pad.B || pad.L1);
      const btnSkill = Boolean(pad.A || pad.X || pad.R1);
      const btnUlt = Boolean(pad.Y || pad.R2 > 0.5);
      const btnPause = Boolean(pad.buttons[9]?.pressed);
      if (btnDodge && !this.prevGamepadBtns.dodge) this.tryDodgeRoll();
      if (btnSkill && !this.prevGamepadBtns.skill) this.tryCastPrimarySkill();
      if (btnUlt && !this.prevGamepadBtns.ult) this.tryCastUltimate();
      if (btnPause && !this.prevGamepadBtns.pause) this.callbacks?.onPauseRequested();
      this.prevGamepadBtns.dodge = btnDodge;
      this.prevGamepadBtns.skill = btnSkill;
      this.prevGamepadBtns.ult = btnUlt;
      this.prevGamepadBtns.pause = btnPause;
    }

    if (ix === 0 && iy === 0 && this.playerDashTimer <= 0) {
      this.standStillTimer += dt;
    } else {
      this.standStillTimer = 0;
    }

    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      const len = Math.hypot(ix, iy);
      if (len > 1) {
        ix /= len;
        iy /= len;
      }
      this.lastMoveX = ix / Math.max(0.001, Math.hypot(ix, iy));
      this.lastMoveY = iy / Math.max(0.001, Math.hypot(ix, iy));
      this.walkAnimTime += dt * 11;
    } else {
      this.walkAnimTime += dt * 3.5;
    }

    const wasDashing = this.playerDashTimer > 0;
    if (this.playerDashTimer > 0) {
      this.playerDashTimer -= dt;
      this.playerX += this.playerDashVx * dt;
      this.playerY += this.playerDashVy * dt;
      if (this.afterimageAccum <= 0) {
        this.afterimageAccum = 0.035;
        this.spawnAfterimage(0x70f5ff);
      }
      if (this.playerDashTimer <= 0 && wasDashing) {
        // Tactile landing squash recovery at end of dodge roll!
        this.heroSquashX = 1.16;
        this.heroSquashY = 0.86;
      }
    } else {
      let speed = stats.moveSpeed;
      if (this.combo >= 15) speed *= 1.09;
      if (this.feverTimer > 0) speed *= 1.15;
      if (this.shrineFrenzyTimer > 0) speed *= 1.18;
      if (this.windBoostTimer > 0) speed *= 1.32;
      if (this.perfectDodgeBuffTimer > 0) speed *= 1.22;
      if (this.undyingTimer > 0) speed *= 1.3;
      if (this.midasTouchTimer > 0) speed *= 1.25;
      if (this.chronoRiftTimer > 0) speed *= 1.35;
      if (this.moltenFurnaceTimer > 0) speed *= 1.3;
      if (this.pacifistUltTimer > 0) speed *= 1.4;
      if (this.playerSlowTimer > 0 && this.colossusAvatarTimer <= 0 && this.pacifistUltTimer <= 0) speed *= 0.65;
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
            sourceKey: 'skill',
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

    const padArena = 54;
    const resolved = this.resolvePillarCollisions(this.playerX, this.playerY, 17);
    this.playerX = Phaser.Math.Clamp(resolved.x, padArena, map.arenaWidth - padArena);
    this.playerY = Phaser.Math.Clamp(resolved.y, padArena, map.arenaHeight - padArena);

    const frameIdx = Math.floor(this.walkAnimTime) % 4;
    if (frameIdx !== this.playerLastFrame) {
      this.playerLastFrame = frameIdx;
      this.playerSprite.setTexture(`${hero.spriteKey}_${frameIdx}`);
    }

    // Living motion: smooth velocity lean + spring-recovering squash & stretch!
    const targetLean = this.playerDashTimer > 0 ? Math.sign(this.playerDashVx || ix) * 0.16 : ix * 0.075;
    this.heroLeanRot += (targetLean - this.heroLeanRot) * Math.min(1, dt * 16);
    const sqLerp = Math.min(1, dt * 14);
    this.heroSquashX += (1 - this.heroSquashX) * sqLerp;
    this.heroSquashY += (1 - this.heroSquashY) * sqLerp;
    const baseHeroScale = this.colossusAvatarTimer > 0 ? 1.18 : 1.0;

    this.playerSprite.setPosition(this.playerX, this.playerY);
    this.playerSprite.setDepth(this.yDepth(this.playerY));
    this.playerSprite.setScale(baseHeroScale * this.heroSquashX, baseHeroScale * this.heroSquashY);
    this.playerSprite.setRotation(this.heroLeanRot);
    if (ix !== 0) this.playerSprite.setFlipX(ix < 0);

    if (this.playerInvuln > 0) {
      this.playerSprite.setAlpha(Math.floor(this.playerInvuln * 22) % 2 === 0 ? 0.5 : 1);
    } else {
      this.playerSprite.setAlpha(1);
    }

    this.playerShadow.setPosition(this.playerX, this.playerY + 30);
    this.playerRing.setPosition(this.playerX, this.playerY + 28);

    const fy = this.playerY + 26;
    const drawGroundAura = (rad: number, col: number, lineAlpha: number, fillAlpha = 0, lw = 2.6) => {
      const ew = rad * 2;
      const eh = rad * 1.24;
      if (fillAlpha > 0) {
        this.playerAuraGfx.fillStyle(col, fillAlpha);
        this.playerAuraGfx.fillEllipse(this.playerX, fy, ew, eh);
      }
      this.playerAuraGfx.lineStyle(lw, col, lineAlpha);
      this.playerAuraGfx.strokeEllipse(this.playerX, fy, ew, eh);
    };

    if (state.shield > 0) {
      drawGroundAura(38, 0xffe570, 0.76, 0.08);
    }
    if (this.undyingTimer > 0) {
      drawGroundAura(48 + Math.sin(this.time.now / 65) * 4, 0xff4d3b, 0.88, 0.16, 3);
    }
    if (this.shrineFrenzyTimer > 0) {
      drawGroundAura(42 + Math.sin(this.time.now / 90) * 3, 0xffd54a, 0.68);
    }
    if (this.midasTouchTimer > 0) {
      drawGroundAura(46 + Math.sin(this.time.now / 70) * 4, 0xffd74a, 0.88, 0.1, 3);
    }
    if (this.chronoRiftTimer > 0) {
      drawGroundAura(50 + Math.cos(this.time.now / 80) * 5, 0x4ee6ff, 0.85, 0.1, 3);
    }
    if (this.colossusAvatarTimer > 0) {
      drawGroundAura(54, 0xffb347, 0.9, 0.15, 3.2);
    }
    if (this.windBoostTimer > 0) {
      drawGroundAura(36 + Math.cos(this.time.now / 75) * 3, 0x66f3ff, 0.68);
    }
    if (this.perfectDodgeBuffTimer > 0) {
      drawGroundAura(44 + Math.sin(this.time.now / 60) * 3, 0xffe46b, 0.86);
    }
    if (hero.specialTrait === 'gunslinger_stand' && this.standStillTimer >= 0.45) {
      drawGroundAura(40, 0xffba49, 0.9, 0.08, 2.4);
      this.playerAuraGfx.lineBetween(this.playerX - 48, fy, this.playerX - 32, fy);
      this.playerAuraGfx.lineBetween(this.playerX + 32, fy, this.playerX + 48, fy);
    }
    if (this.moltenFurnaceTimer > 0) {
      drawGroundAura(58 + Math.sin(this.time.now / 60) * 5, 0xff7838, 0.92, 0.18, 3.2);
    }
    if (this.handlessLotusTimer > 0) {
      drawGroundAura(60 + Math.sin(this.time.now / 55) * 5, 0xffe88c, 0.92, 0.14, 3);
    }
    if (this.pacifistUltTimer > 0) {
      drawGroundAura(56 + Math.cos(this.time.now / 70) * 4, 0xa8ffe0, 0.9, 0.14, 3);
    }
    if (this.cyberOverclockTimer > 0) {
      drawGroundAura(50 + Math.sin(this.time.now / 50) * 4, 0x3df5ff, 0.92, 0.1, 3);
    }
    if (this.reaperDomainTimer > 0) {
      drawGroundAura(60, 0xd980ff, 0.9, 0.15, 3);
    }
    if (this.golemOverdriveTimer > 0) {
      drawGroundAura(52 + Math.sin(this.time.now / 65) * 4, 0x66b8ff, 0.92, 0.12, 3.2);
    }
    if (this.feverTimer > 0) {
      drawGroundAura(48 + Math.sin(this.time.now / 45) * 4, 0xffd54a, 0.85, 0.1);
    }
  }

  private triggerBullExplosion(scale = 1.0): void {
    if (!this.runState || !this.effStats) return;
    const stats = this.effStats;
    const effArmor = this.moltenFurnaceTimer > 0 ? stats.armor * 2 : stats.armor;
    const rad = Math.round(210 * scale * (1 + stats.rangePct / 100));
    const dmg = Math.round(
      (48 + stats.maxHp * 0.45 + effArmor * 5.2 + stats.meleeDamage * 2.4) *
        (1 + stats.damagePct / 100) *
        scale
    );
    sound.explosion();
    this.shakeCamera(165, 0.009 * scale);
    this.vfx.spawnEffect('volcanic_eruption', this.playerX, this.playerY, rad, 0xff5a22, 0.42, { secondaryColor: 0xffd54a });
    this.vfx.spawnEffect('solar_nova', this.playerX, this.playerY, rad * 0.65, 0xffa834, 0.3, { particleScale: 0.5 });
    this.livingWorld.addGroundScar(this.playerX, this.playerY, rad * 0.42, 'scorch', 0xff5a22, 12);
    this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
    for (const e of [...this.enemies]) {
      if (!e.alive) continue;
      if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
        this.damageEnemy(e, dmg, true, 290, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'fire');
      }
    }
  }

  private getDodgeCooldownMax(): number {
    const heroCap = this.runState ? (getHeroById(this.runState.heroId).maxCdrCap ?? 45) : 45;
    const cdr = this.effStats ? Math.min(heroCap, Math.max(0, this.effStats.cooldownReduction)) : 0;
    return Number(Math.max(1.85, 3.8 * (1 - cdr * 0.0075)).toFixed(2));
  }

  private tryDodgeRoll(): void {
    if (!this.runState || !this.effStats) return;
    if (this.dodgeCooldownLeft > 0) return;

    this.dodgeCooldownLeft = this.getDodgeCooldownMax();
    this.playerDashTimer = 0.22;
    this.perfectDodgeWindow = 0.27;
    this.playerInvuln = Math.max(this.playerInvuln, 0.36);

    let dx = 0;
    let dy = 0;
    if (this.keys.a.isDown || this.keys.left.isDown) dx -= 1;
    if (this.keys.d.isDown || this.keys.right.isDown) dx += 1;
    if (this.keys.w.isDown || this.keys.up.isDown) dy -= 1;
    if (this.keys.s.isDown || this.keys.down.isDown) dy += 1;
    if (dx === 0 && dy === 0 && (Math.abs(this.virtualMoveX) > 0.1 || Math.abs(this.virtualMoveY) > 0.1)) {
      dx = this.virtualMoveX;
      dy = this.virtualMoveY;
    }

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
    this.playerDashVx = dx * 830;
    this.playerDashVy = dy * 830;

    // Elastic dodge launch stretch + biome dash dust + crisp pixel light burst!
    this.heroSquashX = 1.24;
    this.heroSquashY = 0.8;
    this.livingWorld.spawnDashDust(this.playerX, this.playerY, dx, dy);
    this.livingWorld.applyShockwaveImpulse(this.playerX, this.playerY, 96, 0.9);
    this.pixelLighting.addFlash(this.playerX, this.playerY, 165, 0x78f4ff, 0.72, 0.24);

    sound.dash();
    const dashAng = Math.atan2(dy, dx);
    this.vfx.spawnBurstParticles(this.playerX, this.playerY, 'spark', 0x78f4ff, 8, {
      speedMin: 110,
      speedMax: 240,
      sizeMin: 5,
      sizeMax: 9,
      duration: 0.24,
      angleCenter: dashAng + Math.PI,
      angleSpread: 0.9
    });
    const rollHero = getHeroById(this.runState.heroId);
    if (rollHero.specialTrait === 'bull_explosive') {
      this.triggerBullExplosion(0.95);
    } else if (rollHero.specialTrait === 'mirage_clone') {
      const cloneDmg = Math.round((26 + this.effStats.meleeDamage * 2.1 + this.effStats.magicDamage * 1.4) * (1 + this.effStats.damagePct / 100));
      this.vfx.spawnEffect('mirror_shatter', this.playerX, this.playerY, 96, 0x54f0ff, 0.34, { particleScale: 0.7 });
      this.spawnAlly('mirage', this.playerX, this.playerY, cloneDmg, 6.5, 'skill');
    } else if (rollHero.specialTrait === 'handless_chi') {
      // Armless Monk passive: Dodge triggers Void Vacuum Burst & refunds +14 MP!
      this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + 14);
      const rad = Math.round(205 * (1 + this.effStats.rangePct / 100));
      const dmg = Math.round(
        (42 + this.effStats.maxHp * 0.34 + this.effStats.armor * 4.5 + this.effStats.moveSpeed * 0.18 + this.effStats.meleeDamage * 2.2) *
          (1 + this.effStats.damagePct / 100)
      );
      this.vfx.spawnEffect('lotus_chi', this.playerX, this.playerY, rad, 0xffd966, 0.38);
      this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
          this.damageEnemy(e, dmg, true, 240, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
        }
      }
      this.spawnFloatingText(this.playerX, this.playerY - 34, t('🌀 真空震荡 +14MP', '🌀 Chi Pulse +14MP'), '#ffe27a', 14, true);
    }

    // Mythic Relic Dodge Triggers: Formless Chi Band & Storm Dodge Talisman
    const chiStacks = hasRelicSpecial(this.runState, 'dodge_chi');
    if (chiStacks > 0) {
      const healAmt = Math.round(this.effStats.maxHp * Math.min(0.12, 0.06 * chiStacks));
      this.healPlayer(healAmt, true);
      const rad = Math.round(175 * (1 + this.effStats.rangePct / 100));
      const chiDmg = Math.round((36 + this.effStats.maxHp * 0.25 + this.effStats.armor * 3.5) * (1 + this.effStats.damagePct / 100) * chiStacks);
      this.vfx.spawnEffect('lotus_chi', this.playerX, this.playerY, rad, 0xffe478, 0.34, { particleScale: 0.7 });
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
          this.damageEnemy(e, chiDmg, false, 230, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'relic');
        }
      }
    }
    const dodgeBoltStacks = hasRelicSpecial(this.runState, 'dodge_lightning');
    if (dodgeBoltStacks > 0) {
      const targets = this.enemies
        .filter((e) => e.alive && Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= 440)
        .sort((a, b) => Phaser.Math.Distance.Between(this.playerX, this.playerY, a.x, a.y) - Phaser.Math.Distance.Between(this.playerX, this.playerY, b.x, b.y))
        .slice(0, 3);
      const boltDmg = Math.round((46 + this.runState.wave * 8 + this.effStats.magicDamage * 2.0) * (1 + this.effStats.damagePct / 100) * dodgeBoltStacks);
      for (const tg of targets) {
        this.castChainLightning(this.playerX, this.playerY, tg, boltDmg, Math.random() * 100 < this.effStats.critChance + 15, 2, 0x63e8ff, 'relic');
      }
    }
  }

  private spawnAlly(kind: AlliedUnit['kind'], x: number, y: number, damage: number, lifeSec: number, sourceKey: string): void {
    const isShamanHero = this.runState && getHeroById(this.runState.heroId).specialTrait === 'shaman_totem';
    const cap =
      kind === 'turret'
        ? this.turretOverdriveTimer > 0
          ? 5
          : 3
        : kind === 'totem'
        ? isShamanHero
          ? 5
          : 4
        : kind === 'mirage'
        ? 5
        : kind === 'mini_slime'
        ? 8
        : kind === 'cyber_drone'
        ? 4
        : MAX_ALLIES;
    const sameKind = this.allies.filter((a) => a.alive && a.kind === kind);
    if (sameKind.length >= cap) {
      const oldest = sameKind[0];
      oldest.alive = false;
      oldest.sprite.destroy();
      oldest.shadow.destroy();
      const idx = this.allies.indexOf(oldest);
      if (idx !== -1) this.allies.splice(idx, 1);
    }

    const tex =
      kind === 'skeleton'
        ? 'summon_skeleton'
        : kind === 'turret'
        ? 'summon_turret'
        : kind === 'mirage'
        ? 'hero_mirage'
        : kind === 'mini_slime'
        ? 'summon_mini_slime'
        : kind === 'cyber_drone'
        ? 'summon_cyber_drone'
        : 'summon_totem';
    const shadow = this.add.ellipse(x, y + 18, 30, 11, 0x000000, 0.4).setDepth(15);
    const sprite = this.add
      .image(x, y, `${tex}_0`)
      .setDepth(this.yDepth(y))
      .setScale(kind === 'mirage' ? 0.8 : 0.84);
    if (kind === 'mirage') {
      sprite.setAlpha(0.72);
      sprite.setTint(0x7af4ff);
    }
    this.allies.push({
      alive: true,
      kind,
      x,
      y,
      damage,
      lifeLeft: lifeSec,
      fireCd: 0.25,
      lastFrame: 0,
      animOffset: Math.random() * 8,
      sourceKey,
      sprite,
      shadow
    });
  }

  private updateAllies(dt: number): void {
    if (!this.runState || !this.effStats) return;
    const nowSec = this.time.now / 1000;
    const ocStacks = hasRelicSpecial(this.runState, 'summon_overclock');
    const dmgMult = 1 + ocStacks * 0.4;
    const cdMult = ocStacks > 0 ? 0.78 : 1;

    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      if (!a || !a.alive) {
        this.allies.splice(i, 1);
        continue;
      }

      a.lifeLeft -= dt;
      if (a.lifeLeft <= 0) {
        a.alive = false;
        a.sprite.destroy();
        a.shadow.destroy();
        this.allies.splice(i, 1);
        continue;
      }

      const frame = Math.floor((nowSec + a.animOffset) * 8) % 4;
      if (frame !== a.lastFrame) {
        a.lastFrame = frame;
        const tex =
          a.kind === 'skeleton'
            ? 'summon_skeleton'
            : a.kind === 'turret'
            ? 'summon_turret'
            : a.kind === 'mirage'
            ? 'hero_mirage'
            : a.kind === 'mini_slime'
            ? 'summon_mini_slime'
            : a.kind === 'cyber_drone'
            ? 'summon_cyber_drone'
            : 'summon_totem';
        a.sprite.setTexture(`${tex}_${frame}`);
      }

      if (a.kind === 'skeleton') {
        const target = this.findNearestEnemy(a.x, a.y, 700);
        if (target) {
          const ang = Math.atan2(target.y - a.y, target.x - a.x);
          a.x += Math.cos(ang) * 320 * dt;
          a.y += Math.sin(ang) * 320 * dt;
          a.sprite.setFlipX(target.x < a.x);

          if (Phaser.Math.Distance.Between(a.x, a.y, target.x, target.y) <= target.def.radius + 20) {
            const boomDmg = Math.round(a.damage * dmgMult);
            this.vfx.spawnEffect('necro_eruption', a.x, a.y, 90, 0x5effa1, 0.34, { particleScale: 0.7 });
            sound.explosion();
            for (const e of [...this.enemies]) {
              if (!e.alive) continue;
              if (Phaser.Math.Distance.Between(a.x, a.y, e.x, e.y) <= 82 + e.def.radius) {
                this.damageEnemy(e, boomDmg, Math.random() < 0.28, 120, Math.atan2(e.y - a.y, e.x - a.x), false, a.sourceKey);
              }
            }
            this.damageInteractablesInRadius(a.x, a.y, 82, boomDmg);
            a.alive = false;
            a.sprite.destroy();
            a.shadow.destroy();
            this.allies.splice(i, 1);
            continue;
          }
        } else {
          // Orbit gently around player when no enemy nearby
          const orbitA = nowSec * 2 + a.animOffset;
          const tx = this.playerX + Math.cos(orbitA) * 78;
          const ty = this.playerY + Math.sin(orbitA) * 78;
          a.x = Phaser.Math.Linear(a.x, tx, 4 * dt);
          a.y = Phaser.Math.Linear(a.y, ty, 4 * dt);
        }
      } else if (a.kind === 'turret') {
        a.fireCd -= dt;
        const overdrive = this.turretOverdriveTimer > 0;
        if (a.fireCd <= 0) {
          const target = this.findNearestEnemy(a.x, a.y, 440);
          if (target) {
            a.fireCd = (overdrive ? 0.16 : 0.36) * cdMult;
            const ang = Math.atan2(target.y - a.y, target.x - a.x);
            a.sprite.setFlipX(target.x < a.x);
            sound.shoot();
            this.spawnPlayerProjectile({
              sourceKey: a.sourceKey,
              x: a.x,
              y: a.y - 6,
              angle: ang,
              speed: overdrive ? 860 : 680,
              radius: overdrive ? 6.5 : 5,
              damage: Math.round(a.damage * dmgMult * (overdrive ? 1.25 : 1)),
              crit: Math.random() * 100 < this.effStats.critChance + 10,
              knockback: 55,
              pierce: overdrive ? 3 : 0,
              life: 0.72,
              color: overdrive ? 0xffdf59 : 0x5ce8ff
            });
          }
        }
      } else if (a.kind === 'totem') {
        a.fireCd -= dt;
        if (a.fireCd <= 0) {
          a.fireCd = 1.05 * cdMult;
          const rad = 135 * (1 + this.effStats.rangePct / 100);
          const dmg = Math.round(a.damage * dmgMult);
          const isShaman = getHeroById(this.runState.heroId).specialTrait === 'shaman_totem';
          this.vfx.spawnEffect('electro_surge', a.x, a.y, rad, 0x63f5d0, 0.32, { secondaryColor: 0xffe46b, particleScale: 0.65 });
          // Ancestral Lightning Web linking active totems!
          for (const other of this.allies) {
            if (other !== a && other.alive && other.kind === 'totem') {
              const td = Phaser.Math.Distance.Between(a.x, a.y, other.x, other.y);
              if (td <= 420) {
                this.vfx.spawnTether(a.x, a.y - 10, other.x, other.y - 10, 0x6effc8, { width: 4, jagged: true, duration: 0.38 });
              }
            }
          }
          sound.magic();
          this.damageInteractablesInRadius(a.x, a.y, rad, dmg);
          const zapNodes: Array<[number, number]> = [[a.x, a.y - 10]];
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(a.x, a.y, e.x, e.y) <= rad + e.def.radius) {
              if (zapNodes.length < 4) zapNodes.push([e.x, e.y]);
              this.damageEnemy(e, dmg, Math.random() * 100 < this.effStats.critChance, 90, Math.atan2(e.y - a.y, e.x - a.x), false, a.sourceKey, 'lightning');
              if (isShaman && e.alive && e.sprite.active) {
                e.slowTimer = Math.max(e.slowTimer, 1.8);
                e.slowFactor = Math.min(e.slowFactor || 1, 0.6);
                e.sprite.setTint(0x7af5d8);
              }
            }
          }
          if (zapNodes.length >= 2) {
            this.vfx.spawnBranchedLightning(zapNodes, 0x63f5d0, 0.24, 0xfff7cc);
          }
        }
      } else if (a.kind === 'mirage') {
        const target = this.findNearestEnemy(a.x, a.y, 520);
        if (target) {
          const dist = Phaser.Math.Distance.Between(a.x, a.y, target.x, target.y);
          const ang = Math.atan2(target.y - a.y, target.x - a.x);
          a.sprite.setFlipX(target.x < a.x);
          if (dist > 70) {
            a.x += Math.cos(ang) * 285 * dt;
            a.y += Math.sin(ang) * 285 * dt;
          }
          a.fireCd -= dt;
          if (a.fireCd <= 0) {
            a.fireCd = 0.56 * cdMult;
            const slashDmg = Math.round(a.damage * dmgMult);
            this.spawnArcSlash(a.x, a.y, ang, 86, 1.5, 0x54f0ff);
            for (const e of [...this.enemies]) {
              if (!e.alive) continue;
              if (Phaser.Math.Distance.Between(a.x, a.y, e.x, e.y) <= 88 + e.def.radius) {
                this.damageEnemy(e, slashDmg, Math.random() * 100 < this.effStats.critChance + 12, 95, ang, false, a.sourceKey);
              }
            }
            this.spawnPlayerProjectile({
              sourceKey: a.sourceKey,
              x: a.x,
              y: a.y,
              angle: ang,
              speed: 700,
              radius: 7,
              damage: Math.round(slashDmg * 0.72),
              crit: Math.random() * 100 < this.effStats.critChance,
              knockback: 70,
              pierce: 2,
              life: 0.48,
              color: 0x54f0ff
            });
          }
        } else {
          const orbitA = nowSec * 2.2 + a.animOffset;
          a.x = Phaser.Math.Linear(a.x, this.playerX + Math.cos(orbitA) * 74, 4.2 * dt);
          a.y = Phaser.Math.Linear(a.y, this.playerY + Math.sin(orbitA) * 74, 4.2 * dt);
        }
      } else if (a.kind === 'mini_slime') {
        const target = this.findNearestEnemy(a.x, a.y, 640);
        if (target) {
          const ang = Math.atan2(target.y - a.y, target.x - a.x);
          a.x += Math.cos(ang) * 310 * dt;
          a.y += Math.sin(ang) * 310 * dt;
          a.sprite.setFlipX(target.x < a.x);
          a.fireCd -= dt;
          if (a.fireCd <= 0 && Phaser.Math.Distance.Between(a.x, a.y, target.x, target.y) <= target.def.radius + 26) {
            a.fireCd = 0.52 * cdMult;
            const hitDmg = Math.round(a.damage * dmgMult);
            this.vfx.spawnEffect('slime_splash', a.x, a.y, 64, 0x54ff88, 0.28, { particleScale: 0.55 });
            for (const e of [...this.enemies]) {
              if (!e.alive) continue;
              if (Phaser.Math.Distance.Between(a.x, a.y, e.x, e.y) <= 58 + e.def.radius) {
                this.damageEnemy(e, hitDmg, Math.random() * 100 < this.effStats.critChance, 110, Math.atan2(e.y - a.y, e.x - a.x), false, a.sourceKey, 'poison');
                if (e.alive) {
                  e.poisonTimer = Math.max(e.poisonTimer, 2.6);
                  e.poisonDps = Math.max(e.poisonDps, Math.round(hitDmg * 0.45));
                }
              }
            }
          }
        } else {
          const orbitA = nowSec * 2.5 + a.animOffset;
          a.x = Phaser.Math.Linear(a.x, this.playerX + Math.cos(orbitA) * 66, 4.8 * dt);
          a.y = Phaser.Math.Linear(a.y, this.playerY + Math.sin(orbitA) * 66, 4.8 * dt);
        }
      } else if (a.kind === 'cyber_drone') {
        const orbitA = nowSec * 2.6 + a.animOffset;
        const desiredX = this.playerX + Math.cos(orbitA) * 76;
        const desiredY = this.playerY + Math.sin(orbitA) * 68 - 14;
        a.x = Phaser.Math.Linear(a.x, desiredX, 6.2 * dt);
        a.y = Phaser.Math.Linear(a.y, desiredY, 6.2 * dt);
        a.fireCd -= dt;
        const oc = this.cyberOverclockTimer > 0;
        if (a.fireCd <= 0) {
          const target = this.findNearestEnemy(a.x, a.y, 520);
          if (target) {
            a.fireCd = (oc ? 0.22 : 0.44) * cdMult;
            const ang = Math.atan2(target.y - a.y, target.x - a.x);
            a.sprite.setFlipX(target.x < a.x);
            sound.shoot();
            this.spawnPlayerProjectile({
              sourceKey: a.sourceKey,
              x: a.x,
              y: a.y,
              angle: ang,
              speed: 880,
              radius: oc ? 6 : 5,
              damage: Math.round(a.damage * dmgMult * (oc ? 1.3 : 1)),
              crit: Math.random() * 100 < this.effStats.critChance + 14,
              knockback: 50,
              pierce: oc ? 2 : 1,
              life: 0.72,
              color: oc ? 0xff4dff : 0x3df5ff
            });
          }
        }
      }

      a.sprite.setPosition(a.x, a.y);
      a.sprite.setDepth(this.yDepth(a.y));
      a.shadow.setPosition(a.x, a.y + 18);
    }
  }

  private tryCastPrimarySkill(): void {
    if (!this.runState || !this.effStats || !this.mapDef) return;
    const state = this.runState;
    const stats = this.effStats;
    const hero = getHeroById(state.heroId);
    const rage = this.getBerserkerRageBonuses();

    if (this.skillCooldownLeft > 0) return;
    if (state.mp < hero.skillManaCost) {
      sound.noMana();
      this.spawnFloatingText(this.playerX, this.playerY - 34, t(`法力不足 (${hero.skillManaCost} MP)`, `Low MP (${hero.skillManaCost})`), '#6bc4ff', 13, true);
      return;
    }

    state.mp -= hero.skillManaCost;
    if (hero.skillHpCostPct && state.hp > 1) {
      const hpCost = Math.max(1, Math.round(state.hp * hero.skillHpCostPct));
      state.hp = Math.max(1, state.hp - hpCost);
      this.spawnFloatingText(this.playerX, this.playerY - 22, `-${hpCost} HP`, '#ff4778', 13, true);
    }
    const minCdrMult = hero.maxCdrCap ? Math.max(0.3, 1 - hero.maxCdrCap / 100) : 0.55;
    const cdrMult = Math.max(minCdrMult, 1 - stats.cooldownReduction / 100);
    const starfallHalve = this.starfallUltTimer > 0 && hero.specialTrait === 'arcanist_spellonly' ? 0.5 : 1;
    this.skillCooldownLeft = Number((hero.skillCooldown * cdrMult * starfallHalve).toFixed(2));
    sound.skill();

    if (hero.specialTrait === 'arcanist_spellonly') {
      const novaR = 175 * (1 + stats.rangePct / 100);
      const novaDmg = Math.round((34 + stats.magicDamage * 2.1) * (1 + stats.damagePct / 100));
      this.vfx.spawnEffect('arcane_rune', this.playerX, this.playerY, novaR, 0xb878ff, 0.42);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= novaR + e.def.radius) {
          this.damageEnemy(e, novaDmg, false, 150, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
        }
      }
    }

    // Chronomancer passive: casting Skill resets all weapon cooldowns & restores 8% Max MP!
    if (hero.specialTrait === 'chrono_time') {
      for (const w of this.weapons) w.cooldown = 0;
      state.mp = Math.min(stats.maxMp, state.mp + Math.round(stats.maxMp * 0.08));
    }

    this.triggerManaSurgeRelic(hero.skillManaCost);
    // Magic (4+) Synergy Proc: Casting Skill unleashes a free 3-bounce Chain Lightning!
    if ((this.activeSynergyCounts.magic ?? 0) >= 4) {
      const target = this.findNearestEnemy(this.playerX, this.playerY, 390);
      if (target) {
        const procDmg = Math.round((28 + stats.magicDamage * 2.2) * (1 + stats.damagePct / 100));
        this.castChainLightning(this.playerX, this.playerY, target, procDmg, true, 3, 0xc270ff, 'skill');
      }
    }
    const totalDmgMult = 1 + (stats.damagePct + rage.dmgPct) / 100;

    if (hero.specialTrait === 'paladin_thorns') {
      const radius = 215 * (1 + stats.rangePct / 100);
      const dmg = Math.round((44 + stats.meleeDamage * 2.4 + stats.armor * 3) * totalDmgMult);
      const heal = Math.round(stats.maxHp * 0.1 + stats.armor * 0.6);
      this.healPlayer(heal, true, `+${heal} ${locHero(hero).skillName}`);
      this.vfx.spawnEffect('holy_judgment', this.playerX, this.playerY, radius, 0xffd54f, 0.48);
      this.vfx.spawnSkyBeam(this.playerX, this.playerY, radius * 0.45, 0xffdf66, { width: 26, height: 340, duration: 0.36 });
      this.shakeCamera(150, 0.008);
      this.damageInteractablesInRadius(this.playerX, this.playerY, radius, dmg);

      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= radius + e.def.radius) {
          this.damageEnemy(e, dmg, true, 310, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
          if (e.alive) e.stunTimer = Math.max(e.stunTimer, e.def.role === 'boss' ? 0.45 : 1.15);
        }
      }
    } else if (hero.specialTrait === 'mage_arcana') {
      this.vfx.spawnEffect('arcane_rune', this.playerX, this.playerY, 125, 0xd585ff, 0.44);
      const targets = this.enemies
        .filter((e) => e.alive)
        .sort((a, b) => (b.def.role === 'boss' ? 9999 : b.maxHp) - (a.def.role === 'boss' ? 9999 : a.maxHp))
        .slice(0, 3);
      const dmg = Math.round((58 + stats.magicDamage * 3.2) * totalDmgMult);
      const radius = 112 * (1 + stats.rangePct / 100);
      for (let i = 0; i < 3; i++) {
        const tg = targets[i];
        const tx = tg ? tg.x + (Math.random() - 0.5) * 40 : this.playerX + Math.cos(i * 2.1) * 195;
        const ty = tg ? tg.y + (Math.random() - 0.5) * 40 : this.playerY + Math.sin(i * 2.1) * 195;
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
          sourceKey: 'skill',
          triggered: false
        });
      }
      this.spawnFloatingText(this.playerX, this.playerY - 34, `☄️ ${locHero(hero).skillName}!`, '#d585ff', 17, true);
    } else if (hero.specialTrait === 'ranger_haste') {
      this.playerDashTimer = 0.25;
      this.playerInvuln = Math.max(this.playerInvuln, 0.48);
      this.playerDashVx = this.lastMoveX * 790;
      this.playerDashVy = this.lastMoveY * 790;
      this.vfx.spawnEffect('wind_cyclone', this.playerX, this.playerY, 130, 0x5effa1, 0.38, { angle: Math.atan2(this.lastMoveY, this.lastMoveX) });
      const dmg = Math.round((48 + stats.rangedDamage * 2.8) * totalDmgMult);
      for (let i = 0; i < 3; i++) {
        this.time.delayedCall(i * 70, () => {
          if (!this.active || this.endingWave) return;
          this.zones.push({
            alive: true,
            kind: 'player_trap',
            x: this.playerX,
            y: this.playerY,
            radius: 84 * (1 + stats.rangePct / 100),
            warnLeft: 0.32,
            warnTotal: 0.32,
            activeLeft: 0.1,
            tickAccum: 0,
            damage: dmg,
            sourceKey: 'skill',
            triggered: false
          });
        });
      }
      this.spawnFloatingText(this.playerX, this.playerY - 34, `💨 ${locHero(hero).skillName}!`, '#5effa1', 16, true);
    } else if (hero.specialTrait === 'assassin_crit') {
      this.shadowDanceTimer = 1.25;
      this.shadowDanceFireAccum = 0;
      this.vfx.spawnEffect('shadow_cross', this.playerX, this.playerY, 155, 0xff3b6b, 0.4);
      this.spawnFloatingText(this.playerX, this.playerY - 34, `🗡️ ${locHero(hero).skillName}!`, '#ff4f79', 17, true);
    } else if (hero.specialTrait === 'necro_summon') {
      const dmg = Math.round((62 + stats.magicDamage * 3.0) * totalDmgMult);
      const blastR = 135 * (1 + stats.rangePct / 100);
      sound.explosion();
      this.vfx.spawnEffect('necro_eruption', this.playerX, this.playerY, blastR, 0x5effa1, 0.46);
      // Detonate active skeletons AND erupt dark fire around player!
      const skels = this.allies.filter((a) => a.alive && a.kind === 'skeleton');
      for (const sk of skels) {
        this.vfx.spawnTether(this.playerX, this.playerY, sk.x, sk.y, 0x5effa1, { width: 4, jagged: true, duration: 0.28 });
        this.vfx.spawnEffect('necro_eruption', sk.x, sk.y, 125, 0x5effa1, 0.4, { particleScale: 0.8 });
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(sk.x, sk.y, e.x, e.y) <= 120 + e.def.radius) {
            this.damageEnemy(e, dmg, true, 160, Math.atan2(e.y - sk.y, e.x - sk.x), false, 'skill');
          }
        }
        sk.alive = false;
        sk.sprite.destroy();
        sk.shadow.destroy();
      }
      this.allies = this.allies.filter((a) => a.alive);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= blastR + e.def.radius) {
          this.damageEnemy(e, dmg, true, 190, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
        }
      }
      state.mp = Math.min(stats.maxMp, state.mp + 12);
      this.spawnFloatingText(this.playerX, this.playerY - 36, `💀 ${locHero(hero).skillName}!`, '#7df5a8', 17, true);
    } else if (hero.specialTrait === 'berserker_rage') {
      this.playerDashTimer = 0.22;
      this.playerInvuln = Math.max(this.playerInvuln, 0.42);
      this.playerDashVx = this.lastMoveX * 760;
      this.playerDashVy = this.lastMoveY * 760;
      const dmg = Math.round((64 + stats.meleeDamage * 3.1) * totalDmgMult);
      const rad = 175 * (1 + stats.rangePct / 100);
      this.time.delayedCall(190, () => {
        if (!this.active || this.endingWave) return;
        sound.explosion();
        this.shakeCamera(170, 0.01);
        this.vfx.spawnEffect('tectonic_fissure', this.playerX, this.playerY, rad, 0xff3b2b, 0.46, { secondaryColor: 0xffa838 });
        this.vfx.spawnSlash(this.playerX, this.playerY, Math.atan2(this.lastMoveY, this.lastMoveX), rad * 0.9, 2.5, 0xff3b2b);
        this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
        let hits = 0;
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
            hits += 1;
            this.damageEnemy(e, dmg, true, 260, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'fire');
          }
        }
        if (hits > 0) this.healPlayer(Math.min(Math.round(stats.maxHp * 0.16), 5 + hits * 3), true);
      });
      this.spawnFloatingText(this.playerX, this.playerY - 36, `🪓 ${locHero(hero).skillName}!`, '#ff684d', 17, true);
    } else if (hero.specialTrait === 'artificer_turret') {
      const dmg = Math.round((22 + stats.rangedDamage * 1.9) * totalDmgMult);
      this.spawnAlly('turret', this.playerX, this.playerY, dmg, 16, 'skill');
      this.vfx.spawnEffect('gear_matrix', this.playerX, this.playerY, 92, 0x5ce8ff, 0.44);
      this.spawnFloatingText(this.playerX, this.playerY - 36, `⚙️ ${locHero(hero).skillName}!`, '#6befff', 16, true);
    } else if (hero.specialTrait === 'seraph_shield') {
      const dmg = Math.round((46 + stats.magicDamage * 2.5 + stats.meleeDamage * 1.4) * totalDmgMult);
      this.vfx.spawnEffect('angel_wings', this.playerX, this.playerY, 155 * (1 + stats.rangePct / 100), 0xffe570, 0.52);
      this.zones.push({
        alive: true,
        kind: 'player_sanctuary',
        x: this.playerX,
        y: this.playerY,
        radius: 155 * (1 + stats.rangePct / 100),
        warnLeft: 0,
        warnTotal: 0.1,
        activeLeft: 4.2,
        tickAccum: 0,
        damage: dmg,
        sourceKey: 'skill',
        triggered: true
      });
      this.spawnFloatingText(this.playerX, this.playerY - 36, `✨ ${locHero(hero).skillName}!`, '#ffe570', 17, true);
    } else if (hero.specialTrait === 'gambler_gold') {
      const spend = Math.min(state.gold, 12);
      if (spend > 0) {
        state.gold -= spend;
        this.effStats = computeEffectiveStats(state);
      }
      const bonusMult = spend >= 12 ? 1.35 : 1.0;
      const dmg = Math.round((36 + stats.rangedDamage * 2.2 + stats.luck * 0.9) * totalDmgMult * bonusMult);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        this.spawnPlayerProjectile({
          sourceKey: 'skill',
          x: this.playerX,
          y: this.playerY,
          angle: a,
          speed: 620,
          radius: 8,
          damage: dmg,
          crit: Math.random() * 100 < stats.critChance + 25,
          knockback: 110,
          pierce: 3,
          life: 0.72,
          color: 0xffd74a
        });
      }
      // Magnetize EVERY pickup across the arena + draw golden collector beams to nearby gold!
      let beamsDrawn = 0;
      for (const pk of this.pickups) {
        if (pk.alive) {
          pk.magnetized = true;
          if (beamsDrawn < 8 && Phaser.Math.Distance.Between(this.playerX, this.playerY, pk.x, pk.y) <= 440) {
            this.vfx.spawnTether(pk.x, pk.y, this.playerX, this.playerY, 0xffd74a, { width: 2.5, duration: 0.3 });
            beamsDrawn += 1;
          }
        }
      }
      sound.pickupGold();
      this.vfx.spawnEffect('coin_fountain', this.playerX, this.playerY, 195, 0xffd74a, 0.46);
      this.spawnFloatingText(this.playerX, this.playerY - 36, `💰 ${locHero(hero).skillName}!`, '#ffd74a', 17, true);
    } else if (hero.specialTrait === 'chrono_time') {
      const rad = 280 * (1 + stats.rangePct / 100);
      const dmg = Math.round((46 + stats.magicDamage * 2.6) * totalDmgMult);
      this.vfx.spawnEffect('clockwork_dial', this.playerX, this.playerY, rad, 0x4ee6ff, 0.62);
      this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
          this.damageEnemy(e, dmg, false, 110, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'frost');
          if (e.alive && e.sprite.active) {
            e.slowTimer = Math.max(e.slowTimer, 3.2);
            e.slowFactor = Math.min(e.slowFactor || 1, e.def.role === 'boss' ? 0.55 : 0.25);
            e.sprite.setTint(0x63f2ff);
          }
        }
      }
      this.spawnFloatingText(this.playerX, this.playerY - 36, `⏳ ${locHero(hero).skillName}!`, '#63f2ff', 17, true);
    } else if (hero.specialTrait === 'blood_pact') {
      const rad = 215 * (1 + stats.rangePct / 100);
      const dmg = Math.round((56 + stats.magicDamage * 2.2 + stats.meleeDamage * 2.2) * totalDmgMult);
      this.vfx.spawnEffect('blood_vortex', this.playerX, this.playerY, rad, 0xff2b55, 0.48);
      this.shakeCamera(150, 0.008);
      this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
      let hits = 0;
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
          hits += 1;
          if (hits <= 8) {
            this.vfx.spawnTether(e.x, e.y, this.playerX, this.playerY, 0xff2b55, { width: 3.5, duration: 0.32 });
          }
          this.damageEnemy(e, dmg, true, 160, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
          if (e.alive) {
            e.poisonTimer = Math.max(e.poisonTimer, 3.0);
            e.poisonDps = Math.max(e.poisonDps, Math.round(18 * totalDmgMult));
          }
        }
      }
      if (hits > 0) this.healPlayer(Math.min(Math.round(stats.maxHp * 0.24), hits * 3), true);
      this.spawnFloatingText(this.playerX, this.playerY - 36, `🩸 ${locHero(hero).skillName}!`, '#ff4778', 17, true);
    } else if (hero.specialTrait === 'colossus_titan') {
      const baseDmg = Math.round((54 + stats.meleeDamage * 2.8 + stats.armor * 2.4) * totalDmgMult);
      const rings = [
        { delay: 0, r: 135, mult: 1.0 },
        { delay: 160, r: 225, mult: 1.25 },
        { delay: 320, r: 320, mult: 1.55 }
      ];
      rings.forEach((rg) => {
        this.time.delayedCall(rg.delay, () => {
          if (!this.active || this.endingWave) return;
          const rad = rg.r * (1 + stats.rangePct / 100);
          const dmg = Math.round(baseDmg * rg.mult);
          sound.explosion();
          this.shakeCamera(140, 0.009);
          this.vfx.spawnEffect('tectonic_fissure', this.playerX, this.playerY, rad, 0xff9642, 0.44, { secondaryColor: 0xffe478 });
          this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
              this.damageEnemy(e, dmg, true, 260, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
              if (e.alive) e.stunTimer = Math.max(e.stunTimer, e.def.role === 'boss' ? 0.35 : 1.05);
            }
          }
        });
      });
      this.spawnFloatingText(this.playerX, this.playerY - 36, `⚔️ ${locHero(hero).skillName}!`, '#ffb347', 17, true);
    } else if (hero.specialTrait === 'bull_explosive') {
      this.playerDashTimer = 0.28;
      this.playerInvuln = Math.max(this.playerInvuln, 0.55);
      this.playerDashVx = this.lastMoveX * 840;
      this.playerDashVy = this.lastMoveY * 840;
      this.time.delayedCall(250, () => {
        if (!this.active || this.endingWave) return;
        this.triggerBullExplosion(1.38);
      });
      this.spawnFloatingText(this.playerX, this.playerY - 36, `🔥 ${locHero(hero).skillName}!`, '#ff7038', 18, true);
    } else if (hero.specialTrait === 'arcanist_spellonly') {
      const dmg = Math.round((44 + stats.magicDamage * 2.8) * totalDmgMult);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + Math.random() * 0.25;
        this.spawnPlayerProjectile({
          sourceKey: 'skill',
          x: this.playerX,
          y: this.playerY,
          angle: a,
          speed: 590,
          radius: 8,
          damage: dmg,
          crit: Math.random() * 100 < stats.critChance,
          knockback: 95,
          pierce: 2,
          life: 1.05,
          color: 0xb878ff,
          homing: true,
          aoeRadius: 68 * (1 + stats.rangePct / 100)
        });
      }
      this.spawnFloatingText(this.playerX, this.playerY - 36, `⚡ ${locHero(hero).skillName}!`, '#c78cff', 17, true);
    } else if (hero.specialTrait === 'plague_contagion') {
      this.vfx.spawnEffect('plague_burst', this.playerX, this.playerY, 130, 0x54f07a, 0.44);
      const targets = this.enemies
        .filter((e) => e.alive)
        .sort((a, b) => Phaser.Math.Distance.Between(this.playerX, this.playerY, a.x, a.y) - Phaser.Math.Distance.Between(this.playerX, this.playerY, b.x, b.y))
        .slice(0, 4);
      const dmg = Math.round((34 + stats.magicDamage * 2.4) * totalDmgMult);
      const rad = 105 * (1 + stats.rangePct / 100);
      for (let i = 0; i < 4; i++) {
        const tg = targets[i];
        const tx = tg ? tg.x : this.playerX + Math.cos(i * 1.57) * 165;
        const ty = tg ? tg.y : this.playerY + Math.sin(i * 1.57) * 165;
        const cx = Phaser.Math.Clamp(tx, 64, this.mapDef.arenaWidth - 64);
        const cy = Phaser.Math.Clamp(ty, 64, this.mapDef.arenaHeight - 64);
        this.vfx.spawnEffect('plague_burst', cx, cy, rad * 0.9, 0x54f07a, 0.36, { particleScale: 0.65 });
        this.zones.push({
          alive: true,
          kind: 'player_acid',
          x: cx,
          y: cy,
          radius: rad,
          warnLeft: 0,
          warnTotal: 0.1,
          activeLeft: 4.5,
          tickAccum: 0,
          damage: dmg,
          sourceKey: 'skill',
          triggered: true
        });
      }
      this.spawnFloatingText(this.playerX, this.playerY - 36, `☠️ ${locHero(hero).skillName}!`, '#54f07a', 17, true);
    } else if (hero.specialTrait === 'gunslinger_stand') {
      this.playerDashTimer = 0.22;
      this.playerInvuln = Math.max(this.playerInvuln, 0.44);
      this.playerDashVx = this.lastMoveX * 760;
      this.playerDashVy = this.lastMoveY * 760;
      for (const w of this.weapons) w.cooldown = 0;
      const tg = this.findNearestEnemy(this.playerX, this.playerY, 640);
      const baseAng = tg ? Math.atan2(tg.y - this.playerY, tg.x - this.playerX) : Math.atan2(this.lastMoveY, this.lastMoveX);
      this.vfx.spawnEffect('muzzle_starburst', this.playerX, this.playerY, 105, 0xffd757, 0.3, { angle: baseAng });
      const dmg = Math.round((34 + stats.rangedDamage * 2.4) * totalDmgMult);
      for (let i = 0; i < 9; i++) {
        const spread = ((i - 4) / 4) * 0.42;
        this.spawnPlayerProjectile({
          sourceKey: 'skill',
          x: this.playerX,
          y: this.playerY,
          angle: baseAng + spread,
          speed: 780,
          radius: 6,
          damage: dmg,
          crit: Math.random() * 100 < stats.critChance + 25,
          knockback: 95,
          pierce: 3,
          life: 0.85,
          color: 0xffe488
        });
      }
      this.spawnFloatingText(this.playerX, this.playerY - 36, `🎯 ${locHero(hero).skillName}!`, '#ffba49', 17, true);
    } else if (hero.specialTrait === 'mirage_clone') {
      this.playerDashTimer = 0.22;
      this.playerInvuln = Math.max(this.playerInvuln, 0.45);
      this.playerDashVx = this.lastMoveX * 810;
      this.playerDashVy = this.lastMoveY * 810;
      this.dodgeCooldownLeft = 0;
      const cloneDmg = Math.round((30 + stats.meleeDamage * 2.3 + stats.magicDamage * 1.4) * totalDmgMult);
      const perpX = -this.lastMoveY * 54;
      const perpY = this.lastMoveX * 54;
      this.spawnAlly('mirage', this.playerX + perpX, this.playerY + perpY, cloneDmg, 8.5, 'skill');
      this.spawnAlly('mirage', this.playerX - perpX, this.playerY - perpY, cloneDmg, 8.5, 'skill');
      this.vfx.spawnEffect('mirror_shatter', this.playerX, this.playerY, 150, 0x54f0ff, 0.44);
      this.spawnFloatingText(this.playerX, this.playerY - 36, `👥 ${locHero(hero).skillName}!`, '#54f0ff', 17, true);
    } else if (hero.specialTrait === 'shaman_totem') {
      const healAmt = Math.max(5, Math.round(stats.maxHp * 0.07));
      this.healPlayer(healAmt, true);
      const totemDmg = Math.round((36 + stats.magicDamage * 2.5) * totalDmgMult);
      const tx1 = Phaser.Math.Clamp(this.playerX - 68, 80, this.mapDef.arenaWidth - 80);
      const tx2 = Phaser.Math.Clamp(this.playerX + 68, 80, this.mapDef.arenaWidth - 80);
      this.spawnAlly('totem', tx1, this.playerY + 12, totemDmg, 14, 'skill');
      this.spawnAlly('totem', tx2, this.playerY + 12, totemDmg, 14, 'skill');
      this.vfx.spawnTether(tx1, this.playerY + 4, tx2, this.playerY + 4, 0x6effc8, { width: 5, jagged: true, duration: 0.45 });
      const pulseR = 185 * (1 + stats.rangePct / 100);
      this.vfx.spawnEffect('electro_surge', this.playerX, this.playerY, pulseR, 0x6effc8, 0.42, { secondaryColor: 0xffe46b });
      const chainNodes: Array<[number, number]> = [[this.playerX, this.playerY]];
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= pulseR + e.def.radius) {
          if (chainNodes.length < 6) chainNodes.push([e.x, e.y]);
          this.damageEnemy(e, totemDmg, false, 120, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'lightning');
          if (e.alive && e.sprite.active) {
            e.slowTimer = Math.max(e.slowTimer, 2.2);
            e.slowFactor = Math.min(e.slowFactor || 1, 0.58);
            e.sprite.setTint(0x7af5d8);
          }
        }
      }
      if (chainNodes.length >= 2) this.vfx.spawnBranchedLightning(chainNodes, 0x6effc8, 0.3, 0xfff8cc);
      this.spawnFloatingText(this.playerX, this.playerY - 36, `⚡ ${locHero(hero).skillName}!`, '#6effc8', 17, true);
    } else if (hero.specialTrait === 'handless_chi') {
      // Erase enemy projectiles within 240px!
      for (const p of [...this.projectiles]) {
        if (!p.fromPlayer && Phaser.Math.Distance.Between(this.playerX, this.playerY, p.x, p.y) <= 240) {
          this.vfx.spawnBurstParticles(p.x, p.y, 'cross', 0xffdf6b, 3, { speedMin: 30, speedMax: 80, duration: 0.25 });
          this.removeProjectile(p);
        }
      }
      const baseDmg = Math.round(
        (52 + stats.maxHp * 0.36 + stats.armor * 4.5 + stats.moveSpeed * 0.22 + stats.meleeDamage * 2.4 + stats.magicDamage * 2.0) *
          totalDmgMult
      );
      [
        { delay: 0, r: 145, mult: 1.0 },
        { delay: 130, r: 225, mult: 1.2 },
        { delay: 260, r: 300, mult: 1.4 }
      ].forEach((rg) => {
        this.time.delayedCall(rg.delay, () => {
          if (!this.active || this.endingWave) return;
          const rad = rg.r * (1 + stats.rangePct / 100);
          const dmg = Math.round(baseDmg * rg.mult);
          sound.explosion();
          this.vfx.spawnEffect('lotus_chi', this.playerX, this.playerY, rad, 0xffd966, 0.44);
          this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
              this.damageEnemy(e, dmg, true, 290, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
              if (e.alive) e.stunTimer = Math.max(e.stunTimer, e.def.role === 'boss' ? 0.35 : 1.2);
            }
          }
        });
      });
      this.spawnFloatingText(this.playerX, this.playerY - 36, `🧘 ${locHero(hero).skillName}!`, '#ffd966', 17, true);
    } else if (hero.specialTrait === 'pacifist_song') {
      const rad = Math.round(290 * (1 + stats.rangePct / 100));
      for (const p of [...this.projectiles]) {
        if (!p.fromPlayer && Phaser.Math.Distance.Between(this.playerX, this.playerY, p.x, p.y) <= rad) {
          this.vfx.spawnBurstParticles(p.x, p.y, 'feather', 0xffffff, 2, { speedMin: 30, speedMax: 70, duration: 0.3 });
          this.removeProjectile(p);
        }
      }
      const healAmt = Math.round(stats.maxHp * 0.14);
      this.healPlayer(healAmt, true);
      state.shield = Math.max(state.shield, Math.round(stats.maxHp * 0.15));
      this.vfx.spawnEffect('peace_symphony', this.playerX, this.playerY, rad, 0x7dffcb, 0.58);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
          const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
          const isBossy = e.def.role === 'boss' || e.def.role === 'miniboss' || e.def.role === 'elite';
          if (isBossy) {
            const sonicDmg = Math.round((68 + stats.magicDamage * 3.0 + stats.armor * 4.5));
            this.damageEnemy(e, sonicDmg, false, 180, ang, false, 'skill');
          } else {
            e.vx += Math.cos(ang) * 440;
            e.vy += Math.sin(ang) * 440;
          }
          if (e.alive && e.sprite.active) {
            e.slowTimer = Math.max(e.slowTimer, 3.5);
            e.slowFactor = Math.min(e.slowFactor || 1, e.def.role === 'boss' ? 0.6 : 0.35);
            e.sprite.setTint(0x9effdb);
          }
        }
      }
      this.spawnFloatingText(this.playerX, this.playerY - 36, `🕊️ ${locHero(hero).skillName}!`, '#7dffcb', 17, true);
    } else if (hero.specialTrait === 'slime_split') {
      this.playerDashTimer = 0.24;
      this.playerInvuln = Math.max(this.playerInvuln, 0.5);
      this.playerDashVx = this.lastMoveX * 720;
      this.playerDashVy = this.lastMoveY * 720;
      const slamDmg = Math.round((46 + stats.maxHp * 0.35 + stats.magicDamage * 2.2 + stats.meleeDamage * 2.0) * totalDmgMult);
      const miniDmg = Math.round((24 + stats.maxHp * 0.16 + stats.magicDamage * 1.4) * totalDmgMult);
      [120, 260].forEach((delay, idx) => {
        this.time.delayedCall(delay, () => {
          if (!this.active || this.endingWave) return;
          const rad = (idx === 0 ? 140 : 185) * (1 + stats.rangePct / 100);
          sound.explosion();
          this.vfx.spawnEffect('slime_splash', this.playerX, this.playerY, rad, 0x54ff88, 0.44);
          this.damageInteractablesInRadius(this.playerX, this.playerY, rad, slamDmg);
          this.zones.push({
            alive: true,
            kind: 'player_acid',
            x: this.playerX,
            y: this.playerY,
            radius: rad * 0.72,
            warnLeft: 0,
            warnTotal: 0.1,
            activeLeft: 3.8,
            tickAccum: 0,
            damage: Math.round(slamDmg * 0.35),
            sourceKey: 'skill',
            triggered: true
          });
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
              this.damageEnemy(e, slamDmg, false, 190, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'poison');
              if (e.alive) {
                e.slowTimer = Math.max(e.slowTimer, 2.5);
                e.slowFactor = Math.min(e.slowFactor || 1, 0.45);
              }
            }
          }
          if (idx === 1) {
            for (let k = 0; k < 3; k++) {
              const a = (k / 3) * Math.PI * 2;
              this.spawnAlly('mini_slime', this.playerX + Math.cos(a) * 44, this.playerY + Math.sin(a) * 44, miniDmg, 11, 'skill');
            }
          }
        });
      });
      this.spawnFloatingText(this.playerX, this.playerY - 36, `🟢 ${locHero(hero).skillName}!`, '#54ff88', 17, true);
    } else if (hero.specialTrait === 'cyber_overclock') {
      const startX = this.playerX;
      const startY = this.playerY;
      this.playerDashTimer = 0.2;
      this.playerInvuln = Math.max(this.playerInvuln, 0.48);
      this.playerDashVx = this.lastMoveX * 920;
      this.playerDashVy = this.lastMoveY * 920;
      const slashDmg = Math.round((66 + stats.meleeDamage * 2.6 + stats.rangedDamage * 2.2) * totalDmgMult * (stats.critDamage / 100));
      const droneDmg = Math.round((24 + stats.rangedDamage * 1.6 + stats.magicDamage * 1.4) * totalDmgMult);
      this.spawnAlly('cyber_drone', this.playerX, this.playerY, droneDmg, 12, 'skill');
      this.vfx.spawnEffect('cyber_glitch', startX, startY, 110, 0x3df5ff, 0.38);
      this.time.delayedCall(190, () => {
        if (!this.active || this.endingWave) return;
        const ang = Math.atan2(this.playerY - startY, this.playerX - startX);
        const len = Math.max(140, Phaser.Math.Distance.Between(startX, startY, this.playerX, this.playerY));
        this.spawnLineSlash(startX, startY, ang, len, 0x3df5ff, 22);
        this.spawnLineSlash(startX, startY, ang, len, 0xff4dff, 8);
        this.vfx.spawnEffect('cyber_glitch', this.playerX, this.playerY, 145, 0x3df5ff, 0.44);
        const empNodes: Array<[number, number]> = [[this.playerX, this.playerY]];
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (this.pointToSegmentDistance(e.x, e.y, startX, startY, this.playerX, this.playerY) <= 72 + e.def.radius) {
            if (empNodes.length < 6) empNodes.push([e.x, e.y]);
            this.damageEnemy(e, slashDmg, true, 160, ang, false, 'skill', 'lightning');
            if (e.alive) e.stunTimer = Math.max(e.stunTimer, e.def.role === 'boss' ? 0.35 : 1.8);
          }
        }
        if (empNodes.length >= 2) this.vfx.spawnBranchedLightning(empNodes, 0x3df5ff, 0.28, 0xffb3ff);
      });
      this.spawnFloatingText(this.playerX, this.playerY - 36, `⚡ ${locHero(hero).skillName}!`, '#3df5ff', 17, true);
    } else if (hero.specialTrait === 'reaper_execute') {
      const rad = Math.round(245 * (1 + stats.rangePct / 100));
      const dmg = Math.round((68 + stats.meleeDamage * 2.9 + stats.magicDamage * 2.0) * totalDmgMult);
      this.vfx.spawnEffect('reaper_scythe', this.playerX, this.playerY, rad, 0xc86bff, 0.48);
      this.shakeCamera(160, 0.009);
      this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        const dist = Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y);
        if (dist <= rad + e.def.radius) {
          if (e.def.role !== 'boss') {
            const pullA = Math.atan2(this.playerY - e.y, this.playerX - e.x);
            e.x += Math.cos(pullA) * Math.min(dist * 0.45, 78);
            e.y += Math.sin(pullA) * Math.min(dist * 0.45, 78);
          }
          this.damageEnemy(e, dmg, true, 50, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
        }
      }
      this.spawnFloatingText(this.playerX, this.playerY - 36, `☠️ ${locHero(hero).skillName}!`, '#d075ff', 17, true);
    } else if (hero.specialTrait === 'golem_singularity') {
      const rad = Math.round(320 * (1 + stats.rangePct / 100));
      const dmg = Math.round((58 + stats.armor * 4.2 + stats.magicDamage * 2.6 + stats.maxHp * 0.24) * totalDmgMult);
      // Magnetize EVERY pickup on the entire arena!
      for (const pk of this.pickups) {
        if (pk.alive) pk.magnetized = true;
      }
      this.vfx.spawnEffect('gravity_astrolabe', this.playerX, this.playerY, rad, 0x66b8ff, 0.56);
      this.shakeCamera(170, 0.009);
      this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        const dist = Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y);
        if (dist <= rad + e.def.radius) {
          if (e.def.role !== 'boss') {
            const pullA = Math.atan2(this.playerY - e.y, this.playerX - e.x);
            e.x += Math.cos(pullA) * Math.min(dist * 0.55, 110);
            e.y += Math.sin(pullA) * Math.min(dist * 0.55, 110);
          }
          this.damageEnemy(e, dmg, true, 120, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
        }
      }
      this.spawnFloatingText(this.playerX, this.playerY - 36, `💠 ${locHero(hero).skillName}!`, '#66b8ff', 17, true);
    }
  }

  private tryCastUltimate(): void {
    if (!this.runState || !this.effStats) return;
    const state = this.runState;
    const stats = this.effStats;
    const hero = getHeroById(state.heroId);
    const rage = this.getBerserkerRageBonuses();

    if (this.ultCooldownLeft > 0) return;
    if (state.mp < hero.ultManaCost) {
      sound.noMana();
      this.spawnFloatingText(this.playerX, this.playerY - 36, t(`法力不足 (${hero.ultManaCost} MP)`, `Low MP (${hero.ultManaCost})`), '#6bc4ff', 14, true);
      return;
    }

    state.mp -= hero.ultManaCost;
    if (hero.ultHpCostPct && state.hp > 1) {
      const hpCost = Math.max(1, Math.round(state.hp * hero.ultHpCostPct));
      state.hp = Math.max(1, state.hp - hpCost);
      this.spawnFloatingText(this.playerX, this.playerY - 24, `-${hpCost} HP`, '#ff2b55', 14, true);
    }
    const minCdrMult = hero.maxCdrCap ? Math.max(0.3, 1 - hero.maxCdrCap / 100) : 0.55;
    const cdrMult = Math.max(minCdrMult, 1 - stats.cooldownReduction / 100);
    this.ultCooldownLeft = Number((hero.ultCooldown * cdrMult).toFixed(2));
    sound.ultimate();
    this.shakeCamera(220, 0.011);
    this.triggerManaSurgeRelic(hero.ultManaCost);
    if (hero.specialTrait === 'chrono_time') {
      for (const w of this.weapons) w.cooldown = 0;
      state.mp = Math.min(stats.maxMp, state.mp + Math.round(stats.maxMp * 0.08));
    }
    const totalDmgMult = 1 + (stats.damagePct + rage.dmgPct) / 100;

    if (hero.specialTrait === 'paladin_thorns') {
      this.paladinSwordsTimer = 4.8;
      this.paladinSwordSprites.forEach((s) => s.destroy());
      this.paladinSwordSprites = [];
      for (let i = 0; i < 6; i++) {
        const s = this.add.image(this.playerX, this.playerY, 'wpn_broadsword').setDepth(40).setScale(0.88).setTint(0xffe169);
        this.paladinSwordSprites.push(s);
      }
      this.vfx.spawnEffect('holy_judgment', this.playerX, this.playerY, 190, 0xffd54a, 0.54);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `⚔️ ${locHero(hero).ultName}!`, '#ffe066', 20, true);
    } else if (hero.specialTrait === 'mage_arcana') {
      const radius = 320 * (1 + stats.rangePct / 100);
      const dmg = Math.round((82 + stats.magicDamage * 4.2) * totalDmgMult);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🌌 ${locHero(hero).ultName}!`, '#78f0ff', 20, true);

      // Stage 1: Giant Frost Snowflake Crystal Shatter!
      this.vfx.spawnEffect('frost_shatter', this.playerX, this.playerY, radius, 0x70ecff, 0.56);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= radius) {
          this.damageEnemy(e, Math.round(dmg * 0.55), false, 80, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'frost');
          if (e.alive && e.sprite.active) {
            e.slowTimer = Math.max(e.slowTimer, 3.8);
            e.slowFactor = 0.36;
            e.sprite.setTint(0x7ae8ff);
          }
        }
      }
      // Stage 2: 12-Jump Branched Thunder Storm (auto-triggers Electro-Conduct on chilled foes!)
      this.time.delayedCall(160, () => {
        if (!this.active || this.endingWave) return;
        const first = this.findNearestEnemy(this.playerX, this.playerY, radius * 1.2);
        if (first) this.castChainLightning(this.playerX, this.playerY, first, Math.round(dmg * 0.75), true, 12, 0x70d4ff, 'skill');
      });
      // Stage 3: Blazing 12-Petal Solar Supernova!
      this.time.delayedCall(340, () => {
        if (!this.active || this.endingWave) return;
        sound.explosion();
        this.shakeCamera(180, 0.01);
        this.vfx.spawnEffect('solar_nova', this.playerX, this.playerY, radius * 0.92, 0xff6224, 0.54, { secondaryColor: 0xffe46b });
        this.damageInteractablesInRadius(this.playerX, this.playerY, radius * 0.9, dmg);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= radius * 0.9) {
            this.damageEnemy(e, dmg, true, 230, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'fire');
          }
        }
      });
    } else if (hero.specialTrait === 'ranger_haste') {
      this.rangerVolleyTimer = 2.8;
      this.rangerVolleyAccum = 0;
      this.vfx.spawnEffect('wind_cyclone', this.playerX, this.playerY, 175, 0x4be892, 0.5);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🏹 ${locHero(hero).ultName}!`, '#6bffab', 20, true);
    } else if (hero.specialTrait === 'assassin_crit') {
      this.bloodMoonTimer = 5.0;
      this.bloodMoonPulseAccum = 0;
      this.vfx.spawnEffect('shadow_cross', this.playerX, this.playerY, 230, 0xff2e63, 0.52);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🌑 ${locHero(hero).ultName}!`, '#ff4778', 20, true);
    } else if (hero.specialTrait === 'necro_summon') {
      const skelDmg = Math.round((56 + stats.magicDamage * 3.1) * totalDmgMult);
      this.vfx.spawnEffect('necro_eruption', this.playerX, this.playerY, 200, 0x5effa1, 0.56);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const sx = this.playerX + Math.cos(a) * 62;
        const sy = this.playerY + Math.sin(a) * 62;
        this.vfx.spawnTether(this.playerX, this.playerY, sx, sy, 0x5effa1, { width: 3.5, jagged: true, duration: 0.4 });
        this.spawnAlly('skeleton', sx, sy, skelDmg, 11, 'skill');
      }
      this.spawnFloatingText(this.playerX, this.playerY - 42, `💀 ${locHero(hero).ultName}!`, '#7df5a8', 20, true);
    } else if (hero.specialTrait === 'berserker_rage') {
      this.undyingTimer = 5.0;
      this.vfx.spawnEffect('volcanic_eruption', this.playerX, this.playerY, 215, 0xff2b2b, 0.54, { secondaryColor: 0xffa838 });
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🔥 ${locHero(hero).ultName}!`, '#ff5c42', 20, true);
    } else if (hero.specialTrait === 'artificer_turret') {
      this.turretOverdriveTimer = 5.2;
      const dmg = Math.round((28 + stats.rangedDamage * 2.2) * totalDmgMult);
      this.spawnAlly('turret', this.playerX - 58, this.playerY, dmg, 15, 'skill');
      this.spawnAlly('turret', this.playerX + 58, this.playerY, dmg, 15, 'skill');
      this.vfx.spawnEffect('gear_matrix', this.playerX, this.playerY, 195, 0x5ce8ff, 0.56);
      for (const al of this.allies) {
        if (al.alive && al.kind === 'turret') {
          this.vfx.spawnTether(this.playerX, this.playerY, al.x, al.y, 0xffdf59, { width: 4.5, jagged: true, duration: 0.5 });
        }
      }
      this.spawnFloatingText(this.playerX, this.playerY - 42, `⚡ ${locHero(hero).ultName}!`, '#6befff', 20, true);
    } else if (hero.specialTrait === 'seraph_shield') {
      state.shield = Math.round(stats.maxHp * 0.45);
      const dmg = Math.round((78 + stats.magicDamage * 3.4 + stats.meleeDamage * 2) * totalDmgMult);
      this.vfx.spawnEffect('angel_wings', this.playerX, this.playerY, 260, 0xffe570, 0.65);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `👼 ${locHero(hero).ultName}!`, '#ffe570', 20, true);
      const targets = [...this.enemies].filter((e) => e.alive).slice(0, 12);
      targets.forEach((tg, idx) => {
        this.time.delayedCall(idx * 65, () => {
          if (!this.active || this.endingWave || !tg.alive) return;
          this.vfx.spawnSkyBeam(tg.x, tg.y, 96, 0xffe570, { width: 22, height: 340, duration: 0.36 });
          this.vfx.spawnEffect('holy_judgment', tg.x, tg.y, 96, 0xffe570, 0.34, { particleScale: 0.45 });
          sound.explosion();
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(tg.x, tg.y, e.x, e.y) <= 92 + e.def.radius) {
              this.damageEnemy(e, dmg, true, 160, Math.atan2(e.y - tg.y, e.x - tg.x), false, 'skill');
            }
          }
        });
      });
    } else if (hero.specialTrait === 'gambler_gold') {
      this.midasTouchTimer = 4.5;
      this.vfx.spawnEffect('coin_fountain', this.playerX, this.playerY, 240, 0xffd74a, 0.56);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `👑 ${locHero(hero).ultName}!`, '#ffd74a', 20, true);
    } else if (hero.specialTrait === 'chrono_time') {
      this.chronoRiftTimer = 4.2;
      // Erase all enemy projectiles on screen with sparkling cyan shards!
      for (const p of [...this.projectiles]) {
        if (!p.fromPlayer) {
          this.vfx.spawnBurstParticles(p.x, p.y, 'shard', 0x63f2ff, 2, { speedMin: 35, speedMax: 90, duration: 0.25 });
          this.removeProjectile(p);
        }
      }
      for (const e of this.enemies) {
        if (!e.alive || !e.sprite.active) continue;
        e.slowTimer = Math.max(e.slowTimer, 4.2);
        e.slowFactor = Math.min(e.slowFactor || 1, e.def.role === 'boss' ? 0.52 : 0.24);
        e.sprite.setTint(0x63f2ff);
      }
      this.vfx.spawnEffect('clockwork_dial', this.playerX, this.playerY, 440, 0x4ee6ff, 0.78);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `⏳ ${locHero(hero).ultName}!`, '#63f2ff', 20, true);
    } else if (hero.specialTrait === 'blood_pact') {
      this.scarletFeastTimer = 4.5;
      this.scarletFeastPulseAccum = 0;
      this.vfx.spawnEffect('blood_vortex', this.playerX, this.playerY, 245, 0xff2b55, 0.56);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🩸 ${locHero(hero).ultName}!`, '#ff4778', 20, true);
    } else if (hero.specialTrait === 'colossus_titan') {
      this.colossusAvatarTimer = 4.8;
      this.playerSlowTimer = 0;
      this.vfx.spawnEffect('tectonic_fissure', this.playerX, this.playerY, 260, 0xff9642, 0.58, { secondaryColor: 0xffe478 });
      this.spawnFloatingText(this.playerX, this.playerY - 42, `⚔️ ${locHero(hero).ultName}!`, '#ffb347', 20, true);
    } else if (hero.specialTrait === 'bull_explosive') {
      this.moltenFurnaceTimer = 4.5;
      this.moltenFurnaceAccum = 0;
      this.triggerBullExplosion(1.4);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🌋 ${locHero(hero).ultName}!`, '#ff6e30', 20, true);
    } else if (hero.specialTrait === 'arcanist_spellonly') {
      this.starfallUltTimer = 4.5;
      this.starfallUltAccum = 0;
      this.skillCooldownLeft = Math.min(this.skillCooldownLeft, 0.2);
      this.vfx.spawnEffect('arcane_rune', this.playerX, this.playerY, 265, 0xb878ff, 0.62, { secondaryColor: 0xffe478 });
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🌌 ${locHero(hero).ultName}!`, '#c78cff', 20, true);
    } else if (hero.specialTrait === 'plague_contagion') {
      const basePoisDps = Math.round((26 + stats.magicDamage * 2.6) * totalDmgMult);
      this.vfx.spawnEffect('plague_burst', this.playerX, this.playerY, 420, 0x54f07a, 0.64);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `☠️ ${locHero(hero).ultName}!`, '#54f07a', 20, true);
      sound.explosion();
      let burstVfx = 0;
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        e.poisonTimer = Math.max(e.poisonTimer, 5.5);
        e.poisonDps = Math.max(e.poisonDps, basePoisDps);
        const burst = Math.round(e.poisonDps * Math.min(5, e.poisonTimer) * 0.65);
        if (burstVfx < 10) {
          this.vfx.spawnEffect('plague_burst', e.x, e.y, 78, 0x54f07a, 0.34, { particleScale: 0.45 });
          burstVfx += 1;
        }
        this.damageEnemy(e, Math.max(45, burst), false, 80, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'poison');
      }
    } else if (hero.specialTrait === 'gunslinger_stand') {
      this.highNoonTimer = 4.2;
      this.highNoonAccum = 0;
      this.vfx.spawnEffect('sniper_lock', this.playerX, this.playerY, 170, 0xffba49, 0.48);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🎯 ${locHero(hero).ultName}!`, '#ffba49', 20, true);
    } else if (hero.specialTrait === 'mirage_clone') {
      const cloneDmg = Math.round((38 + stats.meleeDamage * 2.7 + stats.magicDamage * 1.6) * totalDmgMult);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        this.spawnAlly('mirage', this.playerX + Math.cos(a) * 82, this.playerY + Math.sin(a) * 82, cloneDmg, 9.5, 'skill');
      }
      const waveDmg = Math.round((64 + stats.meleeDamage * 3.2) * totalDmgMult);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        this.spawnPlayerProjectile({
          sourceKey: 'skill',
          x: this.playerX,
          y: this.playerY,
          angle: a,
          speed: 780,
          radius: 9,
          damage: waveDmg,
          crit: true,
          knockback: 150,
          pierce: 4,
          life: 0.78,
          color: i % 2 === 0 ? 0x54f0ff : 0xffdf6b
        });
      }
      this.vfx.spawnEffect('mirror_shatter', this.playerX, this.playerY, 260, 0x54f0ff, 0.56);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `👥 ${locHero(hero).ultName}!`, '#54f0ff', 20, true);
    } else if (hero.specialTrait === 'shaman_totem') {
      const healAmt = Math.round(stats.maxHp * 0.14);
      this.healPlayer(healAmt, true);
      state.shield = Math.max(state.shield, Math.round(stats.maxHp * 0.22));
      const totemDmg = Math.round((46 + stats.magicDamage * 3.0) * totalDmgMult);
      this.spawnAlly('totem', this.playerX - 75, this.playerY - 35, totemDmg, 15, 'skill');
      this.spawnAlly('totem', this.playerX + 75, this.playerY + 35, totemDmg, 15, 'skill');
      for (const a of this.allies) {
        if (a.alive && a.kind === 'totem') {
          a.fireCd = 0;
          a.lifeLeft = Math.max(a.lifeLeft, 12);
          this.vfx.spawnTether(this.playerX, this.playerY, a.x, a.y, 0x6effc8, { width: 4.5, jagged: true, duration: 0.5 });
        }
      }
      const strikeDmg = Math.round((82 + stats.magicDamage * 3.6) * totalDmgMult);
      const targets = [...this.enemies].filter((e) => e.alive).slice(0, 10);
      targets.forEach((tg, idx) => {
        this.time.delayedCall(idx * 70, () => {
          if (!this.active || this.endingWave || !tg.alive) return;
          this.vfx.spawnBranchedLightning([[tg.x + (Math.random() - 0.5) * 45, tg.y - 290], [tg.x, tg.y]], 0x6effc8, 0.34, 0xfff4a8);
          this.vfx.spawnEffect('electro_surge', tg.x, tg.y, 102, 0x6effc8, 0.34, { secondaryColor: 0xffe46b, particleScale: 0.65 });
          sound.explosion();
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(tg.x, tg.y, e.x, e.y) <= 96 + e.def.radius) {
              this.damageEnemy(e, strikeDmg, true, 150, Math.atan2(e.y - tg.y, e.x - tg.x), false, 'skill', 'lightning');
            }
          }
        });
      });
      const pulseR = 195 * (1 + stats.rangePct / 100);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= pulseR + e.def.radius) {
          this.damageEnemy(e, totemDmg, false, 130, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'lightning');
          if (e.alive && e.sprite.active) {
            e.slowTimer = Math.max(e.slowTimer, 2.4);
            e.slowFactor = Math.min(e.slowFactor || 1, 0.55);
            e.sprite.setTint(0x7af5d8);
          }
        }
      }
      this.vfx.spawnEffect('electro_surge', this.playerX, this.playerY, 260, 0x6effc8, 0.52, { secondaryColor: 0xffe46b });
      this.spawnFloatingText(this.playerX, this.playerY - 42, `⚡ ${locHero(hero).ultName}!`, '#6effc8', 20, true);
    } else if (hero.specialTrait === 'handless_chi') {
      this.handlessLotusTimer = 4.8;
      this.handlessLotusAccum = 0;
      this.vfx.spawnEffect('lotus_chi', this.playerX, this.playerY, 265, 0xffd966, 0.58);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🧘 ${locHero(hero).ultName}!`, '#ffd966', 20, true);
    } else if (hero.specialTrait === 'pacifist_song') {
      this.pacifistUltTimer = 5.0;
      this.pacifistUltAccum = 0;
      this.playerSlowTimer = 0;
      state.shield = Math.max(state.shield, Math.round(stats.maxHp * 0.25));
      this.vfx.spawnEffect('peace_symphony', this.playerX, this.playerY, 310, 0x7dffcb, 0.65);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🕊️ ${locHero(hero).ultName}!`, '#7dffcb', 20, true);
    } else if (hero.specialTrait === 'slime_split') {
      const healAmt = Math.round(stats.maxHp * 0.25);
      this.healPlayer(healAmt, true);
      const waveRad = Math.round(300 * (1 + stats.rangePct / 100));
      const waveDmg = Math.round((68 + stats.maxHp * 0.42 + stats.magicDamage * 2.6) * totalDmgMult);
      const miniDmg = Math.round((30 + stats.maxHp * 0.2 + stats.magicDamage * 1.6) * totalDmgMult);
      this.vfx.spawnEffect('slime_splash', this.playerX, this.playerY, waveRad, 0x54ff88, 0.58);
      this.damageInteractablesInRadius(this.playerX, this.playerY, waveRad, waveDmg);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= waveRad + e.def.radius) {
          this.damageEnemy(e, waveDmg, false, 210, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill', 'poison');
          if (e.alive) {
            e.poisonTimer = Math.max(e.poisonTimer, 4.0);
            e.poisonDps = Math.max(e.poisonDps, Math.round(waveDmg * 0.35));
          }
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.spawnAlly('mini_slime', this.playerX + Math.cos(a) * 62, this.playerY + Math.sin(a) * 62, miniDmg, 13, 'skill');
      }
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🟢 ${locHero(hero).ultName}!`, '#54ff88', 20, true);
    } else if (hero.specialTrait === 'cyber_overclock') {
      this.cyberOverclockTimer = 5.0;
      this.cyberOverclockAccum = 0;
      const droneDmg = Math.round((28 + stats.rangedDamage * 1.9 + stats.magicDamage * 1.6) * totalDmgMult);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        this.spawnAlly('cyber_drone', this.playerX + Math.cos(a) * 66, this.playerY + Math.sin(a) * 66, droneDmg, 11, 'skill');
      }
      this.vfx.spawnEffect('cyber_glitch', this.playerX, this.playerY, 265, 0x3df5ff, 0.56);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `🤖 ${locHero(hero).ultName}!`, '#3df5ff', 20, true);
    } else if (hero.specialTrait === 'reaper_execute') {
      this.reaperDomainTimer = 4.5;
      this.healPlayer(Math.round(stats.maxHp * 0.1), true);
      const dmg = Math.round((78 + stats.meleeDamage * 3.2 + stats.magicDamage * 2.4) * totalDmgMult);
      this.vfx.spawnEffect('reaper_scythe', this.playerX, this.playerY, 400, 0xc86bff, 0.62);
      let execVfx = 0;
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (e.def.role !== 'boss' && e.def.role !== 'miniboss' && e.hp / e.maxHp <= 0.36) {
          if (execVfx < 10) {
            this.vfx.spawnEffect('reaper_execute', e.x, e.y, 72, 0xd075ff, 0.36, { particleScale: 0.6 });
            execVfx += 1;
          }
          this.damageEnemy(e, e.hp + 10, true, 0, 0, false, 'skill');
        } else if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= 360 + e.def.radius) {
          this.damageEnemy(e, dmg, true, 120, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
        }
      }
      this.spawnFloatingText(this.playerX, this.playerY - 42, `☠️ ${locHero(hero).ultName}!`, '#d075ff', 20, true);
    } else if (hero.specialTrait === 'golem_singularity') {
      this.golemOverdriveTimer = 5.0;
      this.golemOverdriveAccum = 0;
      this.vfx.spawnEffect('gravity_astrolabe', this.playerX, this.playerY, 275, 0x66b8ff, 0.6);
      this.spawnFloatingText(this.playerX, this.playerY - 42, `💠 ${locHero(hero).ultName}!`, '#66b8ff', 20, true);
    }
  }

  private triggerManaSurgeRelic(spentMp: number): void {
    if (!this.runState || !this.effStats) return;
    const stacks = hasRelicSpecial(this.runState, 'mana_surge');
    if (stacks <= 0) return;
    const refund = Math.round(spentMp * 0.18 * stacks);
    this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + refund);
    const dmg = Math.round((30 + this.effStats.magicDamage * 2) * stacks * (1 + this.effStats.damagePct / 100));
    this.vfx.spawnEffect('arcane_rune', this.playerX, this.playerY, 160, 0x5ed0ff, 0.36, { particleScale: 0.7 });
    for (const e of [...this.enemies]) {
      if (!e.alive) continue;
      if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= 160 + e.def.radius) {
        this.damageEnemy(e, dmg, false, 140, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'relic');
      }
    }
  }

  private updateActiveUltimates(dt: number): void {
    const stats = this.effStats!;
    const nowSec = this.time.now / 1000;

    if (this.paladinSwordsTimer > 0) {
      this.paladinSwordsTimer -= dt;
      const orbitR = 118 * (1 + stats.rangePct / 100);
      const swordDmg = Math.round((34 + stats.meleeDamage * 2.1 + stats.armor * 2) * (1 + stats.damagePct / 100));

      this.playerAuraGfx.lineStyle(2.5, 0xffd54a, 0.45);
      this.playerAuraGfx.strokeEllipse(this.playerX, this.playerY + 18, orbitR * 2, orbitR * 1.24);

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
        if (Math.random() < 0.22) {
          this.vfx.spawnParticle({
            shape: 'cross',
            x: sx,
            y: sy,
            vx: -Math.sin(a) * 45,
            vy: Math.cos(a) * 45,
            size: 4.5,
            color: 0xffe478,
            rot: a,
            rotSpeed: 4,
            drag: 0.9,
            gravity: 0,
            additive: true,
            duration: 0.22
          });
        }

        for (const e of [...this.enemies]) {
          if (!e.alive || this.paladinSwordHitMap.has(e.id)) continue;
          if (Phaser.Math.Distance.Between(sx, sy, e.x, e.y) <= 28 + e.def.radius) {
            this.paladinSwordHitMap.set(e.id, 0.3);
            this.vfx.spawnBurstParticles(e.x, e.y, 'cross', 0xffe478, 3, { speedMin: 60, speedMax: 140, duration: 0.22 });
            this.damageEnemy(e, swordDmg, Math.random() < 0.35, 185, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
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
          sourceKey: 'skill',
          x: this.playerX + (Math.random() - 0.5) * 20,
          y: this.playerY + (Math.random() - 0.5) * 20,
          angle,
          speed: 700,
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
      this.playerAuraGfx.fillEllipse(this.playerX, this.playerY + 20, radius * 2, radius * 1.24);
      this.playerAuraGfx.lineStyle(3, 0xff4575, 0.75);
      this.playerAuraGfx.strokeEllipse(this.playerX, this.playerY + 20, radius * 2, radius * 1.24);

      this.bloodMoonPulseAccum -= dt;
      if (this.bloodMoonPulseAccum <= 0) {
        this.bloodMoonPulseAccum = 0.68;
        const pulseDmg = Math.round((24 + stats.meleeDamage * 1.7) * (1 + stats.damagePct / 100));
        this.vfx.spawnEffect('shadow_cross', this.playerX, this.playerY, radius, 0xff3b6b, 0.34, { particleScale: 0.65 });
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= radius + e.def.radius) {
            this.damageEnemy(e, pulseDmg, true, 65, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
          }
        }
      }
    }

    if (this.scarletFeastTimer > 0) {
      this.scarletFeastTimer -= dt;
      const radius = 240 * (1 + stats.rangePct / 100);
      this.playerAuraGfx.fillStyle(0xc81038, 0.14);
      this.playerAuraGfx.fillEllipse(this.playerX, this.playerY + 20, radius * 2, radius * 1.24);
      this.playerAuraGfx.lineStyle(3, 0xff3860, 0.8);
      this.playerAuraGfx.strokeEllipse(this.playerX, this.playerY + 20, radius * 2, radius * 1.24);

      this.scarletFeastPulseAccum -= dt;
      if (this.scarletFeastPulseAccum <= 0) {
        this.scarletFeastPulseAccum = 0.62;
        const pulseDmg = Math.round((34 + stats.magicDamage * 2.1 + stats.meleeDamage * 1.4) * (1 + stats.damagePct / 100));
        this.vfx.spawnEffect('blood_vortex', this.playerX, this.playerY, radius, 0xff3860, 0.36, { particleScale: 0.55 });
        let hits = 0;
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= radius + e.def.radius) {
            hits += 1;
            if (hits <= 8) {
              this.vfx.spawnTether(e.x, e.y, this.playerX, this.playerY, 0xff2b55, { width: 3.5, duration: 0.34 });
            }
            this.damageEnemy(e, pulseDmg, true, 45, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
          }
        }
        if (hits > 0) {
          this.healPlayer(Math.min(Math.round(stats.maxHp * 0.14), 3 + hits * 2), false);
        }
      }
    }

    if (this.moltenFurnaceTimer > 0) {
      this.moltenFurnaceTimer -= dt;
      this.moltenFurnaceAccum -= dt;
      if (this.moltenFurnaceAccum <= 0) {
        this.moltenFurnaceAccum = 0.88;
        this.triggerBullExplosion(1.15);
      }
    }

    if (this.starfallUltTimer > 0) {
      this.starfallUltTimer -= dt;
      this.starfallUltAccum -= dt;
      if (this.starfallUltAccum <= 0) {
        this.starfallUltAccum = 0.24;
        const alive = this.enemies.filter((e) => e.alive);
        const tg = alive.length > 0 ? alive[Math.floor(Math.random() * alive.length)] : null;
        const tx = tg ? tg.x : this.playerX + (Math.random() - 0.5) * 420;
        const ty = tg ? tg.y : this.playerY + (Math.random() - 0.5) * 320;
        const dmg = Math.round((68 + stats.magicDamage * 3.4) * (1 + stats.damagePct / 100));
        const rad = 105 * (1 + stats.rangePct / 100);
        sound.explosion();
        this.vfx.spawnSkyBeam(tx, ty, rad, 0xb878ff, { tiltX: 75, height: 320, width: 18, secondaryColor: 0xffe478, duration: 0.34 });
        this.vfx.spawnEffect('arcane_rune', tx, ty, rad, 0xb878ff, 0.34, { particleScale: 0.55 });
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(tx, ty, e.x, e.y) <= rad + e.def.radius) {
            this.damageEnemy(e, dmg, true, 120, Math.atan2(e.y - ty, e.x - tx), false, 'skill');
          }
        }
      }
    }

    if (this.highNoonTimer > 0) {
      this.highNoonTimer -= dt;
      this.highNoonAccum -= dt;
      if (this.highNoonAccum <= 0) {
        this.highNoonAccum = 0.28;
        const target = this.enemies
          .filter((e) => e.alive)
          .sort((a, b) => b.hp - a.hp)[0];
        if (target) {
          const ang = Math.atan2(target.y - this.playerY, target.x - this.playerX);
          const dmg = Math.round((78 + stats.rangedDamage * 4.0) * (1 + stats.damagePct / 100) * (stats.critDamage / 100));
          sound.shoot();
          this.vfx.spawnEffect('sniper_lock', target.x, target.y, Math.max(36, target.def.radius * 1.4), 0xffd757, 0.3, { particleScale: 0.65 });
          this.vfx.spawnLine(this.playerX, this.playerY, target.x, target.y, 0xffd757, 6, 0.16);
          this.spawnPlayerProjectile({
            sourceKey: 'skill',
            x: this.playerX,
            y: this.playerY,
            angle: ang,
            speed: 1080,
            radius: 7,
            damage: dmg,
            crit: true,
            knockback: 180,
            pierce: 4,
            life: 0.9,
            color: 0xffd757
          });
        }
      }
    }

    if (this.handlessLotusTimer > 0) {
      this.handlessLotusTimer -= dt;
      this.handlessLotusAccum -= dt;
      if (this.handlessLotusAccum <= 0) {
        this.handlessLotusAccum = 0.48;
        this.healPlayer(Math.max(2, Math.round(stats.maxHp * 0.024)), false);
        const rad = Math.round(245 * (1 + stats.rangePct / 100));
        const dmg = Math.round(
          (48 + stats.maxHp * 0.36 + stats.armor * 4.2 + stats.moveSpeed * 0.2 + stats.meleeDamage * 2.2) *
            (1 + stats.damagePct / 100)
        );
        sound.swing();
        this.vfx.spawnEffect('lotus_chi', this.playerX, this.playerY, rad, 0xffd966, 0.36, { particleScale: 0.65 });
        this.damageInteractablesInRadius(this.playerX, this.playerY, rad, dmg);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
            this.damageEnemy(e, dmg, true, 210, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
          }
        }
      }
    }

    if (this.pacifistUltTimer > 0) {
      this.pacifistUltTimer -= dt;
      this.pacifistUltAccum -= dt;
      if (this.pacifistUltAccum <= 0) {
        this.pacifistUltAccum = 0.72;
        this.healPlayer(Math.max(2, Math.round(stats.maxHp * 0.03)), false);
        const rad = Math.round(280 * (1 + stats.rangePct / 100));
        this.vfx.spawnEffect('peace_symphony', this.playerX, this.playerY, rad, 0x7dffcb, 0.46, { particleScale: 0.7 });
        for (const p of [...this.projectiles]) {
          if (!p.fromPlayer && Phaser.Math.Distance.Between(this.playerX, this.playerY, p.x, p.y) <= rad) {
            this.vfx.spawnBurstParticles(p.x, p.y, 'note', 0x7dffcb, 1, { speedMin: 25, speedMax: 60, duration: 0.35 });
            this.removeProjectile(p);
          }
        }
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
            const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
            if (e.def.role === 'boss' || e.def.role === 'miniboss' || e.def.role === 'elite') {
              const sonicDmg = Math.round(74 + stats.magicDamage * 3.0 + stats.armor * 4.2);
              this.damageEnemy(e, sonicDmg, false, 150, ang, false, 'skill');
            } else {
              e.vx += Math.cos(ang) * 420;
              e.vy += Math.sin(ang) * 420;
              e.slowTimer = Math.max(e.slowTimer, 2.2);
              e.slowFactor = Math.min(e.slowFactor || 1, 0.4);
            }
          }
        }
      }
    }

    if (this.cyberOverclockTimer > 0) {
      this.cyberOverclockTimer -= dt;
      this.cyberOverclockAccum -= dt;
      if (this.cyberOverclockAccum <= 0) {
        this.cyberOverclockAccum = 0.48;
        const target = this.enemies
          .filter((e) => e.alive)
          .sort((a, b) => b.hp - a.hp)[0];
        if (target) {
          const beamDmg = Math.round((76 + stats.rangedDamage * 3.2 + stats.magicDamage * 2.4) * (1 + stats.damagePct / 100));
          sound.explosion();
          this.vfx.spawnSkyBeam(target.x, target.y, 102, 0x3df5ff, { width: 22, height: 340, secondaryColor: 0xff4dff, duration: 0.34 });
          this.vfx.spawnEffect('cyber_glitch', target.x, target.y, 102, 0x3df5ff, 0.32, { particleScale: 0.6 });
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(target.x, target.y, e.x, e.y) <= 96 + e.def.radius) {
              this.damageEnemy(e, beamDmg, true, 120, Math.atan2(e.y - target.y, e.x - target.x), false, 'skill', 'lightning');
            }
          }
        }
      }
      if (this.cyberOverclockTimer <= 0) {
        this.cyberOverheatTimer = 2.5;
        this.spawnFloatingText(this.playerX, this.playerY - 36, t('🔥 核心散热 2.5s', '🔥 Overheat 2.5s'), '#ff8a5c', 14, true);
      }
    }

    if (this.golemOverdriveTimer > 0) {
      this.golemOverdriveTimer -= dt;
      this.golemOverdriveAccum -= dt;
      if (this.golemOverdriveAccum <= 0) {
        this.golemOverdriveAccum = 0.95;
        const rad = Math.round(235 * (1 + stats.rangePct / 100));
        const dmg = Math.round((46 + stats.armor * 3.8 + stats.magicDamage * 2.0) * (1 + stats.damagePct / 100));
        this.vfx.spawnEffect('gravity_astrolabe', this.playerX, this.playerY, rad, 0x66b8ff, 0.42, { particleScale: 0.65 });
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
            this.damageEnemy(e, dmg, false, 150, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'skill');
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
          this.damageEnemy(e, c.damage, c.crit, 95, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, c.sourceKey);
        }
      }

      if (c.lifeLeft <= 0) {
        c.sprite.destroy();
        this.chakrams.splice(i, 1);
      }
    }
  }

  private spawnAfterimage(color: number): void {
    if (!this.playerSprite || !this.playerSprite.active) return;
    this.vfx.spawnCustomGhost(
      this.playerSprite.texture.key,
      this.playerX,
      this.playerY,
      this.playerSprite.scaleX,
      this.playerSprite.flipX,
      color,
      Math.max(18, this.yDepth(this.playerY) - 0.1),
      0.24
    );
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
    const rage = this.getBerserkerRageBonuses();
    const orbitRadius = 48;
    const hawkeyeActive =
      getHeroById(state.heroId).specialTrait === 'gunslinger_stand' && this.standStillTimer >= 0.45;
    const frenzyAspd =
      (this.bloodMoonTimer > 0 ? 50 : 0) +
      (this.shrineFrenzyTimer > 0 ? 40 : 0) +
      (this.windBoostTimer > 0 ? 22 : 0) +
      (this.undyingTimer > 0 ? 45 : 0) +
      (this.midasTouchTimer > 0 ? 45 : 0) +
      (this.chronoRiftTimer > 0 ? 65 : 0) +
      (this.cyberOverclockTimer > 0 ? 55 : 0) +
      (this.golemOverdriveTimer > 0 ? 80 : 0) +
      (this.feverTimer > 0 ? 18 : 0) +
      (hawkeyeActive ? 35 : 0) +
      rage.aspdPct;
    const atkSpeedMult = Math.max(0.35, 1 + (stats.attackSpeedPct + frenzyAspd) / 100);
    const baseRangeMult = Math.max(0.5, 1 + (stats.rangePct + (this.golemOverdriveTimer > 0 ? 35 : 0)) / 100);
    const nowSec = this.time.now / 1000;

    for (const w of this.weapons) {
      w.cooldown -= dt;
      if (w.recoil > 0) w.recoil = Math.max(0, w.recoil - dt * 5.2);

      const orbitAngle = w.baseAngle + nowSec * 0.48;
      const hoverBob = Math.sin(nowSec * 3.5 + w.baseAngle) * 3;
      const anchorX = this.playerX + Math.cos(orbitAngle) * orbitRadius;
      const anchorY = this.playerY + Math.sin(orbitAngle) * (orbitRadius * 0.84) + hoverBob;

      const enchRange =
        w.instance.enchant && w.instance.enchant.id === 'wide'
          ? 1 + ENCHANTS.wide.valuesByTier[w.instance.enchant.tier] / 100
          : 1;
      const t4AwakenRange = w.instance.tier === 4 ? 1.15 : 1;
      const effRange = w.def.range * baseRangeMult * enchRange * t4AwakenRange;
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
        targetEnemy =
          w.def.behavior === 'sniper'
            ? this.findPriorityBossOrNearest(anchorX, anchorY, effRange)
            : this.findNearestEnemy(anchorX, anchorY, effRange);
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

      if (w.instance.tier >= 3 || w.instance.enchant) {
        const tierCol = w.instance.enchant
          ? Phaser.Display.Color.HexStringToColor(ENCHANTS[w.instance.enchant.id].color).color
          : Phaser.Display.Color.HexStringToColor(TIER_META[w.instance.tier].color).color;
        this.fxGfx.fillStyle(tierCol, w.instance.tier === 4 ? 0.24 : 0.16);
        this.fxGfx.fillCircle(wx, wy, w.instance.tier === 4 ? 19 : 15);
        if (w.instance.tier === 4) {
          this.fxGfx.lineStyle(1.6, 0xffd757, 0.72);
          this.fxGfx.strokeCircle(wx, wy, 19 + Math.sin(nowSec * 7 + w.baseAngle) * 2);
        }
      }

      const shouldFire =
        w.cooldown <= 0 &&
        (state.aimMode === 'manual'
          ? this.enemies.length > 0 || this.interactables.length > 0 || this.input.activePointer.leftButtonDown()
          : targetEnemy !== null || targetInteractable !== null || w.def.behavior === 'storm_totem');

      if (shouldFire) {
        const baseCd = getWeaponTierCooldown(w.def, w.instance.tier, w.instance.enchant);
        const perfectSpdMult = this.perfectDodgeBuffTimer > 0 ? 1.2 : 1;
        w.cooldown = Math.max(0.11, baseCd / (atkSpeedMult * perfectSpdMult));
        w.recoil = 1;
        this.fireWeapon(w, anchorX, anchorY, aimAngle, targetEnemy, effRange);
        // Colossus Avatar Ult: every weapon swing launches a piercing golden shockwave!
        if (this.colossusAvatarTimer > 0) {
          const waveDmg = Math.round((32 + stats.meleeDamage * 2.1) * (1 + stats.damagePct / 100));
          this.spawnPlayerProjectile({
            sourceKey: 'skill',
            x: anchorX,
            y: anchorY,
            angle: aimAngle,
            speed: 640,
            radius: 11,
            damage: waveDmg,
            crit: Math.random() * 100 < stats.critChance,
            knockback: 180,
            pierce: 4,
            life: 0.58,
            color: 0xffb347
          });
        }
      }
    }
  }

  private rollWeaponDamage(w: ActiveWeaponVisual): { damage: number; crit: boolean } {
    const stats = this.effStats!;
    const rage = this.getBerserkerRageBonuses();
    const base = getWeaponTierDamage(w.def, w.instance.tier, w.instance.enchant);
    const catBonus =
      w.def.category === 'melee'
        ? stats.meleeDamage
        : w.def.category === 'ranged'
        ? stats.rangedDamage
        : stats.magicDamage;

    const comboBonus = this.combo >= 40 ? 15 : 0;
    const droughtDmgBonus = this.waveEvent === 'mana_drought' ? 25 : 0;
    const raw = (base + catBonus) * (1 + (stats.damagePct + comboBonus + rage.dmgPct + droughtDmgBonus) / 100);
    const bloodMoonCrit = this.bloodMoonTimer > 0 ? 38 : 0;
    const perfectCrit = this.perfectDodgeBuffTimer > 0 ? 25 : 0;
    const enchCrit =
      w.instance.enchant && w.instance.enchant.id === 'lethal'
        ? ENCHANTS.lethal.valuesByTier[w.instance.enchant.tier]
        : 0;
    const hero = getHeroById(this.runState!.heroId);
    const hawkeyeCrit = hero.specialTrait === 'gunslinger_stand' && this.standStillTimer >= 0.45 ? 25 : 0;
    const t4AwakenCrit = w.instance.tier === 4 ? 12 : 0;
    const critChance = Math.min(98, stats.critChance + w.def.critBonus + bloodMoonCrit + perfectCrit + enchCrit + hawkeyeCrit + t4AwakenCrit);
    const crit = hero.disableCrit ? false : Math.random() * 100 < critChance;
    const waveCritDmgBonus = this.waveEvent === 'blood_moon' ? 35 : 0;
    const effCritDmg = stats.critDamage + waveCritDmgBonus;
    const finalDmg = Math.max(1, Math.round(raw * (crit ? effCritDmg / 100 : 1)));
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
    const src = w.def.id;

    if (w.def.category === 'melee') {
      // Melee (4+) Synergy Proc: Every 5th melee swing unleashes a golden shockwave slam!
      if ((this.activeSynergyCounts.melee ?? 0) >= 4) {
        this.meleeSwingCounter += 1;
        if (this.meleeSwingCounter >= 5) {
          this.meleeSwingCounter = 0;
          const shockRad = 128 * (1 + stats.rangePct / 100);
          const shockDmg = Math.round(damage * 0.52);
          this.vfx.spawnEffect('tectonic_fissure', this.playerX, this.playerY, shockRad, 0xffd54a, 0.32, { particleScale: 0.55 });
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= shockRad + e.def.radius) {
              this.damageEnemy(e, shockDmg, false, 190, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, src);
            }
          }
        }
      }
      if (w.def.behavior === 'spin' || w.def.behavior === 'shield_bash') {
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
            if (diff <= 0.88 || d < 42) this.damageEnemy(e, damage, crit, w.def.knockback, angle, false, src);
          }
        }
        break;
      }

      case 'greatsword': {
        sound.swing();
        this.spawnArcSlash(originX, originY, angle, effRange, 1.95, color);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Phaser.Math.Distance.Between(originX, originY, e.x, e.y);
          if (d <= effRange + e.def.radius) {
            const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - originY, e.x - originX) - angle));
            if (diff <= 1.05 || d < 46) this.damageEnemy(e, damage, crit, w.def.knockback, angle, false, src);
          }
        }
        this.spawnPlayerProjectile({
          sourceKey: src,
          x: originX + Math.cos(angle) * 26,
          y: originY + Math.sin(angle) * 26,
          angle,
          speed: w.def.projectileSpeed ?? 490,
          radius: 14,
          damage: Math.round(damage * 0.8),
          crit,
          knockback: 140,
          pierce: (w.def.pierce ?? 5) + tier,
          life: 0.65,
          color
        });
        break;
      }

      case 'claws': {
        sound.swing();
        this.spawnArcSlash(originX, originY, angle, effRange, 1.15, color);
        const poisonVal = Math.round((w.def.poisonDps ?? 11) * TIER_META[tier].mult);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Phaser.Math.Distance.Between(originX, originY, e.x, e.y);
          if (d <= effRange + e.def.radius) {
            const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - originY, e.x - originX) - angle));
            if (diff <= 0.72 || d < 42) {
              this.damageEnemy(e, damage, crit, w.def.knockback, angle, false, src);
              if (e.alive) {
                const second = this.rollWeaponDamage(w);
                this.damageEnemy(e, Math.round(second.damage * 0.75), second.crit, 25, angle, false, src);
                if (e.alive) {
                  e.poisonTimer = 3.2;
                  e.poisonDps = Math.max(e.poisonDps, poisonVal);
                }
              }
            }
          }
        }
        break;
      }

      case 'shield_bash': {
        sound.explosion();
        const aoe = (w.def.aoeRadius ?? 88) * (1 + stats.rangePct / 100);
        const shieldDmg = damage + Math.round(Math.max(0, stats.armor) * 2.4);
        this.vfx.spawnEffect('holy_judgment', this.playerX, this.playerY, aoe, color, 0.3, { particleScale: 0.45 });
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= aoe + e.def.radius) {
            this.damageEnemy(e, shieldDmg, crit, w.def.knockback, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, src);
            if (e.alive) e.stunTimer = Math.max(e.stunTimer, e.def.role === 'boss' ? 0.2 : w.def.stunSec ?? 0.5);
          }
        }
        break;
      }

      case 'scythe': {
        sound.swing();
        this.vfx.spawnSlash(originX, originY, angle, effRange, 2.35, color, 0xf3d4ff);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Phaser.Math.Distance.Between(originX, originY, e.x, e.y);
          if (d <= effRange + e.def.radius) {
            const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - originY, e.x - originX) - angle));
            if (diff <= 1.2 || d < 48) {
              const harvestDmg = e.hp / e.maxHp <= 0.35 ? Math.round(damage * 1.4) : damage;
              this.damageEnemy(e, harvestDmg, crit, w.def.knockback, angle, false, src);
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
        this.vfx.spawnEffect('tectonic_fissure', impactX, impactY, aoe, color, 0.34, { particleScale: 0.55 });
        this.shakeCamera(90, 0.004);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(impactX, impactY, e.x, e.y) <= aoe + e.def.radius) {
            this.damageEnemy(e, damage, crit, w.def.knockback, Math.atan2(e.y - impactY, e.x - impactX), false, src);
            if (e.alive) e.stunTimer = Math.max(e.stunTimer, e.def.role === 'boss' ? 0.25 : w.def.stunSec ?? 0.65);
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
            if (diff <= 0.8 || d < 40) this.damageEnemy(e, damage, crit, w.def.knockback, angle, false, src);
          }
        }
        this.spawnPlayerProjectile({
          sourceKey: src,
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
        this.vfx.spawnEffect('tectonic_fissure', bx, by, aoe, color, 0.26, { particleScale: 0.4 });
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(bx, by, e.x, e.y) <= aoe + e.def.radius) {
            this.damageEnemy(e, flailDmg, crit, w.def.knockback, angle, false, src);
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
            if (diff <= 0.56 || d < 38) this.damageEnemy(e, damage, crit, w.def.knockback, angle, false, src);
          }
        }
        break;
      }

      case 'spin': {
        sound.swing();
        this.vfx.spawnSlash(this.playerX, this.playerY, angle, effRange, 2.75, color);
        this.vfx.spawnSlash(this.playerX, this.playerY, angle + Math.PI, effRange, 2.75, color);
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= effRange + e.def.radius) {
            this.damageEnemy(e, damage, crit, w.def.knockback, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, src);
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
            this.damageEnemy(e, damage, crit, w.def.knockback, angle, false, src);
          }
        }
        break;
      }

      case 'arrow':
      case 'gatling': {
        sound.shoot();
        const spread = w.def.behavior === 'gatling' ? (Math.random() - 0.5) * 0.12 : 0;
        this.spawnPlayerProjectile({
          sourceKey: src,
          x: originX,
          y: originY,
          angle: angle + spread,
          speed: w.def.projectileSpeed ?? 680,
          radius: w.def.behavior === 'gatling' ? 4.5 : 6,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: (w.def.pierce ?? 0) + (tier >= 3 && w.def.behavior === 'arrow' ? 1 : 0),
          life: w.def.behavior === 'gatling' ? 0.62 : 0.9,
          color
        });
        break;
      }

      case 'sniper': {
        sound.explosion();
        this.vfx.spawnEffect('muzzle_starburst', originX, originY, 54, color, 0.2, { angle, particleScale: 0.45 });
        if (target && target.alive) {
          this.vfx.spawnEffect('sniper_lock', target.x, target.y, Math.max(28, target.def.radius * 1.2), color, 0.24, { particleScale: 0.35 });
        }
        this.spawnPlayerProjectile({
          sourceKey: src,
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 1050,
          radius: 7,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: (w.def.pierce ?? 4) + tier,
          life: 0.72,
          color
        });
        break;
      }

      case 'acid_cannon': {
        sound.magic();
        this.spawnPlayerProjectile({
          sourceKey: src,
          x: originX,
          y: originY,
          angle,
          speed: w.def.projectileSpeed ?? 480,
          radius: 9,
          damage,
          crit,
          knockback: w.def.knockback,
          pierce: 0,
          life: 0.95,
          color,
          aoeRadius: (w.def.aoeRadius ?? 84) * (1 + stats.rangePct / 100),
          poisonDps: Math.round((w.def.poisonDps ?? 14) * TIER_META[tier].mult),
          spawnAcidPool: true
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
            sourceKey: src,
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
        this.vfx.spawnEffect('muzzle_starburst', originX, originY, 64, 0xffb347, 0.2, { angle, particleScale: 0.55 });
        const pellets = 6 + (tier >= 4 ? 2 : 0);
        for (let i = 0; i < pellets; i++) {
          const spread = (Math.random() - 0.5) * 0.56;
          const rolled = i === 0 ? { damage, crit } : this.rollWeaponDamage(w);
          this.spawnPlayerProjectile({
            sourceKey: src,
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
          sourceKey: src,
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
          sourceKey: src,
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
          sourceKey: src,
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
          sourceKey: src,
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
          sourceKey: src,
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
          sourceKey: src,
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
          sourceKey: src,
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
          sourceKey: src,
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

      case 'necro_staff': {
        sound.magic();
        this.spawnPlayerProjectile({
          sourceKey: src,
          x: originX,
          y: originY,
          angle,
          speed: 540,
          radius: 7,
          damage: Math.round(damage * 0.75),
          crit,
          knockback: 60,
          pierce: 1,
          life: 0.85,
          color
        });
        this.spawnAlly('skeleton', originX, originY, Math.round(damage * 1.35), 9.5, src);
        break;
      }

      case 'storm_totem': {
        sound.magic();
        const tx = Phaser.Math.Clamp(this.playerX + Math.cos(angle) * 65, 80, this.mapDef!.arenaWidth - 80);
        const ty = Phaser.Math.Clamp(this.playerY + Math.sin(angle) * 65, 80, this.mapDef!.arenaHeight - 80);
        this.spawnAlly('totem', tx, ty, damage, 9.5, src);
        break;
      }

      case 'chakram': {
        sound.magic();
        if (this.chakrams.length >= 12) {
          const oldest = this.chakrams.shift();
          oldest?.sprite.destroy();
        }
        const spr = this.add.image(this.playerX, this.playerY, 'wpn_chakram').setDepth(40).setScale(0.75);
        this.chakrams.push({
          sprite: spr,
          angle,
          radius: effRange,
          damage,
          crit,
          lifeLeft: 2.5,
          sourceKey: src,
          hitMap: new Map<number, number>()
        });
        break;
      }

      case 'dragon_breath': {
        sound.magic();
        for (let i = 0; i < 3; i++) {
          const spread = (i - 1) * 0.22 + (Math.random() - 0.5) * 0.14;
          this.spawnPlayerProjectile({
            sourceKey: src,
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
            this.vfxLines.push({ x1: originX, y1: originY, x2: obj.x, y2: obj.y, color, width: 3.5, elapsed: 0, duration: 0.16 });
            this.damageInteractable(obj, damage);
          }
          return;
        }
        const maxChains = (w.def.chainCount ?? 4) + (tier - 1);
        this.castChainLightning(originX, originY, first, damage, crit, maxChains, color, src);
        break;
      }

      case 'astral_blade': {
        sound.swing();
        this.spawnArcSlash(originX, originY, angle, effRange, 1.9, color);
        const hitFoes: EnemyEntity[] = [];
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          const d = Phaser.Math.Distance.Between(originX, originY, e.x, e.y);
          if (d <= effRange + e.def.radius) {
            const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - originY, e.x - originX) - angle));
            if (diff <= 1.02 || d < 46) {
              this.damageEnemy(e, damage, crit, w.def.knockback, angle, false, src);
              hitFoes.push(e);
            }
          }
        }
        const pillars = tier >= 4 ? 3 : 2;
        const pRad = (w.def.aoeRadius ?? 74) * (1 + stats.rangePct / 100);
        for (let k = 0; k < pillars; k++) {
          const tg = hitFoes[k] ?? target;
          const px = tg ? tg.x + (k > 0 ? (Math.random() - 0.5) * 44 : 0) : originX + Math.cos(angle) * (effRange * 0.72);
          const py = tg ? tg.y + (k > 0 ? (Math.random() - 0.5) * 44 : 0) : originY + Math.sin(angle) * (effRange * 0.72);
          this.time.delayedCall(120 + k * 90, () => {
            if (!this.active || this.endingWave) return;
            this.vfx.spawnSkyBeam(px, py, pRad, 0x6be8ff, { width: 16, height: 260, secondaryColor: 0xffe478, duration: 0.3 });
            sound.magic();
            for (const e of [...this.enemies]) {
              if (!e.alive) continue;
              if (Phaser.Math.Distance.Between(px, py, e.x, e.y) <= pRad + e.def.radius) {
                this.damageEnemy(e, Math.round(damage * 0.72), crit, 100, Math.atan2(e.y - py, e.x - px), false, src);
              }
            }
          });
        }
        break;
      }

      case 'plasma_twins': {
        sound.shoot();
        const shots = tier >= 4 ? 3 : 2;
        for (let i = 0; i < shots; i++) {
          const offset = (i - (shots - 1) / 2) * 0.14;
          this.spawnPlayerProjectile({
            sourceKey: src,
            x: originX,
            y: originY,
            angle: angle + offset,
            speed: w.def.projectileSpeed ?? 790,
            radius: 6.5,
            damage,
            crit,
            knockback: w.def.knockback,
            pierce: (w.def.pierce ?? 2) + (tier >= 3 ? 1 : 0),
            life: 0.72,
            color: i % 2 === 0 ? 0x3df5ff : 0xff4dff,
            bouncesLeft: tier >= 4 ? 2 : 1
          });
        }
        break;
      }

      case 'crimson_harp': {
        sound.magic();
        const rad = effRange;
        this.vfx.spawnEffect('peace_symphony', this.playerX, this.playerY, rad, color, 0.44, { secondaryColor: 0xffd56b, particleScale: 0.75 });
        this.damageInteractablesInRadius(this.playerX, this.playerY, rad, damage);
        let hitCount = 0;
        for (const e of [...this.enemies]) {
          if (!e.alive) continue;
          if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= rad + e.def.radius) {
            hitCount += 1;
            this.damageEnemy(e, damage, crit, w.def.knockback, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, src);
            if (e.alive && e.sprite.active) {
              e.slowTimer = Math.max(e.slowTimer, 2.2);
              e.slowFactor = Math.min(e.slowFactor || 1, 1 - (w.def.slowPct ?? 0.35));
            }
          }
        }
        if (hitCount >= 2 && !getHeroById(this.runState!.heroId).disableLifesteal) {
          this.healPlayer(tier >= 4 ? 4 : 2, false);
        }
        break;
      }

      case 'solar_scepter': {
        sound.magic();
        const suns = tier >= 4 ? 2 : 1;
        const rad = (w.def.aoeRadius ?? 112) * (1 + stats.rangePct / 100);
        const topTargets = this.enemies
          .filter((e) => e.alive && Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= effRange + 60)
          .sort((a, b) => b.hp - a.hp);
        for (let k = 0; k < suns; k++) {
          const tg = topTargets[k] ?? target;
          const sx = tg ? tg.x : originX + Math.cos(angle) * Math.min(260, effRange * 0.75);
          const sy = tg ? tg.y : originY + Math.sin(angle) * Math.min(260, effRange * 0.75);
          this.zones.push({
            alive: true,
            kind: 'player_meteor',
            x: Phaser.Math.Clamp(sx, 64, this.mapDef!.arenaWidth - 64),
            y: Phaser.Math.Clamp(sy, 64, this.mapDef!.arenaHeight - 64),
            radius: rad,
            warnLeft: 0.28 + k * 0.14,
            warnTotal: 0.28 + k * 0.14,
            activeLeft: 3.0,
            tickAccum: 0,
            damage,
            sourceKey: src,
            triggered: false
          });
        }
        break;
      }

      case 'void_prism': {
        sound.swing();
        const count = tier >= 4 ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const a = angle + (count > 1 ? (k === 0 ? -0.18 : 0.18) : 0);
          const maxLife = 1.05;
          this.spawnPlayerProjectile({
            sourceKey: src,
            x: originX,
            y: originY,
            angle: a,
            speed: w.def.projectileSpeed ?? 540,
            radius: 15,
            damage,
            crit,
            knockback: w.def.knockback,
            pierce: 99,
            life: maxLife,
            color,
            spriteKey: 'wpn_void_prism',
            spinSpeed: 18,
            boomerangState: 'out',
            boomerangMaxLife: maxLife
          });
        }
        break;
      }

      case 'rift_cannon': {
        sound.explosion();
        this.shakeCamera(90, 0.005);
        const beams = tier >= 4 ? [-0.1, 0.1] : [0];
        for (const offset of beams) {
          const ba = angle + offset;
          const endX = originX + Math.cos(ba) * effRange;
          const endY = originY + Math.sin(ba) * effRange;
          this.spawnLineSlash(originX, originY, ba, effRange, 0xc472ff, 22);
          this.spawnLineSlash(originX, originY, ba, effRange, 0x66f3ff, 10);
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (this.pointToSegmentDistance(e.x, e.y, originX, originY, endX, endY) <= 32 + e.def.radius) {
              this.damageEnemy(e, damage, crit, w.def.knockback, ba, false, src);
              if (e.alive && e.def.role !== 'boss') e.stunTimer = Math.max(e.stunTimer, 0.45);
            }
          }
          for (const obj of [...this.interactables]) {
            if (!obj.alive) continue;
            if (this.pointToSegmentDistance(obj.x, obj.y, originX, originY, endX, endY) <= 30 + obj.radius) {
              this.damageInteractable(obj, damage);
            }
          }
        }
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
    color: number,
    sourceKey = 'thunder_scepter'
  ): void {
    const hitSet = new Set<number>();
    let currX = startX;
    let currY = startY;
    let currTarget: EnemyEntity | null = first;
    const nodes: Array<[number, number]> = [[startX, startY]];

    for (let jump = 0; jump < maxJumps && currTarget; jump++) {
      if (!currTarget.alive) break;
      hitSet.add(currTarget.id);
      const tx = currTarget.x;
      const ty = currTarget.y;
      nodes.push([tx, ty]);

      const jumpDmg = Math.max(1, Math.round(damage * Math.pow(0.89, jump)));
      this.damageEnemy(currTarget, jumpDmg, crit && jump === 0, 35, Math.atan2(ty - currY, tx - currX), false, sourceKey, 'lightning');

      currX = tx;
      currY = ty;
      let nextBest: EnemyEntity | null = null;
      let bestDist = 250;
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

    if (nodes.length > 1) {
      this.vfx.spawnBranchedLightning(nodes, color, 0.3, 0xffffff);
    }
  }

  private spawnPlayerProjectile(opts: {
    sourceKey: string;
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
    spawnAcidPool?: boolean;
    homing?: boolean;
    aoeRadius?: number;
    slowPct?: number;
    poisonDps?: number;
  }): void {
    if (this.projectiles.length >= MAX_PROJECTILES) {
      const oldest = this.projectiles.shift();
      if (oldest) {
        oldest.alive = false;
        this.releaseProjSprite(oldest.sprite);
      }
    }

    let sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Arc;
    let autoOrient = false;
    let spinSpeed = opts.spinSpeed;

    if (opts.spriteKey) {
      sprite = this.acquireProjSprite(opts.x, opts.y, opts.spriteKey).setDepth(39).setScale(0.62);
    } else if (opts.sourceKey === 'flame_staff' || opts.sourceKey === 'dragon_breath') {
      sprite = this.acquireProjSprite(opts.x, opts.y, 'vfx_proj_fireball')
        .setDepth(40)
        .setScale(Math.max(0.45, opts.radius / 13))
        .setRotation(opts.angle)
        .setBlendMode(Phaser.BlendModes.ADD);
      autoOrient = true;
    } else if (opts.slowPct) {
      sprite = this.acquireProjSprite(opts.x, opts.y, 'vfx_frost_crystal')
        .setDepth(40)
        .setScale(Math.max(0.48, opts.radius / 14))
        .setRotation(opts.angle)
        .setBlendMode(Phaser.BlendModes.ADD);
      autoOrient = true;
    } else if (opts.color === 0xffd74a && opts.sourceKey === 'skill' && opts.radius >= 7.5 && opts.speed <= 650) {
      sprite = this.acquireProjSprite(opts.x, opts.y, 'vfx_part_coin').setDepth(40).setScale(0.54);
      spinSpeed = 16;
    } else if (
      opts.sourceKey === 'thunder_katana' ||
      opts.sourceKey === 'holy_greatsword' ||
      (opts.sourceKey === 'skill' && opts.radius >= 9 && opts.pierce >= 4)
    ) {
      sprite = this.acquireProjSprite(opts.x, opts.y, 'vfx_proj_wave')
        .setDepth(40)
        .setScale(Math.max(0.52, opts.radius / 14))
        .setRotation(opts.angle)
        .setTint(opts.color)
        .setBlendMode(Phaser.BlendModes.ADD);
      autoOrient = true;
    } else if (
      opts.sourceKey === 'hunter_bow' ||
      opts.sourceKey === 'repeater_crossbow' ||
      opts.sourceKey === 'siege_ballista' ||
      opts.sourceKey === 'venom_knives' ||
      (opts.sourceKey === 'skill' && opts.homing && opts.color === 0x5effa1)
    ) {
      sprite = this.acquireProjSprite(opts.x, opts.y, 'vfx_proj_arrow')
        .setDepth(40)
        .setScale(Math.max(0.44, opts.radius / 10.5))
        .setRotation(opts.angle)
        .setTint(opts.color)
        .setBlendMode(Phaser.BlendModes.ADD);
      autoOrient = true;
    } else if (opts.aoeRadius || opts.homing || opts.soulManaGain || opts.spawnAcidPool) {
      sprite = this.acquireProjSprite(opts.x, opts.y, 'vfx_proj_orb')
        .setDepth(40)
        .setScale(Math.max(0.48, opts.radius / 13.5))
        .setRotation(opts.angle)
        .setTint(opts.color)
        .setBlendMode(Phaser.BlendModes.ADD);
      autoOrient = true;
    } else {
      sprite = this.acquireProjSprite(opts.x, opts.y, 'vfx_proj_bullet')
        .setDepth(40)
        .setScale(Math.max(0.45, opts.radius / 9.5))
        .setRotation(opts.angle)
        .setTint(opts.color)
        .setBlendMode(Phaser.BlendModes.ADD);
      autoOrient = true;
    }

    const extraPierce =
      this.runState &&
      opts.sourceKey !== 'skill' &&
      getHeroById(this.runState.heroId).specialTrait === 'gunslinger_stand'
        ? 2
        : 0;

    this.projectiles.push({
      alive: true,
      fromPlayer: true,
      sourceKey: opts.sourceKey,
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
      pierceLeft: opts.pierce + extraPierce,
      bouncesLeft: opts.bouncesLeft,
      boomerangState: opts.boomerangState,
      boomerangMaxLife: opts.boomerangMaxLife,
      blackholeTick: opts.blackholeTick,
      soulManaGain: opts.soulManaGain,
      spawnAcidPool: opts.spawnAcidPool,
      spinSpeed,
      hitIds: new Set<number>(),
      life: opts.life,
      color: opts.color,
      homing: opts.homing,
      aoeRadius: opts.aoeRadius,
      slowPct: opts.slowPct,
      poisonDps: opts.poisonDps,
      sprite,
      autoOrient
    });
  }

  private spawnEnemyProjectile(x: number, y: number, angle: number, speed: number, damage: number, color: number): void {
    if (this.projectiles.length >= MAX_PROJECTILES) {
      const oldest = this.projectiles.shift();
      if (oldest) {
        oldest.alive = false;
        this.releaseProjSprite(oldest.sprite);
      }
    }

    const sprite = this.acquireProjSprite(x, y, 'vfx_proj_orb')
      .setDepth(39)
      .setScale(0.54)
      .setRotation(angle)
      .setTint(color)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.projectiles.push({
      alive: true,
      fromPlayer: false,
      sourceKey: 'enemy',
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
      life: 3.1,
      color,
      sprite,
      autoOrient: true
    });
  }

  private updateSpawning(dt: number, isBossWave: boolean): void {
    const state = this.runState!;
    const map = this.mapDef!;
    const isMiniBossWave = this.isCurrentWaveMiniBoss(state);

    if (isMiniBossWave && !this.miniBossSpawned && this.waveTimeLeft <= this.waveDuration - 1.4) {
      this.miniBossSpawned = true;
      const mbId = this.activeMiniBossId || map.miniBossIds[0];
      const mbDef = ENEMIES[mbId];
      if (mbDef) {
        const pos = this.pickSafeSpawnPos(340, 500);
        this.scheduleEnemySpawn(mbDef.id, pos.x, pos.y);
        sound.eliteAlert();
        const le = locEnemy(mbDef);
        this.showBanner(
          t(`⚔️ 小首领降临：${le.name}！${le.title ?? ''}`, `⚔️ MINI-BOSS: ${le.name}!`),
          3.4
        );
      }
    }

    if (!isBossWave && this.eliteSpawnedCount < this.elitesToSpawn) {
      const slotFrac = this.elitesToSpawn <= 1 ? 0.68 : 0.82 - (this.eliteSpawnedCount / Math.max(1, this.elitesToSpawn - 1)) * 0.54;
      const triggerTime = this.waveDuration * slotFrac;
      if (this.waveTimeLeft <= triggerTime) {
        this.eliteSpawnedCount += 1;
        const pos = this.pickSafeSpawnPos(360, 560);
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
        const pos = this.pickSafeSpawnPos(300, 480);
        this.scheduleEnemySpawn('treasure_goblin', pos.x, pos.y);
        sound.pickupGold();
        this.showBanner(
          t('💰 黄金宝藏哥布林出没！留意屏幕方向标追击宝藏！', '💰 Treasure Goblin spotted! Follow the arrow!'),
          2.8
        );
      }
    }

    if (!this.shrineSpawned && (isBossWave ? state.elapsedSeconds > 8 : this.waveTimeLeft <= this.waveDuration * 0.8)) {
      this.shrineSpawned = true;
      this.spawnAbyssShrine();
      if (this.waveEvent === 'twin_shrines') {
        this.spawnAbyssShrine();
      }
    }

    // Large-Map Random Encounters: Cursed Seal (Wave 3+) & Wandering Alchemist (Wave 2+)!
    if (!isBossWave && state.wave >= 3 && !this.sealSpawned && this.waveTimeLeft <= this.waveDuration * 0.84) {
      this.sealSpawned = true;
      if (Math.random() < 0.78) this.spawnCursedSeal();
    }
    if (!isBossWave && state.wave >= 2 && !this.alchemistSpawned && this.waveTimeLeft <= this.waveDuration * 0.68) {
      this.alchemistSpawned = true;
      if (Math.random() < 0.65) this.spawnWanderingAlchemist();
    }

    this.interactableRespawnTimer -= dt;
    if (this.interactableRespawnTimer <= 0) {
      this.interactableRespawnTimer = this.waveEvent === 'volatile_arena' ? 5.2 : 9.0;
      const maxBarrels = this.waveEvent === 'volatile_arena' ? 11 : 7;
      const activeBarrels = this.interactables.filter((o) => o.alive && o.kind === 'barrel').length;
      const activeCrystals = this.interactables.filter((o) => o.alive && o.kind === 'crystal').length;
      if (activeBarrels < maxBarrels) this.spawnInteractable('barrel');
      if (activeCrystals < 3) this.spawnInteractable('crystal');
    }

    // Uniform spawn count & spawn speed across ALL difficulties — escalates steeply every wave & 5-wave stage!
    const stage = this.getWaveStage(state.wave);
    this.spawnTimer -= dt;
    const maxEnemies =
      state.wave === 1
        ? 24
        : Math.min(148, Math.round(24 + state.wave * 5.4 + stage * 10));
    if (this.spawnTimer <= 0 && this.enemies.length + this.spawnMarkers.length < maxEnemies) {
      const baseInterval = isBossWave
        ? Math.max(0.85, 1.75 - stage * 0.22)
        : state.wave === 1
        ? 1.15
        : Math.max(0.16, 1.08 - (state.wave - 1) * 0.044 - stage * 0.055);
      this.spawnTimer = baseInterval;

      const batch = isBossWave
        ? 2 + Math.min(3, stage)
        : state.wave === 1
        ? 2
        : Math.min(10, 2 + Math.floor(state.wave / 3) + stage);
      for (let i = 0; i < batch; i++) {
        this.spawnWaveEnemyFromPool();
      }
    }

    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      this.hazardTimer = Math.max(3.2, 6.2 - Math.min(14, state.wave) * 0.2);
      this.spawnMapHazard();
    }
  }

  private spawnCursedSeal(): void {
    const map = this.mapDef!;
    const pos = this.pickSafeSpawnPos(440, 760);
    const x = Phaser.Math.Clamp(pos.x, 180, map.arenaWidth - 180);
    const y = Phaser.Math.Clamp(pos.y, 180, map.arenaHeight - 180);
    const gfx = this.add.graphics().setDepth(10);
    const sprite = this.add.image(x, y, 'prop_cursed_seal').setDepth(this.yDepth(y));
    const label = this.add
      .text(x, y - 62, t('🗿 封印魔碑 (靠近开启精英试炼)', '🗿 Cursed Seal (Stand to activate)'), {
        fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ff708d',
        stroke: '#090b10',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(42);
    this.cursedSeal = { x, y, radius: 64, state: 'idle', charge: 0, surviveLeft: 7.5, spawnAccum: 0, sprite, gfx, label };
  }

  private updateCursedSeal(dt: number): void {
    const s = this.cursedSeal;
    if (!s || s.state === 'done' || !this.mapDef || !this.runState) return;
    const g = s.gfx;
    g.clear();

    if (s.state === 'idle') {
      const inside = Phaser.Math.Distance.Between(this.playerX, this.playerY, s.x, s.y) <= s.radius;
      if (inside) s.charge = Math.min(1, s.charge + dt / 1.1);
      else s.charge = Math.max(0, s.charge - dt * 0.4);

      g.fillStyle(0xff2e55, inside ? 0.2 : 0.08);
      g.fillCircle(s.x, s.y, s.radius);
      g.lineStyle(2.4, 0xff4d6d, 0.8);
      g.strokeCircle(s.x, s.y, s.radius);

      if (s.charge > 0) {
        g.lineStyle(4.5, 0xffd54a, 0.95);
        g.beginPath();
        g.arc(s.x, s.y, s.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.charge);
        g.strokePath();
      }
      if (s.charge >= 1) {
        s.state = 'active';
        sound.eliteAlert();
        this.spawnRingEffect(s.x, s.y, 180, 0xff2e55, 0.35);
        this.showBanner(t('🗿 封印魔碑已开启！坚持 7.5 秒击退伏兵赢取黄金宝箱！', '🗿 Cursed Seal Activated! Survive 7.5s for a Golden Chest!'), 2.6);
        const pool = this.mapDef.enemyPool;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          this.scheduleEnemySpawn(
            pool[Math.min(pool.length - 1, 1 + (i % 3))],
            Phaser.Math.Clamp(s.x + Math.cos(a) * 185, 80, this.mapDef.arenaWidth - 80),
            Phaser.Math.Clamp(s.y + Math.sin(a) * 185, 80, this.mapDef.arenaHeight - 80)
          );
        }
      }
    } else if (s.state === 'active') {
      s.surviveLeft -= dt;
      s.label.setText(t(`🗿 试炼进行中：${Math.max(0, s.surviveLeft).toFixed(1)}s`, `🗿 Seal Trial: ${Math.max(0, s.surviveLeft).toFixed(1)}s`));
      g.lineStyle(3, 0xff4d6d, 0.78);
      g.strokeCircle(s.x, s.y, 130);
      g.lineStyle(4.5, 0xffd54a, 0.95);
      g.beginPath();
      g.arc(s.x, s.y, 136, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.max(0, s.surviveLeft) / 7.5));
      g.strokePath();

      if (s.surviveLeft <= 0) {
        s.state = 'done';
        this.runState.sealsCompleted += 1;
        sound.shrine();
        this.spawnRingEffect(s.x, s.y, 200, 0xffd54a, 0.4);
        this.spawnPickup('chest', s.x, s.y, 1);
        for (let k = 0; k < 4; k++) {
          this.spawnPickup('gold', s.x + (Math.random() - 0.5) * 60, s.y + (Math.random() - 0.5) * 60, 4 + Math.floor(this.runState.wave * 0.6));
        }
        this.showBanner(t('🏆 封印试炼完成！快拾取黄金秘宝箱与金币！', '🏆 Cursed Seal Cleared! Grab the Golden Chest!'), 2.6);
        s.sprite.destroy();
        s.gfx.destroy();
        s.label.destroy();
        this.cursedSeal = null;
      }
    }
  }

  private spawnWanderingAlchemist(): void {
    const map = this.mapDef!;
    const pos = this.pickSafeSpawnPos(420, 740);
    const x = Phaser.Math.Clamp(pos.x, 180, map.arenaWidth - 180);
    const y = Phaser.Math.Clamp(pos.y, 180, map.arenaHeight - 180);
    const cost = 12 + this.runState!.wave * 2;
    const gfx = this.add.graphics().setDepth(10);
    const sprite = this.add.image(x, y, 'prop_alchemist').setDepth(this.yDepth(y));
    const label = this.add
      .text(x, y - 58, t(`🧪 流浪炼金师 (-${cost}金 回血+回蓝)`, `🧪 Alchemist (-${cost}g Heal)`), {
        fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#75ffba',
        stroke: '#090b10',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(42);
    this.alchemist = { x, y, radius: 58, cost, lifeLeft: 24, charge: 0, used: false, sprite, gfx, label };
  }

  private updateAlchemist(dt: number): void {
    const a = this.alchemist;
    if (!a || a.used || !this.runState || !this.effStats) return;
    a.lifeLeft -= dt;
    if (a.lifeLeft <= 0) {
      a.sprite.destroy();
      a.gfx.destroy();
      a.label.destroy();
      this.alchemist = null;
      return;
    }

    const g = a.gfx;
    g.clear();
    const inside = Phaser.Math.Distance.Between(this.playerX, this.playerY, a.x, a.y) <= a.radius;
    const canAfford = this.runState.gold >= a.cost;
    if (inside && canAfford) a.charge = Math.min(1, a.charge + dt / 0.85);
    else a.charge = Math.max(0, a.charge - dt * 0.5);

    g.fillStyle(0x4be892, inside ? 0.22 : 0.1);
    g.fillCircle(a.x, a.y, a.radius);
    g.lineStyle(2.2, 0x5effa1, 0.8);
    g.strokeCircle(a.x, a.y, a.radius);

    if (a.charge > 0) {
      g.lineStyle(4.5, 0xffd54a, 0.95);
      g.beginPath();
      g.arc(a.x, a.y, a.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a.charge);
      g.strokePath();
    }

    if (a.charge >= 1) {
      a.used = true;
      this.runState.gold -= a.cost;
      if (getHeroById(this.runState.heroId).specialTrait === 'gambler_gold') {
        this.effStats = computeEffectiveStats(this.runState);
      }
      const heal = Math.round(this.effStats.maxHp * 0.38);
      this.healPlayer(heal, true, `🧪 +${heal} HP`);
      this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + 45);
      sound.shrine();
      this.spawnRingEffect(a.x, a.y, 130, 0x5effa1, 0.34);
      a.sprite.destroy();
      a.gfx.destroy();
      a.label.destroy();
      this.alchemist = null;
    }
  }

  private spawnAbyssShrine(): void {
    const map = this.mapDef!;
    const pos = this.pickSafeSpawnPos(280, 560);
    const blessings: Array<'thunder' | 'frenzy' | 'restore'> = ['thunder', 'frenzy', 'restore'];
    const blessing = blessings[Math.floor(Math.random() * blessings.length)];
    const names = {
      thunder: t('⚡ 雷罚祭坛', '⚡ Thunder Shrine'),
      frenzy: t('🔥 狂暴祭坛', '🔥 Frenzy Shrine'),
      restore: t('💧 圣泉祭坛', '💧 Spring Shrine')
    };
    const gfx = this.add.graphics().setDepth(10);
    const sx = Phaser.Math.Clamp(pos.x, 150, map.arenaWidth - 150);
    const sy = Phaser.Math.Clamp(pos.y, 150, map.arenaHeight - 150);
    const label = this.add
      .text(sx, sy - 54, t(`${names[blessing]} (站入充能)`, `${names[blessing]} (Stand to charge)`), {
        fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffe484',
        stroke: '#090b10',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(42);

    this.shrines.push({ x: sx, y: sy, radius: 54, progress: 0, blessing, claimed: false, gfx, label });
  }

  private updateShrines(dt: number): void {
    for (let i = this.shrines.length - 1; i >= 0; i--) {
      const s = this.shrines[i];
      if (!s || s.claimed) continue;

      const inside = Phaser.Math.Distance.Between(this.playerX, this.playerY, s.x, s.y) <= s.radius + 14;
      if (inside) s.progress = Math.min(1, s.progress + dt / 2.0);
      else if (s.progress > 0) s.progress = Math.max(0, s.progress - dt * 0.25);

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
        if (this.runState) this.runState.shrinesActivated += 1;
        sound.shrine();
        this.spawnRingEffect(s.x, s.y, 180, 0xffd54a, 0.38);

        if (s.blessing === 'thunder') {
          this.showBanner(t('⚡ 祭坛祝福：天雷轰顶，重创全场敌军！', '⚡ Shrine Blessing: Lightning strikes all foes!'), 2.4);
          const dmg = Math.round((75 + this.runState!.wave * 24) * (1 + this.effStats!.damagePct / 100));
          let boltsShown = 0;
          for (const e of [...this.enemies]) {
            if (!e.alive) continue;
            if (boltsShown < 8) {
              this.vfx.spawnBranchedLightning([[e.x + (Math.random() - 0.5) * 40, e.y - 260], [e.x, e.y]], 0x6ceeff, 0.34, 0xfff5b8);
              boltsShown += 1;
            }
            this.damageEnemy(e, dmg, true, 120, 0, false, 'shrine', 'lightning');
          }
        } else if (s.blessing === 'frenzy') {
          this.shrineFrenzyTimer = 8.0;
          this.showBanner(t('🔥 祭坛祝福：8 秒狂暴（攻速+40% · 移速+18%）！', '🔥 Shrine Blessing: 8s Frenzy (+40% AtkSpd · +18% Spd)!'), 2.6);
        } else {
          const heal = Math.round(this.effStats!.maxHp * 0.45);
          this.healPlayer(heal, false);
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
    const available = Math.min(pool.length, maxIdx + 1);
    let chosenIdx = Math.floor(Math.random() * available);
    // Stage 2+ (Wave 6+): shift composition toward heavier tanks, healers, and ranged threats
    if (wave >= 6 && available >= 4 && Math.random() < Math.min(0.45, 0.22 + (wave - 6) * 0.03)) {
      chosenIdx = Math.random() < 0.55 ? 3 : 2;
    }
    const chosenId = pool[chosenIdx];
    const pos = this.pickSafeSpawnPos(260, 680);
    this.scheduleEnemySpawn(chosenId, pos.x, pos.y);
  }

  private pickSafeSpawnPos(minDist: number, maxDist: number): { x: number; y: number } {
    const map = this.mapDef!;
    const pad = 84;
    for (let attempt = 0; attempt < 16; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const r = minDist + Math.random() * (maxDist - minDist);
      const x = Phaser.Math.Clamp(this.playerX + Math.cos(a) * r, pad, map.arenaWidth - pad);
      const y = Phaser.Math.Clamp(this.playerY + Math.sin(a) * r, pad, map.arenaHeight - pad);
      const clearOfPillars = !this.pillars.some((p) => Phaser.Math.Distance.Between(x, y, p.x, p.y) < p.radius + 48);
      if (clearOfPillars && Phaser.Math.Distance.Between(x, y, this.playerX, this.playerY) >= minDist * 0.72) {
        return { x, y };
      }
    }
    return this.resolvePillarCollisions(
      Phaser.Math.Clamp(this.playerX + 320, pad, map.arenaWidth - pad),
      Phaser.Math.Clamp(this.playerY, pad, map.arenaHeight - pad),
      32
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
    const pad = 130;
    let x = 280;
    let y = 280;
    for (let attempt = 0; attempt < 18; attempt++) {
      const cx = pad + Math.random() * (map.arenaWidth - pad * 2);
      const cy = pad + Math.random() * (map.arenaHeight - pad * 2);
      const awayFromCenter = Phaser.Math.Distance.Between(cx, cy, map.arenaWidth / 2, map.arenaHeight / 2) > 135;
      const clearPillar = !this.pillars.some((p) => Phaser.Math.Distance.Between(cx, cy, p.x, p.y) < p.radius + 62);
      const clearOthers = !this.interactables.some((o) => o.alive && Phaser.Math.Distance.Between(cx, cy, o.x, o.y) < 150);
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
        : map.hazardType === 'sand'
        ? 0xffc84d
        : map.hazardType === 'blood'
        ? 0xff3d68
        : 0xd975ff;

    const shadow = this.add.ellipse(x, y + 20, 42, 15, 0x000000, 0.42).setDepth(13);
    const ring = this.add.circle(x, y + 8, 28, ringCol, 0.1).setDepth(13);
    ring.setStrokeStyle(1.6, ringCol, 0.52);
    const sprite = this.add.image(x, y, texKey).setDepth(this.yDepth(y)).setScale(0.92);

    this.interactables.push({
      id: this.nextInteractableUid++,
      alive: true,
      kind,
      x,
      y,
      radius: 24,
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
      if (pad.cooldown > 0) pad.cooldown = Math.max(0, pad.cooldown - dt);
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
        this.vfx.spawnEffect('wind_cyclone', pad.x, pad.y, 102, 0x63f2ff, 0.38, { particleScale: 0.65 });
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
        if (obj.hitFlash <= 0 && obj.sprite.active) obj.sprite.clearTint();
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

  private findInteractableInRange(x: number, y: number, maxRange: number, allowEmptyBarrels: boolean): InteractableObject | null {
    let best: InteractableObject | null = null;
    let bestD = maxRange;
    for (const obj of this.interactables) {
      if (!obj.alive) continue;
      const d = Phaser.Math.Distance.Between(x, y, obj.x, obj.y) - obj.radius;
      if (d > bestD) continue;
      if (obj.kind === 'barrel' && !allowEmptyBarrels) {
        const hasEnemyNear = this.enemies.some((e) => e.alive && Phaser.Math.Distance.Between(obj.x, obj.y, e.x, e.y) <= 170);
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

  private damageInteractablesInCone(ox: number, oy: number, angle: number, range: number, halfSpread: number, dmg: number): void {
    for (const obj of [...this.interactables]) {
      if (!obj.alive) continue;
      const d = Phaser.Math.Distance.Between(ox, oy, obj.x, obj.y);
      if (d <= range + obj.radius) {
        const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(obj.y - oy, obj.x - ox) - angle));
        if (diff <= halfSpread || d < 42) this.damageInteractable(obj, dmg);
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
        this.vfx.spawnEffect('mirror_shatter', obj.x, obj.y, 88, 0x6be8ff, 0.34, { secondaryColor: 0xffd54a, particleScale: 0.65 });
        this.livingWorld.spawnDebrisBurst(obj.x, obj.y, 0x7ef5ff, 9, { speedMin: 75, speedMax: 210, sizeMin: 3, sizeMax: 6 });
        this.spawnFloatingText(obj.x, obj.y - 22, t('💎 秘晶碎裂！', '💎 Geode Shattered!'), '#ffe066', 15, true);
        for (let k = 0; k < 2; k++) {
          this.spawnPickup('gold', obj.x + (Math.random() - 0.5) * 42, obj.y + (Math.random() - 0.5) * 42, 2 + Math.floor(this.runState.wave * 0.45));
        }
        this.spawnPickup('mana', obj.x + (Math.random() - 0.5) * 32, obj.y + (Math.random() - 0.5) * 32, 16);
        this.spawnPickup('xp', obj.x, obj.y, 6 + this.runState.wave);
        if (Math.random() < 0.28) this.spawnPickup('heart', obj.x, obj.y, 12);
      } else {
        this.runState.barrelsExploded += 1;
        sound.explosion();
        this.triggerMicroHitstop(0.022);
        this.shakeCamera(170, 0.009);
        const map = this.mapDef;
        const blastR = 185;
        const baseBlastDmg = Math.round((98 + this.runState.wave * 34) * (1 + this.effStats.damagePct / 100));
        const col =
          map.hazardType === 'spores'
            ? 0x6bff7b
            : map.hazardType === 'lava'
            ? 0xff5e24
            : map.hazardType === 'frost'
            ? 0x63ecff
            : map.hazardType === 'sand'
            ? 0xffcf4d
            : map.hazardType === 'blood'
            ? 0xff335e
            : 0xd975ff;

        const barrelFx =
          map.hazardType === 'spores'
            ? 'plague_burst'
            : map.hazardType === 'lava'
            ? 'volcanic_eruption'
            : map.hazardType === 'frost'
            ? 'frost_shatter'
            : map.hazardType === 'sand'
            ? 'solar_nova'
            : map.hazardType === 'blood'
            ? 'blood_vortex'
            : 'gravity_astrolabe';
        this.vfx.spawnEffect(barrelFx, obj.x, obj.y, blastR, col, 0.48);
        const scarKind: GroundScarKind =
          map.hazardType === 'frost'
            ? 'frost'
            : map.hazardType === 'spores'
            ? 'toxic'
            : map.hazardType === 'void'
            ? 'void'
            : 'scorch';
        this.livingWorld.addGroundScar(obj.x, obj.y, 58, scarKind, col, 15);
        this.livingWorld.spawnDebrisBurst(obj.x, obj.y, col, 12, { speedMin: 95, speedMax: 250, vzMin: 140, vzMax: 280, sizeMin: 4, sizeMax: 7 });

        if (map.hazardType === 'spores') {
          this.spawnFloatingText(obj.x, obj.y - 26, t('☠️ 剧毒孢爆！', '☠️ Spore Blast!'), '#7eff8a', 17, true);
        } else if (map.hazardType === 'lava') {
          this.spawnFloatingText(obj.x, obj.y - 26, t('💥 炼狱轰爆！', '💥 Inferno Blast!'), '#ff8547', 17, true);
          this.zones.push({
            alive: true,
            kind: 'player_meteor',
            x: obj.x,
            y: obj.y,
            radius: 108,
            warnLeft: 0,
            warnTotal: 0.1,
            activeLeft: 2.8,
            tickAccum: 0,
            damage: Math.round(baseBlastDmg * 0.7),
            sourceKey: 'barrel',
            triggered: true
          });
        } else if (map.hazardType === 'frost') {
          this.spawnFloatingText(obj.x, obj.y - 26, t('❄️ 极寒冰爆！', '❄️ Frost Shatter!'), '#80f2ff', 17, true);
        } else if (map.hazardType === 'sand') {
          this.spawnFloatingText(obj.x, obj.y - 26, t('☀️ 日冕炎爆！', '☀️ Solar Scarab Blast!'), '#ffe066', 17, true);
        } else if (map.hazardType === 'blood') {
          this.spawnFloatingText(obj.x, obj.y - 26, t('🩸 猩红血爆！', '🩸 Crimson Chalice Blast!'), '#ff6b8b', 17, true);
          if (this.runState.hp < this.effStats.maxHp * 0.8 || Math.random() < 0.55) {
            this.spawnPickup('heart', obj.x, obj.y, 14);
          }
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
              this.damageEnemy(e, baseBlastDmg, true, 40, toCenter, false, 'barrel');
            } else {
              const finalDmg = map.hazardType === 'lava' || map.hazardType === 'blood' ? Math.round(baseBlastDmg * 1.26) : baseBlastDmg;
              const kb = map.hazardType === 'lava' ? 270 : 175;
              const barrelElem =
                map.hazardType === 'spores'
                  ? 'poison'
                  : map.hazardType === 'lava' || map.hazardType === 'sand'
                  ? 'fire'
                  : map.hazardType === 'frost'
                  ? 'frost'
                  : 'none';
              this.damageEnemy(e, finalDmg, true, kb, Math.atan2(e.y - obj.y, e.x - obj.x), false, 'barrel', barrelElem);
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
                } else if (map.hazardType === 'sand') {
                  e.slowTimer = Math.max(e.slowTimer, 3.6);
                  e.slowFactor = 0.45;
                  e.sprite.setTint(0xffe07a);
                }
              }
            }
          }
        }

        if (this.reactionDepth < 2) {
          this.reactionDepth += 1;
          this.damageInteractablesInRadius(obj.x, obj.y, 140, 999);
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
      const isSpecial = def.role === 'elite' || def.role === 'miniboss' || def.role === 'boss' || def.role === 'goblin_loot';
      const pulse = 1 + Math.sin(m.timer * 18) * 0.14;
      const r = (isSpecial ? 34 : 16) * pulse;
      const col = def.role === 'goblin_loot' ? 0xffe047 : def.role === 'miniboss' ? 0x54f0ff : isSpecial ? 0xffbe3d : 0xff4252;

      g.lineStyle(isSpecial ? 3 : 2, col, 0.88);
      g.strokeCircle(m.x, m.y, r);
      g.lineBetween(m.x - r * 0.58, m.y - r * 0.58, m.x + r * 0.58, m.y + r * 0.58);
      g.lineBetween(m.x + r * 0.58, m.y - r * 0.58, m.x - r * 0.58, m.y + r * 0.58);
    }
  }

  private createEnemy(
    def: EnemyDef,
    x: number,
    y: number,
    opts?: { isClone?: boolean; cloneHp?: number; isSplitChild?: boolean; ownerBossId?: number }
  ): EnemyEntity {
    const state = this.runState!;
    const diff = this.diffDef!;
    const isClone = Boolean(opts?.isClone);
    const isSplitChild = Boolean(opts?.isSplitChild);
    const waveScaleHp = this.getWaveHpScale(state.wave);
    const wave1DiffRelief = state.wave === 1 ? 0.85 : 1.0;
    const bossScale =
      def.role === 'boss'
        ? state.wave >= 20
          ? 6.2 * Math.pow(1.62, Math.max(0, (state.wave - 20) / 10))
          : state.runMode === 'expedition_20' && state.wave === 10
          ? 1.85
          : 2.05
        : def.role === 'miniboss'
        ? state.wave >= 15
          ? 4.6 * Math.pow(1.55, Math.max(0, (state.wave - 15) / 10))
          : 1.32
        : def.role === 'elite'
        ? Math.max(0.9, waveScaleHp * 0.5)
        : waveScaleHp;
    if (!isClone && def.role !== 'totem_ward' && def.role !== 'goblin_loot') {
      state.enemiesSpawned += 1;
    }
    const baseMaxHp = Math.round(def.hp * bossScale * diff.enemyHpMult * wave1DiffRelief);
    const maxHp = isClone
      ? Math.max(70, opts?.cloneHp ?? Math.round(baseMaxHp * 0.17))
      : isSplitChild
      ? Math.max(24, Math.round(baseMaxHp * 0.42))
      : baseMaxHp;

    const radMult = isSplitChild ? 0.68 : isClone ? 0.86 : 1;
    const shadow = this.acquireEnemyShadow(
      x,
      y + def.radius * 0.9 * radMult,
      def.radius * 1.9 * radMult,
      def.radius * 0.72 * radMult,
      isClone ? 0.28 : 0.46
    );
    let aura: Phaser.GameObjects.Arc | undefined;
    if (isClone) {
      aura = this.add.circle(x, y + 10, def.radius * 1.05, 0x54f0ff, 0.14).setDepth(16);
      aura.setStrokeStyle(2.2, 0x7ef9ff, 0.82);
    } else if (
      def.role === 'elite' ||
      def.role === 'miniboss' ||
      def.role === 'boss' ||
      def.role === 'goblin_loot' ||
      def.role === 'totem_ward'
    ) {
      const auraColor =
        def.role === 'boss'
          ? 0xff3b4d
          : def.role === 'miniboss'
          ? 0xff8a2b
          : def.role === 'totem_ward'
          ? 0x58ffb2
          : 0xffcf40;
      aura = this.add.circle(x, y + 10, def.radius * 1.25, auraColor, 0.16).setDepth(16);
      aura.setStrokeStyle(2.6, auraColor, 0.85);
    }

    const renderScale =
      def.scale *
      (def.role === 'boss' ? 0.9 : def.role === 'miniboss' || def.role === 'elite' ? 0.9 : 0.92) *
      (isClone ? 0.86 : isSplitChild ? 0.66 : 1);
    const sprite = this.acquireEnemySprite(x, y, `${def.spriteKey}_0`, renderScale);
    if (isClone) {
      sprite.setAlpha(0.64);
      sprite.setTint(0x88f7ff);
    }

    const ent: EnemyEntity = {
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
      squashTimer: 0,
      hitTilt: 0,
      hpShake: 0,
      lastHitAngle: 0,
      stunTimer: 0,
      slowTimer: 0,
      slowFactor: 1,
      poisonTimer: 0,
      poisonDps: 0,
      poisonTickAccum: 0,
      shockTimer: 0,
      shockSparkAccum: 0,
      aiTimer: isClone ? 0.9 + Math.random() * 0.8 : 1.1 + Math.random() * 1.2,
      lifeLeft: def.role === 'goblin_loot' ? 17 : isClone ? 9.5 : def.role === 'totem_ward' ? 14 : undefined,
      state: 'chase',
      stateTimer: 0,
      chargeDirX: 0,
      chargeDirY: 0,
      isClone,
      isSplitChild,
      ownerBossId: opts?.ownerBossId,
      skillIndex: 0
    };
    this.enemies.push(ent);
    return ent;
  }

  private drawAllEnemyHpBars(dt: number, camView?: Phaser.Geom.Rectangle): void {
    const g = this.enemyHpGfx;
    g.clear();
    const minX = camView ? camView.x - 90 : -9999;
    const maxX = camView ? camView.right + 90 : 9999;
    const minY = camView ? camView.y - 90 : -9999;
    const maxY = camView ? camView.bottom + 90 : 9999;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      if (e.displayHp > e.hp) e.displayHp = Math.max(e.hp, e.displayHp - e.maxHp * 1.25 * dt);
      else e.displayHp = e.hp;
      if (e.hpShake > 0) e.hpShake = Math.max(0, e.hpShake - dt);

      const alwaysShow =
        e.def.role === 'tank' ||
        e.def.role === 'elite' ||
        e.def.role === 'miniboss' ||
        e.def.role === 'boss' ||
        e.def.role === 'totem_ward' ||
        e.def.role === 'goblin_loot';
      if (!alwaysShow && e.hp >= e.maxHp) continue;
      if (e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;

      const bw = Math.max(30, e.def.radius * (e.isClone ? 1.7 : 2.2));
      const isBossLike = (e.def.role === 'boss' || e.def.role === 'miniboss') && !e.isClone;
      const bh = e.def.role === 'boss' && !e.isClone ? 7 : e.def.role === 'miniboss' || e.def.role === 'elite' ? 6 : 5;
      const shakeX = e.hpShake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;
      const shakeY = e.hpShake > 0 ? Math.round((Math.random() - 0.5) * 2) : 0;
      const bx = Math.round(e.x - bw / 2) + shakeX;
      const by = Math.round(e.y - e.def.radius - 20) + shakeY;

      // Crisp pixel-framed dark backing (faster than fillRoundedRect!)
      g.fillStyle(0x06080f, 0.92);
      g.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      g.fillStyle(0x1f2436, 0.9);
      g.fillRect(bx, by, bw, bh);

      const dispRatio = Phaser.Math.Clamp(e.displayHp / Math.max(1, e.maxHp), 0, 1);
      if (dispRatio > 0) {
        g.fillStyle(0xffeaa3, 0.92);
        g.fillRect(bx, by, Math.round(bw * dispRatio), bh);
      }

      const ratio = Phaser.Math.Clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
      const fillCol =
        e.hitFlash > 0.03
          ? 0xffffff
          : e.isClone
          ? 0x54f0ff
          : e.def.role === 'totem_ward'
          ? 0x58ffb2
          : e.def.role === 'goblin_loot'
          ? 0xffd54a
          : e.enraged
          ? 0xff1e42
          : e.def.role === 'boss'
          ? 0xff3b54
          : e.def.role === 'miniboss'
          ? 0xff882e
          : e.def.role === 'elite'
          ? 0xffb02e
          : 0xef4459;
      if (ratio > 0) {
        const fw = Math.round(bw * ratio);
        g.fillStyle(fillCol, 1);
        g.fillRect(bx, by, fw, bh);
        // Subtle pixel top specular edge
        g.fillStyle(0xffffff, 0.28);
        g.fillRect(bx, by, fw, 1);
      }

      // Crisp quarter segment ticks on Boss / Mini-Boss HP bars!
      if (isBossLike) {
        g.fillStyle(0x06080f, 0.72);
        for (let seg = 1; seg <= 3; seg++) {
          g.fillRect(bx + Math.round((bw * seg) / 4), by, 1, bh);
        }
      }

      if (e.poisonTimer > 0) {
        g.fillStyle(0x7df542, 1);
        g.fillRect(bx - 7, by + 1, 4, 4);
      }
      if (e.slowTimer > 0) {
        g.fillStyle(0x66e8ff, 1);
        g.fillRect(bx + bw + 3, by + 1, 4, 4);
      }
      if (e.shockTimer > 0) {
        g.fillStyle(0xffe859, 1);
        g.fillRect(bx + (bw >> 1) - 2, by - 6, 4, 4);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const map = this.mapDef!;
    const diff = this.diffDef!;
    const state = this.runState!;
    const wave1DmgRelief = state.wave === 1 ? 0.86 : 1.0;
    const waveDmgScale = this.getWaveDmgScale(state.wave) * diff.enemyDmgMult * wave1DmgRelief * (1 + state.pactEnemyDmgBonus);
    const waveSpeedMult = this.getWaveSpeedScale(state.wave);
    const projSpeedMult = 1 + Math.min(0.32, (state.wave - 1) * 0.015 + this.getWaveStage(state.wave) * 0.03);
    const speedPactMult = 1 + state.pactEnemySpeedBonus;
    const nowSec = this.time.now / 1000;

    for (let idx = this.enemies.length - 1; idx >= 0; idx--) {
      const e = this.enemies[idx];
      if (!e || !e.alive || !this.active) continue;

      if (e.lifeLeft !== undefined) {
        e.lifeLeft -= dt;
        if (e.lifeLeft <= 0) {
          if (e.def.role === 'goblin_loot') {
            this.spawnFloatingText(e.x, e.y - 22, t('哥布林溜走了！', 'Goblin escaped!'), '#ffd54a', 14, true);
          } else if (e.isClone) {
            this.spawnDeathBurst(e.x, e.y, 0x54f0ff, 8);
          }
          this.removeEnemyAt(e);
          continue;
        }
      }

      if (
        !e.isClone &&
        !e.enraged &&
        (e.def.role === 'elite' || e.def.role === 'miniboss' || e.def.role === 'boss') &&
        e.hp <= e.maxHp * 0.5
      ) {
        e.enraged = true;
        sound.eliteAlert();
        this.spawnRingEffect(e.x, e.y, 150, 0xff2946, 0.34);
        this.spawnFloatingText(e.x, e.y - e.def.radius - 20, t('💢 狂暴二阶段！', '💢 ENRAGED!'), '#ff425b', 18, true);
        e.aura?.setStrokeStyle(3.5, 0xff1f44, 1);
        if (e.def.role === 'boss' && this.mapDef) {
          for (let k = 0; k < 3; k++) {
            const sa = (k / 3) * Math.PI * 2;
            const pool = this.mapDef.enemyPool;
            this.scheduleEnemySpawn(
              pool[Math.min(pool.length - 1, k + 1)],
              Phaser.Math.Clamp(e.x + Math.cos(sa) * 120, 80, this.mapDef.arenaWidth - 80),
              Phaser.Math.Clamp(e.y + Math.sin(sa) * 120, 80, this.mapDef.arenaHeight - 80)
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
          this.damageEnemy(e, tickDmg, false, 0, 0, true, 'poison');
          if (!e.alive || e.hp <= 0) continue;
        }
      }

      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowFactor = 1;
      }

      if (e.shockTimer > 0) {
        e.shockTimer -= dt;
        e.shockSparkAccum -= dt;
        if (e.shockSparkAccum <= 0) {
          e.shockSparkAccum = 0.28 + Math.random() * 0.2;
          const a = Math.random() * Math.PI * 2;
          const rad = e.def.radius * 0.95;
          const p1x = e.x + Math.cos(a) * rad;
          const p1y = e.y + Math.sin(a) * rad;
          const p2x = e.x + Math.cos(a + 1.8) * rad;
          const p2y = e.y + Math.sin(a + 1.8) * rad;
          this.vfx.spawnTether(p1x, p1y, p2x, p2y, 0x6ceeff, { width: 2.2, jagged: true, duration: 0.16 });
        }
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0 && e.sprite.active) {
          if (e.isClone) e.sprite.setTint(0x88f7ff);
          else if (e.poisonTimer > 0) e.sprite.setTint(0x7ef569);
          else if (e.slowTimer > 0) e.sprite.setTint(0x7ae8ff);
          else e.sprite.clearTint();
        }
      }

      const baseScale =
        e.def.scale *
        (e.def.role === 'boss' ? 0.78 : e.def.role === 'miniboss' || e.def.role === 'elite' ? 0.82 : 0.84) *
        (e.isClone ? 0.85 : e.isSplitChild ? 0.66 : 1);
      if (e.squashTimer > 0) {
        e.squashTimer = Math.max(0, e.squashTimer - dt);
        const sq = (e.squashTimer / 0.12) * 0.2;
        e.sprite.setScale(baseScale * (1 + sq), baseScale * (1 - sq * 0.78));
      } else {
        e.sprite.setScale(baseScale, baseScale);
      }
      if (Math.abs(e.hitTilt) > 0.004) {
        e.hitTilt *= Math.pow(0.004, dt);
        e.sprite.setRotation(e.hitTilt);
      } else if (e.hitTilt !== 0) {
        e.hitTilt = 0;
        e.sprite.setRotation(0);
      }

      e.vx *= Math.pow(0.06, dt);
      e.vy *= Math.pow(0.06, dt);

      const dx = this.playerX - e.x;
      const dy = this.playerY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;

      // Active spiral barrage stream for Bosses / Mini-Bosses
      if (e.spiralLeft && e.spiralLeft > 0 && e.stunTimer <= 0) {
        e.spiralLeft -= dt;
        e.spiralAccum = (e.spiralAccum ?? 0) - dt;
        const ringSpin = (this.time.now / 180) % (Math.PI * 2);
        this.fxGfx.lineStyle(2.4, e.def.projectileColor ?? e.def.color, 0.72);
        this.fxGfx.strokeCircle(e.x, e.y, e.def.radius + 14 + Math.sin(ringSpin * 3) * 4);
        if (e.spiralAccum <= 0) {
          e.spiralAccum = 0.13;
          e.spiralAngle = (e.spiralAngle ?? 0) + 0.36;
          const arms = e.enraged ? 4 : 3;
          const projDmg = Math.round(e.def.damage * 0.88 * waveDmgScale);
          for (let arm = 0; arm < arms; arm++) {
            const ang = e.spiralAngle + (arm / arms) * Math.PI * 2;
            this.spawnEnemyProjectile(
              e.x,
              e.y,
              ang,
              255 * projSpeedMult,
              projDmg,
              e.def.projectileColor ?? e.def.color
            );
          }
        }
      }

      if (e.def.role === 'totem_ward') {
        const owner = this.enemies.find((b) => b.alive && b.id === e.ownerBossId);
        if (owner) {
          const pulseA = 0.45 + Math.sin(this.time.now / 110) * 0.25;
          this.fxGfx.lineStyle(5.5, 0x4df59c, pulseA * 0.5);
          this.fxGfx.lineBetween(e.x, e.y - 16, owner.x, owner.y);
          this.fxGfx.lineStyle(2.2, 0xe2fff0, pulseA);
          this.fxGfx.lineBetween(e.x, e.y - 16, owner.x, owner.y);
          owner.hp = Math.min(owner.maxHp, owner.hp + owner.maxHp * 0.016 * dt);
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiTimer = 1.6;
            this.spawnRingEffect(e.x, e.y, 64, 0x58ffb2, 0.25);
            this.spawnFloatingText(owner.x, owner.y - owner.def.radius - 16, `+${Math.round(owner.maxHp * 0.025)} HP`, '#58ffb2', 13, false);
          }
        } else {
          this.removeEnemyAt(e);
          continue;
        }
      } else if (e.stunTimer > 0) {
        e.stunTimer -= dt;
      } else {
        const enrageSpd = e.enraged ? 1.22 : 1.0;
        const childSpd = e.isSplitChild ? 1.28 : 1.0;
        const effSpeed = e.def.speed * waveSpeedMult * speedPactMult * enrageSpd * childSpd * e.slowFactor;
        e.aiTimer -= dt;

        if (e.def.role === 'goblin_loot') {
          const fleeAngle = Math.atan2(e.y - this.playerY, e.x - this.playerX) + Math.sin(this.time.now / 400) * 0.85;
          e.x += Math.cos(fleeAngle) * effSpeed * dt;
          e.y += Math.sin(fleeAngle) * effSpeed * dt;
        } else if (e.state === 'blink_prep') {
          e.stateTimer -= dt;
          const bx = e.blinkTargetX ?? this.playerX;
          const by = e.blinkTargetY ?? this.playerY;
          const frac = 1 - Math.max(0, e.stateTimer) / 0.72;
          this.telegraphGfx.lineStyle(2.5, 0xff2e5c, 0.85);
          this.telegraphGfx.lineBetween(e.x, e.y, bx, by);
          this.telegraphGfx.strokeCircle(bx, by, 92);
          this.telegraphGfx.fillStyle(0xff2e5c, 0.22);
          this.telegraphGfx.fillCircle(bx, by, 92 * frac);
          if (e.stateTimer <= 0) {
            this.spawnRingEffect(e.x, e.y, 72, e.def.color, 0.22);
            e.x = bx;
            e.y = by;
            sound.dash();
            this.spawnRingEffect(e.x, e.y, 108, 0xff335c, 0.3);
            this.pixelLighting.addFlash(e.x, e.y, 185, 0xff335c, 0.8, 0.24);
            this.livingWorld.applyShockwaveImpulse(e.x, e.y, 130, 0.9);
            const bdx = e.x - this.playerX;
            const bdy = e.y - this.playerY;
            if (bdx * bdx + bdy * bdy <= 98 * 98) {
              this.damagePlayer(Math.round(e.def.damage * 1.15 * waveDmgScale), e.x, e.y);
            }
            const blades = e.enraged ? 12 : 8;
            for (let k = 0; k < blades; k++) {
              const ba = (k / blades) * Math.PI * 2;
              this.spawnEnemyProjectile(e.x, e.y, ba, 265 * projSpeedMult, Math.round(e.def.damage * 0.9 * waveDmgScale), e.def.projectileColor ?? 0xff476e);
            }
            e.state = 'chase';
            e.aiTimer = (e.def.role === 'boss' ? 2.1 : 2.6) * (e.enraged ? 0.75 : 1);
          }
        } else if (e.state === 'telegraph') {
          e.stateTimer -= dt;
          this.telegraphGfx.lineStyle(4, 0xff3b4d, 0.82);
          this.telegraphGfx.lineBetween(e.x, e.y, e.x + e.chargeDirX * 320, e.y + e.chargeDirY * 320);
          if (e.stateTimer <= 0) {
            e.state = 'charge';
            e.stateTimer = e.def.role === 'boss' || e.def.role === 'miniboss' ? 0.52 : 0.44;
          }
        } else if (e.state === 'charge') {
          e.stateTimer -= dt;
          const mult = e.def.role === 'boss' || e.def.role === 'miniboss' ? 3.1 : 2.65;
          e.x += e.chargeDirX * effSpeed * mult * dt;
          e.y += e.chargeDirY * effSpeed * mult * dt;
          if (e.stateTimer <= 0) {
            e.state = 'chase';
            e.aiTimer = (e.def.role === 'boss' ? 2.0 : e.def.role === 'miniboss' ? 2.4 : 2.9) * (e.enraged ? 0.72 : 1);
          }
        } else {
          if (e.def.role === 'shooter') {
            if (dist > 280) {
              e.x += dirX * effSpeed * dt;
              e.y += dirY * effSpeed * dt;
            } else if (dist < 165) {
              e.x -= dirX * effSpeed * 0.6 * dt;
              e.y -= dirY * effSpeed * 0.6 * dt;
            }
            if (e.aiTimer <= 0 && dist < 500) {
              e.aiTimer = 2.1 + Math.random() * 0.7;
              this.spawnEnemyProjectile(e.x, e.y, Math.atan2(dy, dx), 275 * projSpeedMult, Math.round(e.def.damage * waveDmgScale), e.def.projectileColor ?? 0xd46bff);
            }
          } else if (e.def.role === 'healer') {
            if (dist > 270) {
              e.x += dirX * effSpeed * dt;
              e.y += dirY * effSpeed * dt;
            } else if (dist < 170) {
              e.x -= dirX * effSpeed * 0.65 * dt;
              e.y -= dirY * effSpeed * 0.65 * dt;
            }
            if (e.aiTimer <= 0) {
              e.aiTimer = 2.9 + Math.random() * 0.6;
              const healR = 185;
              const healRSq = healR * healR;
              this.spawnRingEffect(e.x, e.y, healR, 0x6bffa8, 0.3);
              let healedAny = false;
              const healNear = this.enemyHash.queryRadius(e.x, e.y, healR, this.scratchEnemies);
              for (let hi = 0; hi < healNear.length; hi++) {
                const allyE = healNear[hi];
                if (!allyE.alive || allyE.id === e.id || allyE.hp >= allyE.maxHp || allyE.isClone) continue;
                const hdx = e.x - allyE.x;
                const hdy = e.y - allyE.y;
                if (hdx * hdx + hdy * hdy <= healRSq) {
                  const pct = allyE.def.role === 'boss' || allyE.def.role === 'miniboss' ? 0.025 : 0.16;
                  allyE.hp = Math.min(allyE.maxHp, allyE.hp + Math.max(8, Math.round(allyE.maxHp * pct)));
                  healedAny = true;
                }
              }
              if (healedAny) {
                this.spawnFloatingText(e.x, e.y - 24, t('✨ 群体治疗!', '✨ Heal Pulse!'), '#6bffa8', 12, false);
              } else if (dist < 480) {
                this.spawnEnemyProjectile(e.x, e.y, Math.atan2(dy, dx), 255 * projSpeedMult, Math.round(e.def.damage * waveDmgScale), e.def.projectileColor ?? 0x7eff9c);
              }
            }
          } else if (e.def.role === 'blinker') {
            e.x += dirX * effSpeed * dt;
            e.y += dirY * effSpeed * dt;
            if (e.aiTimer <= 0 && dist < 380 && dist > 115) {
              e.aiTimer = 3.2 + Math.random() * 0.8;
              this.spawnRingEffect(e.x, e.y, 40, e.def.color, 0.2);
              const flankA = Math.atan2(dy, dx) + (Math.random() < 0.5 ? 0.55 : -0.55);
              e.x = Phaser.Math.Clamp(e.x + Math.cos(flankA) * 135, 65, map.arenaWidth - 65);
              e.y = Phaser.Math.Clamp(e.y + Math.sin(flankA) * 135, 65, map.arenaHeight - 65);
              this.spawnRingEffect(e.x, e.y, 46, e.def.color, 0.22);
            }
          } else if (e.def.role === 'charger') {
            e.x += dirX * effSpeed * dt;
            e.y += dirY * effSpeed * dt;
            if (e.aiTimer <= 0 && dist < 295 && dist > 72) {
              e.state = 'telegraph';
              e.stateTimer = 0.5;
              e.chargeDirX = dirX;
              e.chargeDirY = dirY;
            }
          } else if (e.def.role === 'bomber') {
            e.x += dirX * effSpeed * dt;
            e.y += dirY * effSpeed * dt;
            if (dist < 66) {
              this.triggerBomberExplosion(e);
              continue;
            }
          } else if (e.def.role === 'elite' || e.def.role === 'miniboss' || e.def.role === 'boss') {
            e.x += dirX * effSpeed * (e.spiralLeft && e.spiralLeft > 0 ? 0.45 : 1) * dt;
            e.y += dirY * effSpeed * (e.spiralLeft && e.spiralLeft > 0 ? 0.45 : 1) * dt;
            if (e.aiTimer <= 0) {
              if (e.isClone) {
                // Phantom clones fire 3-orb spreads without cloning again
                const baseA = Math.atan2(dy, dx);
                const cloneDmg = Math.max(4, Math.round(e.def.damage * 0.55 * waveDmgScale));
                for (let k = -1; k <= 1; k++) {
                  this.spawnEnemyProjectile(e.x, e.y, baseA + k * 0.26, 250 * projSpeedMult, cloneDmg, 0x54f0ff);
                }
                e.aiTimer = 2.1 + Math.random() * 0.6;
              } else if (e.def.bossSkills && e.def.bossSkills.length > 0) {
                this.castBossSignatureSkill(e, dx, dy, dirX, dirY, waveDmgScale);
              } else {
                const cdScale = e.enraged ? 0.72 : 1.0;
                const roll = Math.random();
                if (roll < 0.4) {
                  e.state = 'telegraph';
                  e.stateTimer = e.enraged ? 0.62 : 0.75;
                  e.chargeDirX = dirX;
                  e.chargeDirY = dirY;
                } else {
                  const count = 9 + (e.enraged ? 3 : 0);
                  const baseA = Math.atan2(dy, dx);
                  for (let k = 0; k < count; k++) {
                    const a = baseA + (k / count) * Math.PI * 2;
                    this.spawnEnemyProjectile(e.x, e.y, a, 235 * projSpeedMult, Math.round(e.def.damage * waveDmgScale), e.def.projectileColor ?? 0xff5a36);
                  }
                  this.spawnRingEffect(e.x, e.y, 78, e.def.color, 0.26);
                  e.aiTimer = 3.0 * cdScale;
                }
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

      // O(1)-neighbor SpatialHash separation (replaces O(N^2) horde scan while keeping anti-stacking!)
      if (e.def.role !== 'totem_ward') {
        const neighbors = this.enemyHash.queryRadius(e.x, e.y, 74, this.scratchEnemies);
        for (let j = 0; j < neighbors.length; j++) {
          const other = neighbors[j];
          if (!other || !other.alive || other.id >= e.id || other.def.role === 'totem_ward') continue;
          const sdx = e.x - other.x;
          if (sdx > 64 || sdx < -64) continue;
          const sdy = e.y - other.y;
          if (sdy > 64 || sdy < -64) continue;
          const minD = (e.def.radius + other.def.radius) * 0.78;
          const dSq = sdx * sdx + sdy * sdy;
          if (dSq < minD * minD) {
            if (dSq < 0.05) {
              e.x += (e.id % 2 === 0 ? 1 : -1) * 4;
              e.y += (other.id % 2 === 0 ? 1 : -1) * 4;
            } else {
              const d = Math.sqrt(dSq);
              const push = (minD - d) * 0.36;
              const nx = (sdx / d) * push;
              const ny = (sdy / d) * push;
              e.x += nx;
              e.y += ny;
              other.x -= nx * 0.5;
              other.y -= ny * 0.5;
            }
          }
        }
      }

      const resolvedE = this.resolvePillarCollisions(e.x, e.y, e.def.radius * 0.85);
      e.x = Phaser.Math.Clamp(resolvedE.x, 54, map.arenaWidth - 54);
      e.y = Phaser.Math.Clamp(resolvedE.y, 54, map.arenaHeight - 54);

      const frame = Math.floor((nowSec + e.animOffset) * 7.5) % 4;
      if (frame !== e.lastFrame) {
        e.lastFrame = frame;
        e.sprite.setTexture(`${e.def.spriteKey}_${frame}`);
      }
      e.sprite.setPosition(e.x, e.y);
      e.sprite.setDepth(this.yDepth(e.y));
      if (e.def.role !== 'totem_ward') e.sprite.setFlipX(this.playerX < e.x);
      e.shadow.setPosition(e.x, e.y + e.def.radius * 0.92 * (e.isSplitChild ? 0.68 : 1));
      e.aura?.setPosition(e.x, e.y + 10);

      const cdx = this.playerX - e.x;
      const cdy = this.playerY - e.y;
      const cRad = e.def.radius + 16;
      if (e.def.damage > 0 && cdx * cdx + cdy * cdy <= cRad * cRad) {
        const contactMult = e.isClone ? 0.55 : e.isSplitChild ? 0.65 : 1;
        this.damagePlayer(Math.max(1, Math.round(e.def.damage * contactMult * waveDmgScale)), e.x, e.y);
      }
    }
  }

  private castBossSignatureSkill(
    e: EnemyEntity,
    dx: number,
    dy: number,
    dirX: number,
    dirY: number,
    waveDmgScale: number
  ): void {
    const map = this.mapDef!;
    const skills = e.def.bossSkills ?? [];
    const cdScale = e.enraged ? 0.74 : 1.0;
    const baseCd = e.def.role === 'boss' ? 2.45 : 2.85;

    // 22% chance to weave a fast linear charge lunge between signature spells
    if (Math.random() < 0.22) {
      e.state = 'telegraph';
      e.stateTimer = e.enraged ? 0.58 : 0.7;
      e.chargeDirX = dirX;
      e.chargeDirY = dirY;
      return;
    }

    const idx = (e.skillIndex ?? 0) % skills.length;
    e.skillIndex = idx + 1;
    let skill: BossSkillId = skills[idx];

    // If mirror_clones is rolled while 2+ clones already exist, or healing_totem while 2+ totems exist, advance to next skill
    const activeClones = this.enemies.filter((c) => c.alive && c.isClone && c.ownerBossId === e.id).length;
    const activeTotems = this.enemies.filter((c) => c.alive && c.def.role === 'totem_ward').length;
    if (skill === 'mirror_clones' && activeClones >= 2 && skills.length > 1) {
      skill = skills[(idx + 1) % skills.length];
    } else if (skill === 'healing_totem' && activeTotems >= 2 && skills.length > 1) {
      skill = skills[(idx + 1) % skills.length];
    }

    switch (skill) {
      case 'mirror_clones': {
        sound.magic();
        const count = e.enraged && e.def.role === 'boss' ? 3 : 2;
        const totalNodes = count + 1;
        const baseA = Math.random() * Math.PI * 2;
        const ringR = 235;
        this.spawnRingEffect(e.x, e.y, 115, 0x54f0ff, 0.34);

        // Reposition real boss to node 0 and spawn deceptive holographic clones at remaining nodes!
        const realPos = this.resolvePillarCollisions(
          Phaser.Math.Clamp(this.playerX + Math.cos(baseA) * ringR, 95, map.arenaWidth - 95),
          Phaser.Math.Clamp(this.playerY + Math.sin(baseA) * ringR, 95, map.arenaHeight - 95),
          e.def.radius
        );
        e.x = realPos.x;
        e.y = realPos.y;
        this.spawnRingEffect(e.x, e.y, 85, e.def.color, 0.28);
        this.spawnFloatingText(e.x, e.y - e.def.radius - 18, t('👥 幻象分身！', '👥 MIRROR CLONES!'), '#54f0ff', 17, true);

        for (let k = 1; k < totalNodes; k++) {
          const ca = baseA + (k / totalNodes) * Math.PI * 2;
          const cPos = this.resolvePillarCollisions(
            Phaser.Math.Clamp(this.playerX + Math.cos(ca) * ringR, 95, map.arenaWidth - 95),
            Phaser.Math.Clamp(this.playerY + Math.sin(ca) * ringR, 95, map.arenaHeight - 95),
            e.def.radius * 0.85
          );
          this.spawnRingEffect(cPos.x, cPos.y, 76, 0x54f0ff, 0.28);
          this.createEnemy(e.def, cPos.x, cPos.y, {
            isClone: true,
            cloneHp: Math.max(80, Math.round(e.maxHp * 0.16)),
            ownerBossId: e.id
          });
        }
        e.aiTimer = (baseCd + 0.6) * cdScale;
        break;
      }

      case 'healing_totem': {
        sound.shrine();
        const totemDef = ENEMIES.boss_soul_totem;
        const count = e.enraged && activeTotems === 0 ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const ta = Math.random() * Math.PI * 2;
          const tx = Phaser.Math.Clamp(e.x + Math.cos(ta) * 165, 110, map.arenaWidth - 110);
          const ty = Phaser.Math.Clamp(e.y + Math.sin(ta) * 165, 110, map.arenaHeight - 110);
          this.spawnRingEffect(tx, ty, 80, 0x58ffb2, 0.32);
          this.createEnemy(totemDef, tx, ty, { ownerBossId: e.id });
        }
        this.spawnFloatingText(e.x, e.y - e.def.radius - 18, t('🗿 噬魂汲取图腾！', '🗿 SOUL TOTEM!'), '#58ffb2', 17, true);
        e.aiTimer = (baseCd + 0.5) * cdScale;
        break;
      }

      case 'blink_ambush': {
        sound.dash();
        const flankA = Math.atan2(this.playerY - e.y, this.playerX - e.x) + (Math.random() < 0.5 ? 0.65 : -0.65);
        const dest = this.resolvePillarCollisions(
          Phaser.Math.Clamp(this.playerX + Math.cos(flankA) * 115, 95, map.arenaWidth - 95),
          Phaser.Math.Clamp(this.playerY + Math.sin(flankA) * 115, 95, map.arenaHeight - 95),
          e.def.radius
        );
        e.blinkTargetX = dest.x;
        e.blinkTargetY = dest.y;
        e.state = 'blink_prep';
        e.stateTimer = 0.72;
        this.spawnFloatingText(e.x, e.y - e.def.radius - 18, t('⚡ 暗影瞬移斩！', '⚡ BLINK STRIKE!'), '#ff4d73', 17, true);
        break;
      }

      case 'spiral_barrage': {
        sound.magic();
        e.spiralLeft = e.enraged ? 1.65 : 1.3;
        e.spiralAccum = 0;
        e.spiralAngle = Math.atan2(dy, dx);
        this.spawnRingEffect(e.x, e.y, 102, e.def.projectileColor ?? e.def.color, 0.3);
        this.spawnFloatingText(e.x, e.y - e.def.radius - 18, t('🌀 螺旋弹幕！', '🌀 SPIRAL BARRAGE!'), '#ffd559', 17, true);
        e.aiTimer = (baseCd + 0.7) * cdScale;
        break;
      }

      case 'gravity_vortex': {
        sound.magic();
        const vx = Phaser.Math.Clamp(this.playerX + (Math.random() - 0.5) * 90, 140, map.arenaWidth - 140);
        const vy = Phaser.Math.Clamp(this.playerY + (Math.random() - 0.5) * 90, 140, map.arenaHeight - 140);
        this.zones.push({
          alive: true,
          kind: 'boss_gravity',
          x: vx,
          y: vy,
          radius: e.def.role === 'boss' ? 148 : 132,
          warnLeft: 1.4,
          warnTotal: 1.4,
          activeLeft: 0.16,
          tickAccum: 0,
          damage: Math.round(e.def.damage * 1.28 * waveDmgScale),
          sourceKey: 'enemy',
          triggered: false
        });
        this.spawnFloatingText(e.x, e.y - e.def.radius - 18, t('🌌 引力坍缩！', '🌌 GRAVITY VORTEX!'), '#d980ff', 17, true);
        e.aiTimer = baseCd * cdScale;
        break;
      }

      case 'meteor_storm': {
        sound.magic();
        const count = (e.def.role === 'boss' ? 5 : 4) + (e.enraged ? 2 : 0);
        for (let k = 0; k < count; k++) {
          const ox = k === 0 ? 0 : (Math.random() - 0.5) * 320;
          const oy = k === 0 ? 0 : (Math.random() - 0.5) * 280;
          this.zones.push({
            alive: true,
            kind: 'enemy_slam',
            x: Phaser.Math.Clamp(this.playerX + ox, 90, map.arenaWidth - 90),
            y: Phaser.Math.Clamp(this.playerY + oy, 90, map.arenaHeight - 90),
            radius: e.def.role === 'boss' ? 84 : 72,
            warnLeft: 0.88 + k * 0.14,
            warnTotal: 0.88 + k * 0.14,
            activeLeft: 0.12,
            tickAccum: 0,
            damage: Math.round(e.def.damage * 1.2 * waveDmgScale),
            sourceKey: 'enemy',
            triggered: false
          });
        }
        this.spawnFloatingText(e.x, e.y - e.def.radius - 18, t('☄️ 天灾陨星阵！', '☄️ METEOR STORM!'), '#ff7b3b', 17, true);
        e.aiTimer = baseCd * cdScale;
        break;
      }
    }
  }

  private triggerBomberExplosion(e: EnemyEntity): void {
    const x = e.x;
    const y = e.y;
    const dmg = Math.round(e.def.damage * (1 + (this.runState!.wave - 1) * 0.13) * this.diffDef!.enemyDmgMult);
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
      sourceKey: 'enemy',
      triggered: false
    });
  }

  private damageEnemy(
    e: EnemyEntity,
    rawDamage: number,
    rawCrit: boolean,
    knockback: number,
    angle: number,
    isDot = false,
    sourceKey = 'skill',
    element: 'none' | 'lightning' | 'fire' | 'frost' | 'poison' = 'none'
  ): void {
    if (!e.alive || e.hp <= 0 || !this.runState || !this.effStats) return;

    const activeHero = getHeroById(this.runState.heroId);
    const crit = activeHero.disableCrit ? false : rawCrit;
    const wasSlowed = e.slowTimer > 0;
    const wasPoisoned = e.poisonTimer > 0;
    const wasShocked = e.shockTimer > 0;

    let dmg = rawDamage;
    if (activeHero.specialTrait === 'pacifist_song' && (e.def.role === 'boss' || e.def.role === 'miniboss')) {
      dmg = Math.round(dmg * 2.8);
    }
    if (this.reaperDomainTimer > 0) {
      dmg = Math.round(dmg * 1.35);
    }
    if (e.def.role === 'elite' || e.def.role === 'miniboss' || e.def.role === 'boss') {
      const slayerStacks = hasRelicSpecial(this.runState, 'boss_slayer');
      if (slayerStacks > 0) dmg = Math.round(dmg * (1 + 0.45 * slayerStacks));
    }

    // Check Executioner & Arcane weapon enchants across all owned copies of this weapon
    const execWpn = this.runState.weapons.find((w) => w.defId === sourceKey && w.enchant?.id === 'executioner');
    if (
      execWpn?.enchant &&
      (e.def.role === 'elite' || e.def.role === 'miniboss' || e.def.role === 'boss' || e.hp / e.maxHp <= 0.35)
    ) {
      const bonus = ENCHANTS.executioner.valuesByTier[execWpn.enchant.tier];
      dmg = Math.round(dmg * (1 + bonus / 100));
    }
    const arcaneWpn = this.runState.weapons.find((w) => w.defId === sourceKey && w.enchant?.id === 'arcane');
    if (arcaneWpn?.enchant && !isDot && this.arcaneEnchantMpCd <= 0) {
      this.arcaneEnchantMpCd = 0.48;
      const mpRef = ENCHANTS.arcane.valuesByTier[arcaneWpn.enchant.tier];
      this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + mpRef);
    }

    const executeStacks = hasRelicSpecial(this.runState, 'execute_low_hp');
    let executed = false;
    if (!isDot && activeHero.specialTrait === 'reaper_execute') {
      const isBossLike = e.def.role === 'boss' || e.def.role === 'miniboss';
      const execThreshold = isBossLike ? 0.12 : this.reaperDomainTimer > 0 ? 0.36 : 0.28;
      if (e.hp / e.maxHp <= execThreshold) {
        dmg = e.hp;
        executed = true;
      }
    }
    if (!executed && !isDot && executeStacks > 0 && e.def.role !== 'boss' && e.def.role !== 'miniboss' && e.hp / e.maxHp <= 0.2) {
      dmg = e.hp;
      executed = true;
    }

    if (executed) {
      this.vfx.spawnEffect('reaper_execute', e.x, e.y, Math.max(48, e.def.radius * 2.1), 0xd075ff, 0.34, { particleScale: 0.6 });
    }

    if (element === 'lightning') {
      e.shockTimer = Math.max(e.shockTimer, 3.2);
    }

    const dealt = Math.min(e.hp, Math.max(1, dmg));
    e.hp -= dmg;
    this.recordDamage(sourceKey, dealt);

    // === ELEMENTAL CHAIN REACTIONS ===
    if (!isDot && this.reactionDepth < 2) {
      // 1. ⚡ Electro-Conduct: Lightning hits Chilled/Poisoned OR Frost/Poison hits Shocked!
      if (
        (element === 'lightning' && (wasSlowed || wasPoisoned)) ||
        ((element === 'frost' || element === 'poison') && wasShocked)
      ) {
        this.reactionDepth += 1;
        const arcColor = element === 'poison' || wasPoisoned ? 0x6bffa8 : 0x5ceeff;
        const nearby = this.enemies
          .filter((o) => o.alive && o.id !== e.id && Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y) <= 240)
          .sort((a, b) => Phaser.Math.Distance.Between(e.x, e.y, a.x, a.y) - Phaser.Math.Distance.Between(e.x, e.y, b.x, b.y))
          .slice(0, 3);
        const nodes: Array<[number, number]> = [[e.x, e.y]];
        const surgeDmg = Math.max(8, Math.round(dmg * 0.46));
        this.vfx.spawnEffect('electro_surge', e.x, e.y, 92, arcColor, 0.34, { secondaryColor: 0xffe86b, particleScale: 0.65 });
        for (const o of nearby) {
          nodes.push([o.x, o.y]);
          o.shockTimer = Math.max(o.shockTimer, 2.5);
          if (o.def.role !== 'boss') o.stunTimer = Math.max(o.stunTimer, 0.32);
          this.damageEnemy(o, surgeDmg, false, 60, Math.atan2(o.y - e.y, o.x - e.x), false, sourceKey, 'none');
        }
        if (nodes.length >= 2) this.vfx.spawnBranchedLightning(nodes, arcColor, 0.34, 0xfff8b3);
        this.spawnFloatingText(e.x, e.y - e.def.radius - 16, t('⚡ 感电连锁!', '⚡ CONDUCT!'), '#6cf2ff', 14, true);
        this.reactionDepth -= 1;
      }
      // 2. 🔥 Toxic Detonation: Fire hits Poisoned!
      else if (element === 'fire' && wasPoisoned) {
        this.reactionDepth += 1;
        e.poisonTimer = Math.max(0.4, e.poisonTimer - 1.5);
        const blastR = 118;
        const blastDmg = Math.max(14, Math.round(dmg * 0.52 + e.poisonDps * 1.4));
        sound.explosion();
        this.vfx.spawnEffect('volcanic_eruption', e.x, e.y, blastR, 0xff7824, 0.42, { secondaryColor: 0x8dff54, particleScale: 0.75 });
        for (const o of [...this.enemies]) {
          if (!o.alive || o.id === e.id) continue;
          if (Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y) <= blastR + o.def.radius) {
            o.poisonTimer = Math.max(o.poisonTimer, 2.5);
            o.poisonDps = Math.max(o.poisonDps, Math.max(10, Math.round(e.poisonDps * 0.85)));
            this.damageEnemy(o, blastDmg, false, 120, Math.atan2(o.y - e.y, o.x - e.x), false, sourceKey, 'none');
          }
        }
        this.spawnFloatingText(e.x, e.y - e.def.radius - 16, t('🔥 毒火爆燃!', '🔥 DETONATE!'), '#ff9438', 15, true);
        this.reactionDepth -= 1;
      }
      // 3. ❄️ Frost Shatter: Chilled enemy is critically hit or killed!
      else if (wasSlowed && (e.hp <= 0 || (crit && Math.random() < 0.3))) {
        this.reactionDepth += 1;
        const shatterR = 115;
        const shatterDmg = Math.max(10, Math.round(dmg * 0.48));
        this.vfx.spawnEffect('frost_shatter', e.x, e.y, shatterR, 0x70ecff, 0.42, { particleScale: 0.8 });
        for (const o of [...this.enemies]) {
          if (!o.alive || o.id === e.id) continue;
          if (Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y) <= shatterR + o.def.radius) {
            o.slowTimer = Math.max(o.slowTimer, 2.0);
            o.slowFactor = Math.min(o.slowFactor || 1, 0.55);
            this.damageEnemy(o, shatterDmg, false, 95, Math.atan2(o.y - e.y, o.x - e.x), false, sourceKey, 'none');
          }
        }
        this.spawnFloatingText(e.x, e.y - e.def.radius - 16, t('❄️ 冰晶碎裂!', '❄️ SHATTER!'), '#88f4ff', 14, true);
        this.reactionDepth -= 1;
      }
    }

    if (!isDot) {
      e.hitFlash = 0.085;
      e.squashTimer = 0.12;
      e.lastHitAngle = angle;
      e.hpShake = crit || executed ? 0.15 : 0.08;
      e.hitTilt = (Math.cos(angle) >= 0 ? 1 : -1) * (crit || executed ? 0.25 : 0.13);
      if (e.sprite.active) e.sprite.setTintFill(0xffffff);
      sound.hit(crit);

      if (crit || executed) {
        this.triggerMicroHitstop(executed ? 0.022 : 0.014);
        this.livingWorld.spawnDebrisBurst(e.x, e.y, executed ? 0xd580ff : 0xffe46b, executed ? 6 : 4, {
          dirAngle: angle,
          spread: 1.05,
          speedMin: 80,
          speedMax: 185,
          sizeMin: 3,
          sizeMax: 5,
          duration: 0.45
        });
        this.pixelLighting.addFlash(e.x, e.y, executed ? 160 : 115, executed ? 0xd580ff : 0xffe46b, 0.58, 0.14);
      } else if (Math.random() < 0.45) {
        this.livingWorld.spawnDebrisBurst(e.x, e.y, e.def.color, 2, {
          dirAngle: angle,
          spread: 0.9,
          speedMin: 60,
          speedMax: 135,
          sizeMin: 2,
          sizeMax: 4,
          duration: 0.36
        });
      }

      if (crit && this.critMpCooldown <= 0) {
        this.critMpCooldown = 0.45;
        const hero = getHeroById(this.runState.heroId);
        const mpGain = hero.specialTrait === 'assassin_crit' ? 1.8 : 0.6;
        this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + mpGain);
      }

      // Cyber Ninja passive: every 8 critical hits calls an Orbital Ion Laser strike!
      if (crit && this.reactionDepth < 1 && activeHero.specialTrait === 'cyber_overclock') {
        this.cyberCritCounter += 1;
        if (this.cyberCritCounter >= 8) {
          this.cyberCritCounter = 0;
          const beamTarget = this.enemies.filter((o) => o.alive).sort((a, b) => b.hp - a.hp)[0] ?? e;
          if (beamTarget && beamTarget.alive) {
            this.reactionDepth += 1;
            const ionDmg = Math.round((64 + this.effStats.rangedDamage * 2.8 + this.effStats.magicDamage * 2.2) * (1 + this.effStats.damagePct / 100));
            this.vfx.spawnSkyBeam(beamTarget.x, beamTarget.y, 92, 0x3df5ff, { width: 20, height: 320, secondaryColor: 0xff4dff, duration: 0.34 });
            this.vfx.spawnEffect('cyber_glitch', beamTarget.x, beamTarget.y, 92, 0x3df5ff, 0.34, { particleScale: 0.65 });
            sound.explosion();
            for (const o of [...this.enemies]) {
              if (!o.alive) continue;
              if (Phaser.Math.Distance.Between(beamTarget.x, beamTarget.y, o.x, o.y) <= 88 + o.def.radius) {
                this.damageEnemy(o, ionDmg, false, 110, Math.atan2(o.y - beamTarget.y, o.x - beamTarget.x), false, 'skill', 'lightning');
              }
            }
            this.reactionDepth -= 1;
          }
        }
      }

      // Ranged (4+) Synergy Proc: Crits ricochet a bonus emerald splinter arrow!
      if (crit && this.reactionDepth < 1 && (this.activeSynergyCounts.ranged ?? 0) >= 4 && Math.random() < 0.38) {
        const other = this.enemies.find(
          (o) => o.alive && o.id !== e.id && Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y) <= 270
        );
        if (other) {
          this.reactionDepth += 1;
          const ang = Math.atan2(other.y - e.y, other.x - e.x);
          this.spawnPlayerProjectile({
            sourceKey,
            x: e.x,
            y: e.y,
            angle: ang,
            speed: 740,
            radius: 4.5,
            damage: Math.max(5, Math.round(dmg * 0.48)),
            crit: false,
            knockback: 40,
            pierce: 1,
            life: 0.42,
            color: 0x52e890
          });
          this.reactionDepth -= 1;
        }
      }

      // Plague Doctor passive: every direct hit applies strong poison!
      if (getHeroById(this.runState.heroId).specialTrait === 'plague_contagion') {
        const pdps = Math.round((16 + this.effStats.magicDamage * 1.9) * (1 + this.effStats.damagePct / 100));
        e.poisonTimer = Math.max(e.poisonTimer, 4.0);
        e.poisonDps = Math.max(e.poisonDps, pdps);
      }

      const kbResist = e.def.role === 'boss' ? 0.07 : e.def.role === 'elite' ? 0.2 : e.def.role === 'tank' ? 0.4 : 1.0;
      if (knockback > 0) {
        e.vx += Math.cos(angle) * knockback * kbResist;
        e.vy += Math.sin(angle) * knockback * kbResist;
      }

      const lsMult = this.bloodMoonTimer > 0 || this.undyingTimer > 0 ? 2 : 1;
      const lsRate = this.effStats.lifesteal * lsMult;
      if (lsRate > 0 && this.lifestealCooldown <= 0) {
        if (Math.random() * 100 < lsRate) {
          this.lifestealCooldown = 0.34;
          this.healPlayer(lsMult, false);
          // Bloodmancer passive: every lifesteal proc fires a piercing crimson Blood Blade!
          if (this.reactionDepth < 2 && getHeroById(this.runState.heroId).specialTrait === 'blood_pact') {
            const nearest = this.findNearestEnemy(this.playerX, this.playerY, 420);
            if (nearest) {
              this.reactionDepth += 1;
              const bladeDmg = Math.round((24 + this.effStats.magicDamage * 1.6 + this.effStats.meleeDamage * 1.4) * (1 + this.effStats.damagePct / 100));
              this.spawnPlayerProjectile({
                sourceKey: 'skill',
                x: this.playerX,
                y: this.playerY,
                angle: Math.atan2(nearest.y - this.playerY, nearest.x - this.playerX),
                speed: 680,
                radius: 8,
                damage: bladeDmg,
                crit: Math.random() * 100 < this.effStats.critChance,
                knockback: 75,
                pierce: 2,
                life: 0.6,
                color: 0xff2b55
              });
              this.reactionDepth -= 1;
            }
          }
        }
      }

      if (this.reactionDepth < 2 && crit && hasRelicSpecial(this.runState, 'chain_spark') > 0 && Math.random() < 0.38) {
        this.reactionDepth += 1;
        const sparkDmg = Math.max(6, Math.round(dmg * 0.45));
        this.castChainLightning(e.x, e.y, e, sparkDmg, false, 3, 0x73e0ff, 'relic');
        this.reactionDepth -= 1;
      }
    }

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
    if (!e.alive || !this.runState || !this.effStats) return;
    const x = e.x;
    const y = e.y;
    const def = e.def;
    const isClone = Boolean(e.isClone);
    const isSplitChild = Boolean(e.isSplitChild);
    const killedId = e.id;
    const wasPoisoned = e.poisonTimer > 0;
    const wasSlowed = e.slowTimer > 0;
    const prevPoisonDps = e.poisonDps;
    const hitAngle = e.lastHitAngle;

    this.removeEnemyAt(e);

    // Phantom Boss Clones puff into cyan smoke without fake loot/quest inflation!
    if (isClone) {
      sound.hit(true);
      this.spawnRingEffect(x, y, 62, 0x54f0ff, 0.24);
      this.spawnDeathBurst(x, y, 0x54f0ff, 12);
      this.livingWorld.spawnDebrisBurst(x, y, 0x54f0ff, 7, { dirAngle: hitAngle, spread: Math.PI * 2 });
      this.pixelLighting.addFlash(x, y, 165, 0x54f0ff, 0.72, 0.22);
      this.spawnFloatingText(x, y - 20, t('✨ 幻象破灭！', '✨ Clone Shattered!'), '#7ef9ff', 14, true);
      return;
    }

    // If a real Boss or Mini-Boss dies, immediately shatter its remaining clones & totems!
    if (def.role === 'boss' || def.role === 'miniboss') {
      for (const sub of [...this.enemies]) {
        if (sub.alive && sub.ownerBossId === killedId) {
          this.spawnDeathBurst(sub.x, sub.y, 0x54f0ff, 8);
          this.removeEnemyAt(sub);
        }
      }
    }

    // Splitter monsters divide into 2 agile hatchlings on first death!
    if (def.role === 'splitter' && !isSplitChild && this.mapDef && this.enemies.length < 148) {
      for (const side of [-1, 1]) {
        const sx = Phaser.Math.Clamp(x + side * 22, 65, this.mapDef.arenaWidth - 65);
        const sy = Phaser.Math.Clamp(y + (Math.random() - 0.5) * 20, 65, this.mapDef.arenaHeight - 65);
        this.createEnemy(def, sx, sy, { isSplitChild: true });
      }
      this.spawnRingEffect(x, y, 52, def.color, 0.22);
    }

    this.runState.kills += 1;
    this.waveKills += 1;
    this.combo += 1;
    this.comboTimer = this.comboMaxTime;
    if (this.combo > this.runState.maxCombo) this.runState.maxCombo = this.combo;

    // 50-Combo Fever Rush: rewards aggressive play with 6s speed & attack speed surge!
    if (this.combo > 0 && this.combo % 50 === 0) {
      this.feverTimer = 6.0;
      sound.shrine();
      this.vfx.spawnEffect('solar_nova', this.playerX, this.playerY, 155, 0xffd54a, 0.45);
      this.spawnFloatingText(
        this.playerX,
        this.playerY - 42,
        t(`🔥 ${this.combo} 连杀狂热！攻速+18% · 移速+15%`, `🔥 ${this.combo}x FEVER! +18% AtkSpd · +15% Spd`),
        '#ffe066',
        17,
        true
      );
    }

    // Mythic Relic: Bloodglass Reset Hourglass — every 12 kills shaves 1.2s off Skill & Ult CDs!
    const killCdrStacks = hasRelicSpecial(this.runState, 'kill_cdr');
    if (killCdrStacks > 0) {
      this.killCdrCounter += 1;
      if (this.killCdrCounter >= 12) {
        this.killCdrCounter = 0;
        const cut = 1.2 * killCdrStacks;
        this.skillCooldownLeft = Math.max(0, Number((this.skillCooldownLeft - cut).toFixed(2)));
        this.ultCooldownLeft = Math.max(0, Number((this.ultCooldownLeft - cut).toFixed(2)));
        this.spawnFloatingText(this.playerX, this.playerY - 26, t(`⏳ 冷却 -${cut.toFixed(1)}s`, `⏳ CD -${cut.toFixed(1)}s`), '#d699ff', 13, false);
      }
    }

    const isMajorKill = def.role === 'elite' || def.role === 'miniboss' || def.role === 'boss';
    if (isMajorKill) {
      this.runState.elitesKilled += 1;
      if (def.role === 'boss' && this.runState.wave >= 10 && this.runState.hp / Math.max(1, this.effStats.maxHp) <= 0.15) {
        this.runState.killedBossUnder15PctHp = true;
      }
      this.hitstopTimer = 0.024;
      this.shakeCamera(240, 0.012);
      sound.explosion();
      this.pixelLighting.addFlash(x, y, def.role === 'boss' ? 300 : 230, def.color, 0.96, 0.38);
      this.livingWorld.applyShockwaveImpulse(x, y, def.role === 'boss' ? 230 : 165, 1.15);
    }

    // Necromancer passive & Reaper kill-scaling live refresh
    const killHero = getHeroById(this.runState.heroId);
    if (killHero.specialTrait === 'reaper_execute' && this.runState.kills % 10 === 0) {
      this.effStats = computeEffectiveStats(this.runState);
    }
    if (killHero.specialTrait === 'necro_summon' && Math.random() < 0.26) {
      const skelDmg = Math.round((36 + this.effStats.magicDamage * 2.2) * (1 + this.effStats.damagePct / 100));
      this.spawnAlly('skeleton', x, y, skelDmg, 8.5, 'skill');
    }

    this.spawnDeathBurst(x, y, def.color, isMajorKill || def.role === 'goblin_loot' ? 16 : 6);

    // Directional 2.5D pixel shatter chunks & persistent fading battleground scars
    this.livingWorld.spawnDebrisBurst(x, y, def.color, isMajorKill ? 14 : 5, {
      dirAngle: hitAngle,
      spread: isMajorKill ? Math.PI * 2 : 1.5,
      speedMin: 75,
      speedMax: isMajorKill ? 245 : 190,
      sizeMin: isMajorKill ? 4 : 3,
      sizeMax: isMajorKill ? 7 : 5,
      duration: isMajorKill ? 0.92 : 0.64
    });
    const hazard = this.mapDef?.hazardType;
    const scarKind = wasSlowed
      ? 'frost'
      : wasPoisoned
      ? 'toxic'
      : hazard === 'lava'
      ? 'scorch'
      : hazard === 'void'
      ? 'void'
      : 'ichor';
    const scarCol = wasSlowed
      ? 0x70ecff
      : wasPoisoned
      ? 0x4ae052
      : hazard === 'lava'
      ? 0x26120c
      : hazard === 'void'
      ? 0x7c3aed
      : def.color;
    this.livingWorld.addGroundScar(x, y, isMajorKill ? 42 : Math.max(14, def.radius * 0.92), scarKind, scarCol, isMajorKill ? 18 : 11);

    // Plague Doctor passive: poisoned enemies explode into contagious plague clouds on death!
    if (this.reactionDepth < 2 && wasPoisoned && killHero.specialTrait === 'plague_contagion') {
      this.reactionDepth += 1;
      const cloudR = 135 * (1 + this.effStats.rangePct / 100);
      const cloudDmg = Math.max(18, Math.round(prevPoisonDps * 1.35));
      this.vfx.spawnEffect('plague_burst', x, y, cloudR, 0x54f07a, 0.4, { particleScale: 0.7 });
      let tethers = 0;
      for (const other of [...this.enemies]) {
        if (!other.alive || other.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(x, y, other.x, other.y) <= cloudR + other.def.radius) {
          if (tethers < 5) {
            this.vfx.spawnTether(x, y, other.x, other.y, 0x54f07a, { width: 3, duration: 0.3 });
            tethers += 1;
          }
          other.poisonTimer = Math.max(other.poisonTimer, 4.0);
          other.poisonDps = Math.max(other.poisonDps, prevPoisonDps);
          this.damageEnemy(other, cloudDmg, false, 60, Math.atan2(other.y - y, other.x - x), true, 'skill', 'poison');
        }
      }
      this.reactionDepth -= 1;
    }

    const explodeStacks = hasRelicSpecial(this.runState, 'explosive_death');
    if (this.reactionDepth < 2 && explodeStacks > 0 && Math.random() < 0.38) {
      this.reactionDepth += 1;
      const boomR = 88;
      const boomDmg = Math.round((26 + this.runState.wave * 5) * explodeStacks);
      this.vfx.spawnEffect('volcanic_eruption', x, y, boomR, 0xff6229, 0.32, { particleScale: 0.5 });
      sound.explosion();
      for (const other of [...this.enemies]) {
        if (!other.alive || other.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(x, y, other.x, other.y) <= boomR + other.def.radius) {
          this.damageEnemy(other, boomDmg, false, 90, Math.atan2(other.y - y, other.x - x), true, 'relic', 'fire');
        }
      }
      this.reactionDepth -= 1;
    }

    if (def.role === 'goblin_loot') {
      this.runState.goblinsKilled += 1;
      sound.shrine();
      this.spawnFloatingText(x, y - 30, t('💰 宝藏爆仓！', '💰 Jackpot!'), '#ffe047', 19, true);
      const coinVal = 4 + Math.floor(this.runState.wave * 0.4);
      for (let k = 0; k < 6; k++) {
        this.spawnPickup('gold', x + (Math.random() - 0.5) * 65, y + (Math.random() - 0.5) * 65, coinVal);
      }
      for (let k = 0; k < 2; k++) {
        this.spawnPickup('mana', x + (Math.random() - 0.5) * 50, y + (Math.random() - 0.5) * 50, 18);
      }
      this.spawnPickup('heart', x, y, 18);
    } else {
      const isMajorTarget = def.role === 'elite' || def.role === 'miniboss' || def.role === 'boss';
      const w = this.runState.wave;
      // Balanced kill-volume economy throttling: keeps waves rewarding without 2000g/3000xp floods!
      let goldDropProb = 1.0;
      let xpDropProb = 1.0;
      if (!isMajorTarget) {
        const soft1 = 36 + w * 6;
        const soft2 = 85 + w * 10;
        if (this.waveKills <= soft1) {
          goldDropProb = 0.82;
          xpDropProb = 0.88;
        } else if (this.waveKills <= soft2) {
          goldDropProb = 0.38;
          xpDropProb = 0.44;
        } else {
          goldDropProb = 0.15;
          xpDropProb = 0.2;
        }
      }

      const eventGoldMult =
        this.waveEvent === 'blood_moon' ? 1.3 : this.waveEvent === 'bounty' ? 1.28 : 1.0;
      let goldVal = Math.max(
        1,
        Math.round(def.goldValue * (isMajorTarget ? 0.78 : 0.72) * eventGoldMult)
      );
      if (killHero.goldDropMult && killHero.goldDropMult !== 1) {
        goldVal = Math.max(1, Math.round(goldVal * killHero.goldDropMult));
      }
      if (this.midasTouchTimer > 0) {
        goldVal = Math.max(2, Math.round(goldVal * 1.65));
        if (Math.random() < 0.25) {
          this.spawnPickup('heart', x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20, 8);
        }
      }
      const xpVal = Math.max(1, Math.round(def.xpValue * (isMajorTarget ? 0.82 : 0.74)));

      if (Math.random() < xpDropProb) {
        this.spawnPickup('xp', x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 14, xpVal);
      }

      const shouldDropGold = Math.random() < goldDropProb;
      if (shouldDropGold || this.runState.bankedScavengerGold > 0) {
        let dropGold = shouldDropGold ? goldVal : 0;
        if (this.runState.bankedScavengerGold > 0) {
          const take = Math.min(this.runState.bankedScavengerGold, Math.max(2, goldVal));
          this.runState.bankedScavengerGold -= take;
          this.waveBankedReturned += take;
          dropGold += take;
        }
        if (dropGold > 0) {
          this.spawnPickup('gold', x + (Math.random() - 0.5) * 18, y + (Math.random() - 0.5) * 18, dropGold);
        }
      }

      const manaDropChance = this.waveEvent === 'mana_storm' ? 0.2 : this.waveEvent === 'mana_drought' ? 0.05 : 0.09;
      if (Math.random() < manaDropChance || def.role === 'elite') {
        this.spawnPickup('mana', x + (Math.random() - 0.5) * 22, y + (Math.random() - 0.5) * 22, 10);
      }
      if (Math.random() < 0.03) {
        this.spawnPickup('heart', x, y, 12);
      }
      if (def.role === 'elite' || def.role === 'miniboss') {
        this.spawnPickup('chest', x, y, 1);
        if (def.role === 'miniboss') {
          for (let k = 0; k < 4; k++) {
            this.spawnPickup('gold', x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60, 5 + Math.floor(w * 0.4));
          }
          for (let k = 0; k < 2; k++) {
            this.spawnPickup('mana', x + (Math.random() - 0.5) * 46, y + (Math.random() - 0.5) * 46, 18);
          }
          this.spawnPickup('heart', x + 16, y, 18);
          this.showBanner(
            t('🏆 小首领已被讨伐！快拾取掉落的黄金秘宝箱与丰厚战利品！', '🏆 MINI-BOSS DEFEATED! Grab the Golden Chest & loot!'),
            2.8
          );
        } else {
          this.spawnFloatingText(x, y - 28, t('🎁 掉落黄金秘宝箱！', '🎁 Golden Chest Dropped!'), '#ffcf40', 17, true);
        }
      }
    }
  }

  private removeEnemyAt(e: EnemyEntity): void {
    if (!e.alive) return;
    e.alive = false;
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);
    this.releaseEnemySprite(e.sprite);
    this.releaseEnemyShadow(e.shadow);
    e.aura?.destroy();
    e.telegraphGfx?.destroy();
    e.telegraphGfx = undefined;
  }

  private damagePlayer(rawDmg: number, sourceX: number, sourceY: number): void {
    if (!this.active || !this.runState || !this.effStats) return;

    // PERFECT DODGE Counter! Dodging through an attack during the 0.27s window refunds MP & boosts Crit/Speed!
    if (this.perfectDodgeWindow > 0) {
      this.perfectDodgeWindow = 0;
      this.perfectDodgeBuffTimer = 2.4;
      const mpRefund = this.waveEvent === 'mana_drought' ? 24 : 14;
      this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + mpRefund);
      this.playerInvuln = Math.max(this.playerInvuln, 0.45);
      sound.shrine();
      this.vfx.spawnEffect('electro_surge', this.playerX, this.playerY, 108, 0xffe46b, 0.34, { particleScale: 0.7 });
      this.pixelLighting.addFlash(this.playerX, this.playerY, 190, 0xffe46b, 0.85, 0.24);
      this.triggerMicroHitstop(0.018);
      this.spawnFloatingText(
        this.playerX,
        this.playerY - 36,
        t(`⚡ 极限闪避! +${mpRefund} MP`, `⚡ PERFECT DODGE! +${mpRefund} MP`),
        '#ffe46b',
        16,
        true
      );
      return;
    }

    if (this.playerInvuln > 0) return;

    const effDodge = Math.min(82, this.effStats.dodge + (this.handlessLotusTimer > 0 ? 35 : 0));
    if (Math.random() * 100 < effDodge) {
      this.playerInvuln = 0.25;
      this.spawnFloatingText(this.playerX, this.playerY - 28, t('闪避!', 'DODGE!'), '#80f0ff', 15, true);
      if (getHeroById(this.runState.heroId).specialTrait === 'bull_explosive') {
        this.triggerBullExplosion(0.95);
      }
      return;
    }

    const bloodMoonDmgMult = this.waveEvent === 'blood_moon' ? 1.15 : 1;
    const armor = this.moltenFurnaceTimer > 0 ? this.effStats.armor * 2 : this.effStats.armor;
    let mult = armor >= 0 ? 100 / (100 + armor * 8) : 1 + Math.abs(armor) * 0.08;
    if (this.paladinSwordsTimer > 0) mult *= 0.7;
    if (this.colossusAvatarTimer > 0) mult *= 0.5;
    let dmg = Math.max(1, Math.round(rawDmg * bloodMoonDmgMult * mult));

    // Absorb with Seraph Shield first!
    if (this.runState.shield > 0) {
      const absorbed = Math.min(this.runState.shield, dmg);
      this.runState.shield -= absorbed;
      dmg -= absorbed;
      if (dmg <= 0) {
        this.playerInvuln = 0.42;
        sound.swing();
        this.pixelLighting.addFlash(this.playerX, this.playerY, 130, 0xffe570, 0.55, 0.16);
        this.spawnFloatingText(this.playerX, this.playerY - 28, t(`护盾 -${absorbed}`, `Shield -${absorbed}`), '#ffe570', 14, true);
        return;
      }
    }

    if (this.undyingTimer > 0) {
      this.runState.hp = Math.max(1, this.runState.hp - dmg);
    } else {
      this.runState.hp = Math.max(0, this.runState.hp - dmg);
    }
    this.waveDamageTaken += dmg;

    this.playerInvuln = 0.52;
    this.heroSquashX = 1.24;
    this.heroSquashY = 0.78;
    sound.playerHurt();
    this.shakeCamera(120, 0.007);
    this.pixelLighting.addFlash(this.playerX, this.playerY, 175, 0xff2e52, 0.78, 0.2);
    this.livingWorld.spawnDebrisBurst(this.playerX, this.playerY, 0xff4d63, 4, {
      dirAngle: Math.atan2(this.playerY - sourceY, this.playerX - sourceX),
      spread: 1.3,
      speedMin: 60,
      speedMax: 150,
      sizeMin: 3,
      sizeMax: 5,
      duration: 0.45
    });
    this.spawnFloatingText(this.playerX, this.playerY - 28, `-${dmg}`, '#ff4d63', 17, true);

    const hero = getHeroById(this.runState.heroId);
    if (hero.specialTrait === 'bull_explosive') {
      this.triggerBullExplosion(1.1);
    } else if (hero.specialTrait === 'slime_split') {
      const miniDmg = Math.round((24 + this.effStats.maxHp * 0.16 + this.effStats.magicDamage * 1.4) * (1 + this.effStats.damagePct / 100));
      this.spawnAlly('mini_slime', this.playerX + (Math.random() - 0.5) * 44, this.playerY + (Math.random() - 0.5) * 44, miniDmg, 11, 'skill');
    }
    const thornStacks = hasRelicSpecial(this.runState, 'thorns');
    if (hero.specialTrait === 'paladin_thorns' || thornStacks > 0) {
      const thornDmg = Math.max(10, Math.round(this.effStats.armor * (2.5 * Math.max(1, thornStacks)) + 14));
      this.vfx.spawnEffect('holy_judgment', this.playerX, this.playerY, 138, 0xffd54f, 0.32, { particleScale: 0.55 });
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.x, e.y) <= 130 + e.def.radius) {
          this.damageEnemy(e, thornDmg, false, 200, Math.atan2(e.y - this.playerY, e.x - this.playerX), false, 'relic');
        }
      }
    }

    if (hasRelicSpecial(this.runState, 'frost_nova_hit') > 0) {
      this.vfx.spawnEffect('frost_shatter', this.playerX, this.playerY, 175, 0x70ecff, 0.4, { particleScale: 0.75 });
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
    this.playerX = Phaser.Math.Clamp(this.playerX + Math.cos(away) * 14, 54, this.mapDef!.arenaWidth - 54);
    this.playerY = Phaser.Math.Clamp(this.playerY + Math.sin(away) * 14, 54, this.mapDef!.arenaHeight - 54);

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
    this.releaseProjSprite(p.sprite);
  }

  private updateProjectiles(dt: number): void {
    const map = this.mapDef!;

    for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
      const p = this.projectiles[pi];
      if (!p || !p.alive || !this.active) continue;

      p.life -= dt;
      p.prevX = p.x;
      p.prevY = p.y;

      if (p.spinSpeed) p.sprite.rotation += p.spinSpeed * dt;

      if (p.boomerangState && p.boomerangMaxLife) {
        if (p.boomerangState === 'out' && p.life <= p.boomerangMaxLife * 0.55) {
          p.boomerangState = 'return';
          p.hitIds.clear();
          if (p.sourceKey === 'void_prism') {
            const blastR = 92 * (1 + (this.effStats?.rangePct ?? 0) / 100);
            this.vfx.spawnEffect('gravity_astrolabe', p.x, p.y, blastR, 0xc97bff, 0.34, { particleScale: 0.6 });
            sound.magic();
            const hits = this.enemyHash.queryRadius(p.x, p.y, blastR + 54, this.scratchAoE);
            for (let hi = 0; hi < hits.length; hi++) {
              const e = hits[hi];
              if (!e.alive) continue;
              const hdx = e.x - p.x;
              const hdy = e.y - p.y;
              const hRad = blastR + e.def.radius;
              if (hdx * hdx + hdy * hdy <= hRad * hRad) {
                this.damageEnemy(e, Math.round(p.damage * 0.85), p.crit, 120, Math.atan2(hdy, hdx), false, p.sourceKey);
              }
            }
          }
        }
        if (p.boomerangState === 'return') {
          const toPlayer = Math.atan2(this.playerY - p.y, this.playerX - p.x);
          p.vx = Math.cos(toPlayer) * 580;
          p.vy = Math.sin(toPlayer) * 580;
          const bdx = p.x - this.playerX;
          const bdy = p.y - this.playerY;
          if (bdx * bdx + bdy * bdy <= 28 * 28) {
            this.removeProjectile(p);
            continue;
          }
        }
      }

      if (p.blackholeTick !== undefined && p.aoeRadius) {
        const pullR = p.aoeRadius;
        const pullRSq = pullR * pullR;
        this.fxGfx.lineStyle(2, 0xc77dff, 0.5);
        this.fxGfx.strokeCircle(p.x, p.y, pullR * (0.85 + Math.sin(this.time.now / 90) * 0.12));
        const bhNear = this.enemyHash.queryRadius(p.x, p.y, pullR + 54, this.scratchAoE);
        for (let hi = 0; hi < bhNear.length; hi++) {
          const e = bhNear[hi];
          if (!e.alive || e.hp <= 0) continue;
          const hdx = p.x - e.x;
          const hdy = p.y - e.y;
          const dSq = hdx * hdx + hdy * hdy;
          if (dSq <= pullRSq && dSq > 64) {
            const d = Math.sqrt(dSq);
            const pullStrength = e.def.role === 'boss' ? 40 : e.def.role === 'elite' ? 95 : 195;
            e.x += (hdx / d) * pullStrength * dt;
            e.y += (hdy / d) * pullStrength * dt;
          }
        }
        p.blackholeTick -= dt;
        if (p.blackholeTick <= 0) {
          p.blackholeTick = 0.34;
          this.damageInteractablesInRadius(p.x, p.y, pullR, p.damage);
          for (let hi = 0; hi < bhNear.length; hi++) {
            const e = bhNear[hi];
            if (!e.alive || e.hp <= 0) continue;
            const hdx = p.x - e.x;
            const hdy = p.y - e.y;
            const hRad = pullR + e.def.radius;
            if (hdx * hdx + hdy * hdy <= hRad * hRad) {
              this.damageEnemy(e, p.damage, p.crit, 0, 0, true, p.sourceKey);
            }
          }
        }
      }

      if (p.homing && p.fromPlayer) {
        const nearest = this.findNearestEnemy(p.x, p.y, 460);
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
      if (p.autoOrient) {
        p.sprite.setRotation(Math.atan2(p.vy, p.vx));
      }

      const out =
        p.life <= 0 ||
        (!p.boomerangState && (p.x < 34 || p.x > map.arenaWidth - 34 || p.y < 34 || p.y > map.arenaHeight - 34));

      if (out) {
        if (p.blackholeTick !== undefined && p.aoeRadius) {
          sound.explosion();
          this.vfx.spawnEffect('gravity_astrolabe', p.x, p.y, p.aoeRadius * 0.95, 0xc77dff, 0.36, { particleScale: 0.65 });
          const endRSq = p.aoeRadius * p.aoeRadius;
          const bhEnd = this.enemyHash.queryRadius(p.x, p.y, p.aoeRadius + 54, this.scratchAoE);
          for (let hi = 0; hi < bhEnd.length; hi++) {
            const e = bhEnd[hi];
            if (!e.alive) continue;
            const hdx = p.x - e.x;
            const hdy = p.y - e.y;
            if (hdx * hdx + hdy * hdy <= endRSq) {
              this.damageEnemy(e, Math.round(p.damage * 1.6), p.crit, 120, Math.atan2(hdy, hdx), false, p.sourceKey);
            }
          }
        }
        this.removeProjectile(p);
        continue;
      }

      if (p.blackholeTick !== undefined) continue;

      if (!p.boomerangState) {
        let hitPillar = false;
        for (let pli = 0; pli < this.pillars.length; pli++) {
          const pil = this.pillars[pli];
          const pdx = p.x - pil.x;
          const pdy = p.y - pil.y;
          const pRad = pil.radius + p.radius * 0.7;
          if (pdx * pdx + pdy * pdy <= pRad * pRad) {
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
        for (let oi = this.interactables.length - 1; oi >= 0; oi--) {
          const obj = this.interactables[oi];
          if (!obj || !obj.alive) continue;
          const odx = p.x - obj.x;
          const ody = p.y - obj.y;
          const oRad = p.radius + obj.radius;
          if (odx * odx + ody * ody <= oRad * oRad) {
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
        const nearEnemies = this.enemyHash.queryRadius(p.x, p.y, p.radius + 54, this.scratchEnemies);
        for (let ei = 0; ei < nearEnemies.length; ei++) {
          const e = nearEnemies[ei];
          if (!e.alive || e.hp <= 0 || p.hitIds.has(e.id)) continue;
          const edx = p.x - e.x;
          const edy = p.y - e.y;
          const eRad = p.radius + e.def.radius;
          if (edx * edx + edy * edy <= eRad * eRad) {
            p.hitIds.add(e.id);
            const hitAngle = Math.atan2(p.vy, p.vx);

            if (p.soulManaGain && this.runState && this.effStats) {
              this.runState.mp = Math.min(this.effStats.maxMp, this.runState.mp + p.soulManaGain);
            }

            if (p.aoeRadius) {
              sound.explosion();
              const projElem: 'none' | 'fire' | 'frost' | 'poison' = p.slowPct
                ? 'frost'
                : p.spawnAcidPool || p.poisonDps
                ? 'poison'
                : p.sourceKey === 'flame_staff' || p.sourceKey === 'dragon_breath'
                ? 'fire'
                : 'none';
              if (projElem === 'frost') {
                this.vfx.spawnEffect('frost_shatter', p.x, p.y, p.aoeRadius, p.color, 0.36, { particleScale: 0.6 });
                this.livingWorld.addGroundScar(p.x, p.y, p.aoeRadius * 0.55, 'frost', 0x70ecff, 8);
              } else if (projElem === 'poison') {
                this.vfx.spawnEffect('plague_burst', p.x, p.y, p.aoeRadius, p.color, 0.34, { particleScale: 0.55 });
                this.livingWorld.addGroundScar(p.x, p.y, p.aoeRadius * 0.55, 'toxic', 0x4ae052, 8);
              } else if (projElem === 'fire') {
                this.vfx.spawnEffect('solar_nova', p.x, p.y, p.aoeRadius, p.color, 0.34, { particleScale: 0.6 });
                this.livingWorld.addGroundScar(p.x, p.y, p.aoeRadius * 0.55, 'scorch', 0x26120c, 10);
              } else {
                this.vfx.spawnEffect('arcane_rune', p.x, p.y, p.aoeRadius, p.color, 0.3, { particleScale: 0.5 });
              }
              if (p.spawnAcidPool) {
                this.zones.push({
                  alive: true,
                  kind: 'player_acid',
                  x: p.x,
                  y: p.y,
                  radius: p.aoeRadius,
                  warnLeft: 0,
                  warnTotal: 0.1,
                  activeLeft: 3.1,
                  tickAccum: 0,
                  damage: Math.max(6, Math.round(p.damage * 0.34)),
                  sourceKey: p.sourceKey,
                  triggered: true
                });
              }
              const aoeNear = this.enemyHash.queryRadius(p.x, p.y, p.aoeRadius + 54, this.scratchAoE);
              for (let ai = 0; ai < aoeNear.length; ai++) {
                const ao = aoeNear[ai];
                if (!ao.alive || ao.hp <= 0) continue;
                const adx = ao.x - p.x;
                const ady = ao.y - p.y;
                const aRad = p.aoeRadius + ao.def.radius;
                if (adx * adx + ady * ady <= aRad * aRad) {
                  this.damageEnemy(ao, p.damage, p.crit, p.knockback, Math.atan2(ady, adx), false, p.sourceKey, projElem);
                  if (p.slowPct && ao.alive && ao.hp > 0 && ao.sprite.active) {
                    ao.slowTimer = Math.max(ao.slowTimer, 2.7);
                    ao.slowFactor = 1 - p.slowPct;
                    ao.sprite.setTint(0x7ae8ff);
                  }
                  if (p.poisonDps && ao.alive && ao.hp > 0) {
                    ao.poisonTimer = 3.2;
                    ao.poisonDps = Math.max(ao.poisonDps, p.poisonDps);
                  }
                }
              }
              destroyed = true;
              break;
            } else {
              const hitElem: 'none' | 'fire' | 'frost' | 'poison' = p.poisonDps
                ? 'poison'
                : p.sourceKey === 'dragon_breath'
                ? 'fire'
                : 'none';
              this.damageEnemy(e, p.damage, p.crit, p.knockback, hitAngle, false, p.sourceKey, hitElem);
              if (p.poisonDps && e.alive && e.hp > 0) {
                e.poisonTimer = 3.0;
                e.poisonDps = Math.max(e.poisonDps, p.poisonDps);
              }

              if (p.bouncesLeft && p.bouncesLeft > 0) {
                let nextTarget: EnemyEntity | null = null;
                let bestDSq = 250 * 250;
                const bounceNear = this.enemyHash.queryRadius(p.x, p.y, 250, this.scratchAoE);
                for (let bi = 0; bi < bounceNear.length; bi++) {
                  const cand = bounceNear[bi];
                  if (!cand.alive || cand.hp <= 0 || p.hitIds.has(cand.id)) continue;
                  const bdx = cand.x - p.x;
                  const bdy = cand.y - p.y;
                  const dSq = bdx * bdx + bdy * bdy;
                  if (dSq < bestDSq) {
                    bestDSq = dSq;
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
        if (destroyed) this.removeProjectile(p);
      } else {
        const pdx = p.x - this.playerX;
        const pdy = p.y - this.playerY;
        const pRad = p.radius + 15;
        if (pdx * pdx + pdy * pdy <= pRad * pRad) {
          this.removeProjectile(p);
          this.damagePlayer(p.damage, p.x, p.y);
        }
      }
    }
  }

  private spawnMapHazard(): void {
    const map = this.mapDef!;
    const pad = 130;
    const angle = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 260;
    const x = Phaser.Math.Clamp(this.playerX + Math.cos(angle) * dist, pad, map.arenaWidth - pad);
    const y = Phaser.Math.Clamp(this.playerY + Math.sin(angle) * dist, pad, map.arenaHeight - pad);
    const waveDmg = 13 * this.getWaveDmgScale(this.runState!.wave) * this.diffDef!.enemyDmgMult;

    if (map.hazardType === 'spores') {
      this.zones.push({
        alive: true, kind: 'hazard_spores', x, y, radius: 90, warnLeft: 1.3, warnTotal: 1.3, activeLeft: 4.2, tickAccum: 0,
        damage: Math.round(waveDmg * 0.75), sourceKey: 'hazard', triggered: false
      });
    } else if (map.hazardType === 'lava') {
      this.zones.push({
        alive: true, kind: 'hazard_lava', x, y, radius: 86, warnLeft: 1.35, warnTotal: 1.35, activeLeft: 0.35, tickAccum: 0,
        damage: Math.round(waveDmg * 1.5), sourceKey: 'hazard', triggered: false
      });
    } else if (map.hazardType === 'frost') {
      this.zones.push({
        alive: true, kind: 'hazard_frost', x, y, radius: 102, warnLeft: 1.15, warnTotal: 1.15, activeLeft: 4.6, tickAccum: 0,
        damage: Math.round(waveDmg * 0.6), sourceKey: 'hazard', triggered: false
      });
    } else if (map.hazardType === 'sand') {
      this.zones.push({
        alive: true, kind: 'hazard_sand', x, y, radius: 112, warnLeft: 1.15, warnTotal: 1.15, activeLeft: 4.4, tickAccum: 0,
        damage: Math.round(waveDmg * 0.65), sourceKey: 'hazard', triggered: false
      });
    } else if (map.hazardType === 'blood') {
      this.zones.push({
        alive: true, kind: 'hazard_blood', x, y, radius: 92, warnLeft: 1.25, warnTotal: 1.25, activeLeft: 0.35, tickAccum: 0,
        damage: Math.round(waveDmg * 1.4), sourceKey: 'hazard', triggered: false
      });
    } else {
      this.zones.push({
        alive: true, kind: 'hazard_void', x, y, radius: 118, warnLeft: 1.2, warnTotal: 1.2, activeLeft: 4.2, tickAccum: 0,
        damage: Math.round(waveDmg * 0.85), sourceKey: 'hazard', triggered: false
      });
    }
  }

  private updateZones(dt: number): void {
    const zg = this.zonesGfx;
    const view = this.cameras.main.worldView;
    const vLeft = view.x - 40;
    const vRight = view.right + 40;
    const vTop = view.y - 40;
    const vBottom = view.bottom + 40;

    for (let zi = this.zones.length - 1; zi >= 0; zi--) {
      const z = this.zones[zi];
      if (!z || !z.alive || !this.active) continue;
      const visible =
        z.x + z.radius >= vLeft &&
        z.x - z.radius <= vRight &&
        z.y + z.radius >= vTop &&
        z.y - z.radius <= vBottom;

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
            : z.kind === 'hazard_sand'
            ? 0xffcf54
            : z.kind === 'hazard_void' || z.kind === 'boss_gravity'
            ? 0xd975ff
            : 0xff3b4d;
        const ew = z.radius * 2;
        const eh = z.radius * 1.24;
        if (visible) {
          zg.lineStyle(2.4, warnColor, 0.86);
          zg.strokeEllipse(z.x, z.y, ew, eh);
          zg.fillStyle(warnColor, 0.16);
          zg.fillEllipse(z.x, z.y, ew * progress, eh * progress);
        }

        if (z.kind === 'boss_gravity') {
          if (visible) {
            zg.lineStyle(2, 0xffd54a, 0.72);
            const gw = ew * (1 - progress * 0.7);
            const gh = eh * (1 - progress * 0.7);
            zg.strokeEllipse(z.x, z.y, gw, gh);
          }
          const dToP = Phaser.Math.Distance.Between(z.x, z.y, this.playerX, this.playerY);
          if (dToP <= z.radius * 1.45 && dToP > 12 && this.playerDashTimer <= 0) {
            const pullA = Math.atan2(z.y - this.playerY, z.x - this.playerX);
            this.playerX += Math.cos(pullA) * 102 * dt;
            this.playerY += Math.sin(pullA) * 102 * dt;
          }
        }
        continue;
      }

      if (!z.triggered) {
        z.triggered = true;
        if (z.kind === 'player_meteor') {
          sound.explosion();
          this.shakeCamera(125, 0.007);
          this.vfx.spawnSkyBeam(z.x, z.y, z.radius, 0xff7b38, { tiltX: 82, height: 320, width: 22, secondaryColor: 0xffe46b, duration: 0.34 });
          this.vfx.spawnEffect('volcanic_eruption', z.x, z.y, z.radius, 0xff6224, 0.42, { particleScale: 0.75 });
          this.livingWorld.addGroundScar(z.x, z.y, z.radius * 0.65, 'scorch', 0x26120c, 15);
          this.damageInteractablesInRadius(z.x, z.y, z.radius, z.damage);
          const near = this.enemyHash.queryRadius(z.x, z.y, z.radius + 54, this.scratchEnemies);
          for (let ei = 0; ei < near.length; ei++) {
            const e = near[ei];
            if (!e.alive) continue;
            const dx = e.x - z.x;
            const dy = e.y - z.y;
            const r = z.radius + e.def.radius;
            if (dx * dx + dy * dy <= r * r) {
              this.damageEnemy(e, z.damage, true, 165, Math.atan2(dy, dx), false, z.sourceKey, 'fire');
            }
          }
        } else if (z.kind === 'player_trap') {
          sound.explosion();
          this.vfx.spawnEffect('wind_cyclone', z.x, z.y, z.radius, 0x5be892, 0.34, { particleScale: 0.65 });
          this.damageInteractablesInRadius(z.x, z.y, z.radius, z.damage);
          const near = this.enemyHash.queryRadius(z.x, z.y, z.radius + 54, this.scratchEnemies);
          for (let ei = 0; ei < near.length; ei++) {
            const e = near[ei];
            if (!e.alive) continue;
            const dx = e.x - z.x;
            const dy = e.y - z.y;
            const r = z.radius + e.def.radius;
            if (dx * dx + dy * dy <= r * r) {
              this.damageEnemy(e, z.damage, true, 180, Math.atan2(dy, dx), false, z.sourceKey);
            }
          }
        } else if (z.kind === 'enemy_slam' || z.kind === 'hazard_lava' || z.kind === 'hazard_blood' || z.kind === 'boss_gravity') {
          sound.explosion();
          const blastCol = z.kind === 'boss_gravity' ? 0xd975ff : z.kind === 'hazard_blood' ? 0xff2b58 : 0xff4d29;
          this.vfx.spawnEffect(z.kind === 'boss_gravity' ? 'gravity_astrolabe' : 'tectonic_fissure', z.x, z.y, z.radius, blastCol, 0.34, { particleScale: 0.5 });
          this.livingWorld.addGroundScar(
            z.x,
            z.y,
            z.radius * 0.6,
            z.kind === 'boss_gravity' ? 'void' : z.kind === 'hazard_blood' ? 'ichor' : 'scorch',
            z.kind === 'boss_gravity' ? 0x7c3aed : z.kind === 'hazard_blood' ? 0x7a0d22 : 0x26120c,
            12
          );
          const pdx = z.x - this.playerX;
          const pdy = z.y - this.playerY;
          const pRad = z.radius + 10;
          if (pdx * pdx + pdy * pdy <= pRad * pRad) {
            this.damagePlayer(z.damage, z.x, z.y);
            if (!this.active) return;
          }
        }
      }

      z.activeLeft -= dt;

      if (z.kind === 'player_meteor') {
        if (visible) {
          const mw = z.radius * 1.7;
          const mh = mw * 0.62;
          zg.fillStyle(0xff4a14, 0.2);
          zg.fillEllipse(z.x, z.y, mw, mh);
          zg.fillStyle(0xffa834, 0.14);
          zg.fillEllipse(z.x, z.y, mw * 0.56, mh * 0.56);
          if (Math.random() < 0.25) {
            const a = Math.random() * Math.PI * 2;
            const rr = Math.random() * z.radius * 0.72;
            this.vfx.spawnParticle({
              shape: 'ember',
              x: z.x + Math.cos(a) * rr,
              y: z.y + Math.sin(a) * rr * 0.62,
              vx: (Math.random() - 0.5) * 30,
              vy: -45 - Math.random() * 55,
              size: 5 + Math.random() * 3,
              color: 0xff8c2b,
              rot: 0,
              rotSpeed: 0,
              drag: 0.96,
              gravity: -20,
              additive: true,
              duration: 0.42
            });
          }
        }
        z.tickAccum += dt;
        if (z.tickAccum >= 0.45) {
          z.tickAccum -= 0.45;
          const hitR = z.radius * 0.85;
          const near = this.enemyHash.queryRadius(z.x, z.y, hitR + 54, this.scratchEnemies);
          for (let ei = 0; ei < near.length; ei++) {
            const e = near[ei];
            if (!e.alive) continue;
            const dx = e.x - z.x;
            const dy = e.y - z.y;
            const r = hitR + e.def.radius;
            if (dx * dx + dy * dy <= r * r) {
              this.damageEnemy(e, Math.max(5, Math.round(z.damage * 0.24)), false, 0, 0, true, z.sourceKey, 'fire');
            }
          }
        }
      } else if (z.kind === 'player_acid') {
        if (visible) {
          const aw = z.radius * 2;
          const ah = aw * 0.62;
          zg.fillStyle(0x3fd62b, 0.18);
          zg.fillEllipse(z.x, z.y, aw, ah);
          zg.fillStyle(0x9eff59, 0.12);
          zg.fillEllipse(z.x, z.y, aw * 0.58, ah * 0.58);
          if (Math.random() < 0.24) {
            const a = Math.random() * Math.PI * 2;
            const rr = Math.random() * z.radius * 0.76;
            this.vfx.spawnParticle({
              shape: 'bubble',
              x: z.x + Math.cos(a) * rr,
              y: z.y + Math.sin(a) * rr * 0.62,
              vx: (Math.random() - 0.5) * 18,
              vy: -32 - Math.random() * 36,
              size: 5 + Math.random() * 4,
              color: 0x8dff54,
              rot: 0,
              rotSpeed: 0,
              drag: 0.96,
              gravity: -15,
              additive: false,
              duration: 0.48
            });
          }
        }
        z.tickAccum += dt;
        if (z.tickAccum >= 0.45) {
          z.tickAccum -= 0.45;
          const near = this.enemyHash.queryRadius(z.x, z.y, z.radius + 54, this.scratchEnemies);
          for (let ei = 0; ei < near.length; ei++) {
            const e = near[ei];
            if (!e.alive) continue;
            const dx = e.x - z.x;
            const dy = e.y - z.y;
            const r = z.radius + e.def.radius;
            if (dx * dx + dy * dy <= r * r) {
              this.damageEnemy(e, z.damage, false, 0, 0, true, z.sourceKey, 'poison');
            }
          }
        }
      } else if (z.kind === 'player_sanctuary') {
        if (visible) {
          const rot = this.time.now * 0.0018;
          const sw = z.radius * 2;
          const sh = sw * 0.62;
          zg.fillStyle(0xffe570, 0.14);
          zg.fillEllipse(z.x, z.y, sw, sh);
          zg.lineStyle(2.4, 0xfff099, 0.78);
          zg.strokeEllipse(z.x, z.y, sw, sh);
          zg.lineStyle(1.8, 0xffe066, 0.52);
          const arm = z.radius * 0.76;
          zg.lineBetween(z.x - Math.cos(rot) * arm, z.y - Math.sin(rot) * arm * 0.62, z.x + Math.cos(rot) * arm, z.y + Math.sin(rot) * arm * 0.62);
          zg.lineBetween(z.x - Math.cos(rot + Math.PI / 2) * arm, z.y - Math.sin(rot + Math.PI / 2) * arm * 0.62, z.x + Math.cos(rot + Math.PI / 2) * arm, z.y + Math.sin(rot + Math.PI / 2) * arm * 0.62);
          if (Math.random() < 0.28) {
            const a = Math.random() * Math.PI * 2;
            const rr = Math.random() * z.radius * 0.82;
            this.vfx.spawnParticle({
              shape: Math.random() < 0.5 ? 'cross' : 'feather',
              x: z.x + Math.cos(a) * rr,
              y: z.y + Math.sin(a) * rr * 0.62,
              vx: (Math.random() - 0.5) * 20,
              vy: -42 - Math.random() * 35,
              size: 6,
              color: 0xfff3a8,
              rot: a,
              rotSpeed: 2,
              drag: 0.96,
              gravity: -15,
              additive: true,
              duration: 0.55
            });
          }
        }
        z.tickAccum += dt;
        if (z.tickAccum >= 0.5) {
          z.tickAccum -= 0.5;
          const pdx = z.x - this.playerX;
          const pdy = z.y - this.playerY;
          if (pdx * pdx + pdy * pdy <= z.radius * z.radius) {
            this.healPlayer(Math.max(4, Math.round(this.effStats!.maxHp * 0.05)), false);
          }
          const near = this.enemyHash.queryRadius(z.x, z.y, z.radius + 54, this.scratchEnemies);
          for (let ei = 0; ei < near.length; ei++) {
            const e = near[ei];
            if (!e.alive) continue;
            const dx = e.x - z.x;
            const dy = e.y - z.y;
            const r = z.radius + e.def.radius;
            if (dx * dx + dy * dy <= r * r) {
              this.damageEnemy(e, Math.round(z.damage * 0.48), false, 45, Math.atan2(dy, dx), true, z.sourceKey);
            }
          }
        }
      } else if (z.kind === 'hazard_spores') {
        if (visible) {
          zg.fillStyle(0x3ddb52, 0.18);
          zg.fillEllipse(z.x, z.y, z.radius * 2, z.radius * 1.24);
          zg.lineStyle(2, 0x7eff6e, 0.52);
          zg.strokeEllipse(z.x, z.y, z.radius * 2, z.radius * 1.24);
        }
        const pdx = z.x - this.playerX;
        const pdy = z.y - this.playerY;
        if (pdx * pdx + pdy * pdy <= z.radius * z.radius) {
          z.tickAccum += dt;
          if (z.tickAccum >= 0.65) {
            z.tickAccum -= 0.65;
            this.damagePlayer(z.damage, z.x, z.y);
            if (!this.active) return;
          }
        }
      } else if (z.kind === 'hazard_frost') {
        if (visible) {
          zg.fillStyle(0x45c4ff, 0.2);
          zg.fillEllipse(z.x, z.y, z.radius * 2, z.radius * 1.24);
          zg.lineStyle(2, 0x99f2ff, 0.58);
          zg.strokeEllipse(z.x, z.y, z.radius * 2, z.radius * 1.24);
        }
        const pdx = z.x - this.playerX;
        const pdy = z.y - this.playerY;
        if (pdx * pdx + pdy * pdy <= z.radius * z.radius) {
          this.playerSlowTimer = 0.25;
          z.tickAccum += dt;
          if (z.tickAccum >= 0.9) {
            z.tickAccum -= 0.9;
            this.damagePlayer(z.damage, z.x, z.y);
            if (!this.active) return;
          }
        }
      } else if (z.kind === 'hazard_sand') {
        if (visible) {
          const swirlR = z.radius * (0.66 + Math.sin(this.time.now / 140) * 0.1);
          zg.fillStyle(0xd99b26, 0.18);
          zg.fillEllipse(z.x, z.y, z.radius * 2, z.radius * 1.24);
          zg.lineStyle(2.2, 0xffd566, 0.62);
          zg.strokeEllipse(z.x, z.y, z.radius * 2, z.radius * 1.24);
          zg.lineStyle(1.5, 0xffe899, 0.46);
          zg.strokeEllipse(z.x, z.y, swirlR * 1.16, swirlR * 0.72);
        }
        const dToP = Phaser.Math.Distance.Between(z.x, z.y, this.playerX, this.playerY);
        if (dToP <= z.radius * 1.15 && dToP > 10 && this.playerDashTimer <= 0) {
          this.playerSlowTimer = 0.22;
          const pullA = Math.atan2(z.y - this.playerY, z.x - this.playerX);
          this.playerX += Math.cos(pullA) * 58 * dt;
          this.playerY += Math.sin(pullA) * 58 * dt;
        }
        if (dToP <= z.radius * 0.78) {
          z.tickAccum += dt;
          if (z.tickAccum >= 0.85) {
            z.tickAccum -= 0.85;
            this.damagePlayer(z.damage, z.x, z.y);
            if (!this.active) return;
          }
        }
      } else if (z.kind === 'hazard_void') {
        if (visible) {
          const spinR = z.radius * (0.7 + Math.sin(this.time.now / 120) * 0.12);
          zg.fillStyle(0x9d4edd, 0.18);
          zg.fillEllipse(z.x, z.y, z.radius * 2, z.radius * 1.24);
          zg.lineStyle(2.4, 0xe07aff, 0.7);
          zg.strokeEllipse(z.x, z.y, z.radius * 2, z.radius * 1.24);
          zg.lineStyle(1.6, 0xffd54a, 0.52);
          zg.strokeEllipse(z.x, z.y, spinR * 1.1, spinR * 0.68);
        }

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
        z.gfx?.destroy();
        this.zones.splice(zi, 1);
      }
    }
  }

  private spawnPickup(kind: 'xp' | 'gold' | 'heart' | 'mana' | 'chest', x: number, y: number, value: number): void {
    if (kind !== 'chest' && this.pickups.length >= MAX_GROUND_PICKUPS) {
      const existing = this.pickups.find((p) => p.alive && p.kind === kind);
      if (existing) {
        existing.value += value;
        return;
      }
    }

    const key =
      kind === 'xp' ? 'pickup_xp' : kind === 'gold' ? 'pickup_gold' : kind === 'mana' ? 'pickup_mana' : kind === 'heart' ? 'pickup_heart' : 'pickup_chest';
    const sprite = this.acquirePickupSprite(x, y, key, kind === 'chest' ? 0.96 : 0.86);
    this.pickups.push({ alive: true, kind, x, y, value, sprite, magnetized: false, bobOffset: Math.random() * Math.PI * 2 });
  }

  private updatePickups(dt: number): void {
    const state = this.runState!;
    const stats = this.effStats!;
    const now = this.time.now / 260;
    const urgent = !this.isCurrentWaveBoss(state) && this.waveTimeLeft <= 5.0;
    const pickupRangeSq = stats.pickupRange * stats.pickupRange;
    const grabRangeSq = 28 * 28;
    const pullSpd = getHeroById(state.heroId).specialTrait === 'golem_singularity' ? 960 : 560;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (!p || !p.alive) continue;

      const dx = this.playerX - p.x;
      const dy = this.playerY - p.y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= pickupRangeSq) {
        p.magnetized = true;
      }

      if (p.magnetized && distSq > 1) {
        const inv = 1 / Math.sqrt(distSq);
        p.x += dx * inv * pullSpd * dt;
        p.y += dy * inv * pullSpd * dt;
      }

      p.sprite.setPosition(p.x, p.y + Math.sin(now + p.bobOffset) * 2.8);
      if (urgent && (p.kind === 'gold' || p.kind === 'chest' || p.kind === 'xp')) {
        const blink = 0.72 + Math.sin(this.time.now / 70) * 0.28;
        p.sprite.setAlpha(blink);
      } else {
        p.sprite.setAlpha(1);
      }

      if (distSq <= grabRangeSq) {
        const pickHero = getHeroById(state.heroId);
        if (p.kind === 'xp') {
          sound.pickupXp();
          this.waveXpCollected += p.value;
          state.totalXpCollected += p.value;
          const leveled = grantXp(state, p.value);
          if (leveled) {
            sound.levelUp();
            this.vfx.spawnEffect('holy_judgment', this.playerX, this.playerY, 120, 0x5be3ff, 0.42, { secondaryColor: 0xffffff, particleScale: 0.7 });
            this.pixelLighting.addFlash(this.playerX, this.playerY, 220, 0x5be3ff, 0.88, 0.34);
            this.spawnFloatingText(this.playerX, this.playerY - 38, `⬆️ ${t('升级！', 'LEVEL UP!')} Lv.${state.level}`, '#63e8ff', 18, true);
          }
        } else if (p.kind === 'gold') {
          sound.pickupGold();
          const comboBonus = this.combo >= 40 && Math.random() < 0.12 ? 1 : 0;
          const luckBonus = Math.random() * 100 < Math.min(28, stats.luck * 0.45) ? 1 : 0;
          const total = p.value + luckBonus + comboBonus;
          state.gold += total;
          state.totalGoldEarned += total;
          state.peakGoldInRun = Math.max(state.peakGoldInRun, state.gold);
          this.waveGoldCollected += total;
          if (pickHero.specialTrait === 'gambler_gold') {
            this.effStats = computeEffectiveStats(state);
          } else if (pickHero.specialTrait === 'golem_singularity') {
            state.mp = Math.min(stats.maxMp, state.mp + 1);
            this.golemCoinCounter += 1;
            if (this.golemCoinCounter >= 15) {
              this.golemCoinCounter = 0;
              const rad = Math.round(220 * (1 + stats.rangePct / 100));
              const pulseDmg = Math.round((44 + stats.armor * 3.8 + stats.magicDamage * 2.0) * (1 + stats.damagePct / 100));
              sound.magic();
              this.vfx.spawnEffect('gravity_astrolabe', this.playerX, this.playerY, rad, 0x66b8ff, 0.44, { particleScale: 0.7 });
              const near = this.enemyHash.queryRadius(this.playerX, this.playerY, rad + 54, this.scratchEnemies);
              for (let ei = 0; ei < near.length; ei++) {
                const e = near[ei];
                if (!e.alive) continue;
                const edx = e.x - this.playerX;
                const edy = e.y - this.playerY;
                const r = rad + e.def.radius;
                if (edx * edx + edy * edy <= r * r) {
                  this.damageEnemy(e, pulseDmg, false, 140, Math.atan2(edy, edx), false, 'skill');
                }
              }
            }
          }
        } else if (p.kind === 'mana') {
          sound.pickupMana();
          state.mp = Math.min(stats.maxMp, state.mp + p.value);
          this.spawnFloatingText(this.playerX, this.playerY - 26, `+${p.value} MP`, '#6bb8ff', 13, false);
        } else if (p.kind === 'heart') {
          sound.pickupGold();
          const heal = Math.round(stats.maxHp * 0.14);
          this.healPlayer(heal, true, `+${heal} HP`);
        } else if (p.kind === 'chest') {
          sound.levelUp();
          state.pendingChestBonuses += 1;
          this.waveChestsCollected += 1;
          this.pixelLighting.addFlash(this.playerX, this.playerY, 220, 0xffd54a, 0.9, 0.35);
          this.spawnFloatingText(this.playerX, this.playerY - 36, t('🎁 获得黄金秘宝箱！', '🎁 Golden Chest!'), '#ffd54a', 18, true);
        }

        if (pickHero.specialTrait === 'slime_split' && (p.kind === 'gold' || p.kind === 'xp')) {
          this.slimePickupCounter += 1;
          if (this.slimePickupCounter >= 6) {
            this.slimePickupCounter = 0;
            const miniDmg = Math.round((24 + stats.maxHp * 0.16 + stats.magicDamage * 1.4) * (1 + stats.damagePct / 100));
            this.spawnAlly('mini_slime', this.playerX + (Math.random() - 0.5) * 40, this.playerY + (Math.random() - 0.5) * 40, miniDmg, 11, 'skill');
          }
        }

        p.alive = false;
        this.releasePickupSprite(p.sprite);
        this.pickups.splice(i, 1);
      }
    }
  }

  /**
   * V5 BROTATO-STYLE WAVE END:
   * Uncollected Gold, XP, and Chests DO NOT vacuum automatically — they dissipate and are recorded
   * in `state.lastWaveReport` so the player sees exact Earned vs Lost loot!
   */
  private beginWaveClear(victory: boolean): void {
    this.endingWave = true;
    this.waveVictory = victory;
    this.endWaveDelay = 0.95;
    this.input.keyboard?.resetKeys();
    sound.waveClear();

    // Pacifist passive: count surviving real enemies BEFORE dissipating them for Peace Bounty!
    const survivingRealEnemies = this.enemies.filter(
      (e) => e.alive && !e.isClone && e.def.role !== 'totem_ward' && e.def.role !== 'goblin_loot'
    ).length;
    if (
      this.runState &&
      getHeroById(this.runState.heroId).specialTrait === 'pacifist_song' &&
      survivingRealEnemies > 0
    ) {
      const peaceGold = Math.min(65, Math.round(survivingRealEnemies * 1.5));
      const peaceXp = Math.min(130, survivingRealEnemies * 3);
      this.runState.gold += peaceGold;
      this.runState.totalGoldEarned += peaceGold;
      this.runState.peakGoldInRun = Math.max(this.runState.peakGoldInRun, this.runState.gold);
      this.waveGoldCollected += peaceGold;
      this.waveXpCollected += peaceXp;
      this.runState.totalXpCollected += peaceXp;
      grantXp(this.runState, peaceXp);
      this.spawnFloatingText(
        this.playerX,
        this.playerY - 46,
        t(`🕊️ 和平赏金 +${peaceGold}🪙 / +${peaceXp} XP`, `🕊️ Peace Bounty +${peaceGold}g / +${peaceXp} XP`),
        '#7dffcb',
        16,
        true
      );
    }

    for (const e of [...this.enemies]) {
      this.spawnDeathBurst(e.x, e.y, e.def.color, 4);
      this.removeEnemyAt(e);
    }
    this.spawnMarkers = [];
    this.spawnMarkerGfx.clear();

    this.projectiles.forEach((p) => {
      p.alive = false;
      this.releaseProjSprite(p.sprite);
    });
    this.projectiles = [];

    this.chakrams.forEach((c) => c.sprite.destroy());
    this.chakrams = [];

    this.allies.forEach((a) => {
      a.alive = false;
      a.sprite.destroy();
      a.shadow.destroy();
    });
    this.allies = [];

    this.zones.forEach((z) => {
      z.alive = false;
      z.gfx?.destroy();
    });
    this.zones = [];
    this.zonesGfx.clear();
    this.telegraphGfx.clear();

    for (const s of this.shrines) {
      s.gfx.destroy();
      s.label.destroy();
    }
    this.shrines = [];

    if (this.cursedSeal) {
      this.cursedSeal.sprite.destroy();
      this.cursedSeal.gfx.destroy();
      this.cursedSeal.label.destroy();
      this.cursedSeal = null;
    }

    if (this.alchemist) {
      this.alchemist.sprite.destroy();
      this.alchemist.gfx.destroy();
      this.alchemist.label.destroy();
      this.alchemist = null;
    }

    this.interactables.forEach((obj) => {
      obj.alive = false;
      obj.sprite.destroy();
      obj.shadow.destroy();
      obj.ring.destroy();
    });
    this.interactables = [];

    // Tally uncollected loot losses & dissipate pickups!
    let goldLost = 0;
    let xpLost = 0;
    let chestsLost = 0;

    for (const p of this.pickups) {
      if (!p.alive) continue;
      if (p.kind === 'gold') goldLost += p.value;
      else if (p.kind === 'xp') xpLost += p.value;
      else if (p.kind === 'chest') chestsLost += 1;
      this.spawnDeathBurst(p.x, p.y, p.kind === 'gold' || p.kind === 'chest' ? 0xff9f40 : 0x64748b, 3);
      p.alive = false;
      this.releasePickupSprite(p.sprite);
    }
    this.pickups = [];

    let goldInterest = 0;
    let bankedToBag = 0;
    if (this.runState) {
      this.runState.totalGoldLost += goldLost;
      this.runState.totalXpLost += xpLost;

      const greedStacks = hasRelicSpecial(this.runState, 'gold_interest');
      if (greedStacks > 0) {
        const cap = Math.min(50, 25 * greedStacks);
        const rate = Math.min(0.2, 0.1 * greedStacks);
        goldInterest = Math.min(cap, Math.floor(this.runState.gold * rate));
        if (goldInterest > 0) {
          this.runState.gold += goldInterest;
          this.runState.totalGoldEarned += goldInterest;
          this.spawnFloatingText(this.playerX, this.playerY - 42, t(`魔戒利息 +${goldInterest} 金币`, `Interest +${goldInterest}g`), '#ffd54a', 16, true);
        }
      }

      // Scavenger's Bag relic banks 55% of lost gold for next wave!
      const bagStacks = hasRelicSpecial(this.runState, 'scavenger_bag');
      if (bagStacks > 0 && goldLost > 0) {
        bankedToBag = Math.round(goldLost * Math.min(0.85, 0.55 * bagStacks));
        this.runState.bankedScavengerGold += bankedToBag;
      }

      const totalGot = this.waveGoldCollected + this.waveXpCollected;
      const totalAll = totalGot + goldLost + xpLost;
      const pickupRatePct = totalAll > 0 ? Math.round((totalGot / totalAll) * 100) : 100;
      if (pickupRatePct >= 95 && totalGot > 0) {
        this.runState.hadPerfectPickupWave = true;
        this.runState.perfectPickupWavesInRun += 1;
      }
      if (!victory && !this.isCurrentWaveBoss(this.runState) && this.runState.wave >= 3 && this.waveDamageTaken === 0) {
        this.runState.hadFlawlessWave = true;
      }
      this.runState.peakGoldInRun = Math.max(this.runState.peakGoldInRun, this.runState.gold);

      this.runState.lastWaveReport = {
        wave: this.runState.wave,
        goldCollected: this.waveGoldCollected,
        goldInterest,
        goldBankedFromBag: bankedToBag,
        goldLost,
        xpCollected: this.waveXpCollected,
        xpLost,
        chestsCollected: this.waveChestsCollected,
        chestsLost,
        pickupRatePct
      };

      // Every 4 waves (W4 & W8 in 10-wave run; W4/8/12/16 in 20-wave), offer an Abyss Black Market Pact!
      if (!victory && this.runState.wave % 4 === 0) {
        this.runState.pendingPactEvent = true;
      }
    }

    if (goldLost > 0 || xpLost > 0) {
      this.spawnFloatingText(
        this.playerX,
        this.playerY - 62,
        t(`未拾取损失 -${goldLost}金 / -${xpLost}经验`, `Lost -${goldLost}g / -${xpLost} XP`),
        '#ff758a',
        15,
        true
      );
    }

    this.showBanner(
      victory
        ? t('🏆 地图征服！终极 BOSS 已陨落！', '🏆 VICTORY! Boss Defeated!')
        : t(`✨ 第 ${this.runState!.wave} 波清除！`, `✨ Wave ${this.runState!.wave} Cleared!`),
      1.5
    );
  }

  private updatePooledVfxAndTexts(dt: number): void {
    const g = this.fxGfx;
    this.vfx.updateAndDraw(dt, this.fxGfx, this.fxGlowGfx);

    for (let i = this.vfxRings.length - 1; i >= 0; i--) {
      const r = this.vfxRings[i];
      r.elapsed += dt;
      if (r.elapsed >= r.duration) {
        this.vfxRings.splice(i, 1);
        continue;
      }
      const frac = r.elapsed / r.duration;
      const ease = 1 - Math.pow(1 - frac, 3);
      const rad = 10 + (r.maxRadius - 10) * ease;
      const alpha = 1 - frac;
      g.fillStyle(r.color, 0.2 * alpha);
      g.fillCircle(r.x, r.y, rad);
      g.lineStyle(3.2, r.color, 0.9 * alpha);
      g.strokeCircle(r.x, r.y, rad);
    }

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

    for (let i = this.vfxParticles.length - 1; i >= 0; i--) {
      const p = this.vfxParticles[i];
      p.elapsed += dt;
      if (p.elapsed >= p.duration) {
        this.vfxParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const frac = p.elapsed / p.duration;
      g.fillStyle(p.color, 0.9 * (1 - frac));
      g.fillCircle(p.x, p.y, p.size * (1 - frac * 0.65));
    }

    for (const ft of this.textPool) {
      if (!ft.inUse) continue;
      ft.elapsed += dt;
      if (ft.elapsed >= ft.duration) {
        ft.inUse = false;
        ft.obj.setVisible(false);
        continue;
      }
      const frac = ft.elapsed / ft.duration;
      ft.obj.setPosition(ft.x, ft.y - frac * 32);
      ft.obj.setAlpha(1 - frac * frac);
    }
  }

  private spawnRingEffect(x: number, y: number, radius: number, color: number, durationSec: number): void {
    const dur = durationSec > 5 ? durationSec / 1000 : durationSec;
    this.vfx.spawnSoftShockwave(x, y, radius, color, dur);
  }

  private spawnArcSlash(x: number, y: number, angle: number, radius: number, spread: number, color: number): void {
    this.vfx.spawnSlash(x, y, angle, radius, spread, color);
  }

  private spawnLineSlash(x: number, y: number, angle: number, length: number, color: number, width: number): void {
    this.vfx.spawnLine(x, y, x + Math.cos(angle) * length, y + Math.sin(angle) * length, color, width, 0.17);
  }

  private spawnDeathBurst(x: number, y: number, color: number, count: number): void {
    this.vfx.spawnBurstParticles(x, y, 'spark', color, Math.min(12, count), {
      speedMin: 75,
      speedMax: 195,
      sizeMin: 4,
      sizeMax: 8,
      duration: 0.32,
      additive: true
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, fontSize: number, highPriority = false): void {
    if (!highPriority && !getSettings().showDamageNumbers) return;
    let slot = this.textPool.find((s) => !s.inUse);
    if (!slot) {
      if (!highPriority) return;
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

  private findPriorityBossOrNearest(x: number, y: number, maxRange: number): EnemyEntity | null {
    let bestHigh: EnemyEntity | null = null;
    let bestHighD = maxRange;
    for (const e of this.enemies) {
      if (!e.alive || e.hp <= 0) continue;
      if (
        e.isClone ||
        (e.def.role !== 'boss' && e.def.role !== 'miniboss' && e.def.role !== 'elite' && e.def.role !== 'totem_ward' && e.def.role !== 'goblin_loot')
      ) {
        continue;
      }
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y) - e.def.radius;
      if (d <= bestHighD) {
        bestHighD = d;
        bestHigh = e;
      }
    }
    return bestHigh ?? this.findNearestEnemy(x, y, maxRange);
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
    if (this.cursedSeal && this.cursedSeal.state !== 'done') {
      targets.push({ x: this.cursedSeal.x, y: this.cursedSeal.y, color: 0xff4d6d });
    }
    if (this.alchemist && !this.alchemist.used) {
      targets.push({ x: this.alchemist.x, y: this.alchemist.y, color: 0x5effa1 });
    }
    for (const e of this.enemies) {
      if (!e.alive || e.isClone) continue;
      if (e.def.role === 'goblin_loot') targets.push({ x: e.x, y: e.y, color: 0xffe047 });
      else if (e.def.role === 'boss' || e.def.role === 'miniboss' || e.def.role === 'elite') targets.push({ x: e.x, y: e.y, color: 0xff4d68 });
    }
    for (const p of this.pickups) {
      if (p.alive && p.kind === 'chest') targets.push({ x: p.x, y: p.y, color: 0xffcf40 });
    }

    for (const tg of targets) {
      if (tg.x >= view.x + 28 && tg.x <= view.right - 28 && tg.y >= view.y + 28 && tg.y <= view.bottom - 28) continue;
      const angle = Math.atan2(tg.y - this.playerY, tg.x - this.playerX);
      const ix = Phaser.Math.Clamp(tg.x, minX, maxX);
      const iy = Phaser.Math.Clamp(tg.y, minY, maxY);
      const sz = 11 * pulse;

      g.fillStyle(0x090b12, 0.82);
      g.fillCircle(ix, iy, sz + 5);
      g.lineStyle(2.2, tg.color, 0.95);
      g.strokeCircle(ix, iy, sz + 5);

      g.fillStyle(tg.color, 1);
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
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive || e.hp <= 0) continue;
      const limit = bestD + e.def.radius;
      const dx = e.x - x;
      if (dx > limit || dx < -limit) continue;
      const dy = e.y - y;
      if (dy > limit || dy < -limit) continue;
      const dSq = dx * dx + dy * dy;
      if (dSq <= limit * limit) {
        const d = Math.sqrt(dSq) - e.def.radius;
        if (d <= bestD) {
          bestD = d;
          best = e;
        }
      }
    }
    return best;
  }

  private pointToSegmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    const frac = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Phaser.Math.Distance.Between(px, py, x1 + frac * dx, y1 + frac * dy);
  }

  private showBanner(text: string, duration: number): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private pushHudSnapshot(): void {
    if (!this.runState || !this.effStats || !this.diffDef || !this.mapDef) return;
    const rawHero = getHeroById(this.runState.heroId);
    const hero = locHero(rawHero);
    const diff = locDifficulty(this.diffDef);
    const minCdrMult = rawHero.maxCdrCap ? Math.max(0.3, 1 - rawHero.maxCdrCap / 100) : 0.55;
    const cdrMult = Math.max(minCdrMult, 1 - this.effStats.cooldownReduction / 100);
    const bossOrElite =
      this.enemies.find((e) => e.alive && !e.isClone && e.def.role === 'boss') ??
      this.enemies.find((e) => e.alive && !e.isClone && e.def.role === 'miniboss') ??
      this.enemies.find((e) => e.alive && !e.isClone && e.def.role === 'elite') ??
      this.enemies.find((e) => e.alive && e.def.role === 'goblin_loot');
    const activeCloneCount = bossOrElite
      ? this.enemies.filter((e) => e.alive && e.isClone && e.ownerBossId === bossOrElite.id).length
      : 0;

    const ultActiveLeft = Math.max(
      this.paladinSwordsTimer,
      this.rangerVolleyTimer,
      this.bloodMoonTimer,
      this.undyingTimer,
      this.turretOverdriveTimer,
      this.midasTouchTimer,
      this.chronoRiftTimer,
      this.scarletFeastTimer,
      this.colossusAvatarTimer,
      this.moltenFurnaceTimer,
      this.starfallUltTimer,
      this.highNoonTimer,
      this.handlessLotusTimer,
      this.pacifistUltTimer,
      this.cyberOverclockTimer,
      this.reaperDomainTimer,
      this.golemOverdriveTimer
    );

    const waveEventNames: Record<WaveEventId, string | undefined> = {
      none: undefined,
      bounty: t('💰 黄金赏金潮', '💰 Golden Bounty'),
      mana_storm: t('⚡ 秘能涌动潮', '⚡ Mana Storm'),
      twin_shrines: t('⛩️ 双重祭坛', '⛩️ Twin Shrines'),
      volatile_arena: t('💥 爆裂战场潮', '💥 Volatile Arena'),
      blood_moon: t('🩸 血月狂潮 (敌强化·金币+30%)', '🩸 Blood Moon (Harder·+30% Gold)'),
      mana_drought: t('🌑 秘法枯竭 (回蓝-40%·伤+25%)', '🌑 Mana Drought (-40% MP·+25% DMG)')
    };

    const blips: RadarBlip[] = [];
    for (const p of this.pillars) blips.push({ x: p.x, y: p.y, kind: 'pillar' });
    for (const wp of this.windPads) if (wp.cooldown <= 0) blips.push({ x: wp.x, y: wp.y, kind: 'wind' });
    for (const s of this.shrines) if (!s.claimed) blips.push({ x: s.x, y: s.y, kind: 'shrine' });
    if (this.cursedSeal && this.cursedSeal.state !== 'done') blips.push({ x: this.cursedSeal.x, y: this.cursedSeal.y, kind: 'seal' });
    if (this.alchemist && !this.alchemist.used) blips.push({ x: this.alchemist.x, y: this.alchemist.y, kind: 'alchemist' });
    for (const obj of this.interactables) if (obj.alive) blips.push({ x: obj.x, y: obj.y, kind: obj.kind });
    for (const a of this.allies) if (a.alive) blips.push({ x: a.x, y: a.y, kind: 'ally' });

    let uncollectedGold = 0;
    let uncollectedChests = 0;
    let goldBlipCount = 0;
    for (const pk of this.pickups) {
      if (!pk.alive) continue;
      if (pk.kind === 'chest') {
        uncollectedChests += 1;
        blips.push({ x: pk.x, y: pk.y, kind: 'chest' });
      } else if (pk.kind === 'gold') {
        uncollectedGold += pk.value;
        if (goldBlipCount < 45) {
          goldBlipCount += 1;
          blips.push({ x: pk.x, y: pk.y, kind: 'gold' });
        }
      }
    }

    for (const e of this.enemies) {
      if (!e.alive) continue;
      const kind: RadarBlip['kind'] =
        e.isClone
          ? 'enemy'
          : e.def.role === 'boss' || e.def.role === 'miniboss'
          ? 'boss'
          : e.def.role === 'elite'
          ? 'elite'
          : e.def.role === 'goblin_loot'
          ? 'goblin'
          : 'enemy';
      blips.push({ x: e.x, y: e.y, kind });
    }

    const baseMpRegen = this.effStats.mpRegen * (this.waveEvent === 'mana_drought' ? 0.6 : 1);
    const effMpRegen = Number((baseMpRegen + (this.waveEvent === 'mana_storm' ? 1.8 : 0)).toFixed(1));
    const isBoss = this.isCurrentWaveBoss(this.runState);

    this.callbacks?.onHudUpdate({
      hp: Math.ceil(this.runState.hp),
      maxHp: this.effStats.maxHp,
      shield: Math.ceil(this.runState.shield),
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
      isEndless: this.runState.isEndless,
      waveTimeLeft: Math.max(0, Math.ceil(this.waveTimeLeft)),
      isBossWave: isBoss,
      isFinalFiveSec: !isBoss && this.waveTimeLeft <= 5.0 && this.waveTimeLeft > 0,
      lowHpWarning: this.runState.hp / Math.max(1, this.effStats.maxHp) <= 0.28,
      uncollectedGold,
      uncollectedChests,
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
            const cloneTag = activeCloneCount > 0 ? ` · 👥 ${t(`分身×${activeCloneCount}`, `Clones×${activeCloneCount}`)}` : '';
            return {
              name: le.name,
              title: (bossOrElite.enraged ? `💢 ${t('狂暴', 'ENRAGED')} · ${le.title ?? ''}` : le.title ?? '') + cloneTag,
              hp: Math.max(0, Math.ceil(bossOrElite.hp)),
              maxHp: bossOrElite.maxHp,
              isBoss: bossOrElite.def.role === 'boss' || bossOrElite.def.role === 'miniboss',
              isMiniBoss: bossOrElite.def.role === 'miniboss',
              cloneCount: activeCloneCount
            };
          })()
        : undefined,
      banner: this.bannerTimer > 0 ? this.bannerText : undefined,
      fps: this.measuredFps,
      activeQuality: this.activeQuality,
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
