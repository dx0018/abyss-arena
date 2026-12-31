import Phaser from 'phaser';

export type VfxParticleShape =
  | 'spark'
  | 'shard'
  | 'petal'
  | 'note'
  | 'feather'
  | 'coin'
  | 'bubble'
  | 'cross'
  | 'hex'
  | 'ember'
  | 'skull_wisp'
  | 'droplet'
  | 'diamond';

export type VfxEffectKind =
  | 'holy_judgment'
  | 'arcane_rune'
  | 'solar_nova'
  | 'frost_shatter'
  | 'wind_cyclone'
  | 'shadow_cross'
  | 'necro_eruption'
  | 'tectonic_fissure'
  | 'gear_matrix'
  | 'angel_wings'
  | 'coin_fountain'
  | 'clockwork_dial'
  | 'blood_vortex'
  | 'volcanic_eruption'
  | 'plague_burst'
  | 'muzzle_starburst'
  | 'sniper_lock'
  | 'mirror_shatter'
  | 'lotus_chi'
  | 'peace_symphony'
  | 'slime_splash'
  | 'cyber_glitch'
  | 'reaper_scythe'
  | 'reaper_execute'
  | 'gravity_astrolabe'
  | 'electro_surge';

interface ComplexEffect {
  kind: VfxEffectKind;
  x: number;
  y: number;
  maxRadius: number;
  color: number;
  secondaryColor: number;
  angle: number;
  seed: number;
  elapsed: number;
  duration: number;
}

interface VfxParticle {
  shape: VfxParticleShape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  rot: number;
  rotSpeed: number;
  drag: number;
  gravity: number;
  additive: boolean;
  elapsed: number;
  duration: number;
}

interface LightningSegment {
  points: Array<[number, number]>;
  isFork: boolean;
}

interface BranchedBolt {
  segments: LightningSegment[];
  nodes: Array<[number, number]>;
  color: number;
  coreColor: number;
  elapsed: number;
  duration: number;
}

interface SkyBeam {
  x: number;
  y: number;
  topX: number;
  topY: number;
  width: number;
  impactRadius: number;
  color: number;
  secondaryColor: number;
  elapsed: number;
  duration: number;
}

interface EnergyTether {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: number;
  width: number;
  jagged: boolean;
  seed: number;
  elapsed: number;
  duration: number;
}

interface CrescentSlash {
  x: number;
  y: number;
  angle: number;
  radius: number;
  spread: number;
  color: number;
  secondaryColor: number;
  elapsed: number;
  duration: number;
}

interface DirectionalBeamLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: number;
  width: number;
  elapsed: number;
  duration: number;
}

const MAX_COMPLEX = 64;
const MAX_PARTICLES = 340;
const MAX_BOLTS = 36;
const MAX_BEAMS = 32;
const MAX_TETHERS = 44;
const MAX_SLASHES = 30;
const MAX_LINES = 36;

export class VfxEngine {
  private effects: ComplexEffect[] = [];
  private particles: VfxParticle[] = [];
  private bolts: BranchedBolt[] = [];
  private beams: SkyBeam[] = [];
  private tethers: EnergyTether[] = [];
  private slashes: CrescentSlash[] = [];
  private lines: DirectionalBeamLine[] = [];

  public clear(): void {
    this.effects.length = 0;
    this.particles.length = 0;
    this.bolts.length = 0;
    this.beams.length = 0;
    this.tethers.length = 0;
    this.slashes.length = 0;
    this.lines.length = 0;
  }

  public spawnEffect(
    kind: VfxEffectKind,
    x: number,
    y: number,
    radius: number,
    color: number,
    duration = 0.42,
    opts?: { secondaryColor?: number; angle?: number; particleScale?: number }
  ): void {
    if (this.effects.length >= MAX_COMPLEX) this.effects.shift();
    const secondaryColor = opts?.secondaryColor ?? this.defaultSecondary(kind, color);
    const angle = opts?.angle ?? Math.random() * Math.PI * 2;
    this.effects.push({
      kind,
      x,
      y,
      maxRadius: Math.max(24, radius),
      color,
      secondaryColor,
      angle,
      seed: Math.random() * 1000,
      elapsed: 0,
      duration: Math.max(0.16, duration)
    });

    const pScale = opts?.particleScale ?? 1;
    this.emitEffectParticles(kind, x, y, radius, color, secondaryColor, angle, pScale);
  }

