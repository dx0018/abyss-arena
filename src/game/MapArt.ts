import Phaser from 'phaser';
import { MapDef } from '../types';

/**
 * Returns the preloaded 512x512 seamless HD painted dark-fantasy floor texture for each biome!
 */
export function generateMapGroundTexture(scene: Phaser.Scene, map: MapDef): string {
  const hdKey = `__hd_ground_${map.id}`;
  if (scene.textures.exists(hdKey)) {
    return hdKey;
  }
  return hdKey;
}

/**
 * Draws atmospheric dark-fantasy perimeter battlements, torchlight pools, and bespoke
 * biome-specific sacred centerpieces & carved stonework over the HD painted seamless floor.
 */
export function drawGrandArenaArchitecture(g: Phaser.GameObjects.Graphics, map: MapDef): void {
  g.clear();
  const w = map.arenaWidth;
  const h = map.arenaHeight;
  const pad = 42;
  const accent = Phaser.Display.Color.HexStringToColor(map.palette.accentHex).color;
  const wallCol = Phaser.Display.Color.HexStringToColor(map.palette.wallColor).color;
  const cx = w / 2;
  const cy = h / 2;

  // 1. Subtle Sunken Processional Aisle Shading & Antique Trim
  g.fillStyle(0x000000, 0.14);
  g.fillRoundedRect(cx - 110, pad + 30, 220, h - (pad + 30) * 2, 24);
  g.fillRoundedRect(pad + 30, cy - 100, w - (pad + 30) * 2, 200, 24);
  g.lineStyle(1.4, accent, 0.1);
  g.strokeRoundedRect(cx - 110, pad + 36, 220, h - (pad + 36) * 2, 24);
  g.strokeRoundedRect(pad + 36, cy - 100, w - (pad + 36) * 2, 200, 24);

  // Soft outer ceremonial ring shadow
  g.lineStyle(48, 0x000000, 0.12);
  g.strokeEllipse(cx, cy, 1780, 1240);
  g.lineStyle(1.6, accent, 0.12);
  g.strokeEllipse(cx, cy, 1804, 1264);

  // 2. Four Outer Biome Sanctuary Light Pools & Carved Plinths
  const poolCol =
    map.hazardType === 'spores'
      ? 0x2fd668
      : map.hazardType === 'lava'
      ? 0xff5a1f
      : map.hazardType === 'frost'
      ? 0x45c8ff
      : map.hazardType === 'sand'
      ? 0xffbe3d
      : map.hazardType === 'blood'
      ? 0xff2e5c
      : 0x9d4edd;

  const zoneCenters: Array<[number, number]> = [
    [cx - 760, cy - 520],
    [cx + 760, cy - 520],
    [cx - 760, cy + 520],
    [cx + 760, cy + 520]
  ];
  for (const [qx, qy] of zoneCenters) {
    g.fillStyle(0x000000, 0.22);
    g.fillCircle(qx, qy, 144);
    g.fillStyle(poolCol, 0.085);
    g.fillCircle(qx, qy, 120);
    g.lineStyle(2, accent, 0.18);
    g.strokeCircle(qx, qy, 144);
    g.lineStyle(1.2, accent, 0.11);
    g.strokeCircle(qx, qy, 102);
  }

  // 3. Bespoke Biome Centerpiece Mosaic at (cx, cy)
  g.fillStyle(0x000000, 0.2);
  g.fillCircle(cx, cy, 255);
  g.fillStyle(map.palette.glowHex, 0.065);
  g.fillCircle(cx, cy, 198);
  g.lineStyle(2.4, accent, 0.22);
  g.strokeCircle(cx, cy, 255);
  g.lineStyle(1.5, accent, 0.14);
  g.strokeCircle(cx, cy, 176);

  if (map.hazardType === 'sand') {
    // 12-Ray Pharaoh Solar Compass & Inner Diamond Seal
    g.lineStyle(1.8, 0xffd566, 0.2);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.lineBetween(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86, cx + Math.cos(a) * 246, cy + Math.sin(a) * 246);
    }
    g.lineStyle(2.2, 0xffc84d, 0.24);
    g.strokeCircle(cx, cy, 86);
    g.beginPath();
    g.moveTo(cx, cy - 128);
    g.lineTo(cx + 128, cy);
    g.lineTo(cx, cy + 128);
    g.lineTo(cx - 128, cy);
    g.closePath();
    g.strokePath();
  } else if (map.hazardType === 'blood') {
    // Gothic 8-Petal Crimson Stained-Glass Rose Window Mosaic
    g.lineStyle(2, 0xff476e, 0.22);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = cx + Math.cos(a) * 112;
      const py = cy + Math.sin(a) * 112;
      g.strokeCircle(px, py, 68);
    }
    g.fillStyle(0xff1e4d, 0.08);
    g.fillCircle(cx, cy, 82);
    g.lineStyle(2.2, 0xff859d, 0.24);
    g.strokeCircle(cx, cy, 82);
  } else if (map.hazardType === 'frost') {
    // 6-Pointed Crystalline Glacial Snowflake Rune Star
    g.lineStyle(2, 0x80e8ff, 0.22);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const ex = cx + Math.cos(a) * 238;
      const ey = cy + Math.sin(a) * 238;
      g.lineBetween(cx, cy, ex, ey);
      const bx = cx + Math.cos(a) * 155;
      const by = cy + Math.sin(a) * 155;
      g.lineBetween(bx, by, bx + Math.cos(a + 0.65) * 44, by + Math.sin(a + 0.65) * 44);
      g.lineBetween(bx, by, bx + Math.cos(a - 0.65) * 44, by + Math.sin(a - 0.65) * 44);
    }
  } else if (map.hazardType === 'lava') {
    // Octagonal Obsidian Forge Crucible & Glowing Magma Channels
    g.lineStyle(2.4, 0xff6229, 0.24);
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = cx + Math.cos(a) * 212;
      const py = cy + Math.sin(a) * 212;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.strokePath();
    g.fillStyle(0xff4518, 0.08);
    g.fillCircle(cx, cy, 94);
  } else if (map.hazardType === 'void') {
    // Astral Astrolabe Dual Star Polygons & Orbit Nodes
    g.lineStyle(1.8, 0xd98bff, 0.22);
    for (let offset = 0; offset < 2; offset++) {
      g.beginPath();
      for (let i = 0; i <= 4; i++) {
        const a = (i / 4) * Math.PI * 2 + offset * (Math.PI / 4);
        const px = cx + Math.cos(a) * 206;
        const py = cy + Math.sin(a) * 206;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokePath();
    }
  } else {
    // Druidic Moon-Vine Rings for Whispering Woods
    g.lineStyle(1.8, 0x6bff95, 0.18);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.strokeCircle(cx + Math.cos(a) * 130, cy + Math.sin(a) * 130, 56);
    }
  }

  // 4. Heavy Fortified Stone Perimeter Walls, Inner Ambient Occlusion Shadow & Brazier Beacons
  g.lineStyle(34, 0x000000, 0.44);
  g.strokeRect(pad + 16, pad + 16, w - (pad + 16) * 2, h - (pad + 16) * 2);

  g.lineStyle(pad * 2, wallCol, 1);
  g.strokeRect(0, 0, w, h);

  // Carved stone wall crenellations along border
  g.fillStyle(0x000000, 0.52);
  for (let bx = pad + 40; bx < w - pad - 40; bx += 120) {
    g.fillRoundedRect(bx, pad - 14, 54, 16, 4);
    g.fillRoundedRect(bx, h - pad - 2, 54, 16, 4);
  }
  for (let by = pad + 40; by < h - pad - 40; by += 120) {
    g.fillRoundedRect(pad - 14, by, 16, 54, 4);
    g.fillRoundedRect(w - pad - 2, by, 16, 54, 4);
  }

  g.lineStyle(3.5, accent, 0.54);
  g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  const beaconPts: Array<[number, number]> = [
    [pad + 6, pad + 6], [w * 0.2, pad + 4], [w * 0.4, pad + 4], [w * 0.6, pad + 4], [w * 0.8, pad + 4], [w - pad - 6, pad + 6],
    [pad + 6, h - pad - 6], [w * 0.2, h - pad - 4], [w * 0.4, h - pad - 4], [w * 0.6, h - pad - 4], [w * 0.8, h - pad - 4], [w - pad - 6, h - pad - 6],
    [pad + 4, h * 0.25], [pad + 4, h * 0.5], [pad + 4, h * 0.75],
    [w - pad - 4, h * 0.25], [w - pad - 4, h * 0.5], [w - pad - 4, h * 0.75]
  ];
  for (const [bx, by] of beaconPts) {
    g.fillStyle(map.palette.glowHex, 0.22);
    g.fillCircle(bx, by, 46);
    g.fillStyle(accent, 0.9);
    g.fillCircle(bx, by, 6.5);
    g.fillStyle(0xffffff, 0.88);
    g.fillCircle(bx, by, 2.8);
  }
}
