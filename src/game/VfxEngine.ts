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

interface ActiveVfxSprite {
  img: Phaser.GameObjects.Image;
  inUse: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  startScaleX: number;
  endScaleX: number;
  aspectY: number; // 0.62 for 2.5D floor decals, 1.0 for aerial sprites
  rot: number;
  rotSpeed: number;
  alignVelocity: boolean;
  maxAlpha: number;
  fadeInFrac: number;
  elapsed: number;
  duration: number;
}

interface ClockHandsOverlay {
  x: number;
  y: number;
  radius: number;
  color: number;
  elapsed: number;
  duration: number;
}

interface LightningPolyline {
  points: Array<[number, number]>;
  weight: number; // 1.0 = main spine, 0.55 = secondary filament, 0.4 = fork
}

interface BranchedBolt {
  polylines: LightningPolyline[];
  color: number;
  coreColor: number;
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

const MAX_POOL_SPRITES = 380;
const MAX_BOLTS = 40;
const MAX_TETHERS = 48;
const MAX_LINES = 36;
const GROUND_ASPECT_Y = 0.62; // True 2.5D floor perspective foreshortening

export class VfxEngine {
  private scene: Phaser.Scene | null = null;
  private pool: ActiveVfxSprite[] = [];
  private clockOverlays: ClockHandsOverlay[] = [];
  private bolts: BranchedBolt[] = [];
  private tethers: EnergyTether[] = [];
  private lines: DirectionalBeamLine[] = [];
  private qualityParticleMult = 1;
  private maxPoolCap = MAX_POOL_SPRITES;

  public onLightPulse?: (x: number, y: number, radius: number, color: number, intensity: number, duration: number) => void;
  public onShockwave?: (x: number, y: number, radius: number, strength: number) => void;

  public setQualityTier(tier: 'high' | 'medium' | 'low'): void {
    this.qualityParticleMult = tier === 'high' ? 1 : tier === 'medium' ? 0.78 : 0.52;
    this.maxPoolCap = tier === 'high' ? MAX_POOL_SPRITES : tier === 'medium' ? 280 : 190;
  }

  public bindScene(scene: Phaser.Scene): void {
    this.destroyPool();
    this.scene = scene;
  }

  public clear(): void {
    for (const s of this.pool) {
      if (s.inUse) {
        s.inUse = false;
        s.img.setVisible(false).setActive(false);
      }
    }
    this.clockOverlays.length = 0;
    this.bolts.length = 0;
    this.tethers.length = 0;
    this.lines.length = 0;
  }

  private destroyPool(): void {
    for (const s of this.pool) {
      s.img.destroy();
    }
    this.pool.length = 0;
    this.clockOverlays.length = 0;
    this.bolts.length = 0;
    this.tethers.length = 0;
    this.lines.length = 0;
  }

