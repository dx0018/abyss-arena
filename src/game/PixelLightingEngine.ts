import Phaser from 'phaser';
import { MapDef } from '../types';

export type LightingQualityTier = 'high' | 'medium' | 'low';

export type LightStampId =
  | 'torch'
  | 'fire'
  | 'emerald'
  | 'frost'
  | 'gold'
  | 'crimson'
  | 'violet'
  | 'cyan'
  | 'holy'
  | 'white';

interface StaticLight {
  x: number;
  y: number;
  radius: number;
  stamp: LightStampId;
  intensity: number;
  flickerAmp: number;
  flickerSpeed: number;
  phase: number;
  isBrazier?: boolean;
}

interface DynamicLight {
  x: number;
  y: number;
  radius: number;
  stamp: LightStampId;
  intensity: number;
}

interface FlashLight {
  active: boolean;
  x: number;
  y: number;
  startRadius: number;
  endRadius: number;
  stamp: LightStampId;
  intensity: number;
  elapsed: number;
  duration: number;
}

interface BiomeMood {
  ambient: [number, number, number];
  brazierStamp: LightStampId;
  poolStamp: LightStampId;
  sunDirX: number;
  sunDirY: number;
  shadowAlpha: number;
  brazierCoreHex: number;
  brazierRimHex: number;
}

export interface ShadowCaster {
  x: number;
  y: number;
  radius: number;
  height: number;
  alpha?: number;
}

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

const STAMP_RGB: Record<LightStampId, [number, number, number]> = {
  torch: [255, 198, 118],
  fire: [255, 128, 62],
  emerald: [110, 245, 165],
  frost: [125, 228, 255],
  gold: [255, 224, 112],
  crimson: [255, 92, 136],
  violet: [212, 138, 255],
  cyan: [112, 242, 255],
  holy: [255, 244, 198],
  white: [255, 252, 244]
};

const BIOME_MOODS: Record<MapDef['hazardType'], BiomeMood> = {
  spores: {
    ambient: [142, 166, 154],
    brazierStamp: 'emerald',
    poolStamp: 'emerald',
    sunDirX: 0.72,
    sunDirY: 0.44,
    shadowAlpha: 0.4,
    brazierCoreHex: 0xd8ffdf,
    brazierRimHex: 0x59e88c
  },
  lava: {
    ambient: [162, 128, 118],
    brazierStamp: 'fire',
    poolStamp: 'fire',
    sunDirX: -0.64,
    sunDirY: 0.48,
    shadowAlpha: 0.44,
    brazierCoreHex: 0xffe4a8,
    brazierRimHex: 0xff6224
  },
  sand: {
    ambient: [178, 160, 130],
    brazierStamp: 'gold',
    poolStamp: 'gold',
    sunDirX: 0.88,
    sunDirY: 0.36,
    shadowAlpha: 0.42,
    brazierCoreHex: 0xfff3be,
    brazierRimHex: 0xffbe3d
  },
  frost: {
    ambient: [140, 164, 190],
    brazierStamp: 'frost',
    poolStamp: 'frost',
    sunDirX: -0.78,
    sunDirY: 0.42,
    shadowAlpha: 0.38,
    brazierCoreHex: 0xe6fbff,
    brazierRimHex: 0x63dcff
  },
  blood: {
    ambient: [160, 120, 136],
    brazierStamp: 'crimson',
    poolStamp: 'crimson',
    sunDirX: 0.68,
    sunDirY: 0.46,
    shadowAlpha: 0.45,
    brazierCoreHex: 0xffc4d4,
    brazierRimHex: 0xff3b6b
  },
  void: {
    ambient: [140, 124, 174],
    brazierStamp: 'violet',
    poolStamp: 'violet',
    sunDirX: -0.6,
    sunDirY: 0.52,
    shadowAlpha: 0.44,
    brazierCoreHex: 0xf2dbff,
    brazierRimHex: 0xc77dff
  }
};

const MAX_FLASH_LIGHTS = 22;
const MAX_DYNAMIC_LIGHTS = 26;
const LIGHTMAP_TEX_KEY = '__abyss_pixel_lightmap';

