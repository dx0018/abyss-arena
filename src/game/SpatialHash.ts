/**
 * Zero-allocation uniform-grid Spatial Hash for fast 60 FPS horde separation,
 * projectile hit detection, AoE queries, and nearest-target lookup.
 */
export interface SpatialPoint {
  x: number;
  y: number;
}

export class SpatialHash<T extends SpatialPoint> {
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly buckets: T[][];
  private readonly counts: Uint16Array;

  constructor(worldWidth: number, worldHeight: number, cellSize = 100) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
    this.cols = Math.max(1, Math.ceil(worldWidth / cellSize));
    this.rows = Math.max(1, Math.ceil(worldHeight / cellSize));
    const total = this.cols * this.rows;
    this.buckets = new Array<T[]>(total);
    for (let i = 0; i < total; i++) {
      this.buckets[i] = [];
    }
    this.counts = new Uint16Array(total);
  }

  public clear(): void {
    this.counts.fill(0);
  }

  public insert(item: T): void {
    let cx = (item.x * this.invCellSize) | 0;
    let cy = (item.y * this.invCellSize) | 0;
    if (cx < 0) cx = 0;
    else if (cx >= this.cols) cx = this.cols - 1;
    if (cy < 0) cy = 0;
    else if (cy >= this.rows) cy = this.rows - 1;
    const idx = cy * this.cols + cx;
    const c = this.counts[idx];
    this.buckets[idx][c] = item;
    this.counts[idx] = c + 1;
  }

  /**
   * Appends all items in cells overlapping the axis-aligned box [x - r, x + r] x [y - r, y + r]
   * into caller-owned `out` array (reused across frames for zero GC).
   */
  public queryRadius(x: number, y: number, radius: number, out: T[]): T[] {
    out.length = 0;
    let minCx = ((x - radius) * this.invCellSize) | 0;
    let maxCx = ((x + radius) * this.invCellSize) | 0;
    let minCy = ((y - radius) * this.invCellSize) | 0;
    let maxCy = ((y + radius) * this.invCellSize) | 0;
    if (minCx < 0) minCx = 0;
    if (maxCx >= this.cols) maxCx = this.cols - 1;
    if (minCy < 0) minCy = 0;
    if (maxCy >= this.rows) maxCy = this.rows - 1;

    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * this.cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const idx = rowOffset + cx;
        const count = this.counts[idx];
        if (count === 0) continue;
        const bucket = this.buckets[idx];
        for (let i = 0; i < count; i++) {
          out.push(bucket[i]);
        }
      }
    }
    return out;
  }

  /**
   * Zero-allocation callback visitor over cells overlapping [x - r, x + r] x [y - r, y + r].
   */
  public forEachInRadius(x: number, y: number, radius: number, fn: (item: T) => void): void {
    let minCx = ((x - radius) * this.invCellSize) | 0;
    let maxCx = ((x + radius) * this.invCellSize) | 0;
    let minCy = ((y - radius) * this.invCellSize) | 0;
    let maxCy = ((y + radius) * this.invCellSize) | 0;
    if (minCx < 0) minCx = 0;
    if (maxCx >= this.cols) maxCx = this.cols - 1;
    if (minCy < 0) minCy = 0;
    if (maxCy >= this.rows) maxCy = this.rows - 1;

    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * this.cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const idx = rowOffset + cx;
        const count = this.counts[idx];
        if (count === 0) continue;
        const bucket = this.buckets[idx];
        for (let i = 0; i < count; i++) {
          fn(bucket[i]);
        }
      }
    }
  }

  public getCellSize(): number {
    return this.cellSize;
  }
}