  public spawnParticle(p: Omit<VfxParticle, 'elapsed'>): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push({ ...p, elapsed: 0 });
  }

  public spawnBurstParticles(
    x: number,
    y: number,
    shape: VfxParticleShape,
    color: number,
    count: number,
    opts?: {
      speedMin?: number;
      speedMax?: number;
      sizeMin?: number;
      sizeMax?: number;
      duration?: number;
      gravity?: number;
      drag?: number;
      additive?: boolean;
      angleCenter?: number;
      angleSpread?: number;
    }
  ): void {
    const sMin = opts?.speedMin ?? 85;
    const sMax = opts?.speedMax ?? 230;
    const szMin = opts?.sizeMin ?? 4;
    const szMax = opts?.sizeMax ?? 8.5;
    const dur = opts?.duration ?? 0.4;
    const grav = opts?.gravity ?? 0;
    const drag = opts?.drag ?? 0.92;
    const add = opts?.additive ?? true;
    const spread = opts?.angleSpread ?? Math.PI * 2;
    const center = opts?.angleCenter ?? 0;

    for (let i = 0; i < count; i++) {
      const a =
        spread >= Math.PI * 1.99
          ? (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.45
          : center + (Math.random() - 0.5) * spread;
      const spd = sMin + Math.random() * (sMax - sMin);
      this.spawnParticle({
        shape,
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: szMin + Math.random() * (szMax - szMin),
        color,
        rot: a,
        rotSpeed: (Math.random() - 0.5) * 9,
        drag,
        gravity: grav,
        additive: add,
        duration: dur * (0.78 + Math.random() * 0.42)
      });
    }
  }

  public spawnBranchedLightning(
    nodes: Array<[number, number]>,
    color: number,
    duration = 0.28,
    coreColor = 0xffffff
  ): void {
    if (nodes.length < 2) return;
    if (this.bolts.length >= MAX_BOLTS) this.bolts.shift();

    const segments: LightningSegment[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      const [x1, y1] = nodes[i];
      const [x2, y2] = nodes[i + 1];
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(4, Math.min(9, Math.round(dist / 36)));
      const perpX = dist > 1 ? -(y2 - y1) / dist : 0;
      const perpY = dist > 1 ? (x2 - x1) / dist : 1;

      const mainPts: Array<[number, number]> = [[x1, y1]];
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const amp = Math.min(26, dist * 0.14) * Math.sin(t * Math.PI);
        const jitter = (Math.random() - 0.5) * 2 * amp;
        const px = x1 + (x2 - x1) * t + perpX * jitter;
        const py = y1 + (y2 - y1) * t + perpY * jitter;
        mainPts.push([px, py]);

        // Procedural micro-branch forks splitting off the spine!
        if (s > 0 && s < steps && Math.random() < 0.62) {
          const baseAng = Math.atan2(y2 - y1, x2 - x1);
          const forkAng = baseAng + (Math.random() < 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.65);
          const forkLen = Math.min(56, Math.max(22, dist * 0.28));
          const midX = px + Math.cos(forkAng) * (forkLen * 0.52) + (Math.random() - 0.5) * 10;
          const midY = py + Math.sin(forkAng) * (forkLen * 0.52) + (Math.random() - 0.5) * 10;
          const endX = midX + Math.cos(forkAng + (Math.random() - 0.5) * 0.5) * (forkLen * 0.55);
          const endY = midY + Math.sin(forkAng + (Math.random() - 0.5) * 0.5) * (forkLen * 0.55);
          segments.push({ points: [[px, py], [midX, midY], [endX, endY]], isFork: true });
        }
      }
      mainPts.push([x2, y2]);
      segments.push({ points: mainPts, isFork: false });
    }

    this.bolts.push({
      segments,
      nodes: nodes.slice(1),
      color,
      coreColor,
      elapsed: 0,
      duration
    });

    // Impact sparks at every jumped node!
    for (let i = 1; i < nodes.length; i++) {
      const [nx, ny] = nodes[i];
      this.spawnBurstParticles(nx, ny, 'spark', color, 6, {
        speedMin: 110,
        speedMax: 250,
        sizeMin: 5,
        sizeMax: 10,
        duration: 0.24,
        additive: true
      });
    }
  }

  public spawnSkyBeam(
    x: number,
    y: number,
    impactRadius: number,
    color: number,
    opts?: { tiltX?: number; height?: number; width?: number; secondaryColor?: number; duration?: number }
  ): void {
    if (this.beams.length >= MAX_BEAMS) this.beams.shift();
    const h = opts?.height ?? 320;
    const tiltX = opts?.tiltX ?? 0;
    const sec = opts?.secondaryColor ?? 0xffffff;
    this.beams.push({
      x,
      y,
      topX: x + tiltX,
      topY: y - h,
      width: opts?.width ?? 22,
      impactRadius,
      color,
      secondaryColor: sec,
      elapsed: 0,
      duration: opts?.duration ?? 0.36
    });
    this.spawnBurstParticles(x, y, 'spark', color, 10, {
      speedMin: 90,
      speedMax: 240,
      sizeMin: 5,
      sizeMax: 10,
      duration: 0.32,
      additive: true
    });
    this.spawnBurstParticles(x, y, 'cross', sec, 5, {
      speedMin: 35,
      speedMax: 110,
      sizeMin: 5,
      sizeMax: 9,
      duration: 0.38,
      gravity: -60,
      additive: true
    });
  }

  public spawnTether(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
    opts?: { width?: number; jagged?: boolean; duration?: number }
  ): void {
    if (this.tethers.length >= MAX_TETHERS) this.tethers.shift();
    this.tethers.push({
      x1,
      y1,
      x2,
      y2,
      color,
      width: opts?.width ?? 4.5,
      jagged: opts?.jagged ?? false,
      seed: Math.random() * 100,
      elapsed: 0,
      duration: opts?.duration ?? 0.28
    });
  }

  public spawnSlash(
    x: number,
    y: number,
    angle: number,
    radius: number,
    spread: number,
    color: number,
    secondaryColor = 0xffffff
  ): void {
    if (this.slashes.length >= MAX_SLASHES) this.slashes.shift();
    this.slashes.push({
      x,
      y,
      angle,
      radius,
      spread,
      color,
      secondaryColor,
      elapsed: 0,
      duration: 0.19
    });
    // Directional sparks along crescent edge!
    const sparkCount = 4;
    for (let i = 0; i < sparkCount; i++) {
      const a = angle - spread * 0.45 + (i / (sparkCount - 1)) * spread * 0.9;
      const sx = x + Math.cos(a) * radius * 0.86;
      const sy = y + Math.sin(a) * radius * 0.86;
      const tangent = a + Math.PI * 0.35;
      this.spawnParticle({
        shape: 'spark',
        x: sx,
        y: sy,
        vx: Math.cos(tangent) * (110 + Math.random() * 90),
        vy: Math.sin(tangent) * (110 + Math.random() * 90),
        size: 5 + Math.random() * 4,
        color,
        rot: tangent,
        rotSpeed: 0,
        drag: 0.88,
        gravity: 0,
        additive: true,
        duration: 0.2
      });
    }
  }

  public spawnLine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
    width: number,
    duration = 0.18
  ): void {
    if (this.lines.length >= MAX_LINES) this.lines.shift();
    this.lines.push({ x1, y1, x2, y2, color, width, elapsed: 0, duration });
  }

  private defaultSecondary(kind: VfxEffectKind, primary: number): number {
    switch (kind) {
      case 'holy_judgment':
      case 'angel_wings':
      case 'lotus_chi':
      case 'coin_fountain':
        return 0xfff3b0;
      case 'arcane_rune':
      case 'reaper_scythe':
      case 'reaper_execute':
        return 0xe5b8ff;
      case 'solar_nova':
      case 'volcanic_eruption':
      case 'tectonic_fissure':
        return 0xffd15c;
      case 'frost_shatter':
      case 'clockwork_dial':
      case 'mirror_shatter':
        return 0xd4fbff;
      case 'cyber_glitch':
        return 0xff4dff;
      case 'electro_surge':
        return 0xffe86b;
      case 'plague_burst':
      case 'slime_splash':
        return 0xb8ff70;
      case 'peace_symphony':
        return 0xffffff;
      case 'gravity_astrolabe':
        return 0xffd56b;
      default:
        return primary;
    }
  }

  private emitEffectParticles(
    kind: VfxEffectKind,
    x: number,
    y: number,
    radius: number,
    color: number,
    sec: number,
    angle: number,
    scale: number
  ): void {
    const n = (base: number) => Math.max(2, Math.round(base * scale));
    const spd = Math.min(340, Math.max(95, radius * 1.15));

    switch (kind) {
      case 'holy_judgment':
        this.spawnBurstParticles(x, y, 'cross', sec, n(12), { speedMin: spd * 0.4, speedMax: spd, sizeMin: 6, sizeMax: 11, duration: 0.48, gravity: -45 });
        this.spawnBurstParticles(x, y, 'spark', color, n(10), { speedMin: spd * 0.6, speedMax: spd * 1.3, sizeMin: 6, sizeMax: 11, duration: 0.34 });
        break;
      case 'arcane_rune':
        this.spawnBurstParticles(x, y, 'diamond', sec, n(10), { speedMin: spd * 0.35, speedMax: spd * 0.95, sizeMin: 5, sizeMax: 9, duration: 0.45 });
        break;
      case 'solar_nova':
      case 'volcanic_eruption':
        this.spawnBurstParticles(x, y, 'ember', color, n(16), { speedMin: spd * 0.5, speedMax: spd * 1.35, sizeMin: 5, sizeMax: 10, duration: 0.46, gravity: -75 });
        this.spawnBurstParticles(x, y, 'petal', sec, n(10), { speedMin: spd * 0.4, speedMax: spd, sizeMin: 6, sizeMax: 11, duration: 0.38 });
        break;
      case 'frost_shatter':
        this.spawnBurstParticles(x, y, 'shard', color, n(14), { speedMin: spd * 0.65, speedMax: spd * 1.3, sizeMin: 6, sizeMax: 11, duration: 0.44, drag: 0.94 });
        this.spawnBurstParticles(x, y, 'cross', sec, n(6), { speedMin: spd * 0.3, speedMax: spd * 0.7, sizeMin: 5, sizeMax: 8, duration: 0.36 });
        break;
      case 'wind_cyclone':
        this.spawnBurstParticles(x, y, 'petal', color, n(12), { speedMin: spd * 0.5, speedMax: spd * 1.2, sizeMin: 5, sizeMax: 9, duration: 0.42 });
        break;
      case 'shadow_cross':
        this.spawnBurstParticles(x, y, 'petal', color, n(12), { speedMin: spd * 0.55, speedMax: spd * 1.3, sizeMin: 5, sizeMax: 9, duration: 0.36 });
        this.spawnBurstParticles(x, y, 'spark', 0xffb3c8, n(8), { speedMin: spd * 0.7, speedMax: spd * 1.4, sizeMin: 5, sizeMax: 9, duration: 0.28 });
        break;
      case 'necro_eruption':
        this.spawnBurstParticles(x, y, 'skull_wisp', color, n(12), { speedMin: spd * 0.35, speedMax: spd * 0.95, sizeMin: 6, sizeMax: 11, duration: 0.54, gravity: -65 });
        this.spawnBurstParticles(x, y, 'shard', 0xd8f3dc, n(8), { speedMin: spd * 0.6, speedMax: spd * 1.2, sizeMin: 5, sizeMax: 8, duration: 0.34, additive: false });
        break;
      case 'tectonic_fissure':
        this.spawnBurstParticles(x, y, 'shard', color, n(12), { speedMin: spd * 0.5, speedMax: spd * 1.2, sizeMin: 5, sizeMax: 10, duration: 0.4, gravity: 180, additive: false });
        this.spawnBurstParticles(x, y, 'ember', sec, n(10), { speedMin: spd * 0.45, speedMax: spd * 1.1, sizeMin: 4, sizeMax: 8, duration: 0.38, gravity: -40 });
        break;
      case 'gear_matrix':
        this.spawnBurstParticles(x, y, 'spark', 0xffdf6b, n(14), { speedMin: spd * 0.6, speedMax: spd * 1.4, sizeMin: 5, sizeMax: 9, duration: 0.32 });
        this.spawnBurstParticles(x, y, 'hex', color, n(6), { speedMin: spd * 0.3, speedMax: spd * 0.8, sizeMin: 6, sizeMax: 9, duration: 0.4 });
        break;
      case 'angel_wings':
        this.spawnBurstParticles(x, y, 'feather', sec, n(14), { speedMin: spd * 0.35, speedMax: spd * 0.95, sizeMin: 7, sizeMax: 12, duration: 0.62, gravity: -35, drag: 0.95 });
        this.spawnBurstParticles(x, y, 'cross', color, n(8), { speedMin: spd * 0.3, speedMax: spd * 0.8, sizeMin: 5, sizeMax: 9, duration: 0.45 });
        break;
      case 'coin_fountain':
        this.spawnBurstParticles(x, y, 'coin', color, n(16), { speedMin: spd * 0.5, speedMax: spd * 1.25, sizeMin: 5, sizeMax: 9, duration: 0.5, gravity: 140 });
        this.spawnBurstParticles(x, y, 'diamond', sec, n(8), { speedMin: spd * 0.35, speedMax: spd * 0.9, sizeMin: 5, sizeMax: 8, duration: 0.38 });
        break;
      case 'clockwork_dial':
        this.spawnBurstParticles(x, y, 'shard', color, n(12), { speedMin: spd * 0.45, speedMax: spd * 1.1, sizeMin: 5, sizeMax: 9, duration: 0.46 });
        this.spawnBurstParticles(x, y, 'diamond', sec, n(8), { speedMin: spd * 0.3, speedMax: spd * 0.75, sizeMin: 5, sizeMax: 8, duration: 0.42 });
        break;
      case 'blood_vortex':
        this.spawnBurstParticles(x, y, 'droplet', color, n(16), { speedMin: spd * 0.5, speedMax: spd * 1.25, sizeMin: 5, sizeMax: 9, duration: 0.42, additive: false });
        this.spawnBurstParticles(x, y, 'spark', 0xff80a0, n(8), { speedMin: spd * 0.6, speedMax: spd * 1.1, sizeMin: 5, sizeMax: 8, duration: 0.32 });
        break;
      case 'plague_burst':
        this.spawnBurstParticles(x, y, 'bubble', color, n(12), { speedMin: spd * 0.3, speedMax: spd * 0.85, sizeMin: 5, sizeMax: 10, duration: 0.58, gravity: -55, additive: false });
        this.spawnBurstParticles(x, y, 'droplet', sec, n(8), { speedMin: spd * 0.5, speedMax: spd * 1.1, sizeMin: 4, sizeMax: 7, duration: 0.38 });
        break;
      case 'muzzle_starburst':
        this.spawnBurstParticles(x, y, 'spark', color, n(12), { speedMin: 160, speedMax: 340, sizeMin: 6, sizeMax: 11, duration: 0.24, angleCenter: angle, angleSpread: 0.85 });
        break;
      case 'sniper_lock':
        this.spawnBurstParticles(x, y, 'spark', color, n(8), { speedMin: 120, speedMax: 240, sizeMin: 5, sizeMax: 9, duration: 0.25 });
        break;
      case 'mirror_shatter':
        this.spawnBurstParticles(x, y, 'shard', color, n(14), { speedMin: spd * 0.6, speedMax: spd * 1.35, sizeMin: 6, sizeMax: 11, duration: 0.44 });
        this.spawnBurstParticles(x, y, 'diamond', 0xffe484, n(6), { speedMin: spd * 0.4, speedMax: spd * 0.9, sizeMin: 5, sizeMax: 8, duration: 0.36 });
        break;
      case 'lotus_chi':
        this.spawnBurstParticles(x, y, 'petal', color, n(14), { speedMin: spd * 0.45, speedMax: spd * 1.1, sizeMin: 6, sizeMax: 11, duration: 0.5, gravity: -28 });
        this.spawnBurstParticles(x, y, 'cross', sec, n(6), { speedMin: spd * 0.3, speedMax: spd * 0.8, sizeMin: 5, sizeMax: 9, duration: 0.4 });
        break;
      case 'peace_symphony':
        this.spawnBurstParticles(x, y, 'note', color, n(10), { speedMin: spd * 0.32, speedMax: spd * 0.78, sizeMin: 7, sizeMax: 11, duration: 0.68, gravity: -45, drag: 0.95 });
        this.spawnBurstParticles(x, y, 'feather', 0xffffff, n(8), { speedMin: spd * 0.25, speedMax: spd * 0.68, sizeMin: 7, sizeMax: 11, duration: 0.64, gravity: -22, drag: 0.95 });
        break;
      case 'slime_splash':
        this.spawnBurstParticles(x, y, 'droplet', color, n(14), { speedMin: spd * 0.5, speedMax: spd * 1.25, sizeMin: 5, sizeMax: 10, duration: 0.44, gravity: 150, additive: false });
        this.spawnBurstParticles(x, y, 'bubble', sec, n(10), { speedMin: spd * 0.25, speedMax: spd * 0.75, sizeMin: 5, sizeMax: 10, duration: 0.56, gravity: -50, additive: false });
        break;
      case 'cyber_glitch':
        this.spawnBurstParticles(x, y, 'hex', color, n(10), { speedMin: spd * 0.45, speedMax: spd * 1.15, sizeMin: 6, sizeMax: 10, duration: 0.38 });
        this.spawnBurstParticles(x, y, 'spark', sec, n(10), { speedMin: spd * 0.65, speedMax: spd * 1.4, sizeMin: 6, sizeMax: 11, duration: 0.28 });
        break;
      case 'reaper_scythe':
      case 'reaper_execute':
        this.spawnBurstParticles(x, y, 'feather', 0x2b124c, n(10), { speedMin: spd * 0.45, speedMax: spd * 1.1, sizeMin: 7, sizeMax: 12, duration: 0.52, additive: false });
        this.spawnBurstParticles(x, y, 'skull_wisp', color, n(10), { speedMin: spd * 0.35, speedMax: spd * 0.95, sizeMin: 6, sizeMax: 10, duration: 0.48, gravity: -45 });
        break;
      case 'gravity_astrolabe':
        this.spawnBurstParticles(x, y, 'diamond', sec, n(10), { speedMin: spd * 0.35, speedMax: spd * 0.9, sizeMin: 5, sizeMax: 9, duration: 0.46 });
        this.spawnBurstParticles(x, y, 'spark', color, n(10), { speedMin: spd * 0.5, speedMax: spd * 1.15, sizeMin: 5, sizeMax: 9, duration: 0.36 });
        break;
      case 'electro_surge':
        this.spawnBurstParticles(x, y, 'spark', color, n(14), { speedMin: spd * 0.7, speedMax: spd * 1.5, sizeMin: 6, sizeMax: 12, duration: 0.28 });
        this.spawnBurstParticles(x, y, 'cross', sec, n(6), { speedMin: spd * 0.35, speedMax: spd * 0.85, sizeMin: 5, sizeMax: 9, duration: 0.3 });
        break;
    }
  }

  public updateAndDraw(dt: number, baseGfx: Phaser.GameObjects.Graphics, glowGfx: Phaser.GameObjects.Graphics): void {
    // 1. Complex signature effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.elapsed += dt;
      if (fx.elapsed >= fx.duration) {
        this.effects.splice(i, 1);
        continue;
      }
      this.drawComplexEffect(fx, baseGfx, glowGfx);
    }

    // 2. Crescent sword/scythe/claw slashes
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.elapsed += dt;
      if (s.elapsed >= s.duration) {
        this.slashes.splice(i, 1);
        continue;
      }
      const frac = s.elapsed / s.duration;
      const alpha = 1 - frac * frac;
      const startA = s.angle - s.spread / 2;
      const endA = s.angle + s.spread / 2;
      const rOuter = s.radius * (0.86 + frac * 0.14);
      const rInner = rOuter * (0.64 + frac * 0.22);

      // Tapered crescent polygon!
      const segs = 12;
      glowGfx.fillStyle(s.color, 0.38 * alpha);
      glowGfx.beginPath();
      for (let k = 0; k <= segs; k++) {
        const a = startA + (endA - startA) * (k / segs);
        const px = s.x + Math.cos(a) * rOuter;
        const py = s.y + Math.sin(a) * rOuter;
        if (k === 0) glowGfx.moveTo(px, py);
        else glowGfx.lineTo(px, py);
      }
      for (let k = segs; k >= 0; k--) {
        const t = k / segs;
        const a = startA + (endA - startA) * t;
        const bulge = Math.sin(t * Math.PI);
        const r = rOuter - (rOuter - rInner) * bulge;
        glowGfx.lineTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r);
      }
      glowGfx.closePath();
      glowGfx.fillPath();

      glowGfx.lineStyle(5, s.color, 0.72 * alpha);
      glowGfx.beginPath();
      glowGfx.arc(s.x, s.y, rOuter * 0.96, startA, endA);
      glowGfx.strokePath();

      glowGfx.lineStyle(2.4, s.secondaryColor, 0.96 * alpha);
      glowGfx.beginPath();
      glowGfx.arc(s.x, s.y, rOuter, startA + 0.05, endA - 0.05);
      glowGfx.strokePath();
    }

    // 3. Directional beam lines
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.elapsed += dt;
      if (l.elapsed >= l.duration) {
        this.lines.splice(i, 1);
        continue;
      }
      const alpha = 1 - l.elapsed / l.duration;
      glowGfx.lineStyle(l.width + 8, l.color, 0.34 * alpha);
      glowGfx.lineBetween(l.x1, l.y1, l.x2, l.y2);
      glowGfx.lineStyle(l.width, l.color, 0.72 * alpha);
      glowGfx.lineBetween(l.x1, l.y1, l.x2, l.y2);
      glowGfx.lineStyle(Math.max(1.8, l.width * 0.42), 0xffffff, 0.96 * alpha);
      glowGfx.lineBetween(l.x1, l.y1, l.x2, l.y2);
    }

    // 4. Energy tethers (Blood Siphon, Totem Lightning Web, Plague Contagion, Turret Overdrive Links)
    for (let i = this.tethers.length - 1; i >= 0; i--) {
      const t = this.tethers[i];
      t.elapsed += dt;
      if (t.elapsed >= t.duration) {
        this.tethers.splice(i, 1);
        continue;
      }
      const alpha = 1 - t.elapsed / t.duration;
      const steps = t.jagged ? 6 : 5;
      const dx = t.x2 - t.x1;
      const dy = t.y2 - t.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      const pts: Array<[number, number]> = [];
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const env = Math.sin(u * Math.PI);
        const wave = t.jagged
          ? Math.sin(u * 23 + t.seed + t.elapsed * 42) * 14 * env
          : Math.sin(u * Math.PI * 2 + t.seed + t.elapsed * 14) * 10 * env;
        pts.push([t.x1 + dx * u + nx * wave, t.y1 + dy * u + ny * wave]);
      }

      glowGfx.lineStyle(t.width + 5, t.color, 0.34 * alpha);
      glowGfx.beginPath();
      glowGfx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) glowGfx.lineTo(pts[k][0], pts[k][1]);
      glowGfx.strokePath();

      glowGfx.lineStyle(Math.max(1.8, t.width * 0.55), 0xffffff, 0.88 * alpha);
      glowGfx.beginPath();
      glowGfx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) glowGfx.lineTo(pts[k][0], pts[k][1]);
      glowGfx.strokePath();
    }

    // 5. Sky beams (Seraph Pillars, Cyber Orbital Ion Laser, Arcanist Starfall, Shaman Thunder)
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.elapsed += dt;
      if (b.elapsed >= b.duration) {
        this.beams.splice(i, 1);
        continue;
      }
      const frac = b.elapsed / b.duration;
      const alpha = frac < 0.18 ? frac / 0.18 : 1 - (frac - 0.18) / 0.82;
      const wScale = 1 - frac * 0.55;

      // Ground impact sigil ring + ellipse
      const impR = b.impactRadius * (0.45 + 0.55 * (1 - Math.pow(1 - frac, 3)));
      glowGfx.fillStyle(b.color, 0.28 * alpha);
      glowGfx.fillEllipse(b.x, b.y, impR * 2, impR * 1.15);
      glowGfx.lineStyle(2.8, b.secondaryColor, 0.9 * alpha);
      glowGfx.strokeEllipse(b.x, b.y, impR * 2, impR * 1.15);

      // Multi-layer radiant shaft
      glowGfx.lineStyle(b.width * 2.1 * wScale, b.color, 0.28 * alpha);
      glowGfx.lineBetween(b.topX, b.topY, b.x, b.y);
      glowGfx.lineStyle(b.width * wScale, b.color, 0.68 * alpha);
      glowGfx.lineBetween(b.topX, b.topY, b.x, b.y);
      glowGfx.lineStyle(Math.max(3, b.width * 0.42 * wScale), 0xffffff, 0.96 * alpha);
      glowGfx.lineBetween(b.topX, b.topY, b.x, b.y);

      // Bright impact flare cross
      const flare = 24 * alpha;
      glowGfx.lineStyle(3, 0xffffff, 0.95 * alpha);
      glowGfx.lineBetween(b.x - flare * 1.4, b.y, b.x + flare * 1.4, b.y);
      glowGfx.lineBetween(b.x, b.y - flare * 0.9, b.x, b.y + flare * 0.9);
    }

    // 6. Branched lightning bolts + glowing impact nodes!
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.elapsed += dt;
      if (b.elapsed >= b.duration) {
        this.bolts.splice(i, 1);
        continue;
      }
      const frac = b.elapsed / b.duration;
      const flicker = 0.78 + Math.sin(b.elapsed * 95) * 0.22;
      const alpha = (1 - frac * frac) * flicker;

      for (const seg of b.segments) {
        const pts = seg.points;
        if (pts.length < 2) continue;
        const outerW = seg.isFork ? 4.5 : 10;
        const midW = seg.isFork ? 2.2 : 4.2;
        const coreW = seg.isFork ? 1.1 : 2.0;

        glowGfx.lineStyle(outerW, b.color, (seg.isFork ? 0.28 : 0.4) * alpha);
        glowGfx.beginPath();
        glowGfx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) glowGfx.lineTo(pts[k][0], pts[k][1]);
        glowGfx.strokePath();

        glowGfx.lineStyle(midW, b.color, (seg.isFork ? 0.62 : 0.85) * alpha);
        glowGfx.beginPath();
        glowGfx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) glowGfx.lineTo(pts[k][0], pts[k][1]);
        glowGfx.strokePath();

        glowGfx.lineStyle(coreW, b.coreColor, 0.98 * alpha);
        glowGfx.beginPath();
        glowGfx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) glowGfx.lineTo(pts[k][0], pts[k][1]);
        glowGfx.strokePath();
      }

      // Impact node electric starbursts
      for (const [nx, ny] of b.nodes) {
        const nr = 12 + frac * 18;
        glowGfx.fillStyle(b.color, 0.35 * alpha);
        glowGfx.fillCircle(nx, ny, nr * 0.6);
        glowGfx.lineStyle(2.2, b.coreColor, 0.92 * alpha);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI + frac * 2.5;
          glowGfx.lineBetween(
            nx - Math.cos(a) * nr,
            ny - Math.sin(a) * nr,
            nx + Math.cos(a) * nr,
            ny + Math.sin(a) * nr
          );
        }
      }
    }

    // 7. Custom shaped particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.elapsed += dt;
      if (p.elapsed >= p.duration) {
        this.particles.splice(i, 1);
        continue;
      }
      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;

      const frac = p.elapsed / p.duration;
      const alpha = Math.max(0, 1 - frac * frac);
      const sz = p.size * (1 - frac * 0.45);
      const g = p.additive ? glowGfx : baseGfx;
      this.drawParticle(g, p, sz, alpha);
    }
  }

  private drawParticle(g: Phaser.GameObjects.Graphics, p: VfxParticle, sz: number, alpha: number): void {
    const { x, y, color, rot } = p;
    switch (p.shape) {
      case 'spark': {
        const ang = Math.atan2(p.vy, p.vx);
        const len = Math.max(sz * 1.6, Math.min(26, Math.hypot(p.vx, p.vy) * 0.065));
        g.lineStyle(Math.max(1.8, sz * 0.36), color, alpha);
        g.lineBetween(x - Math.cos(ang) * len, y - Math.sin(ang) * len, x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5);
        g.lineStyle(1.2, 0xffffff, alpha * 0.9);
        g.lineBetween(x - Math.cos(ang) * len * 0.4, y - Math.sin(ang) * len * 0.4, x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5);
        break;
      }
      case 'shard': {
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const p1x = x + c * sz * 1.5;
        const p1y = y + s * sz * 1.5;
        const p2x = x - s * sz * 0.6;
        const p2y = y + c * sz * 0.6;
        const p3x = x - c * sz * 1.1;
        const p3y = y - s * sz * 1.1;
        const p4x = x + s * sz * 0.6;
        const p4y = y - c * sz * 0.6;
        g.fillStyle(color, 0.85 * alpha);
        g.fillPoints(
          [
            new Phaser.Geom.Point(p1x, p1y),
            new Phaser.Geom.Point(p2x, p2y),
            new Phaser.Geom.Point(p3x, p3y),
            new Phaser.Geom.Point(p4x, p4y)
          ],
          true
        );
        g.lineStyle(1.2, 0xffffff, 0.85 * alpha);
        g.lineBetween(p1x, p1y, p3x, p3y);
        break;
      }
      case 'petal': {
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const tipX = x + c * sz * 1.3;
        const tipY = y + s * sz * 1.3;
        const baseX = x - c * sz * 1.1;
        const baseY = y - s * sz * 1.1;
        const side1X = x - s * sz * 0.62;
        const side1Y = y + c * sz * 0.62;
        const side2X = x + s * sz * 0.62;
        const side2Y = y - c * sz * 0.62;
        g.fillStyle(color, 0.82 * alpha);
        g.fillPoints(
          [
            new Phaser.Geom.Point(tipX, tipY),
            new Phaser.Geom.Point(side1X, side1Y),
            new Phaser.Geom.Point(baseX, baseY),
            new Phaser.Geom.Point(side2X, side2Y)
          ],
          true
        );
        break;
      }
      case 'note': {
        // Musical eighth note ♪
        g.fillStyle(color, 0.92 * alpha);
        g.fillEllipse(x, y, sz * 0.95, sz * 0.72);
        g.lineStyle(1.9, color, 0.95 * alpha);
        g.lineBetween(x + sz * 0.4, y, x + sz * 0.4, y - sz * 1.75);
        g.lineBetween(x + sz * 0.4, y - sz * 1.75, x + sz * 1.15, y - sz * 1.2);
        break;
      }
      case 'feather': {
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const tipX = x + c * sz * 1.6;
        const tipY = y + s * sz * 1.6;
        const tailX = x - c * sz * 1.4;
        const tailY = y - s * sz * 1.4;
        const mid1X = x + c * sz * 0.2 - s * sz * 0.55;
        const mid1Y = y + s * sz * 0.2 + c * sz * 0.55;
        const mid2X = x + c * sz * 0.2 + s * sz * 0.55;
        const mid2Y = y + s * sz * 0.2 - c * sz * 0.55;
        g.fillStyle(color, 0.84 * alpha);
        g.fillPoints(
          [
            new Phaser.Geom.Point(tipX, tipY),
            new Phaser.Geom.Point(mid1X, mid1Y),
            new Phaser.Geom.Point(tailX, tailY),
            new Phaser.Geom.Point(mid2X, mid2Y)
          ],
          true
        );
        g.lineStyle(1.2, 0xffffff, 0.7 * alpha);
        g.lineBetween(tailX, tailY, tipX, tipY);
        break;
      }
      case 'coin': {
        const squish = Math.max(0.25, Math.abs(Math.cos(rot * 1.5)));
        g.fillStyle(color, 0.95 * alpha);
        g.fillEllipse(x, y, sz * 1.35 * squish, sz * 1.35);
        g.lineStyle(1.4, 0xfff8c4, 0.9 * alpha);
        g.strokeEllipse(x, y, sz * 1.35 * squish, sz * 1.35);
        break;
      }
      case 'bubble': {
        g.fillStyle(color, 0.26 * alpha);
        g.fillCircle(x, y, sz);
        g.lineStyle(1.6, color, 0.88 * alpha);
        g.strokeCircle(x, y, sz);
        g.fillStyle(0xffffff, 0.78 * alpha);
        g.fillCircle(x - sz * 0.32, y - sz * 0.32, sz * 0.24);
        break;
      }
      case 'cross': {
        const arm = sz * 1.4;
        g.lineStyle(2.2, color, 0.92 * alpha);
        g.lineBetween(x - arm, y, x + arm, y);
        g.lineBetween(x, y - arm, x, y + arm);
        g.fillStyle(0xffffff, 0.95 * alpha);
        g.fillCircle(x, y, sz * 0.28);
        break;
      }
      case 'hex': {
        const pts: Phaser.Geom.Point[] = [];
        for (let k = 0; k < 6; k++) {
          const a = rot + (k / 6) * Math.PI * 2;
          pts.push(new Phaser.Geom.Point(x + Math.cos(a) * sz, y + Math.sin(a) * sz));
        }
        g.lineStyle(1.8, color, 0.9 * alpha);
        g.strokePoints(pts, true);
        break;
      }
      case 'ember': {
        g.fillStyle(color, 0.75 * alpha);
        g.fillCircle(x, y, sz * 0.75);
        g.fillStyle(0xfff5c0, 0.92 * alpha);
        g.fillCircle(x, y, sz * 0.36);
        break;
      }
      case 'skull_wisp': {
        g.fillStyle(color, 0.55 * alpha);
        g.fillCircle(x, y, sz * 0.95);
        g.fillStyle(0xe8fff2, 0.88 * alpha);
        g.fillCircle(x, y - sz * 0.12, sz * 0.45);
        g.lineStyle(2, color, 0.5 * alpha);
        g.lineBetween(x, y + sz * 0.6, x, y + sz * 1.5);
        break;
      }
      case 'droplet': {
        const ang = Math.atan2(p.vy, p.vx);
        g.fillStyle(color, 0.88 * alpha);
        g.fillCircle(x, y, sz * 0.68);
        g.lineStyle(sz * 0.75, color, 0.65 * alpha);
        g.lineBetween(x, y, x - Math.cos(ang) * sz * 1.3, y - Math.sin(ang) * sz * 1.3);
        break;
      }
      case 'diamond': {
        const pts = [
          new Phaser.Geom.Point(x, y - sz * 1.25),
          new Phaser.Geom.Point(x + sz * 0.85, y),
          new Phaser.Geom.Point(x, y + sz * 1.25),
          new Phaser.Geom.Point(x - sz * 0.85, y)
        ];
        g.fillStyle(color, 0.85 * alpha);
        g.fillPoints(pts, true);
        g.lineStyle(1.2, 0xffffff, 0.8 * alpha);
        g.strokePoints(pts, true);
        break;
      }
    }
  }

  private drawComplexEffect(
    fx: ComplexEffect,
    baseGfx: Phaser.GameObjects.Graphics,
    glowGfx: Phaser.GameObjects.Graphics
  ): void {
    const frac = fx.elapsed / fx.duration;
    const ease = 1 - Math.pow(1 - frac, 3);
    const alpha = Math.max(0, 1 - frac * frac);
    const r = fx.maxRadius * (0.18 + 0.82 * ease);
    const { x, y, color, secondaryColor, seed } = fx;

    switch (fx.kind) {
      case 'holy_judgment': {
        // Octagonal cathedral halo + rotating radiant Templar Cross + 8 sunbeams!
        const rot = fx.elapsed * 1.6;
        this.strokePolygon(glowGfx, x, y, r, 8, rot, color, 3.2, 0.88 * alpha);
        this.strokePolygon(glowGfx, x, y, r * 0.72, 8, -rot * 0.7, secondaryColor, 2.0, 0.72 * alpha);
        // Glowing Templar Cross inside
        const arm = r * 0.85;
        glowGfx.lineStyle(10 * alpha, color, 0.48 * alpha);
        glowGfx.lineBetween(x - arm, y, x + arm, y);
        glowGfx.lineBetween(x, y - arm, x, y + arm);
        glowGfx.lineStyle(3.4, 0xffffff, 0.95 * alpha);
        glowGfx.lineBetween(x - arm * 0.92, y, x + arm * 0.92, y);
        glowGfx.lineBetween(x, y - arm * 0.92, x, y + arm * 0.92);
        // 8 Sunburst rays
        glowGfx.lineStyle(2.2, secondaryColor, 0.75 * alpha);
        for (let k = 0; k < 8; k++) {
          const a = rot * 0.5 + (k / 8) * Math.PI * 2;
          glowGfx.lineBetween(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3, x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08);
        }
        break;
      }

      case 'arcane_rune': {
        // 6-pointed Arcane Hexagram Star (two counter-rotating triangles) + rune ticks
        const rot = fx.elapsed * 2.1 + seed;
        this.strokePolygon(glowGfx, x, y, r * 0.92, 3, rot, color, 3.0, 0.9 * alpha);
        this.strokePolygon(glowGfx, x, y, r * 0.92, 3, rot + Math.PI, secondaryColor, 2.6, 0.85 * alpha);
        glowGfx.lineStyle(2.2, color, 0.7 * alpha);
        glowGfx.strokeCircle(x, y, r);
        glowGfx.strokeCircle(x, y, r * 0.52);
        // 12 Glyph notches around perimeter
        for (let k = 0; k < 12; k++) {
          const a = -rot * 0.6 + (k / 12) * Math.PI * 2;
          glowGfx.lineBetween(x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88, x + Math.cos(a) * r * 1.06, y + Math.sin(a) * r * 1.06);
        }
        break;
      }

      case 'solar_nova': {
        // 12-petal blazing sun-flame bloom + inner supernova star
        const rot = fx.elapsed * 1.8;
        glowGfx.fillStyle(color, 0.22 * alpha);
        this.fillStar(glowGfx, x, y, r * 1.05, r * 0.55, 12, rot);
        glowGfx.lineStyle(3.4, color, 0.92 * alpha);
        this.strokeStar(glowGfx, x, y, r * 1.05, r * 0.55, 12, rot);
        glowGfx.lineStyle(2.2, secondaryColor, 0.95 * alpha);
        this.strokeStar(glowGfx, x, y, r * 0.72, r * 0.34, 8, -rot * 1.4);
        break;
      }

      case 'frost_shatter': {
        // Giant 6-branch crystalline snowflake sigil!
        const rot = fx.angle + fx.elapsed * 0.8;
        glowGfx.lineStyle(3.2, color, 0.92 * alpha);
        for (let k = 0; k < 6; k++) {
          const a = rot + (k / 6) * Math.PI * 2;
          const ex = x + Math.cos(a) * r;
          const ey = y + Math.sin(a) * r;
          glowGfx.lineBetween(x, y, ex, ey);
          // V-shaped snowflake crystal barbs at 55% and 78%
          for (const bf of [0.55, 0.78]) {
            const bx = x + Math.cos(a) * r * bf;
            const by = y + Math.sin(a) * r * bf;
            const bLen = r * 0.22;
            glowGfx.lineBetween(bx, by, bx + Math.cos(a + 0.65) * bLen, by + Math.sin(a + 0.65) * bLen);
            glowGfx.lineBetween(bx, by, bx + Math.cos(a - 0.65) * bLen, by + Math.sin(a - 0.65) * bLen);
          }
        }
        this.strokePolygon(glowGfx, x, y, r * 0.48, 6, rot, secondaryColor, 2.2, 0.9 * alpha);
        break;
      }

      case 'wind_cyclone': {
        // 3 sweeping logarithmic wind-spiral ribbons!
        const rot = fx.elapsed * 7.5 + fx.angle;
        for (let arm = 0; arm < 3; arm++) {
          const baseA = rot + (arm / 3) * Math.PI * 2;
          glowGfx.lineStyle(3.6, arm === 0 ? secondaryColor : color, 0.85 * alpha);
          glowGfx.beginPath();
          for (let s = 0; s <= 14; s++) {
            const t = s / 14;
            const sr = r * (0.2 + 0.85 * t);
            const sa = baseA + t * 2.1;
            const px = x + Math.cos(sa) * sr;
            const py = y + Math.sin(sa) * sr;
            if (s === 0) glowGfx.moveTo(px, py);
            else glowGfx.lineTo(px, py);
          }
          glowGfx.strokePath();
        }
        break;
      }

      case 'shadow_cross': {
        // Twin razor X-cross moon slashes + crescent frame
        const a1 = fx.angle + Math.PI / 4;
        const a2 = fx.angle - Math.PI / 4;
        const len = r * 1.1;
        for (const a of [a1, a2]) {
          glowGfx.lineStyle(12 * alpha, color, 0.55 * alpha);
          glowGfx.lineBetween(x - Math.cos(a) * len, y - Math.sin(a) * len, x + Math.cos(a) * len, y + Math.sin(a) * len);
          glowGfx.lineStyle(3.2, 0xffffff, 0.96 * alpha);
          glowGfx.lineBetween(x - Math.cos(a) * len * 0.9, y - Math.sin(a) * len * 0.9, x + Math.cos(a) * len * 0.9, y + Math.sin(a) * len * 0.9);
        }
        glowGfx.lineStyle(3, color, 0.78 * alpha);
        glowGfx.beginPath();
        glowGfx.arc(x, y, r * 0.82, fx.angle - 1.2, fx.angle + 1.2);
        glowGfx.strokePath();
        glowGfx.beginPath();
        glowGfx.arc(x, y, r * 0.82, fx.angle + Math.PI - 1.2, fx.angle + Math.PI + 1.2);
        glowGfx.strokePath();
        break;
      }

      case 'necro_eruption': {
        // Necrotic pentagram + 8 bone-spike triangles erupting outward!
        const rot = fx.elapsed * 1.4 + seed;
        baseGfx.fillStyle(0x0c2418, 0.35 * alpha);
        baseGfx.fillCircle(x, y, r * 0.88);
        // 5-point pentagram star
        glowGfx.lineStyle(2.6, color, 0.88 * alpha);
        glowGfx.beginPath();
        for (let k = 0; k <= 5; k++) {
          const idx = (k * 2) % 5;
          const a = rot + (idx / 5) * Math.PI * 2;
          const px = x + Math.cos(a) * r * 0.85;
          const py = y + Math.sin(a) * r * 0.85;
          if (k === 0) glowGfx.moveTo(px, py);
          else glowGfx.lineTo(px, py);
        }
        glowGfx.strokePath();
        // 8 jagged bone spikes on outer rim
        baseGfx.fillStyle(0xdfffe8, 0.82 * alpha);
        for (let k = 0; k < 8; k++) {
          const a = -rot * 0.5 + (k / 8) * Math.PI * 2;
          const b1x = x + Math.cos(a - 0.12) * r * 0.72;
          const b1y = y + Math.sin(a - 0.12) * r * 0.72;
          const b2x = x + Math.cos(a + 0.12) * r * 0.72;
          const b2y = y + Math.sin(a + 0.12) * r * 0.72;
          const tx = x + Math.cos(a) * r * 1.12;
          const ty = y + Math.sin(a) * r * 1.12;
          baseGfx.fillTriangle(b1x, b1y, b2x, b2y, tx, ty);
        }
        break;
      }

      case 'tectonic_fissure':
      case 'volcanic_eruption': {
        // 8 jagged earth cracks tearing outward with dark crevice + glowing molten magma core!
        const rays = fx.kind === 'volcanic_eruption' ? 9 : 8;
        for (let k = 0; k < rays; k++) {
          const baseA = seed + (k / rays) * Math.PI * 2 + Math.sin(seed + k * 3.1) * 0.18;
          const pts: Array<[number, number]> = [[x, y]];
          for (let s = 1; s <= 4; s++) {
            const dist = r * (s / 4);
            const zig = Math.sin(seed * 7 + k * 13 + s * 5) * 0.22;
            pts.push([x + Math.cos(baseA + zig) * dist, y + Math.sin(baseA + zig) * dist]);
          }
          // Dark ground fissure outline
          baseGfx.lineStyle(6.5, 0x160908, 0.72 * alpha);
          baseGfx.beginPath();
          baseGfx.moveTo(pts[0][0], pts[0][1]);
          for (let s = 1; s < pts.length; s++) baseGfx.lineTo(pts[s][0], pts[s][1]);
          baseGfx.strokePath();

          // Glowing lava/shock crack inner vein
          glowGfx.lineStyle(3.2, color, 0.92 * alpha);
          glowGfx.beginPath();
          glowGfx.moveTo(pts[0][0], pts[0][1]);
          for (let s = 1; s < pts.length; s++) glowGfx.lineTo(pts[s][0], pts[s][1]);
          glowGfx.strokePath();

          glowGfx.lineStyle(1.4, secondaryColor, 0.95 * alpha);
          glowGfx.beginPath();
          glowGfx.moveTo(pts[0][0], pts[0][1]);
          for (let s = 1; s < pts.length; s++) glowGfx.lineTo(pts[s][0], pts[s][1]);
          glowGfx.strokePath();
        }
        // Jagged outer shock polygon
        this.strokeStar(glowGfx, x, y, r * 1.02, r * 0.84, rays, seed, color, 2.6, 0.72 * alpha);
        break;
      }

      case 'gear_matrix': {
        // Spinning brass/cyan mechanical cogwheel + 4 corner lock brackets!
        const rot = fx.elapsed * 3.4;
        const teeth = 10;
        const pts: Phaser.Geom.Point[] = [];
        for (let k = 0; k < teeth * 2; k++) {
          const a = rot + (k / (teeth * 2)) * Math.PI * 2;
          const tr = k % 2 === 0 ? r : r * 0.82;
          pts.push(new Phaser.Geom.Point(x + Math.cos(a) * tr, y + Math.sin(a) * tr));
        }
        glowGfx.lineStyle(3, color, 0.9 * alpha);
        glowGfx.strokePoints(pts, true);
        glowGfx.lineStyle(2, 0xffd56b, 0.78 * alpha);
        glowGfx.strokeCircle(x, y, r * 0.52);
        // 4 Mechanical spokes
        for (let k = 0; k < 4; k++) {
          const a = rot + (k / 4) * Math.PI * 2;
          glowGfx.lineBetween(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
        }
        break;
      }

      case 'angel_wings': {
        // Twin golden sweeping feathered angel-wing arcs unfolding on left & right!
        const span = r * 1.08;
        for (const side of [-1, 1]) {
          for (let feather = 0; feather < 4; feather++) {
            const fFrac = feather / 4;
            const fLen = span * (1 - fFrac * 0.2);
            const ang = (side === 1 ? -0.45 : Math.PI + 0.45) + side * (fFrac * 0.34 - frac * 0.25);
            const midX = x + Math.cos(ang - side * 0.22) * fLen * 0.56;
            const midY = y + Math.sin(ang - side * 0.22) * fLen * 0.56 - 12;
            const tipX = x + Math.cos(ang) * fLen;
            const tipY = y + Math.sin(ang) * fLen - 18 * (1 - fFrac);
            glowGfx.lineStyle(6 - feather, color, 0.72 * alpha);
            glowGfx.beginPath();
            glowGfx.moveTo(x + side * 10, y);
            glowGfx.lineTo(midX, midY);
            glowGfx.lineTo(tipX, tipY);
            glowGfx.strokePath();
            glowGfx.lineStyle(2, 0xffffff, 0.9 * alpha);
            glowGfx.lineBetween(midX, midY, tipX, tipY);
          }
        }
        this.strokePolygon(glowGfx, x, y, r * 0.55, 8, fx.elapsed * 1.2, secondaryColor, 2.2, 0.8 * alpha);
        break;
      }

      case 'coin_fountain': {
        // 8-point Golden Fortune Star + radial magnetic rays
        const rot = fx.elapsed * 2.8;
        this.strokeStar(glowGfx, x, y, r, r * 0.42, 8, rot, color, 3.2, 0.92 * alpha);
        this.strokePolygon(glowGfx, x, y, r * 0.68, 4, -rot, secondaryColor, 2.4, 0.85 * alpha);
        break;
      }

      case 'clockwork_dial': {
        // Giant Cyan Clock Face with 12 Roman ticks + fast spinning hour & minute hands!
        glowGfx.fillStyle(color, 0.12 * alpha);
        glowGfx.fillCircle(x, y, r);
        glowGfx.lineStyle(3.2, color, 0.92 * alpha);
        glowGfx.strokeCircle(x, y, r);
        glowGfx.lineStyle(1.8, secondaryColor, 0.72 * alpha);
        glowGfx.strokeCircle(x, y, r * 0.82);
        // 12 Clock Ticks
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const major = k % 3 === 0;
          glowGfx.lineStyle(major ? 3.2 : 1.6, major ? 0xffffff : color, 0.9 * alpha);
          glowGfx.lineBetween(
            x + Math.cos(a) * r * (major ? 0.76 : 0.84),
            y + Math.sin(a) * r * (major ? 0.76 : 0.84),
            x + Math.cos(a) * r * 0.97,
            y + Math.sin(a) * r * 0.97
          );
        }
        // Rapidly sweeping clock hands (time distortion!)
        const minA = -Math.PI / 2 + fx.elapsed * 16;
        const hrA = -Math.PI / 2 + fx.elapsed * 3.8;
        glowGfx.lineStyle(3.4, 0xffffff, 0.96 * alpha);
        glowGfx.lineBetween(x, y, x + Math.cos(minA) * r * 0.74, y + Math.sin(minA) * r * 0.74);
        glowGfx.lineStyle(4.4, color, 0.95 * alpha);
        glowGfx.lineBetween(x, y, x + Math.cos(hrA) * r * 0.48, y + Math.sin(hrA) * r * 0.48);
        break;
      }

      case 'blood_vortex': {
        // 6 spiraling crimson fang-tendrils whipping outward!
        const rot = fx.elapsed * 5.2 + seed;
        baseGfx.fillStyle(0x5c081a, 0.25 * alpha);
        baseGfx.fillCircle(x, y, r * 0.78);
        for (let arm = 0; arm < 6; arm++) {
          const ba = rot + (arm / 6) * Math.PI * 2;
          glowGfx.lineStyle(4.5 * alpha + 1.5, color, 0.9 * alpha);
          glowGfx.beginPath();
          for (let s = 0; s <= 10; s++) {
            const u = s / 10;
            const sr = r * (0.15 + 0.9 * u);
            const sa = ba + u * 1.35;
            const px = x + Math.cos(sa) * sr;
            const py = y + Math.sin(sa) * sr;
            if (s === 0) glowGfx.moveTo(px, py);
            else glowGfx.lineTo(px, py);
          }
          glowGfx.strokePath();
        }
        break;
      }

      case 'plague_burst': {
        // Biohazard triad rings + bubbling corrosive wave
        const rot = fx.elapsed * 2.2;
        baseGfx.fillStyle(0x16421f, 0.28 * alpha);
        baseGfx.fillCircle(x, y, r * 0.9);
        for (let k = 0; k < 3; k++) {
          const a = rot + (k / 3) * Math.PI * 2;
          const cx = x + Math.cos(a) * r * 0.34;
          const cy = y + Math.sin(a) * r * 0.34;
          glowGfx.lineStyle(3.2, color, 0.88 * alpha);
          glowGfx.strokeCircle(cx, cy, r * 0.44);
        }
        glowGfx.lineStyle(2.2, secondaryColor, 0.75 * alpha);
        glowGfx.strokeCircle(x, y, r * 0.96);
        break;
      }

      case 'muzzle_starburst': {
        // Sharp directional golden muzzle flash cone!
        const a = fx.angle;
        for (let k = -2; k <= 2; k++) {
          const sa = a + k * 0.16;
          const len = r * (k === 0 ? 1.2 : 0.82 - Math.abs(k) * 0.12);
          glowGfx.lineStyle(k === 0 ? 6 : 3.2, k === 0 ? 0xffffff : color, 0.95 * alpha);
          glowGfx.lineBetween(x, y, x + Math.cos(sa) * len, y + Math.sin(sa) * len);
        }
        break;
      }

      case 'sniper_lock': {
        // Contracting High-Noon sniper crosshair reticle!
        const lockR = fx.maxRadius * (1.25 - 0.65 * ease);
        glowGfx.lineStyle(2.8, color, 0.95 * alpha);
        glowGfx.strokeCircle(x, y, lockR);
        this.strokePolygon(glowGfx, x, y, lockR * 0.55, 4, Math.PI / 4 + fx.elapsed * 3, 0xffffff, 2.2, 0.95 * alpha);
        const tick = lockR * 0.55;
        glowGfx.lineBetween(x - lockR - tick, y, x - lockR * 0.5, y);
        glowGfx.lineBetween(x + lockR * 0.5, y, x + lockR + tick, y);
        glowGfx.lineBetween(x, y - lockR - tick, x, y - lockR * 0.5);
        glowGfx.lineBetween(x, y + lockR * 0.5, x, y + lockR + tick);
        break;
      }

      case 'mirror_shatter': {
        // 8-faceted glass prism ring + radial fracture spiderweb lines!
        const rot = fx.elapsed * 2.0 + seed;
        this.strokePolygon(glowGfx, x, y, r, 8, rot, color, 3.0, 0.92 * alpha);
        this.strokePolygon(glowGfx, x, y, r * 0.58, 8, rot + Math.PI / 8, 0xffffff, 2.0, 0.85 * alpha);
        for (let k = 0; k < 8; k++) {
          const a = rot + (k / 8) * Math.PI * 2;
          glowGfx.lineStyle(1.8, secondaryColor, 0.82 * alpha);
          glowGfx.lineBetween(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2, x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12);
        }
        break;
      }

      case 'lotus_chi': {
        // Spinning 8-petal Eastern Golden Lotus Mandala!
        const rot = fx.elapsed * 2.2;
        const petals = 8;
        for (let k = 0; k < petals; k++) {
          const a = rot + (k / petals) * Math.PI * 2;
          const tipX = x + Math.cos(a) * r;
          const tipY = y + Math.sin(a) * r;
          const leftX = x + Math.cos(a - 0.34) * r * 0.58;
          const leftY = y + Math.sin(a - 0.34) * r * 0.58;
          const rightX = x + Math.cos(a + 0.34) * r * 0.58;
          const rightY = y + Math.sin(a + 0.34) * r * 0.58;
          const baseX = x + Math.cos(a) * r * 0.16;
          const baseY = y + Math.sin(a) * r * 0.16;
          glowGfx.fillStyle(color, 0.18 * alpha);
          glowGfx.fillPoints(
            [
              new Phaser.Geom.Point(baseX, baseY),
              new Phaser.Geom.Point(leftX, leftY),
              new Phaser.Geom.Point(tipX, tipY),
              new Phaser.Geom.Point(rightX, rightY)
            ],
            true
          );
          glowGfx.lineStyle(2.4, k % 2 === 0 ? color : secondaryColor, 0.9 * alpha);
          glowGfx.strokePoints(
            [
              new Phaser.Geom.Point(baseX, baseY),
              new Phaser.Geom.Point(leftX, leftY),
              new Phaser.Geom.Point(tipX, tipY),
              new Phaser.Geom.Point(rightX, rightY)
            ],
            true
          );
        }
        glowGfx.lineStyle(2, 0xffffff, 0.72 * alpha);
        glowGfx.strokeCircle(x, y, r * 0.34);
        break;
      }

      case 'peace_symphony': {
        // Double sinusoidal harmonic soundwave rings!
        for (let ring = 0; ring < 2; ring++) {
          const rr = r * (ring === 0 ? 1.0 : 0.68);
          const pts: Phaser.Geom.Point[] = [];
          const segs = 36;
          for (let k = 0; k < segs; k++) {
            const a = (k / segs) * Math.PI * 2;
            const wave = Math.sin(a * 6 + fx.elapsed * 9 + ring * 2) * (6 + rr * 0.04);
            pts.push(new Phaser.Geom.Point(x + Math.cos(a) * (rr + wave), y + Math.sin(a) * (rr + wave)));
          }
          glowGfx.lineStyle(ring === 0 ? 3.2 : 2.0, ring === 0 ? color : 0xffffff, 0.88 * alpha);
          glowGfx.strokePoints(pts, true);
        }
        break;
      }

      case 'slime_splash': {
        // Undulating gelatinous emerald splash wave!
        const pts: Phaser.Geom.Point[] = [];
        const segs = 28;
        for (let k = 0; k < segs; k++) {
          const a = (k / segs) * Math.PI * 2;
          const wobble = Math.sin(a * 7 + seed + fx.elapsed * 10) * (r * 0.14);
          pts.push(new Phaser.Geom.Point(x + Math.cos(a) * (r + wobble), y + Math.sin(a) * (r + wobble)));
        }
        baseGfx.fillStyle(color, 0.24 * alpha);
        baseGfx.fillPoints(pts, true);
        glowGfx.lineStyle(3.6, color, 0.92 * alpha);
        glowGfx.strokePoints(pts, true);
        glowGfx.lineStyle(2, secondaryColor, 0.78 * alpha);
        glowGfx.strokeCircle(x, y, r * 0.54);
        break;
      }

      case 'cyber_glitch': {
        // Neon Cyan/Magenta Hexagon Holo-Grid + horizontal glitch scanline bars!
        const rot = fx.elapsed * 2.5;
        this.strokePolygon(glowGfx, x, y, r, 6, rot, color, 3.2, 0.92 * alpha);
        this.strokePolygon(glowGfx, x, y, r * 0.66, 6, -rot * 1.2, secondaryColor, 2.4, 0.88 * alpha);
        // Horizontal neon glitch bars!
        for (let k = 0; k < 5; k++) {
          const gy = y + (k - 2) * (r * 0.34);
          const halfW = r * (0.65 + Math.sin(seed + k * 7 + fx.elapsed * 45) * 0.35);
          const shift = Math.cos(seed + k * 11 + fx.elapsed * 60) * 14;
          glowGfx.lineStyle(2.8, k % 2 === 0 ? color : secondaryColor, 0.85 * alpha);
          glowGfx.lineBetween(x - halfW + shift, gy, x + halfW + shift, gy);
        }
        break;
      }

      case 'reaper_scythe': {
        // Twin opposing giant sweeping violet-black crescent scythe arcs!
        const rot = fx.elapsed * 8.2 + fx.angle;
        for (let side = 0; side < 2; side++) {
          const startA = rot + side * Math.PI;
          const endA = startA + 2.05;
          baseGfx.lineStyle(15, 0x1a082b, 0.72 * alpha);
          baseGfx.beginPath();
          baseGfx.arc(x, y, r * 0.88, startA, endA);
          baseGfx.strokePath();

          glowGfx.lineStyle(8, color, 0.85 * alpha);
          glowGfx.beginPath();
          glowGfx.arc(x, y, r * 0.92, startA, endA);
          glowGfx.strokePath();

          glowGfx.lineStyle(2.8, 0xffffff, 0.96 * alpha);
          glowGfx.beginPath();
          glowGfx.arc(x, y, r * 0.96, startA + 0.1, endA - 0.1);
          glowGfx.strokePath();
        }
        break;
      }

      case 'reaper_execute': {
        // Dramatic giant dark-violet X-Execution Cross!
        const arm = r * 1.15;
        for (const a of [Math.PI / 4, -Math.PI / 4]) {
          baseGfx.lineStyle(14, 0x1a0629, 0.85 * alpha);
          baseGfx.lineBetween(x - Math.cos(a) * arm, y - Math.sin(a) * arm, x + Math.cos(a) * arm, y + Math.sin(a) * arm);
          glowGfx.lineStyle(7, color, 0.95 * alpha);
          glowGfx.lineBetween(x - Math.cos(a) * arm, y - Math.sin(a) * arm, x + Math.cos(a) * arm, y + Math.sin(a) * arm);
          glowGfx.lineStyle(2.4, 0xffffff, 0.98 * alpha);
          glowGfx.lineBetween(x - Math.cos(a) * arm * 0.9, y - Math.sin(a) * arm * 0.9, x + Math.cos(a) * arm * 0.9, y + Math.sin(a) * arm * 0.9);
        }
        break;
      }

      case 'gravity_astrolabe': {
        // Counter-rotating sapphire & gold elliptical orbital rings + inward suction rays!
        const rot = fx.elapsed * 3.2;
        this.strokeTiltedEllipse(glowGfx, x, y, r, r * 0.44, rot, color, 3.0, 0.92 * alpha);
        this.strokeTiltedEllipse(glowGfx, x, y, r, r * 0.44, -rot + Math.PI / 2, secondaryColor, 2.6, 0.88 * alpha);
        // Inward pulling gravity streaks (shrink from outer rim toward center!)
        const inFrac = 1 - frac;
        glowGfx.lineStyle(2.2, 0xffffff, 0.8 * alpha);
        for (let k = 0; k < 10; k++) {
          const a = seed + (k / 10) * Math.PI * 2;
          const r1 = fx.maxRadius * (0.28 + 0.72 * inFrac);
          const r2 = Math.max(8, r1 - fx.maxRadius * 0.28);
          glowGfx.lineBetween(x + Math.cos(a) * r1, y + Math.sin(a) * r1, x + Math.cos(a) * r2, y + Math.sin(a) * r2);
        }
        break;
      }

      case 'electro_surge': {
        // Jagged electric plasma ring with crackling zigzag spikes!
        const pts: Phaser.Geom.Point[] = [];
        const segs = 24;
        for (let k = 0; k < segs; k++) {
          const a = (k / segs) * Math.PI * 2;
          const jag = (k % 2 === 0 ? 1 : -1) * (10 + Math.sin(seed + k * 7 + fx.elapsed * 60) * 6);
          pts.push(new Phaser.Geom.Point(x + Math.cos(a) * (r + jag), y + Math.sin(a) * (r + jag)));
        }
        glowGfx.lineStyle(5, color, 0.55 * alpha);
        glowGfx.strokePoints(pts, true);
        glowGfx.lineStyle(2.2, 0xffffff, 0.96 * alpha);
        glowGfx.strokePoints(pts, true);
        break;
      }
    }
  }

  private strokePolygon(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    r: number,
    sides: number,
    rot: number,
    color: number,
    lineWidth: number,
    alpha: number
  ): void {
    const pts: Phaser.Geom.Point[] = [];
    for (let k = 0; k < sides; k++) {
      const a = rot + (k / sides) * Math.PI * 2;
      pts.push(new Phaser.Geom.Point(x + Math.cos(a) * r, y + Math.sin(a) * r));
    }
    g.lineStyle(lineWidth, color, alpha);
    g.strokePoints(pts, true);
  }

  private fillStar(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    outerR: number,
    innerR: number,
    points: number,
    rot: number
  ): void {
    const pts: Phaser.Geom.Point[] = [];
    for (let k = 0; k < points * 2; k++) {
      const a = rot + (k / (points * 2)) * Math.PI * 2;
      const rad = k % 2 === 0 ? outerR : innerR;
      pts.push(new Phaser.Geom.Point(x + Math.cos(a) * rad, y + Math.sin(a) * rad));
    }
    g.fillPoints(pts, true);
  }

  private strokeStar(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    outerR: number,
    innerR: number,
    points: number,
    rot: number,
    color?: number,
    lineWidth?: number,
    alpha?: number
  ): void {
    const pts: Phaser.Geom.Point[] = [];
    for (let k = 0; k < points * 2; k++) {
      const a = rot + (k / (points * 2)) * Math.PI * 2;
      const rad = k % 2 === 0 ? outerR : innerR;
      pts.push(new Phaser.Geom.Point(x + Math.cos(a) * rad, y + Math.sin(a) * rad));
    }
    if (color !== undefined && lineWidth !== undefined && alpha !== undefined) {
      g.lineStyle(lineWidth, color, alpha);
    }
    g.strokePoints(pts, true);
  }

  private strokeTiltedEllipse(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    rx: number,
    ry: number,
    rot: number,
    color: number,
    lineWidth: number,
    alpha: number
  ): void {
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const pts: Phaser.Geom.Point[] = [];
    const segs = 28;
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      pts.push(new Phaser.Geom.Point(x + lx * cosR - ly * sinR, y + lx * sinR + ly * cosR));
    }
    g.lineStyle(lineWidth, color, alpha);
    g.strokePoints(pts, true);
  }
}