/**
 * Ultra-lightweight Pixel-Stepped Dynamic Lighting, Bayer-Dithered Light Pools,
 * Biome LUT Atmosphere & 2.5D Directional Cast Shadows.
 *
 * Designed for locked 60 FPS on both Android APK (WebView/WebGL/Canvas2D) and Steam PC:
 * - Renders to a tiny low-res offscreen canvas (~144x81 to ~240x135) with NEAREST upscaling.
 * - World-grid snapped origin prevents pixel-art light shimmer during camera panning.
 * - Pre-baked 64x64 Bayer-dithered pixel-stepped light stamps eliminate per-pixel JS loops.
 * - Zero per-frame object allocations; capped transient light budget.
 */
export class PixelLightingEngine {
  private scene: Phaser.Scene | null = null;
  private stamps: Partial<Record<LightStampId, HTMLCanvasElement>> = {};
  private stampsReady = false;

  private canvasTex: Phaser.Textures.CanvasTexture | null = null;
  private lightImage: Phaser.GameObjects.Image | null = null;
  private shadowGfx: Phaser.GameObjects.Graphics | null = null;
  private flameGfx: Phaser.GameObjects.Graphics | null = null;

  private enabled = true;
  private quality: LightingQualityTier = 'high';
  private texW = 240;
  private texH = 136;
  private frameCounter = 0;

  private mood: BiomeMood = BIOME_MOODS.spores;
  private currentAmbient: [number, number, number] = [118, 140, 130];
  private targetAmbient: [number, number, number] = [118, 140, 130];
  private activeFlashDirX = 0;
  private activeFlashDirY = 0;
  private activeFlashWeight = 0;

  private staticLights: StaticLight[] = [];
  private dynamicLights: DynamicLight[] = [];
  private dynamicLightCount = 0;
  private flashes: FlashLight[] = [];

  constructor() {
    for (let i = 0; i < MAX_FLASH_LIGHTS; i++) {
      this.flashes.push({
        active: false,
        x: 0,
        y: 0,
        startRadius: 80,
        endRadius: 120,
        stamp: 'torch',
        intensity: 0.7,
        elapsed: 0,
        duration: 0.3
      });
    }
    for (let i = 0; i < MAX_DYNAMIC_LIGHTS; i++) {
      this.dynamicLights.push({
        x: 0,
        y: 0,
        radius: 100,
        stamp: 'white',
        intensity: 0.5
      });
    }
  }

  public bindScene(scene: Phaser.Scene): void {
    this.destroy();
    this.scene = scene;
    if (!this.stampsReady) {
      this.buildAllPixelStamps();
      this.stampsReady = true;
    }

    this.shadowGfx = scene.add.graphics().setDepth(6.5);
    this.flameGfx = scene.add.graphics().setDepth(42.6).setBlendMode(Phaser.BlendModes.ADD);
    this.rebuildLightmapTexture(this.quality);
  }

  private buildAllPixelStamps(): void {
    const keys = Object.keys(STAMP_RGB) as LightStampId[];
    for (const id of keys) {
      this.stamps[id] = this.createBayerPixelStamp(STAMP_RGB[id]);
    }
  }

  /**
   * Builds a 64x64 pixel-art quantized radial light stamp with 4x4 Bayer ordered dithering
   * between 5 discrete luminance bands — authentic crisp pixel-art light falloff!
   */
  private createBayerPixelStamp(rgb: [number, number, number]): HTMLCanvasElement {
    const S = 64;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const data = img.data;
    const half = (S - 1) * 0.5;
    const levels = 5;

    for (let y = 0; y < S; y++) {
      const dy = (y - half) / half;
      const bayerRow = BAYER4[y & 3];
      for (let x = 0; x < S; x++) {
        const dx = (x - half) / half;
        const d = Math.sqrt(dx * dx + dy * dy);
        const idx = (y * S + x) * 4;
        if (d >= 1) {
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 0;
          continue;
        }
        // Warm quadratic falloff quantized into pixel-art rings with subtle Bayer dithering
        const raw = Math.pow(1 - d, 1.52);
        const scaled = raw * levels;
        const band = Math.floor(scaled);
        const frac = scaled - band;
        // Narrow dither band (0.28..0.72) keeps crisp solid pixel rings with dithered borders
        const normFrac = Math.max(0, Math.min(1, (frac - 0.16) / 0.68));
        const thresh = (bayerRow[x & 3] + 0.5) / 16;
        const q = Math.min(levels, band + (normFrac > thresh ? 1 : 0)) / levels;

        data[idx] = Math.round(rgb[0] * q);
        data[idx + 1] = Math.round(rgb[1] * q);
        data[idx + 2] = Math.round(rgb[2] * q);
        data[idx + 3] = Math.round(255 * q);
      }
    }

    ctx.putImageData(img, 0, 0);
    return c;
  }

