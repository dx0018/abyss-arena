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
 * Draws atmospheric dark-fantasy perimeter battlements, torchlight pools, and subtle carved
 * stone sanctuary rings over the HD painted seamless biome floor (no harsh neon radar lines!).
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

  // 1. Subtle Sunken Road Shading (lets the HD painted floor stones shine right through!)
  g.fillStyle(0x000000, 0.14);
  g.fillRoundedRect(cx - 110, pad + 30, 220, h - (pad + 30) * 2, 24);
  g.fillRoundedRect(pad + 30, cy - 100, w - (pad + 30) * 2, 200, 24);

  // Soft outer ceremonial ring shadow
  g.lineStyle(48, 0x000000, 0.12);
  g.strokeEllipse(cx, cy, 1780, 1240);
  g.lineStyle(1.5, accent, 0.09);
  g.strokeEllipse(cx, cy, 1804, 1264);

  // 2. Four Outer Biome Sanctuary Light Pools
  const poolCol =
    map.hazardType === 'spores'
      ? 0x2fd668
      : map.hazardType === 'lava'
      ? 0xff5a1f
      : map.hazardType === 'frost'
      ? 0x45c8ff
      : 0x9d4edd;

  const zoneCenters: Array<[number, number]> = [
    [cx - 760, cy - 520],
    [cx + 760, cy - 520],
    [cx - 760, cy + 520],
    [cx + 760, cy + 520]
  ];
  for (const [qx, qy] of zoneCenters) {
    g.fillStyle(0x000000, 0.22);
    g.fillCircle(qx, qy, 138);
    g.fillStyle(poolCol, 0.08);
    g.fillCircle(qx, qy, 118);
    g.lineStyle(1.8, accent, 0.16);
    g.strokeCircle(qx, qy, 138);
  }

  // 3. Central Ancient Stone Ritual Circle (subtle weathered engraving, not radar lines)
  g.fillStyle(0x000000, 0.18);
  g.fillCircle(cx, cy, 240);
  g.fillStyle(map.palette.glowHex, 0.05);
  g.fillCircle(cx, cy, 190);
  g.lineStyle(2.2, accent, 0.18);
  g.strokeCircle(cx, cy, 240);
  g.lineStyle(1.4, accent, 0.12);
  g.strokeCircle(cx, cy, 168);

  // 4. Heavy Fortified Stone Perimeter Walls, Inner Ambient Occlusion Shadow & Brazier Beacons
  // Soft inner wall shadow framing the arena
  g.lineStyle(32, 0x000000, 0.42);
  g.strokeRect(pad + 16, pad + 16, w - (pad + 16) * 2, h - (pad + 16) * 2);

  g.lineStyle(pad * 2, wallCol, 1);
  g.strokeRect(0, 0, w, h);

  // Carved stone wall crenellations along border
  g.fillStyle(0x000000, 0.5);
  for (let bx = pad + 40; bx < w - pad - 40; bx += 120) {
    g.fillRoundedRect(bx, pad - 14, 54, 16, 4);
    g.fillRoundedRect(bx, h - pad - 2, 54, 16, 4);
  }
  for (let by = pad + 40; by < h - pad - 40; by += 120) {
    g.fillRoundedRect(pad - 14, by, 16, 54, 4);
    g.fillRoundedRect(w - pad - 2, by, 16, 54, 4);
  }

  g.lineStyle(3.5, accent, 0.52);
  g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  const beaconPts: Array<[number, number]> = [
    [pad + 6, pad + 6], [w * 0.25, pad + 4], [w * 0.5, pad + 4], [w * 0.75, pad + 4], [w - pad - 6, pad + 6],
    [pad + 6, h - pad - 6], [w * 0.25, h - pad - 4], [w * 0.5, h - pad - 4], [w * 0.75, h - pad - 4], [w - pad - 6, h - pad - 6],
    [pad + 4, h * 0.3], [pad + 4, h * 0.5], [pad + 4, h * 0.7],
    [w - pad - 4, h * 0.3], [w - pad - 4, h * 0.5], [w - pad - 4, h * 0.7]
  ];
  for (const [bx, by] of beaconPts) {
    g.fillStyle(map.palette.glowHex, 0.2);
    g.fillCircle(bx, by, 42);
    g.fillStyle(accent, 0.88);
    g.fillCircle(bx, by, 6.5);
    g.fillStyle(0xffffff, 0.85);
    g.fillCircle(bx, by, 2.8);
  }
}
