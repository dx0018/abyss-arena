import Phaser from 'phaser';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return [c, ctx];
}

function registerCanvas(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
}

export function generateVfxTextures(scene: Phaser.Scene): void {
  buildSoftGlowAndFlare(scene);
  buildSoftShockwave(scene);
  buildCrescentSlash(scene);
  buildSkyPillar(scene);
  buildVolumetricClouds(scene);
  buildCathedralSigil(scene);
  buildArcaneSigil(scene);
  buildClockworkSigil(scene);
  buildLotusSigil(scene);
  buildNecroSigil(scene);
  buildAstrolabeSigil(scene);
  buildCyberSigil(scene);
  buildHarmonicSigil(scene);
  buildCraterFissure(scene);
  buildFrostTextures(scene);
  buildAngelWing(scene);
  buildOrnateGear(scene);
  buildSniperReticle(scene);
  buildParticleSprites(scene);
  buildProjectileSprites(scene);
}

/**
 * Soft Gaussian bloom circle & 4-point anamorphic optical starburst flare
 */
function buildSoftGlowAndFlare(scene: Phaser.Scene): void {
  {
    const S = 128;
    const [c, ctx] = createCanvas(S, S);
    const cx = S / 2;
    const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    registerCanvas(scene, 'vfx_glow_soft', c);
  }

  {
    const S = 128;
    const [c, ctx] = createCanvas(S, S);
    const cx = S / 2;

    // Soft radial halo
    const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx * 0.72);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // 4 primary + 4 secondary tapered optical lens spikes
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.translate(cx, cx);
      ctx.rotate((i * Math.PI) / 4);
      const len = i % 2 === 0 ? cx * 0.96 : cx * 0.52;
      const wid = i % 2 === 0 ? 5.5 : 3.0;
      const lg = ctx.createLinearGradient(0, 0, len, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0.98)');
      lg.addColorStop(0.45, 'rgba(255,255,255,0.52)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(0, -wid);
      ctx.quadraticCurveTo(len * 0.35, -wid * 0.3, len, 0);
      ctx.quadraticCurveTo(len * 0.35, wid * 0.3, 0, wid);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    registerCanvas(scene, 'vfx_flare_star', c);
  }
}

/**
 * Feathered radial shockwave ring (zero harsh wireframe — smooth inner distortion + luminous rim)
 */
function buildSoftShockwave(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = cx * 0.92;

  const g = ctx.createRadialGradient(cx, cx, r * 0.25, cx, cx, r);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.52, 'rgba(255,255,255,0.04)');
  g.addColorStop(0.76, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.88, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.94, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle secondary inner echo ripple
  ctx.strokeStyle = 'rgba(255,255,255,0.26)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 0.68, 0, Math.PI * 2);
  ctx.stroke();

  registerCanvas(scene, 'vfx_shockwave_soft', c);
}

/**
 * Hades / Dead-Cells style painted crescent blade slash trail (oriented towards +X)
 */
function buildCrescentSlash(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S * 0.36;
  const cy = S * 0.5;
  const outerR = S * 0.54;

  // Multi-pass soft glow -> saturated body -> razor white leading edge
  const passes = [
    { blur: 18, alpha: 0.48, innerScale: 0.56, rScale: 1.0 },
    { blur: 7, alpha: 0.82, innerScale: 0.68, rScale: 0.99 },
    { blur: 1.5, alpha: 1.0, innerScale: 0.83, rScale: 0.985 }
  ];

  for (const p of passes) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,0.95)';
    ctx.shadowBlur = p.blur;
    ctx.fillStyle = `rgba(255,255,255,${p.alpha})`;

    const ro = outerR * p.rScale;
    const ri = outerR * p.innerScale;
    const spread = 1.42;

    ctx.beginPath();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 2 - 1; // -1 .. 1
      const a = t * spread;
      const px = cx + Math.cos(a) * ro;
      const py = cy + Math.sin(a) * ro;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const t = (i / steps) * 2 - 1;
      const a = t * spread;
      // Smooth cosine taper so both tips come to needle-sharp points!
      const thickness = Math.pow(Math.cos(t * Math.PI * 0.5), 0.78);
      const rCurr = ro - (ro - ri) * thickness;
      ctx.lineTo(cx - 10 * thickness + Math.cos(a) * rCurr, cy + Math.sin(a) * rCurr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Subtle dynamic motion-streak ribs inside crescent
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx - 4, cy, outerR * 0.84, -0.95, 0.95);
  ctx.stroke();
  ctx.restore();

  registerCanvas(scene, 'vfx_slash_crescent', c);
}

/**
 * Volumetric feathered sky light pillar / orbital laser / comet beam (anchor at bottom center 0.5, 0.9)
 */