  private rebuildLightmapTexture(quality: LightingQualityTier): void {
    if (!this.scene) return;
    this.quality = quality;
    const targetW = quality === 'high' ? 240 : quality === 'medium' ? 192 : 144;
    const targetH = quality === 'high' ? 136 : quality === 'medium' ? 108 : 82;

    if (this.canvasTex && this.texW === targetW && this.texH === targetH && this.lightImage?.active) {
      return;
    }

    this.texW = targetW;
    this.texH = targetH;

    this.lightImage?.destroy();
    this.lightImage = null;

    if (this.scene.textures.exists(LIGHTMAP_TEX_KEY)) {
      this.scene.textures.remove(LIGHTMAP_TEX_KEY);
    }

    const canvasTex = this.scene.textures.createCanvas(LIGHTMAP_TEX_KEY, targetW, targetH);
    if (!canvasTex) return;
    canvasTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.canvasTex = canvasTex;

    const img = this.scene.add
      .image(0, 0, LIGHTMAP_TEX_KEY)
      .setOrigin(0, 0)
      .setDepth(42.2)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setVisible(this.enabled);

    this.lightImage = img;
  }

  public setConfig(enabled: boolean, quality: LightingQualityTier): void {
    this.enabled = enabled;
    if (this.quality !== quality) {
      this.rebuildLightmapTexture(quality);
    }
    if (this.lightImage) {
      this.lightImage.setVisible(enabled);
    }
    if (!enabled) {
      this.shadowGfx?.clear();
      this.flameGfx?.clear();
    }
  }

  public configureMap(map: MapDef, pillars?: ReadonlyArray<{ x: number; y: number }>): void {
    this.mood = BIOME_MOODS[map.hazardType] ?? BIOME_MOODS.spores;
    this.currentAmbient = [...this.mood.ambient];
    this.targetAmbient = [...this.mood.ambient];
    this.staticLights.length = 0;
    this.dynamicLightCount = 0;
    this.frameCounter = 0;
    for (let i = 0; i < this.flashes.length; i++) {
      this.flashes[i].active = false;
    }

    const w = map.arenaWidth;
    const h = map.arenaHeight;
    const pad = 42;
    const cx = w * 0.5;
    const cy = h * 0.5;

    // 1. Centerpiece sacred mosaic glow
    this.staticLights.push({
      x: cx,
      y: cy,
      radius: 360,
      stamp: this.mood.poolStamp,
      intensity: 0.62,
      flickerAmp: 0.06,
      flickerSpeed: 2.2,
      phase: 0.4
    });

    // 2. Four outer biome sanctuary pools
    const zoneCenters: Array<[number, number]> = [
      [cx - 760, cy - 520],
      [cx + 760, cy - 520],
      [cx - 760, cy + 520],
      [cx + 760, cy + 520]
    ];
    for (let i = 0; i < zoneCenters.length; i++) {
      const [qx, qy] = zoneCenters[i];
      this.staticLights.push({
        x: qx,
        y: qy,
        radius: 250,
        stamp: this.mood.poolStamp,
        intensity: 0.58,
        flickerAmp: 0.07,
        flickerSpeed: 2.8,
        phase: i * 1.4
      });
    }

    // 3. Arena landmark pillars, glowing spires, braziers & rune stones
    if (pillars && pillars.length > 0) {
      for (let i = 0; i < pillars.length; i++) {
        const p = pillars[i];
        this.staticLights.push({
          x: p.x,
          y: p.y - 24,
          radius: 225,
          stamp: this.mood.brazierStamp,
          intensity: 0.84,
          flickerAmp: 0.12,
          flickerSpeed: 5.4 + (i % 3) * 1.3,
          phase: i * 1.17
        });
      }
    }

    // 4. Eighteen perimeter fortress torch braziers (matching MapArt beaconPts)
    const beaconPts: Array<[number, number]> = [
      [pad + 6, pad + 6], [w * 0.2, pad + 4], [w * 0.4, pad + 4], [w * 0.6, pad + 4], [w * 0.8, pad + 4], [w - pad - 6, pad + 6],
      [pad + 6, h - pad - 6], [w * 0.2, h - pad - 4], [w * 0.4, h - pad - 4], [w * 0.6, h - pad - 4], [w * 0.8, h - pad - 4], [w - pad - 6, h - pad - 6],
      [pad + 4, h * 0.25], [pad + 4, h * 0.5], [pad + 4, h * 0.75],
      [w - pad - 4, h * 0.25], [w - pad - 4, h * 0.5], [w - pad - 4, h * 0.75]
    ];
    for (let i = 0; i < beaconPts.length; i++) {
      const [bx, by] = beaconPts[i];
      this.staticLights.push({
        x: bx,
        y: by,
        radius: 215,
        stamp: this.mood.brazierStamp,
        intensity: 0.74,
        flickerAmp: 0.14,
        flickerSpeed: 6.4 + (i % 4) * 1.1,
        phase: i * 0.93,
        isBrazier: true
      });
    }
  }