  private acquireSprite(
    texKey: string,
    opts: {
      x: number;
      y: number;
      vx?: number;
      vy?: number;
      drag?: number;
      gravity?: number;
      startScale: number;
      endScale: number;
      aspectY?: number;
      rot?: number;
      rotSpeed?: number;
      alignVelocity?: boolean;
      tint?: number | null;
      additive?: boolean;
      depth?: number;
      originX?: number;
      originY?: number;
      flipX?: boolean;
      maxAlpha?: number;
      fadeInFrac?: number;
      duration: number;
    }
  ): void {
    if (!this.scene || !this.scene.textures.exists(texKey)) return;

    let slot: ActiveVfxSprite | undefined;
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].inUse) {
        slot = this.pool[i];
        break;
      }
    }

    if (!slot) {
      if (this.pool.length < this.maxPoolCap) {
        const img = this.scene.add.image(-9999, -9999, texKey).setVisible(false).setActive(false);
        slot = {
          img,
          inUse: false,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          drag: 1,
          gravity: 0,
          startScaleX: 1,
          endScaleX: 1,
          aspectY: 1,
          rot: 0,
          rotSpeed: 0,
          alignVelocity: false,
          maxAlpha: 1,
          fadeInFrac: 0.1,
          elapsed: 0,
          duration: 0.3
        };
        this.pool.push(slot);
      } else {
        // Recycle the sprite closest to expiring
        let best = this.pool[0];
        let bestRem = best.duration - best.elapsed;
        for (let i = 1; i < this.pool.length; i++) {
          const rem = this.pool[i].duration - this.pool[i].elapsed;
          if (rem < bestRem) {
            best = this.pool[i];
            bestRem = rem;
          }
        }
        slot = best;
      }
    }

    const aspectY = opts.aspectY ?? 1;
    // Lock rotation to 0 on 2.5D ground-foreshortened sprites so ellipses never skew!
    const safeRot = aspectY < 0.95 ? 0 : opts.rot ?? 0;
    const safeRotSpd = aspectY < 0.95 ? 0 : opts.rotSpeed ?? 0;

    slot.inUse = true;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vx = opts.vx ?? 0;
    slot.vy = opts.vy ?? 0;
    slot.drag = opts.drag ?? 0.94;
    slot.gravity = opts.gravity ?? 0;
    slot.startScaleX = opts.startScale;
    slot.endScaleX = opts.endScale;
    slot.aspectY = aspectY;
    slot.rot = safeRot;
    slot.rotSpeed = safeRotSpd;
    slot.alignVelocity = Boolean(opts.alignVelocity) && aspectY >= 0.95;
    slot.maxAlpha = opts.maxAlpha ?? 0.95;
    slot.fadeInFrac = opts.fadeInFrac ?? 0.12;
    slot.elapsed = 0;
    slot.duration = Math.max(0.12, opts.duration);

    const img = slot.img;
    img.setTexture(texKey);
    img.setOrigin(opts.originX ?? 0.5, opts.originY ?? 0.5);
    img.setFlipX(Boolean(opts.flipX));
    img.setDepth(opts.depth ?? 45);
    img.setBlendMode(opts.additive !== false ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    if (opts.tint !== undefined && opts.tint !== null) {
      img.setTint(opts.tint);
    } else {
      img.clearTint();
    }
    img.setPosition(slot.x, slot.y);
    img.setScale(slot.startScaleX, slot.startScaleX * slot.aspectY);
    img.setRotation(slot.alignVelocity ? Math.atan2(slot.vy, slot.vx) : slot.rot);
    img.setAlpha(slot.fadeInFrac > 0 ? 0.15 * slot.maxAlpha : slot.maxAlpha);
    img.setActive(true).setVisible(true);
  }

  private spawnGroundDecal(
    texKey: string,
    x: number,
    y: number,
    radius: number,
    tint: number | null,
    duration: number,
    opts?: { startFrac?: number; maxAlpha?: number; additive?: boolean }
  ): void {
    // 256px texture where decal radius is ~112px -> scale = radius / 112
    const targetScale = Math.max(0.25, radius / 112);
    const startScale = targetScale * (opts?.startFrac ?? 0.32);
    this.acquireSprite(texKey, {
      x,
      y: y + 14, // Anchor at character's feet plane in 2.5D!
      startScale,
      endScale: targetScale,
      aspectY: GROUND_ASPECT_Y,
      tint,
      additive: opts?.additive ?? true,
      depth: 15, // Underneath characters' bodies!
      maxAlpha: opts?.maxAlpha ?? 0.92,
      fadeInFrac: 0.14,
      duration
    });
  }

  public spawnSoftShockwave(x: number, y: number, radius: number, color: number, duration = 0.34): void {
    this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius, color, duration, {
      startFrac: 0.2,
      maxAlpha: 0.85,
      additive: true
    });
    if (radius >= 68) {
      this.onLightPulse?.(x, y, Math.min(240, radius * 1.35), color, 0.62, Math.min(0.32, duration));
      this.onShockwave?.(x, y, radius * 1.15, 0.72);
    }
  }

  public spawnCustomGhost(
    texKey: string,
    x: number,
    y: number,
    scale: number,
    flipX: boolean,
    color: number,
    depth: number,
    duration = 0.24
  ): void {
    this.acquireSprite(texKey, {
      x,
      y,
      startScale: scale,
      endScale: scale * 0.96,
      flipX,
      tint: color,
      additive: true,
      depth,
      maxAlpha: 0.52,
      fadeInFrac: 0,
      duration
    });
  }

  public spawnEffect(
    kind: VfxEffectKind,
    x: number,
    y: number,
    radius: number,
    color: number,
    duration = 0.48,
    opts?: { secondaryColor?: number; angle?: number; particleScale?: number }
  ): void {
    const sec = opts?.secondaryColor ?? 0xfff4c2;
    const angle = opts?.angle ?? 0;
    const pScale = (opts?.particleScale ?? 1) * this.qualityParticleMult;
    const n = (count: number) => Math.max(2, Math.round(count * pScale));

    // Automatically couple every signature spell/explosion into pixel dynamic lighting & interactive foliage!
    this.onLightPulse?.(x, y, Math.max(115, Math.min(310, radius * 1.55)), color, 0.82, Math.min(0.42, duration * 0.85));
    if (radius >= 75) {
      this.onShockwave?.(x, y, radius * 1.25, Math.min(1.4, radius / 130));
    }

    switch (kind) {
      case 'holy_judgment': {
        this.spawnGroundDecal('vfx_sigil_cathedral', x, y, radius, color, duration * 1.15, { startFrac: 0.42, maxAlpha: 0.95 });
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius * 1.06, sec, duration * 0.85, { startFrac: 0.18, maxAlpha: 0.8 });
        this.acquireSprite('vfx_flare_star', {
          x,
          y: y - 4,
          startScale: 0.3,
          endScale: Math.min(1.4, radius / 115),
          tint: sec,
          additive: true,
          depth: 46,
          maxAlpha: 0.68,
          duration: duration * 0.55
        });
        this.spawnBurstParticles(x, y, 'feather', color, n(9), { speedMin: 45, speedMax: 135, sizeMin: 6, sizeMax: 10, gravity: -55, duration: 0.6 });
        this.spawnBurstParticles(x, y, 'cross', sec, n(7), { speedMin: 50, speedMax: 150, sizeMin: 5, sizeMax: 9, gravity: -40, duration: 0.48 });
        break;
      }

      case 'arcane_rune': {
        this.spawnGroundDecal('vfx_sigil_arcane', x, y, radius, color, duration * 1.2, { startFrac: 0.45, maxAlpha: 0.95 });
        this.spawnGroundDecal('vfx_glow_soft', x, y, radius * 0.85, color, duration, { startFrac: 0.35, maxAlpha: 0.5 });
        this.acquireSprite('vfx_flare_star', {
          x,
          y,
          startScale: 0.35,
          endScale: Math.min(1.8, radius / 95),
          tint: sec,
          additive: true,
          depth: 46,
          maxAlpha: 0.88,
          duration: duration * 0.6
        });
        this.spawnBurstParticles(x, y, 'skull_wisp', color, n(8), { speedMin: 55, speedMax: 155, sizeMin: 6, sizeMax: 10, gravity: -35, duration: 0.52 });
        break;
      }

      case 'solar_nova':
      case 'volcanic_eruption': {
        // 2.5D Molten crater fissures on floor + volumetric billowing fire clouds rolling outward!
        this.spawnGroundDecal('vfx_decal_crater', x, y, radius * 0.96, color, duration * 1.25, { startFrac: 0.45, maxAlpha: 0.95 });
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius * 1.08, 0xffaa33, duration * 0.85, { startFrac: 0.18, maxAlpha: 0.88 });

        const puffCount = n(kind === 'solar_nova' ? 11 : 9);
        for (let i = 0; i < puffCount; i++) {
          const a = (i / puffCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.32;
          const spd = (radius * (0.95 + Math.random() * 0.55)) / Math.max(0.26, duration);
          const sc = (0.48 + Math.random() * 0.42) * Math.min(1.5, Math.max(0.65, radius / 150));
          this.acquireSprite('vfx_flame_cloud', {
            x: x + Math.cos(a) * 14,
            y: y + Math.sin(a) * 9,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.68 - 18,
            drag: 0.9,
            gravity: -35,
            startScale: sc * 0.55,
            endScale: sc * 1.45,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 3.5,
            tint: null, // Pre-shaded white-gold-orange-crimson volumetric cloud!
            additive: true,
            depth: 45,
            maxAlpha: 0.88,
            duration: duration * (0.8 + Math.random() * 0.35)
          });
        }

        this.acquireSprite('vfx_flare_star', {
          x,
          y,
          startScale: 0.35,
          endScale: Math.min(1.5, radius / 110),
          tint: 0xffe89c,
          additive: true,
          depth: 46,
          maxAlpha: 0.68,
          duration: duration * 0.45
        });
        this.spawnBurstParticles(x, y, 'spark', 0xffb84d, n(14), { speedMin: 110, speedMax: 290, sizeMin: 6, sizeMax: 11, gravity: -45, duration: 0.44 });
        break;
      }

      case 'frost_shatter': {
        this.spawnGroundDecal('vfx_frost_snowflake', x, y, radius, null, duration * 1.15, { startFrac: 0.3, maxAlpha: 0.95 });
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius * 1.05, 0x80ecff, duration * 0.8, { startFrac: 0.2, maxAlpha: 0.78 });

        // Billowing icy mist + 3D-shaded faceted ice crystal spikes launching radially!
        const mistCount = n(5);
        for (let i = 0; i < mistCount; i++) {
          const a = (i / mistCount) * Math.PI * 2;
          this.acquireSprite('vfx_smoke_puff', {
            x: x + Math.cos(a) * 16,
            y: y + Math.sin(a) * 10,
            vx: Math.cos(a) * 95,
            vy: Math.sin(a) * 65,
            drag: 0.91,
            startScale: 0.45,
            endScale: 1.15,
            rot: Math.random() * 6.28,
            rotSpeed: 1,
            tint: 0x99f0ff,
            additive: true,
            depth: 44,
            maxAlpha: 0.45,
            duration: duration * 0.95
          });
        }

        const shardCount = n(8);
        for (let i = 0; i < shardCount; i++) {
          const a = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
          const spd = 135 + Math.random() * 160;
          this.acquireSprite('vfx_frost_crystal', {
            x: x + Math.cos(a) * 14,
            y: y + Math.sin(a) * 10,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.74,
            drag: 0.9,
            startScale: 0.42,
            endScale: 0.72,
            alignVelocity: true,
            tint: null,
            additive: true,
            depth: 46,
            maxAlpha: 0.95,
            duration: duration * 0.88
          });
        }
        break;
      }

      case 'wind_cyclone': {
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius, color, duration * 0.9, { startFrac: 0.22, maxAlpha: 0.82 });
        for (let i = 0; i < 3; i++) {
          const a = angle + (i * Math.PI * 2) / 3;
          const sc = Math.max(0.45, radius / 140);
          this.acquireSprite('vfx_slash_crescent', {
            x,
            y,
            startScale: sc * 0.65,
            endScale: sc * 1.15,
            rot: a,
            rotSpeed: 7.5,
            tint: i === 0 ? 0xcaffdf : color,
            additive: true,
            depth: 45,
            maxAlpha: 0.85,
            duration: duration * 0.85
          });
        }
        this.spawnBurstParticles(x, y, 'petal', color, n(12), { speedMin: 90, speedMax: 230, sizeMin: 6, sizeMax: 10, duration: 0.48 });
        break;
      }

      case 'shadow_cross': {
        this.spawnGroundDecal('vfx_glow_soft', x, y, radius * 0.9, color, duration * 0.9, { startFrac: 0.4, maxAlpha: 0.48 });
        const sc = Math.max(0.6, radius / 120);
        for (const offset of [-0.72, 0.72]) {
          this.acquireSprite('vfx_slash_crescent', {
            x,
            y,
            startScale: sc * 0.72,
            endScale: sc * 1.18,
            rot: angle + offset,
            rotSpeed: offset * 2.2,
            tint: color,
            additive: true,
            depth: 46,
            maxAlpha: 0.96,
            duration: duration * 0.75
          });
        }
        this.acquireSprite('vfx_flare_star', {
          x,
          y,
          startScale: 0.4,
          endScale: 1.5,
          tint: 0xffb8cc,
          additive: true,
          depth: 47,
          maxAlpha: 0.95,
          duration: 0.24
        });
        this.spawnBurstParticles(x, y, 'petal', color, n(11), { speedMin: 100, speedMax: 250, sizeMin: 6, sizeMax: 10, duration: 0.44 });
        break;
      }

      case 'necro_eruption': {
        this.spawnGroundDecal('vfx_sigil_necro', x, y, radius, color, duration * 1.2, { startFrac: 0.35, maxAlpha: 0.94 });
        for (let i = 0; i < n(5); i++) {
          const a = (i / Math.max(1, n(5))) * Math.PI * 2;
          this.acquireSprite('vfx_smoke_puff', {
            x: x + Math.cos(a) * 18,
            y: y + Math.sin(a) * 12,
            vx: Math.cos(a) * 75,
            vy: Math.sin(a) * 45 - 35,
            drag: 0.93,
            startScale: 0.45,
            endScale: 1.15,
            rot: Math.random() * 6.28,
            rotSpeed: (Math.random() - 0.5) * 2,
            tint: color,
            additive: true,
            depth: 44,
            maxAlpha: 0.52,
            duration: duration * 1.05
          });
        }
        this.spawnBurstParticles(x, y, 'skull_wisp', color, n(10), { speedMin: 60, speedMax: 170, sizeMin: 7, sizeMax: 12, gravity: -75, duration: 0.58 });
        break;
      }

      case 'tectonic_fissure': {
        this.spawnGroundDecal('vfx_decal_crater', x, y, radius, color, duration * 1.25, { startFrac: 0.38, maxAlpha: 0.96 });
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius * 1.05, sec, duration * 0.8, { startFrac: 0.2, maxAlpha: 0.82 });
        for (let i = 0; i < n(4); i++) {
          const a = (i / Math.max(1, n(4))) * Math.PI * 2 + 0.4;
          this.acquireSprite('vfx_smoke_puff', {
            x: x + Math.cos(a) * 20,
            y: y + Math.sin(a) * 12,
            vx: Math.cos(a) * 105,
            vy: Math.sin(a) * 65 - 20,
            drag: 0.9,
            startScale: 0.4,
            endScale: 1.05,
            tint: color,
            additive: true,
            depth: 44,
            maxAlpha: 0.42,
            duration: duration * 0.85
          });
        }
        this.spawnBurstParticles(x, y, 'spark', sec, n(12), { speedMin: 110, speedMax: 260, sizeMin: 5, sizeMax: 10, gravity: 90, duration: 0.4 });
        break;
      }

      case 'gear_matrix': {
        this.spawnGroundDecal('vfx_sigil_cyber', x, y, radius, color, duration * 1.15, { startFrac: 0.45, maxAlpha: 0.85 });
        const sc = Math.max(0.45, radius / 120);
        this.acquireSprite('vfx_gear_ornate', {
          x,
          y: y - 6,
          startScale: sc * 0.55,
          endScale: sc * 0.98,
          rot: 0,
          rotSpeed: 4.2,
          tint: 0xffd768,
          additive: true,
          depth: 45,
          maxAlpha: 0.9,
          duration: duration * 1.1
        });
        this.spawnBurstParticles(x, y, 'spark', 0xffe074, n(14), { speedMin: 120, speedMax: 280, sizeMin: 5, sizeMax: 9, gravity: 110, duration: 0.36 });
        break;
      }

      case 'angel_wings': {
        this.spawnGroundDecal('vfx_sigil_cathedral', x, y, radius, color, duration * 1.2, { startFrac: 0.4, maxAlpha: 0.92 });
        // Left & Right painted feathered celestial wings unfolding behind hero!
        const wingScale = Math.min(1.25, Math.max(0.72, radius / 190));
        for (const isLeft of [true, false]) {
          const dir = isLeft ? -1 : 1;
          this.acquireSprite('vfx_angel_wing', {
            x: x + dir * 16,
            y: y - 18,
            vx: dir * 22,
            vy: -24,
            drag: 0.95,
            startScale: wingScale * 0.65,
            endScale: wingScale * 1.12,
            rot: dir * -0.14,
            rotSpeed: dir * -0.35,
            originX: isLeft ? 0.88 : 0.12,
            originY: 0.68,
            flipX: isLeft,
            tint: null,
            additive: true,
            depth: 46,
            maxAlpha: 0.96,
            duration: duration * 1.15
          });
        }
        this.spawnBurstParticles(x, y - 10, 'feather', 0xfff4c4, n(12), { speedMin: 45, speedMax: 135, sizeMin: 7, sizeMax: 12, gravity: -42, duration: 0.72 });
        break;
      }

      case 'coin_fountain': {
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius, color, duration * 0.9, { startFrac: 0.2, maxAlpha: 0.88 });
        this.acquireSprite('vfx_flare_star', {
          x,
          y,
          startScale: 0.45,
          endScale: 1.7,
          tint: 0xfff2a6,
          additive: true,
          depth: 46,
          maxAlpha: 0.95,
          duration: 0.32
        });
        this.spawnBurstParticles(x, y - 8, 'coin', color, n(16), { speedMin: 95, speedMax: 240, sizeMin: 7, sizeMax: 11, gravity: 210, additive: false, duration: 0.62 });
        this.spawnBurstParticles(x, y, 'spark', 0xfff3a8, n(10), { speedMin: 80, speedMax: 210, sizeMin: 5, sizeMax: 9, duration: 0.38 });
        break;
      }

      case 'clockwork_dial': {
        this.spawnGroundDecal('vfx_sigil_clockwork', x, y, radius, color, duration * 1.25, { startFrac: 0.38, maxAlpha: 0.96 });
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius * 1.04, 0xb8f8ff, duration * 0.95, { startFrac: 0.16, maxAlpha: 0.82 });
        this.clockOverlays.push({ x, y: y + 14, radius, color, elapsed: 0, duration: duration * 1.2 });
        this.spawnBurstParticles(x, y, 'cross', 0xd4fbff, n(10), { speedMin: 60, speedMax: 175, sizeMin: 5, sizeMax: 9, duration: 0.5 });
        break;
      }

      case 'blood_vortex': {
        this.spawnGroundDecal('vfx_sigil_necro', x, y, radius * 0.95, color, duration * 1.05, { startFrac: 0.35, maxAlpha: 0.85 });
        const sc = Math.max(0.55, radius / 128);
        for (let i = 0; i < 3; i++) {
          this.acquireSprite('vfx_slash_crescent', {
            x,
            y,
            startScale: sc * 0.6,
            endScale: sc * 1.15,
            rot: (i * Math.PI * 2) / 3,
            rotSpeed: 6.4,
            tint: color,
            additive: true,
            depth: 45,
            maxAlpha: 0.88,
            duration: duration * 0.85
          });
        }
        this.spawnBurstParticles(x, y, 'droplet', color, n(14), { speedMin: 95, speedMax: 240, sizeMin: 6, sizeMax: 10, gravity: 110, duration: 0.46 });
        break;
      }

      case 'plague_burst': {
        this.spawnGroundDecal('vfx_glow_soft', x, y, radius * 1.05, color, duration * 1.1, { startFrac: 0.35, maxAlpha: 0.62 });
        const cloudCount = n(7);
        for (let i = 0; i < cloudCount; i++) {
          const a = (i / cloudCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
          const spd = 65 + Math.random() * 115;
          const sc = (0.48 + Math.random() * 0.38) * Math.min(1.4, Math.max(0.65, radius / 135));
          this.acquireSprite('vfx_smoke_puff', {
            x: x + Math.cos(a) * 14,
            y: y + Math.sin(a) * 10,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.66 - 16,
            drag: 0.92,
            startScale: sc * 0.55,
            endScale: sc * 1.35,
            rot: Math.random() * 6.28,
            rotSpeed: (Math.random() - 0.5) * 2.2,
            tint: i % 2 === 0 ? color : 0xa8ff59,
            additive: true,
            depth: 44,
            maxAlpha: 0.58,
            duration: duration * 1.1
          });
        }
        this.spawnBurstParticles(x, y, 'bubble', 0x9eff66, n(11), { speedMin: 40, speedMax: 125, sizeMin: 6, sizeMax: 11, gravity: -65, duration: 0.64 });
        this.spawnBurstParticles(x, y, 'droplet', color, n(7), { speedMin: 80, speedMax: 190, sizeMin: 5, sizeMax: 8, gravity: 90, duration: 0.42 });
        break;
      }

      case 'muzzle_starburst': {
        const fxX = x + Math.cos(angle) * 20;
        const fxY = y + Math.sin(angle) * 20;
        this.acquireSprite('vfx_flare_star', {
          x: fxX,
          y: fxY,
          startScale: 0.35,
          endScale: 1.05,
          rot: angle,
          tint: 0xfff2a8,
          additive: true,
          depth: 47,
          maxAlpha: 0.98,
          duration: 0.18
        });
        this.acquireSprite('vfx_flame_cloud', {
          x: fxX,
          y: fxY,
          vx: Math.cos(angle) * 190,
          vy: Math.sin(angle) * 190,
          drag: 0.86,
          startScale: 0.28,
          endScale: 0.65,
          tint: null,
          additive: true,
          depth: 46,
          maxAlpha: 0.85,
          duration: 0.2
        });
        this.spawnBurstParticles(fxX, fxY, 'spark', color, n(10), {
          speedMin: 170,
          speedMax: 360,
          sizeMin: 5,
          sizeMax: 10,
          duration: 0.22,
          angleCenter: angle,
          angleSpread: 0.72
        });
        break;
      }

      case 'sniper_lock': {
        const sc = Math.max(0.55, radius / 52);
        this.acquireSprite('vfx_sniper_reticle', {
          x,
          y,
          startScale: sc * 1.45,
          endScale: sc * 0.72,
          rot: 0.4,
          rotSpeed: -4.2,
          tint: color,
          additive: true,
          depth: 47,
          maxAlpha: 0.98,
          duration: duration * 1.05
        });
        this.acquireSprite('vfx_flare_star', {
          x,
          y,
          startScale: 0.25,
          endScale: 1.15,
          tint: 0xffffff,
          additive: true,
          depth: 48,
          maxAlpha: 0.95,
          duration: 0.22
        });
        break;
      }

      case 'mirror_shatter': {
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius, color, duration * 0.85, { startFrac: 0.22, maxAlpha: 0.85 });
        this.acquireSprite('vfx_flare_star', {
          x,
          y,
          startScale: 0.4,
          endScale: 1.75,
          tint: 0xe0fcff,
          additive: true,
          depth: 47,
          maxAlpha: 0.96,
          duration: 0.26
        });
        const shardCount = n(9);
        for (let i = 0; i < shardCount; i++) {
          const a = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
          const spd = 140 + Math.random() * 175;
          this.acquireSprite('vfx_frost_crystal', {
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.75,
            drag: 0.91,
            startScale: 0.36,
            endScale: 0.62,
            rot: a,
            rotSpeed: (Math.random() - 0.5) * 11,
            tint: i % 3 === 0 ? 0xffe484 : color,
            additive: true,
            depth: 46,
            maxAlpha: 0.95,
            duration: duration * 0.9
          });
        }
        break;
      }

      case 'lotus_chi': {
        this.spawnGroundDecal('vfx_sigil_lotus', x, y, radius, color, duration * 1.25, { startFrac: 0.34, maxAlpha: 0.96 });
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius * 1.06, 0xfff0a6, duration * 0.88, { startFrac: 0.18, maxAlpha: 0.82 });
        this.spawnBurstParticles(x, y, 'petal', color, n(12), { speedMin: 60, speedMax: 175, sizeMin: 7, sizeMax: 11, gravity: -32, duration: 0.58 });
        break;
      }

      case 'peace_symphony': {
        this.spawnGroundDecal('vfx_decal_harmonic', x, y, radius, color, duration * 1.25, { startFrac: 0.26, maxAlpha: 0.92 });
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius * 0.78, 0xffffff, duration * 1.05, { startFrac: 0.18, maxAlpha: 0.65 });
        this.spawnBurstParticles(x, y - 6, 'note', color, n(9), { speedMin: 40, speedMax: 115, sizeMin: 8, sizeMax: 12, gravity: -52, duration: 0.78 });
        this.spawnBurstParticles(x, y - 4, 'feather', 0xffffff, n(7), { speedMin: 35, speedMax: 95, sizeMin: 7, sizeMax: 11, gravity: -26, duration: 0.72 });
        break;
      }

      case 'slime_splash': {
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius, color, duration * 0.88, { startFrac: 0.24, maxAlpha: 0.88 });
        this.spawnGroundDecal('vfx_glow_soft', x, y, radius * 0.92, color, duration * 1.1, { startFrac: 0.35, maxAlpha: 0.52 });
        this.spawnBurstParticles(x, y - 6, 'droplet', color, n(14), { speedMin: 95, speedMax: 245, sizeMin: 7, sizeMax: 12, gravity: 220, duration: 0.5 });
        this.spawnBurstParticles(x, y, 'bubble', 0xb8ff78, n(10), { speedMin: 35, speedMax: 110, sizeMin: 6, sizeMax: 11, gravity: -60, duration: 0.62 });
        break;
      }

      case 'cyber_glitch': {
        this.spawnGroundDecal('vfx_sigil_cyber', x, y, radius, color, duration * 1.05, { startFrac: 0.38, maxAlpha: 0.95 });
        const sc = Math.max(0.5, radius / 135);
        this.acquireSprite('vfx_slash_crescent', {
          x,
          y,
          startScale: sc * 0.68,
          endScale: sc * 1.14,
          rot: angle,
          rotSpeed: 5.5,
          tint: color,
          additive: true,
          depth: 46,
          maxAlpha: 0.92,
          duration: duration * 0.7
        });
        this.acquireSprite('vfx_slash_crescent', {
          x,
          y,
          startScale: sc * 0.6,
          endScale: sc * 1.08,
          rot: angle + Math.PI,
          rotSpeed: 5.5,
          tint: 0xff4dff,
          additive: true,
          depth: 46,
          maxAlpha: 0.88,
          duration: duration * 0.7
        });
        this.spawnBurstParticles(x, y, 'spark', 0x3df5ff, n(10), { speedMin: 130, speedMax: 300, sizeMin: 6, sizeMax: 11, duration: 0.3 });
        break;
      }

      case 'reaper_scythe': {
        this.spawnGroundDecal('vfx_sigil_necro', x, y, radius * 0.95, color, duration * 1.1, { startFrac: 0.4, maxAlpha: 0.88 });
        const sc = Math.max(0.75, radius / 115);
        for (const side of [0, Math.PI]) {
          this.acquireSprite('vfx_slash_crescent', {
            x,
            y,
            startScale: sc * 0.75,
            endScale: sc * 1.16,
            rot: angle + side,
            rotSpeed: 7.8,
            tint: side === 0 ? color : 0xf2d4ff,
            additive: true,
            depth: 46,
            maxAlpha: 0.96,
            duration: duration * 0.82
          });
        }
        this.spawnBurstParticles(x, y, 'feather', 0x7b3fe4, n(10), { speedMin: 80, speedMax: 205, sizeMin: 7, sizeMax: 12, duration: 0.56 });
        this.spawnBurstParticles(x, y, 'skull_wisp', 0xe2a8ff, n(8), { speedMin: 65, speedMax: 170, sizeMin: 7, sizeMax: 11, gravity: -50, duration: 0.52 });
        break;
      }

      case 'reaper_execute': {
        const sc = Math.max(0.5, radius / 85);
        for (const a of [0.78, -0.78]) {
          this.acquireSprite('vfx_slash_crescent', {
            x,
            y,
            startScale: sc * 0.7,
            endScale: sc * 1.2,
            rot: a,
            tint: color,
            additive: true,
            depth: 47,
            maxAlpha: 0.98,
            duration: 0.28
          });
        }
        this.acquireSprite('vfx_flare_star', {
          x,
          y,
          startScale: 0.4,
          endScale: 1.65,
          tint: 0xf6d8ff,
          additive: true,
          depth: 48,
          maxAlpha: 0.98,
          duration: 0.26
        });
        this.spawnBurstParticles(x, y, 'skull_wisp', color, n(6), { speedMin: 50, speedMax: 130, sizeMin: 6, sizeMax: 10, gravity: -65, duration: 0.45 });
        break;
      }

      case 'gravity_astrolabe': {
        this.spawnGroundDecal('vfx_sigil_astrolabe', x, y, radius, color, duration * 1.25, { startFrac: 0.48, maxAlpha: 0.94 });
        // Imploding shockwave pulling INWARD from outer radius to singularity core!
        const outerScale = Math.max(0.35, radius / 112);
        this.acquireSprite('vfx_shockwave_soft', {
          x,
          y: y + 14,
          startScale: outerScale * 1.05,
          endScale: outerScale * 0.14,
          aspectY: GROUND_ASPECT_Y,
          tint: 0xffdf80,
          additive: true,
          depth: 15,
          maxAlpha: 0.9,
          duration: duration * 0.9
        });
        this.acquireSprite('vfx_flare_star', {
          x,
          y,
          startScale: 0.2,
          endScale: 1.85,
          tint: 0xd4ebff,
          additive: true,
          depth: 46,
          maxAlpha: 0.96,
          duration: duration * 0.85
        });
        // Inward-rushing particles converging on the singularity!
        const pullCount = n(10);
        for (let i = 0; i < pullCount; i++) {
          const a = (i / pullCount) * Math.PI * 2;
          const dist = radius * (0.72 + Math.random() * 0.26);
          const px = x + Math.cos(a) * dist;
          const py = y + Math.sin(a) * dist * GROUND_ASPECT_Y;
          const dur = duration * 0.78;
          this.acquireSprite('vfx_part_spark', {
            x: px,
            y: py,
            vx: ((x - px) / dur) * 0.95,
            vy: ((y - py) / dur) * 0.95,
            drag: 1.0,
            startScale: 0.65,
            endScale: 0.25,
            alignVelocity: true,
            tint: i % 2 === 0 ? color : 0xffdf7a,
            additive: true,
            depth: 45,
            maxAlpha: 0.92,
            duration: dur
          });
        }
        break;
      }

      case 'electro_surge': {
        this.spawnGroundDecal('vfx_shockwave_soft', x, y, radius, color, duration * 0.8, { startFrac: 0.18, maxAlpha: 0.88 });
        this.acquireSprite('vfx_flare_star', {
          x,
          y,
          startScale: 0.45,
          endScale: Math.min(2.0, radius / 65),
          tint: 0xffffff,
          additive: true,
          depth: 47,
          maxAlpha: 0.98,
          duration: 0.24
        });
        // Radial fractal mini-arcs crackling outward!
        const arcs = 4;
        for (let k = 0; k < arcs; k++) {
          const a = Math.random() * 0.5 + (k * Math.PI * 2) / arcs;
          this.spawnBranchedLightning(
            [
              [x, y],
              [x + Math.cos(a) * radius * 0.88, y + Math.sin(a) * radius * 0.68]
            ],
            color,
            0.24,
            0xffffff
          );
        }
        break;
      }
    }
  }

  public spawnParticle(p: {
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
    duration: number;
  }): void {
    const texMap: Record<VfxParticleShape, string> = {
      spark: 'vfx_part_spark',
      shard: 'vfx_frost_crystal',
      petal: 'vfx_part_petal',
      note: 'vfx_part_note',
      feather: 'vfx_part_feather',
      coin: 'vfx_part_coin',
      bubble: 'vfx_part_bubble',
      cross: 'vfx_flare_star',
      hex: 'vfx_flare_star',
      ember: 'vfx_glow_soft',
      skull_wisp: 'vfx_part_wisp',
      droplet: 'vfx_part_droplet',
      diamond: 'vfx_flare_star'
    };
    const tex = texMap[p.shape] ?? 'vfx_glow_soft';
    const baseScale = Math.max(0.18, p.size / 22);
    const directional = p.shape === 'spark' || p.shape === 'droplet' || p.shape === 'skull_wisp';
    const preColored = p.shape === 'coin' || p.shape === 'shard';

    this.acquireSprite(tex, {
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      drag: p.drag,
      gravity: p.gravity,
      startScale: baseScale,
      endScale: p.shape === 'bubble' ? baseScale * 1.25 : baseScale * 0.35,
      rot: p.rot,
      rotSpeed: p.shape === 'note' ? 0 : p.rotSpeed,
      alignVelocity: directional,
      tint: preColored ? null : p.color,
      additive: p.shape === 'coin' ? false : p.additive,
      depth: 45,
      maxAlpha: 0.94,
      duration: p.duration
    });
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
    const sMin = opts?.speedMin ?? 80;
    const sMax = opts?.speedMax ?? 220;
    const szMin = opts?.sizeMin ?? 6;
    const szMax = opts?.sizeMax ?? 11;
    const dur = opts?.duration ?? 0.44;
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
        rot: shape === 'note' ? 0 : a,
        rotSpeed: (Math.random() - 0.5) * 6,
        drag,
        gravity: grav,
        additive: add,
        duration: dur * (0.8 + Math.random() * 0.4)
      });
    }
  }

  /**
   * 3-Level Recursive Midpoint-Displaced Multi-Filament Lightning + Volumetric Bloom Nodes!
   */
  public spawnBranchedLightning(
    nodes: Array<[number, number]>,
    color: number,
    duration = 0.28,
    coreColor = 0xffffff
  ): void {
    if (nodes.length < 2) return;
    if (this.bolts.length >= MAX_BOLTS) this.bolts.shift();

    const polylines: LightningPolyline[] = [];

    for (let i = 0; i < nodes.length - 1; i++) {
      const [x1, y1] = nodes[i];
      const [x2, y2] = nodes[i + 1];
      const dist = Math.hypot(x2 - x1, y2 - y1);
      if (dist < 4) continue;

      // Primary high-frequency fractal spine (16 segments via 4 subdivisions)
      const mainPts = this.subdivideLightning(x1, y1, x2, y2, Math.min(34, dist * 0.19), 4);
      polylines.push({ points: mainPts, weight: 1.0 });

      // Secondary thinner intertwined filament weaving around the primary arc!
      if (dist > 45) {
        const subPts = this.subdivideLightning(x1, y1, x2, y2, Math.min(44, dist * 0.24), 3);
        polylines.push({ points: subPts, weight: 0.48 });
      }

      // 2 organic multi-jointed tapering side branches per jump!
      const branchCount = dist > 90 ? 2 : 1;
      for (let b = 0; b < branchCount; b++) {
        const pickIdx = Math.max(2, Math.min(mainPts.length - 3, Math.floor(mainPts.length * (0.28 + b * 0.38))));
        const [bx, by] = mainPts[pickIdx];
        const baseAng = Math.atan2(y2 - y1, x2 - x1);
        const forkAng = baseAng + (Math.random() < 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.55);
        const forkLen = Math.min(72, Math.max(28, dist * 0.36));
        const ex = bx + Math.cos(forkAng) * forkLen;
        const ey = by + Math.sin(forkAng) * forkLen;
        polylines.push({
          points: this.subdivideLightning(bx, by, ex, ey, forkLen * 0.22, 3),
          weight: 0.38
        });
      }
    }

    this.bolts.push({
      polylines,
      color,
      coreColor,
      elapsed: 0,
      duration
    });

    // Volumetric bloom halo + optical flare star + flying comet sparks at EVERY jumped target!
    for (let i = 1; i < nodes.length; i++) {
      const [nx, ny] = nodes[i];
      if (i <= 2) {
        this.onLightPulse?.(nx, ny, 145, color, 0.78, Math.min(0.26, duration));
      }
      this.acquireSprite('vfx_glow_soft', {
        x: nx,
        y: ny,
        startScale: 0.35,
        endScale: 0.95,
        tint: color,
        additive: true,
        depth: 45,
        maxAlpha: 0.72,
        duration: duration * 0.95
      });
      this.acquireSprite('vfx_flare_star', {
        x: nx,
        y: ny,
        startScale: 0.3,
        endScale: 0.9,
        rot: Math.random() * Math.PI,
        tint: coreColor,
        additive: true,
        depth: 47,
        maxAlpha: 0.96,
        duration: duration * 0.78
      });
      this.spawnBurstParticles(nx, ny, 'spark', color, Math.max(2, Math.round(5 * this.qualityParticleMult)), {
        speedMin: 110,
        speedMax: 260,
        sizeMin: 5,
        sizeMax: 9,
        duration: 0.22
      });
    }
  }

  private subdivideLightning(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    disp: number,
    depth: number
  ): Array<[number, number]> {
    let pts: Array<[number, number]> = [
      [x1, y1],
      [x2, y2]
    ];
    let currDisp = disp;
    for (let d = 0; d < depth; d++) {
      const next: Array<[number, number]> = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[i + 1];
        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5;
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy) || 1;
        const offset = (Math.random() - 0.5) * 2 * currDisp;
        next.push([mx + (-dy / len) * offset, my + (dx / len) * offset]);
        next.push([bx, by]);
      }
      pts = next;
      currDisp *= 0.52;
    }
    return pts;
  }

  /**
   * Volumetric Feathered Sky Light Pillar / Falling Meteor Comet Beam!
   */
  public spawnSkyBeam(
    x: number,
    y: number,
    impactRadius: number,
    color: number,
    opts?: { tiltX?: number; height?: number; width?: number; secondaryColor?: number; duration?: number }
  ): void {
    const dur = opts?.duration ?? 0.42;
    const tiltX = opts?.tiltX ?? 0;
    const height = opts?.height ?? 340;
    const rot = Math.atan2(tiltX, height); // Slight diagonal tilt for comets/starfall!
    const widthScale = Math.max(0.45, ((opts?.width ?? 22) / 22) * Math.min(1.5, impactRadius / 85));

    this.onLightPulse?.(x, y, Math.max(170, impactRadius * 2.1), color, 0.96, dur);
    this.onShockwave?.(x, y, Math.max(130, impactRadius * 1.4), 1.15);

    // Volumetric feathered column sprite anchored at ground impact point!
    this.acquireSprite('vfx_sky_pillar', {
      x,
      y: y + 10,
      startScale: widthScale * 1.15,
      endScale: widthScale * 0.35,
      aspectY: 1.05 / Math.max(0.5, widthScale),
      rot,
      originX: 0.5,
      originY: 0.88,
      tint: color,
      additive: true,
      depth: 46,
      maxAlpha: 0.96,
      fadeInFrac: 0.08,
      duration: dur
    });

    // Pure-white inner beam core for intense luminosity
    this.acquireSprite('vfx_sky_pillar', {
      x,
      y: y + 10,
      startScale: widthScale * 0.52,
      endScale: widthScale * 0.12,
      aspectY: 2.1 / Math.max(0.5, widthScale),
      rot,
      originX: 0.5,
      originY: 0.88,
      tint: opts?.secondaryColor ?? 0xffffff,
      additive: true,
      depth: 47,
      maxAlpha: 0.98,
      fadeInFrac: 0.06,
      duration: dur * 0.85
    });

    // 2.5D ground shockwave + balanced optical impact flare (without blowing out character detail)
    this.spawnGroundDecal('vfx_shockwave_soft', x, y, impactRadius, color, dur * 0.95, { startFrac: 0.25, maxAlpha: 0.84 });
    this.acquireSprite('vfx_flare_star', {
      x,
      y,
      startScale: 0.32,
      endScale: Math.min(1.35, impactRadius / 80),
      tint: 0xffffff,
      additive: true,
      depth: 47,
      maxAlpha: 0.66,
      duration: dur * 0.55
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
    if (opts?.jagged) {
      this.spawnBranchedLightning([[x1, y1], [x2, y2]], color, opts?.duration ?? 0.26, 0xffffff);
      return;
    }
    if (this.tethers.length >= MAX_TETHERS) this.tethers.shift();
    this.tethers.push({
      x1,
      y1,
      x2,
      y2,
      color,
      width: opts?.width ?? 4.5,
      jagged: false,
      seed: Math.random() * 100,
      elapsed: 0,
      duration: opts?.duration ?? 0.3
    });
  }

  /**
   * Painted Bezier Crescent Sword / Scythe / Claw Slash Sprite!
   */
  public spawnSlash(
    x: number,
    y: number,
    angle: number,
    radius: number,
    spread: number,
    color: number,
    secondaryColor = 0xffffff
  ): void {
    const sc = Math.max(0.42, (radius / 118) * Math.min(1.3, Math.max(0.8, spread / 1.6)));
    this.onLightPulse?.(x + Math.cos(angle) * radius * 0.42, y + Math.sin(angle) * radius * 0.42, Math.min(165, radius * 1.15), color, 0.52, 0.18);
    // Outer tinted luminous blade trail
    this.acquireSprite('vfx_slash_crescent', {
      x,
      y,
      startScale: sc * 0.82,
      endScale: sc * 1.08,
      rot: angle,
      tint: color,
      additive: true,
      depth: 45,
      maxAlpha: 0.94,
      fadeInFrac: 0.05,
      duration: 0.21
    });
    // Crisp hot inner razor edge
    this.acquireSprite('vfx_slash_crescent', {
      x: x + Math.cos(angle) * 4,
      y: y + Math.sin(angle) * 4,
      startScale: sc * 0.76,
      endScale: sc * 1.03,
      rot: angle,
      tint: secondaryColor,
      additive: true,
      depth: 46,
      maxAlpha: 0.82,
      fadeInFrac: 0.05,
      duration: 0.16
    });

    // Tangential glowing sparks flying off the blade tip!
    for (let i = 0; i < 3; i++) {
      const a = angle + (i - 1) * (spread * 0.32);
      const sx = x + Math.cos(a) * radius * 0.86;
      const sy = y + Math.sin(a) * radius * 0.86;
      const tang = a + 1.1;
      this.spawnParticle({
        shape: 'spark',
        x: sx,
        y: sy,
        vx: Math.cos(tang) * (120 + Math.random() * 90),
        vy: Math.sin(tang) * (120 + Math.random() * 90),
        size: 6.5,
        color,
        rot: tang,
        rotSpeed: 0,
        drag: 0.88,
        gravity: 0,
        additive: true,
        duration: 0.22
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
    duration = 0.2
  ): void {
    if (this.lines.length >= MAX_LINES) this.lines.shift();
    this.lines.push({ x1, y1, x2, y2, color, width, elapsed: 0, duration });
  }

  public updateAndDraw(dt: number, _baseGfx: Phaser.GameObjects.Graphics, glowGfx: Phaser.GameObjects.Graphics): void {
    // 1. Update pooled WebGL sprites
    for (let i = 0; i < this.pool.length; i++) {
      const s = this.pool[i];
      if (!s.inUse) continue;

      s.elapsed += dt;
      if (s.elapsed >= s.duration) {
        s.inUse = false;
        s.img.setVisible(false).setActive(false);
        continue;
      }

      const frac = s.elapsed / s.duration;
      const easeOut = 1 - Math.pow(1 - frac, 2.6);

      if (s.vx !== 0 || s.vy !== 0 || s.gravity !== 0) {
        const dragPow = Math.pow(s.drag, dt * 60);
        s.vx *= dragPow;
        s.vy = s.vy * dragPow + s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.img.setPosition(s.x, s.y);
        if (s.alignVelocity) {
          s.img.setRotation(Math.atan2(s.vy, s.vx));
        }
      }

      if (!s.alignVelocity && s.rotSpeed !== 0) {
        s.rot += s.rotSpeed * dt;
        s.img.setRotation(s.rot);
      }

      const curScaleX = s.startScaleX + (s.endScaleX - s.startScaleX) * easeOut;
      s.img.setScale(curScaleX, curScaleX * s.aspectY);

      let alpha: number;
      if (frac < s.fadeInFrac && s.fadeInFrac > 0) {
        alpha = s.maxAlpha * (frac / s.fadeInFrac);
      } else {
        const rem = (frac - s.fadeInFrac) / Math.max(0.01, 1 - s.fadeInFrac);
        alpha = s.maxAlpha * (1 - Math.pow(rem, 1.65));
      }
      s.img.setAlpha(Math.max(0, alpha));
    }

    // 2. 2.5D Perspective Clockwork Hands sweeping across Chronomancer's ground dial!
    for (let i = this.clockOverlays.length - 1; i >= 0; i--) {
      const c = this.clockOverlays[i];
      c.elapsed += dt;
      if (c.elapsed >= c.duration) {
        this.clockOverlays.splice(i, 1);
        continue;
      }
      const frac = c.elapsed / c.duration;
      const alpha = 1 - frac * frac;
      const r = c.radius * (0.4 + 0.6 * (1 - Math.pow(1 - frac, 2.6)));
      const minA = -Math.PI / 2 + c.elapsed * 14;
      const hrA = -Math.PI / 2 + c.elapsed * 3.5;

      glowGfx.lineStyle(5, c.color, 0.55 * alpha);
      glowGfx.lineBetween(c.x, c.y, c.x + Math.cos(minA) * r * 0.72, c.y + Math.sin(minA) * r * 0.72 * GROUND_ASPECT_Y);
      glowGfx.lineStyle(2.4, 0xffffff, 0.95 * alpha);
      glowGfx.lineBetween(c.x, c.y, c.x + Math.cos(minA) * r * 0.72, c.y + Math.sin(minA) * r * 0.72 * GROUND_ASPECT_Y);

      glowGfx.lineStyle(6, c.color, 0.65 * alpha);
      glowGfx.lineBetween(c.x, c.y, c.x + Math.cos(hrA) * r * 0.46, c.y + Math.sin(hrA) * r * 0.46 * GROUND_ASPECT_Y);
      glowGfx.lineStyle(2.8, 0xffffff, 0.95 * alpha);
      glowGfx.lineBetween(c.x, c.y, c.x + Math.cos(hrA) * r * 0.46, c.y + Math.sin(hrA) * r * 0.46 * GROUND_ASPECT_Y);
    }

    // 3. Multi-layer directional energy / railgun / thrust beams
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.elapsed += dt;
      if (l.elapsed >= l.duration) {
        this.lines.splice(i, 1);
        continue;
      }
      const alpha = 1 - Math.pow(l.elapsed / l.duration, 1.4);
      glowGfx.lineStyle(l.width * 2.2, l.color, 0.24 * alpha);
      glowGfx.lineBetween(l.x1, l.y1, l.x2, l.y2);
      glowGfx.lineStyle(l.width, l.color, 0.68 * alpha);
      glowGfx.lineBetween(l.x1, l.y1, l.x2, l.y2);
      glowGfx.lineStyle(Math.max(2, l.width * 0.38), 0xffffff, 0.96 * alpha);
      glowGfx.lineBetween(l.x1, l.y1, l.x2, l.y2);
    }

    // 4. Smooth Siphoning Energy / Blood / Plague Tethers
    for (let i = this.tethers.length - 1; i >= 0; i--) {
      const t = this.tethers[i];
      t.elapsed += dt;
      if (t.elapsed >= t.duration) {
        this.tethers.splice(i, 1);
        continue;
      }
      const alpha = 1 - t.elapsed / t.duration;
      const steps = 10;
      const dx = t.x2 - t.x1;
      const dy = t.y2 - t.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      const pts: Array<[number, number]> = [];
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const env = Math.sin(u * Math.PI);
        const wave = Math.sin(u * Math.PI * 2.5 - t.elapsed * 18 + t.seed) * 11 * env;
        pts.push([t.x1 + dx * u + nx * wave, t.y1 + dy * u + ny * wave]);
      }

      glowGfx.lineStyle(t.width * 2.4, t.color, 0.26 * alpha);
      this.strokePolyPts(glowGfx, pts);
      glowGfx.lineStyle(t.width, t.color, 0.78 * alpha);
      this.strokePolyPts(glowGfx, pts);
      glowGfx.lineStyle(Math.max(1.5, t.width * 0.42), 0xffffff, 0.9 * alpha);
      this.strokePolyPts(glowGfx, pts);
    }

    // 5. Fractal Multi-Filament Branched Lightning!
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.elapsed += dt;
      if (b.elapsed >= b.duration) {
        this.bolts.splice(i, 1);
        continue;
      }
      const frac = b.elapsed / b.duration;
      const flicker = 0.8 + Math.sin(b.elapsed * 115) * 0.2;
      const alpha = (1 - frac * frac) * flicker;

      for (const poly of b.polylines) {
        const pts = poly.points;
        if (pts.length < 2) continue;
        const w = poly.weight;

        // Soft wide plasma bloom
        glowGfx.lineStyle(12 * w, b.color, 0.24 * alpha);
        this.strokePolyPts(glowGfx, pts);

        // Saturated electric body
        glowGfx.lineStyle(4.6 * w, b.color, 0.78 * alpha);
        this.strokePolyPts(glowGfx, pts);

        // White-hot inner filament
        glowGfx.lineStyle(Math.max(1.1, 2.1 * w), b.coreColor, 0.98 * alpha);
        this.strokePolyPts(glowGfx, pts);
      }
    }
  }

  private strokePolyPts(g: Phaser.GameObjects.Graphics, pts: Array<[number, number]>): void {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) {
      g.lineTo(pts[k][0], pts[k][1]);
    }
    g.strokePath();
  }
}