function buildSkyPillar(scene: Phaser.Scene): void {
  const W = 180;
  const H = 420;
  const [c, ctx] = createCanvas(W, H);
  const cx = W / 2;
  const baseY = H * 0.88;

  // Vertical beam body with soft horizontal Gaussian profile
  const hg = ctx.createLinearGradient(cx - W * 0.42, 0, cx + W * 0.42, 0);
  hg.addColorStop(0, 'rgba(255,255,255,0)');
  hg.addColorStop(0.26, 'rgba(255,255,255,0.18)');
  hg.addColorStop(0.42, 'rgba(255,255,255,0.72)');
  hg.addColorStop(0.5, 'rgba(255,255,255,1)');
  hg.addColorStop(0.58, 'rgba(255,255,255,0.72)');
  hg.addColorStop(0.74, 'rgba(255,255,255,0.18)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.fillStyle = hg;
  ctx.fillRect(0, 24, W, baseY - 24);

  // Fade out top smoothly
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const vg = ctx.createLinearGradient(0, 0, 0, baseY);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.22, 'rgba(0,0,0,0.85)');
  vg.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, baseY + 4);
  ctx.restore();

  // Radiant elliptical ground-contact flare pool at base
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(1, 0.48);
  const bg = ctx.createRadialGradient(0, 0, 2, 0, 0, W * 0.48);
  bg.addColorStop(0, 'rgba(255,255,255,1)');
  bg.addColorStop(0.38, 'rgba(255,255,255,0.68)');
  bg.addColorStop(0.75, 'rgba(255,255,255,0.2)');
  bg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, W * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  registerCanvas(scene, 'vfx_sky_pillar', c);
}

/**
 * Volumetric billowing fire puff & soft organic smoke/poison/shadow mist puff
 */