  public clearDynamicFrame(): void {
    this.dynamicLightCount = 0;
  }

  /**
   * Maps any 0xRRGGBB color into the nearest pre-baked pixel-art light stamp.
   */
  public static colorToStamp(hex: number): LightStampId {
    const r = (hex >> 16) & 0xff;
    const g = (hex >> 8) & 0xff;
    const b = hex & 0xff;
    if (r > 235 && g > 225 && b > 200) return 'holy';
    if (r > 225 && g > 175 && b < 120) return 'gold';
    if (r > 210 && g > 95 && g <= 180 && b < 95) return 'fire';
    if (r > 205 && g < 110 && b > 80) return 'crimson';
    if (r > 195 && g < 105 && b <= 80) return 'fire';
    if (r > 145 && b > 190 && g < 165) return 'violet';
    if (b > 200 && g > 180 && r < 145) return 'cyan';
    if (b > 190 && g > 130 && r < 155) return 'frost';
    if (g > 185 && r < 150) return 'emerald';
    if (r > 200 && g > 150) return 'torch';
    return 'white';
  }

  public pushDynamicLight(x: number, y: number, radius: number, stamp: LightStampId, intensity = 0.65): void {
    if (!this.enabled || this.dynamicLightCount >= MAX_DYNAMIC_LIGHTS) return;
    const slot = this.dynamicLights[this.dynamicLightCount++];
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.stamp = stamp;
    slot.intensity = intensity;
  }

  public addFlash(
    x: number,
    y: number,
    radius: number,
    colorHex: number,
    intensity = 0.85,
    duration = 0.24
  ): void {
    if (!this.enabled) return;
    let slot: FlashLight | null = null;
    let oldest = this.flashes[0];
    let oldestRem = Infinity;
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      if (!f.active) {
        slot = f;
        break;
      }
      const rem = f.duration - f.elapsed;
      if (rem < oldestRem) {
        oldestRem = rem;
        oldest = f;
      }
    }
    if (!slot) slot = oldest;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.startRadius = radius * 0.72;
    slot.endRadius = radius * 1.18;
    slot.stamp = PixelLightingEngine.colorToStamp(colorHex);
    slot.intensity = Math.min(1.15, intensity);
    slot.elapsed = 0;
    slot.duration = Math.max(0.1, duration);
  }

  /**
   * Adjusts biome ambient LUT mood dynamically for special wave events & Boss encounters.
   */
  public setAtmosphereModifier(waveEvent: string, hasBoss: boolean, lowHp: boolean): void {
    const base = this.mood.ambient;
    let r = base[0];
    let g = base[1];
    let b = base[2];

    if (waveEvent === 'blood_moon') {
      r = Math.min(172, r + 32);
      g = Math.max(72, g - 28);
      b = Math.max(82, b - 20);
    } else if (waveEvent === 'mana_storm') {
      r = Math.max(84, r - 18);
      g = Math.min(158, g + 16);
      b = Math.min(182, b + 34);
    } else if (waveEvent === 'mana_drought') {
      r *= 0.88;
      g *= 0.86;
      b *= 0.94;
    } else if (waveEvent === 'bounty') {
      r = Math.min(168, r + 16);
      g = Math.min(154, g + 12);
    }

    if (hasBoss) {
      // Slightly deeper dramatic contrast during boss fights so hero lantern & boss aura pop
      r *= 0.91;
      g *= 0.9;
      b *= 0.92;
    }
    if (lowHp) {
      r = Math.min(178, r + 14);
      g *= 0.92;
    }

    this.targetAmbient[0] = r;
    this.targetAmbient[1] = g;
    this.targetAmbient[2] = b;
  }

  public getShadowVector(): { dx: number; dy: number; alpha: number } {
    const w = this.activeFlashWeight;
    return {
      dx: this.mood.sunDirX * (1 - w) + this.activeFlashDirX * w,
      dy: this.mood.sunDirY * (1 - w) + this.activeFlashDirY * w,
      alpha: this.mood.shadowAlpha
    };
  }

  /**
   * Renders directional 2.5D pixel-grounded cast shadows for visible pillars, hero, and major foes
   * in a single batched Graphics draw pass.
   */
  public drawDirectionalShadows(
    camView: Phaser.Geom.Rectangle,
    pillars: ReadonlyArray<ShadowCaster>,
    entities: ReadonlyArray<ShadowCaster>,
    entityCount: number,
    heroX: number,
    heroY: number
  ): void {
    const g = this.shadowGfx;
    if (!g) return;
    g.clear();
    if (!this.enabled) return;

    const { dx, dy, alpha } = this.getShadowVector();
    const minX = camView.x - 140;
    const maxX = camView.right + 140;
    const minY = camView.y - 140;
    const maxY = camView.bottom + 140;

    // 1. Elongated pixel-stepped directional shadows cast by architectural pillars/trees
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;

      // Subtle dynamic shadow bend away from hero lantern when standing close!
      let sx = dx;
      let sy = dy;
      const hdx = p.x - heroX;
      const hdy = p.y - heroY;
      const hdSq = hdx * hdx + hdy * hdy;
      if (hdSq > 25 && hdSq < 260 * 260) {
        const hd = Math.sqrt(hdSq);
        const w = (1 - hd / 260) * 0.42;
        sx = sx * (1 - w) + (hdx / hd) * 0.9 * w;
        sy = sy * (1 - w) + (hdy / hd) * 0.55 * w;
      }

      const steps = this.quality === 'low' ? 2 : 3;
      const baseAlpha = (p.alpha ?? alpha) * 0.44;
      for (let s = 1; s <= steps; s++) {
        const frac = s / steps;
        const ox = Math.round((p.x + sx * p.height * frac) * 0.25) * 4;
        const oy = Math.round((p.y + 16 + sy * p.height * frac * 0.62) * 0.25) * 4;
        const rw = p.radius * (2.15 - frac * 0.48);
        const rh = rw * 0.36;
        g.fillStyle(0x03040a, baseAlpha * (1.12 - frac * 0.48));
        g.fillEllipse(ox, oy, rw, rh);
      }
    }

    // 2. Crisp directional shadows for hero, elites, bosses & interactables
    for (let i = 0; i < entityCount; i++) {
      const e = entities[i];
      if (e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;
      const ox = Math.round((e.x + dx * e.height * 0.65) * 0.25) * 4;
      const oy = Math.round((e.y + e.radius * 0.72 + dy * e.height * 0.42) * 0.25) * 4;
      const rw = e.radius * 1.95;
      const rh = e.radius * 0.68;
      g.fillStyle(0x03040a, (e.alpha ?? alpha) * 0.52);
      g.fillEllipse(ox, oy, rw, rh);
    }
  }

  /**
   * Updates transient flashes, redraws the quantized pixel lightmap (throttled cleanly on Low),
   * and renders pixel-crisp flickering flames on visible perimeter braziers.
   */
  public update(dt: number, nowSec: number, camView: Phaser.Geom.Rectangle, heroX: number, heroY: number): void {
    // Update flash lifetimes + track strongest nearby flash for subtle dynamic shadow shift
    let bestFlashWeight = 0;
    let bestFx = 0;
    let bestFy = 0;

    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      if (!f.active) continue;
      f.elapsed += dt;
      if (f.elapsed >= f.duration) {
        f.active = false;
        continue;
      }
      const rem = 1 - f.elapsed / f.duration;
      const w = rem * f.intensity * 0.35;
      if (w > bestFlashWeight) {
        bestFlashWeight = w;
        const ddx = heroX - f.x;
        const ddy = heroY - f.y;
        const dl = Math.hypot(ddx, ddy) || 1;
        bestFx = ddx / dl;
        bestFy = ddy / dl;
      }
    }
    this.activeFlashWeight = Math.min(0.45, bestFlashWeight);
    if (bestFlashWeight > 0.01) {
      this.activeFlashDirX = bestFx;
      this.activeFlashDirY = bestFy;
    }

    // Smoothly interpolate biome LUT ambient tint
    const lerp = Math.min(1, dt * 3.5);
    this.currentAmbient[0] += (this.targetAmbient[0] - this.currentAmbient[0]) * lerp;
    this.currentAmbient[1] += (this.targetAmbient[1] - this.currentAmbient[1]) * lerp;
    this.currentAmbient[2] += (this.targetAmbient[2] - this.currentAmbient[2]) * lerp;

    if (!this.enabled || !this.canvasTex || !this.lightImage) return;

    const viewW = Math.max(320, camView.width);
    const viewH = Math.max(200, camView.height);

    // Pixel-grid snapped world bounds so pixel-art lighting NEVER shimmers during camera pan!
    const stepX = viewW / (this.texW - 2);
    const stepY = viewH / (this.texH - 2);
    const snapX = Math.floor(camView.x / stepX) * stepX;
    const snapY = Math.floor(camView.y / stepY) * stepY;

    this.lightImage.setPosition(snapX, snapY);
    this.lightImage.setDisplaySize(this.texW * stepX, this.texH * stepY);

    // On Low quality, update pixel lightmap texture at 30Hz while sliding anchor at 60Hz!
    this.frameCounter++;
    const shouldRedrawTex = this.quality !== 'low' || (this.frameCounter & 1) === 0;

    if (shouldRedrawTex) {
      const ctx = this.canvasTex.context;
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgb(${this.currentAmbient[0] | 0},${this.currentAmbient[1] | 0},${this.currentAmbient[2] | 0})`;
      ctx.fillRect(0, 0, this.texW, this.texH);

      ctx.globalCompositeOperation = 'lighter';
      const invStepX = 1 / stepX;
      const invStepY = 1 / stepY;
      const pad = 280;
      const minX = snapX - pad;
      const maxX = snapX + this.texW * stepX + pad;
      const minY = snapY - pad;
      const maxY = snapY + this.texH * stepY + pad;

      // A. Static arena lights (braziers, sanctuary pools, centerpiece)
      for (let i = 0; i < this.staticLights.length; i++) {
        const l = this.staticLights[i];
        if (l.x < minX || l.x > maxX || l.y < minY || l.y > maxY) continue;
        const flick = 1 + Math.sin(nowSec * l.flickerSpeed + l.phase) * l.flickerAmp
          + Math.sin(nowSec * l.flickerSpeed * 2.13 + l.phase * 1.7) * (l.flickerAmp * 0.4);
        this.blitStamp(ctx, l.stamp, l.x, l.y, l.radius * (0.96 + flick * 0.04), l.intensity * flick, snapX, snapY, invStepX, invStepY);
      }

      // B. Dynamic frame lights (hero lantern, shrines, barrels, crystals, bosses, active zones)
      for (let i = 0; i < this.dynamicLightCount; i++) {
        const l = this.dynamicLights[i];
        if (l.x < minX || l.x > maxX || l.y < minY || l.y > maxY) continue;
        this.blitStamp(ctx, l.stamp, l.x, l.y, l.radius, l.intensity, snapX, snapY, invStepX, invStepY);
      }

      // C. Transient combat flash lights (slashes, spells, lightning, explosions)
      for (let i = 0; i < this.flashes.length; i++) {
        const f = this.flashes[i];
        if (!f.active) continue;
        if (f.x < minX || f.x > maxX || f.y < minY || f.y > maxY) continue;
        const frac = f.elapsed / f.duration;
        const ease = 1 - frac * frac;
        const r = f.startRadius + (f.endRadius - f.startRadius) * frac;
        this.blitStamp(ctx, f.stamp, f.x, f.y, r, f.intensity * ease, snapX, snapY, invStepX, invStepY);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      this.canvasTex.refresh();
    }

    // D. Crisp flickering pixel flames on visible perimeter braziers!
    this.drawVisibleBrazierFlames(camView, nowSec);
  }

  private blitStamp(
    ctx: CanvasRenderingContext2D,
    stampId: LightStampId,
    wx: number,
    wy: number,
    radius: number,
    alpha: number,
    snapX: number,
    snapY: number,
    invStepX: number,
    invStepY: number
  ): void {
    const stamp = this.stamps[stampId];
    if (!stamp || alpha <= 0.02) return;
    const rx = Math.round(radius * invStepX);
    const ry = Math.round(radius * 0.78 * invStepY); // 2.5D elliptical floor light projection!
    if (rx < 2 || ry < 2) return;
    const cx = Math.round((wx - snapX) * invStepX);
    const cy = Math.round((wy - snapY) * invStepY);
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(stamp, cx - rx, cy - ry, rx * 2, ry * 2);
  }

  private drawVisibleBrazierFlames(camView: Phaser.Geom.Rectangle, nowSec: number): void {
    const g = this.flameGfx;
    if (!g) return;
    g.clear();
    const pad = 64;
    const minX = camView.x - pad;
    const maxX = camView.right + pad;
    const minY = camView.y - pad;
    const maxY = camView.bottom + pad;
    const rim = this.mood.brazierRimHex;
    const core = this.mood.brazierCoreHex;

    for (let i = 0; i < this.staticLights.length; i++) {
      const l = this.staticLights[i];
      if (!l.isBrazier) continue;
      if (l.x < minX || l.x > maxX || l.y < minY || l.y > maxY) continue;

      const t = nowSec * l.flickerSpeed + l.phase;
      const sway = Math.round(Math.sin(t * 1.4) * 2);
      const tall = Math.round(6 + Math.sin(t * 2.1) * 2.5);

      // Stepped pixel flame aura + rising pixel ember spark
      g.fillStyle(rim, 0.22);
      g.fillRect(l.x - 12, l.y - 12, 24, 24);
      g.fillStyle(rim, 0.65);
      g.fillRect(l.x - 5 + sway * 0.5, l.y - 5 - tall * 0.5, 10, 6 + tall);
      g.fillStyle(core, 0.92);
      g.fillRect(l.x - 3 + sway * 0.3, l.y - 3 - tall * 0.35, 6, 4 + tall * 0.6);

      // Rising pixel wisp above brazier
      const sparkFrac = (nowSec * 0.9 + l.phase) % 1;
      const sy = l.y - 8 - sparkFrac * 24;
      const sx = l.x + Math.sin(sparkFrac * 6.2 + l.phase) * 5;
      g.fillStyle(core, (1 - sparkFrac) * 0.78);
      g.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);
    }
  }

  public clear(): void {
    this.shadowGfx?.clear();
    this.flameGfx?.clear();
    this.dynamicLightCount = 0;
    for (let i = 0; i < this.flashes.length; i++) {
      this.flashes[i].active = false;
    }
  }

  public destroy(): void {
    this.lightImage?.destroy();
    this.lightImage = null;
    this.shadowGfx?.destroy();
    this.shadowGfx = null;
    this.flameGfx?.destroy();
    this.flameGfx = null;
    if (this.scene && this.scene.textures.exists(LIGHTMAP_TEX_KEY)) {
      this.scene.textures.remove(LIGHTMAP_TEX_KEY);
    }
    this.canvasTex = null;
    this.scene = null;
  }
}