function buildVolumetricClouds(scene: Phaser.Scene): void {
  // 1. Rich multi-stop fire/explosion cloud (pre-colored molten white -> gold -> orange -> crimson)
  {
    const S = 140;
    const [c, ctx] = createCanvas(S, S);
    const cx = S / 2;
    const lobes = [
      { ox: 0, oy: 0, r: 0.44 },
      { ox: -13, oy: -8, r: 0.34 },
      { ox: 14, oy: -6, r: 0.33 },
      { ox: -10, oy: 12, r: 0.35 },
      { ox: 12, oy: 11, r: 0.34 }
    ];
    for (const lb of lobes) {
      const x = cx + lb.ox;
      const y = cx + lb.oy;
      const r = S * lb.r;
      const g = ctx.createRadialGradient(x - r * 0.12, y - r * 0.12, r * 0.05, x, y, r);
      g.addColorStop(0, 'rgba(255,252,220,0.95)');
      g.addColorStop(0.28, 'rgba(255,200,64,0.82)');
      g.addColorStop(0.6, 'rgba(255,94,24,0.48)');
      g.addColorStop(0.86, 'rgba(155,24,12,0.16)');
      g.addColorStop(1, 'rgba(40,6,4,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    registerCanvas(scene, 'vfx_flame_cloud', c);
  }

  // 2. Tintable organic mist/poison/shadow cloud puff
  {
    const S = 140;
    const [c, ctx] = createCanvas(S, S);
    const cx = S / 2;
    const lobes = [
      { ox: 0, oy: 0, r: 0.44, a: 0.72 },
      { ox: -15, oy: -7, r: 0.33, a: 0.55 },
      { ox: 15, oy: -9, r: 0.32, a: 0.55 },
      { ox: -11, oy: 13, r: 0.34, a: 0.52 },
      { ox: 13, oy: 11, r: 0.33, a: 0.52 }
    ];
    for (const lb of lobes) {
      const x = cx + lb.ox;
      const y = cx + lb.oy;
      const r = S * lb.r;
      const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${lb.a})`);
      g.addColorStop(0.5, `rgba(255,255,255,${lb.a * 0.52})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    registerCanvas(scene, 'vfx_smoke_puff', c);
  }
}

function drawRuneTicks(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, count: number, len: number): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.5);
    ctx.lineTo(0, len * 0.5);
    if (i % 2 === 0) {
      ctx.moveTo(-len * 0.35, -len * 0.15);
      ctx.lineTo(len * 0.35, len * 0.15);
    } else {
      ctx.arc(0, 0, len * 0.22, 0, Math.PI * 1.4);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Paladin / Seraph ornate Gothic Cathedral Sun-Cross Magic Circle
 */
function buildCathedralSigil(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.44;

  // Soft divine radial glow base
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, r * 1.08);
  g.addColorStop(0, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.92, 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 1.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 0.84, 0, Math.PI * 2);
  ctx.stroke();

  drawRuneTicks(ctx, cx, cx, r * 0.92, 24, 7);

  // Ornate Gothic 4-arm flared Templar Cross + 4 diagonal sun-lances
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.translate(cx, cx);
    ctx.rotate((i * Math.PI) / 4);
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.moveTo(r * 0.16, -4);
      ctx.quadraticCurveTo(r * 0.6, -5, r * 0.78, -14);
      ctx.lineTo(r * 0.94, 0);
      ctx.lineTo(r * 0.78, 14);
      ctx.quadraticCurveTo(r * 0.6, 5, r * 0.16, 4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 0.22, 0);
      ctx.lineTo(r * 0.74, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rose-window quatrefoil center
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  registerCanvas(scene, 'vfx_sigil_cathedral', c);
}

/**
 * Archmage / Arcanist Intricate Engraved Arcane Spell Circle (no ugly huge stick triangles!)
 */
function buildArcaneSigil(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.44;

  const g = ctx.createRadialGradient(cx, cx, r * 0.1, cx, cx, r * 1.06);
  g.addColorStop(0, 'rgba(255,255,255,0.32)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.14)');
  g.addColorStop(0.92, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 1.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'rgba(255,255,255,0.95)';
  ctx.shadowBlur = 7;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';

  for (const rf of [1.0, 0.85, 0.46]) {
    ctx.lineWidth = rf === 1.0 ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.arc(cx, cx, r * rf, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawRuneTicks(ctx, cx, cx, r * 0.925, 28, 6.5);

  // Delicate interwoven curved arcane hexagram inside 0.85 ring + 6 planetary node circles
  ctx.lineWidth = 1.9;
  for (let tri = 0; tri < 2; tri++) {
    const offset = (tri * Math.PI) / 3;
    ctx.beginPath();
    for (let k = 0; k <= 3; k++) {
      const a = offset + (k * Math.PI * 2) / 3;
      const px = cx + Math.cos(a) * r * 0.83;
      const py = cyAt(cx, a, r * 0.83);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const nx = cx + Math.cos(a) * r * 0.83;
    const ny = cx + Math.sin(a) * r * 0.83;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(nx, ny, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(nx, ny, 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  registerCanvas(scene, 'vfx_sigil_arcane', c);
}

function cyAt(cy: number, a: number, r: number): number {
  return cy + Math.sin(a) * r;
}

/**
 * Chronomancer Astronomical Roman Clock Dial + Ornate Clock Hand
 */
function buildClockworkSigil(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.44;

  const g = ctx.createRadialGradient(cx, cx, r * 0.1, cx, cx, r * 1.05);
  g.addColorStop(0, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.95, 'rgba(255,255,255,0.34)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 1.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 7;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cx, r * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  // 60 fine minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    ctx.lineWidth = major ? 2.2 : 1.0;
    const rIn = major ? r * 0.88 : r * 0.93;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cx + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a) * r * 0.99, cx + Math.sin(a) * r * 0.99);
    ctx.stroke();
  }

  // 12 Roman numerals around the chapter ring
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r * 0.65, cx + Math.sin(a) * r * 0.65);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(numerals[i], 0, 0);
    ctx.restore();
  }

  registerCanvas(scene, 'vfx_sigil_clockwork', c);
}

/**
 * Handless Monk 12-Petal Layered Sacred Lotus Mandala with smooth Bezier petals
 */
function buildLotusSigil(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.45;

  const g = ctx.createRadialGradient(cx, cx, 4, cx, cx, r * 1.05);
  g.addColorStop(0, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 1.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 7;

  // Outer 12 petals + inner 8 petals with smooth Bezier curves & soft gradient fill!
  const layers = [
    { count: 12, rTip: r, rBase: r * 0.24, width: 22, rot: 0, alpha: 0.34 },
    { count: 8, rTip: r * 0.72, rBase: r * 0.14, width: 19, rot: Math.PI / 8, alpha: 0.48 }
  ];
  for (const ly of layers) {
    for (let i = 0; i < ly.count; i++) {
      ctx.save();
      ctx.translate(cx, cx);
      ctx.rotate(ly.rot + (i / ly.count) * Math.PI * 2);
      const pg = ctx.createLinearGradient(ly.rBase, 0, ly.rTip, 0);
      pg.addColorStop(0, `rgba(255,255,255,${ly.alpha * 0.3})`);
      pg.addColorStop(0.75, `rgba(255,255,255,${ly.alpha})`);
      pg.addColorStop(1, 'rgba(255,255,255,0.95)');
      ctx.fillStyle = pg;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.8;

      ctx.beginPath();
      ctx.moveTo(ly.rBase, 0);
      ctx.bezierCurveTo(ly.rTip * 0.42, -ly.width, ly.rTip * 0.82, -ly.width * 0.65, ly.rTip, 0);
      ctx.bezierCurveTo(ly.rTip * 0.82, ly.width * 0.65, ly.rTip * 0.42, ly.width, ly.rBase, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Prayer-bead ring dots
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.32, cx + Math.sin(a) * r * 0.32, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  registerCanvas(scene, 'vfx_sigil_lotus', c);
}

/**
 * Necromancer / Reaper Dark Ritual Summoning Sigil
 */
function buildNecroSigil(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.44;

  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, r * 1.06);
  g.addColorStop(0, 'rgba(255,255,255,0.34)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.92, 'rgba(255,255,255,0.3)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 1.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 0.84, 0, Math.PI * 2);
  ctx.stroke();

  drawRuneTicks(ctx, cx, cx, r * 0.92, 20, 7);

  // Curved Gothic Crescent-Star Pentagram
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  for (let k = 0; k <= 5; k++) {
    const idx = (k * 2) % 5;
    const a = -Math.PI / 2 + (idx / 5) * Math.PI * 2;
    const px = cx + Math.cos(a) * r * 0.82;
    const py = cx + Math.sin(a) * r * 0.82;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.quadraticCurveTo(cx * 0.92 + px * 0.08, cx * 0.92 + py * 0.08, px, py);
  }
  ctx.stroke();

  registerCanvas(scene, 'vfx_sigil_necro', c);
}

/**
 * Golem Alchemist / Void Astrolabe Ring
 */
function buildAstrolabeSigil(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.44;

  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, r * 1.05);
  g.addColorStop(0, 'rgba(255,255,255,0.5)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.92, 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 1.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'rgba(255,255,255,0.95)';
  ctx.shadowBlur = 7;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';

  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.stroke();

  // Offset eccentric celestial orbit circles
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx + 12, cx - 6, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 12, cx + 6, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  // 4-point compass rose star at center
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(cx, cx);
    ctx.rotate((i * Math.PI) / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(r * 0.42, 0);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  registerCanvas(scene, 'vfx_sigil_astrolabe', c);
}

/**
 * Cyber Ninja Holographic Tech Hex Matrix
 */
function buildCyberSigil(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.44;

  ctx.shadowColor = 'rgba(255,255,255,0.95)';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';

  // Segmented outer tech arc brackets
  for (let i = 0; i < 6; i++) {
    const a1 = (i / 6) * Math.PI * 2 + 0.08;
    const a2 = ((i + 1) / 6) * Math.PI * 2 - 0.08;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cx, r, a1, a2);
    ctx.stroke();
  }

  // Crisp inner hexagon + honeycomb lines
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = cx + Math.cos(a) * r * 0.76;
    const py = cx + Math.sin(a) * r * 0.76;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Subtle horizontal scanlines clipped inside hexagon
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let y = cx - r * 0.7; y <= cx + r * 0.7; y += 8) {
    ctx.fillRect(cx - r * 0.65, y, r * 1.3, 2);
  }

  registerCanvas(scene, 'vfx_sigil_cyber', c);
}

/**
 * Pacifist / Crimson Harp Acoustic Harmonic Water-Ripple & 5-Line Musical Staff Ring
 */
function buildHarmonicSigil(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.45;

  // Soft soothing radial aura
  const g = ctx.createRadialGradient(cx, cx, r * 0.2, cx, cx, r);
  g.addColorStop(0, 'rgba(255,255,255,0.18)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.34)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';

  // 5 delicate circular musical staff lines!
  for (let line = 0; line < 5; line++) {
    const rl = r * (0.76 + line * 0.045);
    ctx.lineWidth = line === 2 ? 2.0 : 1.2;
    ctx.beginPath();
    ctx.arc(cx, cx, rl, 0, Math.PI * 2);
    ctx.stroke();
  }

  registerCanvas(scene, 'vfx_decal_harmonic', c);
}

/**
 * Realistic shattered earth fissure & molten crack decal
 */
function buildCraterFissure(scene: Phaser.Scene): void {
  const S = 256;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.44;

  // Soft molten impact basin + scorched inner rim
  const g = ctx.createRadialGradient(cx, cx, r * 0.04, cx, cx, r * 0.85);
  g.addColorStop(0, 'rgba(255,255,255,0.78)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.34)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r * 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Jagged fractured inner crater rim ring
  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const wob = r * (0.28 + Math.sin(k * 3.7) * 0.055);
    const px = cx + Math.cos(a) * wob;
    const py = cx + Math.sin(a) * wob;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Organic asymmetric crack veins starting from the fractured crater rim outward
  const angles = [0.15, 0.92, 1.58, 2.38, 3.05, 3.92, 4.71, 5.48];
  const lengths = [0.95, 0.72, 0.88, 0.68, 0.92, 0.76, 0.86, 0.7];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < angles.length; i++) {
    let ang = angles[i];
    const startR = r * 0.25;
    let px = cx + Math.cos(ang) * startR;
    let py = cx + Math.sin(ang) * startR;
    const totalLen = (r * lengths[i] - startR) / 4;
    for (let s = 0; s < 4; s++) {
      ang += Math.sin(i * 5.3 + s * 2.9) * 0.34;
      const nx = px + Math.cos(ang) * totalLen;
      const ny = py + Math.sin(ang) * totalLen;
      ctx.strokeStyle = `rgba(255,255,255,${0.9 - s * 0.16})`;
      ctx.lineWidth = Math.max(1.0, 4.2 - s * 0.9);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      if (s === 1) {
        const fa = ang + (i % 2 === 0 ? 0.65 : -0.65);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(nx + Math.cos(fa) * totalLen * 1.15, ny + Math.sin(fa) * totalLen * 1.15);
        ctx.stroke();
      }
      px = nx;
      py = ny;
    }
  }

  registerCanvas(scene, 'vfx_decal_crater', c);
}

/**
 * Faceted 3D-shaded Ice Crystal Spike & Delicate Frost Nova Snowflake
 */
function buildFrostTextures(scene: Phaser.Scene): void {
  // 1. 3D-Shaded Faceted Ice Crystal Shard (oriented +X)
  {
    const W = 96;
    const H = 56;
    const [c, ctx] = createCanvas(W, H);
    const cy = H / 2;

    ctx.shadowColor = 'rgba(180,248,255,0.9)';
    ctx.shadowBlur = 8;

    // Upper light facet
    const gTop = ctx.createLinearGradient(12, cy - 16, 86, cy);
    gTop.addColorStop(0, 'rgba(165,242,255,0.85)');
    gTop.addColorStop(0.5, 'rgba(235,254,255,0.98)');
    gTop.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = gTop;
    ctx.beginPath();
    ctx.moveTo(10, cy);
    ctx.lineTo(34, cy - 15);
    ctx.lineTo(88, cy);
    ctx.closePath();
    ctx.fill();

    // Lower deeper cyan facet
    const gBot = ctx.createLinearGradient(12, cy + 16, 86, cy);
    gBot.addColorStop(0, 'rgba(60,185,245,0.82)');
    gBot.addColorStop(0.6, 'rgba(130,230,255,0.94)');
    gBot.addColorStop(1, 'rgba(240,255,255,1)');
    ctx.fillStyle = gBot;
    ctx.beginPath();
    ctx.moveTo(10, cy);
    ctx.lineTo(34, cy + 15);
    ctx.lineTo(88, cy);
    ctx.closePath();
    ctx.fill();

    // Crisp specular center ridge
    ctx.strokeStyle = 'rgba(255,255,255,0.98)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, cy);
    ctx.lineTo(88, cy);
    ctx.stroke();

    registerCanvas(scene, 'vfx_frost_crystal', c);
  }

  // 2. Delicate Crystalline Frost Nova Decal
  {
    const S = 256;
    const [c, ctx] = createCanvas(S, S);
    const cx = S / 2;
    const r = S * 0.44;

    const g = ctx.createRadialGradient(cx, cx, 4, cx, cx, r * 1.05);
    g.addColorStop(0, 'rgba(230,252,255,0.75)');
    g.addColorStop(0.55, 'rgba(120,232,255,0.28)');
    g.addColorStop(1, 'rgba(120,232,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cx, r * 1.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'rgba(160,245,255,0.95)';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = 'rgba(245,254,255,0.95)';
    ctx.fillStyle = 'rgba(220,250,255,0.85)';

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(cx, cx);
      ctx.rotate((i * Math.PI) / 3);
      // Tapered diamond ice lance arm
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(r * 0.72, -6);
      ctx.lineTo(r, 0);
      ctx.lineTo(r * 0.72, 6);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.fill();

      // Delicate crystalline fern barbs
      ctx.lineWidth = 2.2;
      for (const bf of [0.38, 0.62]) {
        const bx = r * bf;
        const bl = r * (0.3 - bf * 0.2);
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + bl * 0.7, -bl);
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + bl * 0.7, bl);
        ctx.stroke();
      }
      ctx.restore();
    }

    registerCanvas(scene, 'vfx_frost_snowflake', c);
  }
}

/**
 * Seraph Painted Multi-Feathered Celestial Wing (right wing; flipX for left wing!)
 */
function buildAngelWing(scene: Phaser.Scene): void {
  const W = 200;
  const H = 160;
  const [c, ctx] = createCanvas(W, H);

  ctx.shadowColor = 'rgba(255,235,150,0.9)';
  ctx.shadowBlur = 10;

  // 8 overlapping sculpted Bezier primary feathers radiating gracefully!
  for (let i = 7; i >= 0; i--) {
    const t = i / 7;
    const baseX = 24 + t * 22;
    const baseY = 108 - t * 18;
    const ang = -0.78 + t * 1.15;
    const len = 148 - t * 48;

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(ang);

    const fg = ctx.createLinearGradient(0, 0, len, 0);
    fg.addColorStop(0, 'rgba(255,232,148,0.92)');
    fg.addColorStop(0.55, 'rgba(255,248,215,0.95)');
    fg.addColorStop(1, 'rgba(255,255,255,0.85)');
    ctx.fillStyle = fg;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.35, -14, len * 0.78, -11, len, 0);
    ctx.bezierCurveTo(len * 0.76, 10, len * 0.35, 11, 0, 4);
    ctx.closePath();
    ctx.fill();

    // Central feather quill highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(4, 1);
    ctx.quadraticCurveTo(len * 0.5, -2, len * 0.92, 0);
    ctx.stroke();

    ctx.restore();
  }

  registerCanvas(scene, 'vfx_angel_wing', c);
}

/**
 * Artificer Beveled Steampunk/Arcane Cogwheel
 */
function buildOrnateGear(scene: Phaser.Scene): void {
  const S = 180;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const rOut = S * 0.44;
  const rIn = S * 0.35;
  const teeth = 12;

  ctx.shadowColor = 'rgba(255,255,255,0.85)';
  ctx.shadowBlur = 7;
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 2.6;

  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const pts: Array<[number, number]> = [
      [a0, rIn],
      [a0 + step * 0.14, rOut],
      [a0 + step * 0.42, rOut],
      [a0 + step * 0.56, rIn]
    ];
    for (let k = 0; k < pts.length; k++) {
      const px = cx + Math.cos(pts[k][0]) * pts[k][1];
      const py = cx + Math.sin(pts[k][0]) * pts[k][1];
      if (i === 0 && k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner hub & 4 spokes
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cx, rIn * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cx, rIn * 0.3, 0, Math.PI * 2);
  ctx.stroke();

  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn * 0.3, cx + Math.sin(a) * rIn * 0.3);
    ctx.lineTo(cx + Math.cos(a) * rIn * 0.72, cx + Math.sin(a) * rIn * 0.72);
    ctx.stroke();
  }

  registerCanvas(scene, 'vfx_gear_ornate', c);
}

/**
 * Gunslinger / Sniper Precision Lock-On Reticle
 */
function buildSniperReticle(scene: Phaser.Scene): void {
  const S = 140;
  const [c, ctx] = createCanvas(S, S);
  const cx = S / 2;
  const r = S * 0.38;

  ctx.shadowColor = 'rgba(255,255,255,0.95)';
  ctx.shadowBlur = 7;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 2.8;

  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(cx, cx, r, a + 0.22, a + Math.PI / 2 - 0.22);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r * 0.42), cx + Math.sin(a) * (r * 0.42));
    ctx.lineTo(cx + Math.cos(a) * (r * 1.24), cx + Math.sin(a) * (r * 1.24));
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.beginPath();
  ctx.arc(cx, cx, 3.5, 0, Math.PI * 2);
  ctx.fill();

  registerCanvas(scene, 'vfx_sniper_reticle', c);
}

/**
 * Shaded High-Detail Particle Sprites (64x64)
 */
function buildParticleSprites(scene: Phaser.Scene): void {
  // 1. Feather (white, tintable to gold, pure white, or dark raven violet!)
  {
    const S = 64;
    const [c, ctx] = createCanvas(S, S);
    ctx.shadowColor = 'rgba(255,255,255,0.75)';
    ctx.shadowBlur = 4;
    const g = ctx.createLinearGradient(8, 32, 56, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.45)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(8, 34);
    ctx.bezierCurveTo(22, 18, 42, 18, 56, 30);
    ctx.bezierCurveTo(42, 42, 24, 42, 8, 34);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,1)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, 35);
    ctx.quadraticCurveTo(30, 30, 54, 30);
    ctx.stroke();
    registerCanvas(scene, 'vfx_part_feather', c);
  }

  // 2. Musical Note ♪ with soft glow
  {
    const S = 64;
    const [c, ctx] = createCanvas(S, S);
    ctx.shadowColor = 'rgba(255,255,255,0.95)';
    ctx.shadowBlur = 7;
    ctx.fillStyle = 'rgba(255,255,255,0.98)';
    ctx.strokeStyle = 'rgba(255,255,255,0.98)';
    ctx.save();
    ctx.translate(24, 44);
    ctx.rotate(-0.32);
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(31, 41);
    ctx.lineTo(31, 13);
    ctx.stroke();

    // Flowing curved flag
    ctx.beginPath();
    ctx.moveTo(31, 13);
    ctx.bezierCurveTo(44, 16, 48, 24, 42, 33);
    ctx.bezierCurveTo(44, 24, 39, 20, 31, 19);
    ctx.closePath();
    ctx.fill();
    registerCanvas(scene, 'vfx_part_note', c);
  }

  // 3. Soft Lotus / Blossom / Blood Petal
  {
    const S = 64;
    const [c, ctx] = createCanvas(S, S);
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
    ctx.shadowBlur = 4;
    const g = ctx.createLinearGradient(12, 32, 52, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.35)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(12, 32);
    ctx.bezierCurveTo(22, 16, 42, 18, 52, 32);
    ctx.bezierCurveTo(42, 46, 22, 48, 12, 32);
    ctx.fill();
    registerCanvas(scene, 'vfx_part_petal', c);
  }

  // 4. Shaded 3D Bubble (Slime / Acid / Plague)
  {
    const S = 64;
    const [c, ctx] = createCanvas(S, S);
    const cx = S / 2;
    const r = 22;
    const g = ctx.createRadialGradient(cx - 6, cx - 6, 2, cx, cx, r);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.72, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.94, 'rgba(255,255,255,0.92)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cx, r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp specular shine arc
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.ellipse(cx - 7, cx - 8, 5.5, 3.2, -0.6, 0, Math.PI * 2);
    ctx.fill();
    registerCanvas(scene, 'vfx_part_bubble', c);
  }

  // 5. Gleaming Gold Coin
  {
    const S = 64;
    const [c, ctx] = createCanvas(S, S);
    const cx = S / 2;
    const r = 18;
    ctx.shadowColor = 'rgba(255,215,74,0.85)';
    ctx.shadowBlur = 6;
    const g = ctx.createLinearGradient(cx - r, cx - r, cx + r, cx + r);
    g.addColorStop(0, '#fff6b3');
    g.addColorStop(0.45, '#ffd242');
    g.addColorStop(1, '#c98212');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cx, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff9cc';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(130,72,0,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cx, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    registerCanvas(scene, 'vfx_part_coin', c);
  }

  // 6. Soul Wisp / Spirit Flame (oriented +X)
  {
    const S = 64;
    const [c, ctx] = createCanvas(S, S);
    const g = ctx.createRadialGradient(42, 32, 2, 36, 32, 24);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(6, 32);
    ctx.quadraticCurveTo(28, 16, 46, 23);
    ctx.arc(44, 32, 10, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.quadraticCurveTo(28, 48, 6, 32);
    ctx.fill();
    registerCanvas(scene, 'vfx_part_wisp', c);
  }

  // 7. Stretched Comet Spark (oriented +X)
  {
    const W = 72;
    const H = 28;
    const [c, ctx] = createCanvas(W, H);
    const cy = H / 2;
    const g = ctx.createLinearGradient(4, cy, 66, cy);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.58)');
    g.addColorStop(0.88, 'rgba(255,255,255,0.98)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(4, cy);
    ctx.quadraticCurveTo(44, cy - 6, 66, cy);
    ctx.quadraticCurveTo(44, cy + 6, 4, cy);
    ctx.fill();
    registerCanvas(scene, 'vfx_part_spark', c);
  }

  // 8. Glossy Liquid Droplet (Blood / Slime / Acid, oriented +X)
  {
    const S = 64;
    const [c, ctx] = createCanvas(S, S);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.beginPath();
    ctx.moveTo(10, 32);
    ctx.quadraticCurveTo(32, 20, 46, 24);
    ctx.arc(44, 32, 9, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.quadraticCurveTo(32, 44, 10, 32);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,1)';
    ctx.beginPath();
    ctx.ellipse(45, 28, 3.5, 1.8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    registerCanvas(scene, 'vfx_part_droplet', c);
  }
}

/**
 * High-Detail Painted Directional Projectiles (oriented towards +X so sprite.setRotation(angle) aims them cleanly!)
 */
function buildProjectileSprites(scene: Phaser.Scene): void {
  // 1. Blazing Fireball Comet
  {
    const W = 96;
    const H = 48;
    const [c, ctx] = createCanvas(W, H);
    const cy = H / 2;
    const tg = ctx.createLinearGradient(4, cy, 78, cy);
    tg.addColorStop(0, 'rgba(255,50,10,0)');
    tg.addColorStop(0.45, 'rgba(255,95,20,0.65)');
    tg.addColorStop(0.8, 'rgba(255,195,50,0.95)');
    tg.addColorStop(1, 'rgba(255,255,235,1)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(4, cy);
    ctx.bezierCurveTo(32, cy - 16, 62, cy - 15, 76, cy);
    ctx.bezierCurveTo(62, cy + 15, 32, cy + 16, 4, cy);
    ctx.fill();

    const hg = ctx.createRadialGradient(74, cy, 2, 72, cy, 17);
    hg.addColorStop(0, 'rgba(255,255,245,1)');
    hg.addColorStop(0.45, 'rgba(255,212,75,0.95)');
    hg.addColorStop(0.8, 'rgba(255,90,18,0.65)');
    hg.addColorStop(1, 'rgba(255,50,10,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(72, cy, 17, 0, Math.PI * 2);
    ctx.fill();
    registerCanvas(scene, 'vfx_proj_fireball', c);
  }

  // 2. Energy-Fletched Arrow / Crossbow Bolt (tintable!)
  {
    const W = 88;
    const H = 36;
    const [c, ctx] = createCanvas(W, H);
    const cy = H / 2;
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 6;

    // Glowing shaft wake
    const sg = ctx.createLinearGradient(6, cy, 76, cy);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.4, 'rgba(255,255,255,0.75)');
    sg.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.strokeStyle = sg;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(8, cy);
    ctx.lineTo(74, cy);
    ctx.stroke();

    // Swept feather fletching
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(12, cy);
    ctx.lineTo(22, cy - 8);
    ctx.lineTo(30, cy - 2);
    ctx.lineTo(22, cy);
    ctx.lineTo(30, cy + 2);
    ctx.lineTo(22, cy + 8);
    ctx.closePath();
    ctx.fill();

    // Razor broadhead tip
    ctx.fillStyle = 'rgba(255,255,255,1)';
    ctx.beginPath();
    ctx.moveTo(82, cy);
    ctx.lineTo(62, cy - 8);
    ctx.lineTo(67, cy);
    ctx.lineTo(62, cy + 8);
    ctx.closePath();
    ctx.fill();
    registerCanvas(scene, 'vfx_proj_arrow', c);
  }

  // 3. High-Velocity Plasma / Bullet Tracer (tintable!)
  {
    const W = 84;
    const H = 30;
    const [c, ctx] = createCanvas(W, H);
    const cy = H / 2;
    ctx.shadowColor = 'rgba(255,255,255,0.95)';
    ctx.shadowBlur = 7;
    const g = ctx.createLinearGradient(4, cy, 76, cy);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.9, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(4, cy);
    ctx.quadraticCurveTo(54, cy - 6.5, 76, cy);
    ctx.quadraticCurveTo(54, cy + 6.5, 4, cy);
    ctx.fill();
    registerCanvas(scene, 'vfx_proj_bullet', c);
  }

  // 4. Flying Crescent Sword-Wave (Katana / Greatsword / Mirage / Colossus, tintable!)
  {
    const W = 76;
    const H = 96;
    const [c, ctx] = createCanvas(W, H);
    const cy = H / 2;
    ctx.shadowColor = 'rgba(255,255,255,0.95)';
    ctx.shadowBlur = 9;
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    ctx.moveTo(22, 8);
    ctx.quadraticCurveTo(68, cy - 18, 68, cy);
    ctx.quadraticCurveTo(68, cy + 18, 22, H - 8);
    ctx.quadraticCurveTo(48, cy + 12, 48, cy);
    ctx.quadraticCurveTo(48, cy - 12, 22, 8);
    ctx.closePath();
    ctx.fill();
    registerCanvas(scene, 'vfx_proj_wave', c);
  }

  // 5. Luminous Magic / Poison / Soul Orb with Comet Wake (tintable!)
  {
    const W = 84;
    const H = 46;
    const [c, ctx] = createCanvas(W, H);
    const cy = H / 2;
    const tg = ctx.createLinearGradient(6, cy, 62, cy);
    tg.addColorStop(0, 'rgba(255,255,255,0)');
    tg.addColorStop(0.65, 'rgba(255,255,255,0.55)');
    tg.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(6, cy);
    ctx.quadraticCurveTo(42, cy - 11, 62, cy);
    ctx.quadraticCurveTo(42, cy + 11, 6, cy);
    ctx.fill();

    const og = ctx.createRadialGradient(62, cy, 2, 60, cy, 16);
    og.addColorStop(0, 'rgba(255,255,255,1)');
    og.addColorStop(0.45, 'rgba(255,255,255,0.9)');
    og.addColorStop(0.8, 'rgba(255,255,255,0.35)');
    og.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(60, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    registerCanvas(scene, 'vfx_proj_orb', c);
  }
}
