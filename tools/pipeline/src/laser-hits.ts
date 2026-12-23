// The points of Lantmäteriet's Laserdata Nedladdning, skog round some buildings, each building with its own: for what measures
// them (build-lm-roofs.ts, build-house-offsets.ts). The files stay on the machine that fetched them.
import { readdirSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { Copc } from 'copc';
import type { GenBuilding } from './buildings.ts';
import type { Hit } from './lm-roofs.ts';

const CELL = 10, key = (x: number, z: number) => Math.floor(x / CELL) * 100_000 + Math.floor(z / CELL);

/** `dir`: the folder with the *.copc.laz files; `e`, `n`: the world's origin in SWEREF 99 TM. */
export async function laserHits(list: readonly GenBuilding[], dir: string, { e, n }: { e: number; n: number }): Promise<Map<string, Hit[]>> {
  // only the points round the buildings are kept
  const cells = new Map<number, Hit[]>();
  const cellsOf = (b: GenBuilding) => {
    const out: number[] = [], R = Math.hypot(b.obb.len, b.obb.wid) / 2 + 10;
    for (let x = Math.floor((b.obb.cx - R) / CELL); x <= (b.obb.cx + R) / CELL; x++) for (let z = Math.floor((b.obb.cz - R) / CELL); z <= (b.obb.cz + R) / CELL; z++) out.push(x * 100_000 + z);
    return out;
  };
  for (const b of list) for (const k of cellsOf(b)) if (!cells.has(k)) cells.set(k, []);
  // and only the parts of the files that reach them are read
  const R = 30 + Math.max(0, ...list.map((b) => Math.hypot(b.obb.len, b.obb.wid) / 2)), xs = list.map((b) => b.obb.cx), zs = list.map((b) => b.obb.cz);
  const x0 = Math.min(...xs) - R + e, x1 = Math.max(...xs) + R + e, y0 = n - Math.max(...zs) - R, y1 = n - Math.min(...zs) + R;
  for (const f of readdirSync(dir).filter((q) => q.endsWith('.copc.laz')).sort()) {
    const fh = await open(join(dir, f));
    const get = async (a: number, z: number) => { const u = new Uint8Array(z - a); await fh.read(u, 0, z - a, a); return u; };
    const c = await Copc.create(get), { nodes } = await Copc.loadHierarchyPage(get, c.info.rootHierarchyPage);
    const [cx, cy, , cx1] = c.info.cube;
    for (const [at, node] of Object.entries(nodes)) {
      const [d, i, j] = at.split('-').map(Number) as [number, number, number], side = (cx1 - cx) / 2 ** d;
      if (cx + i * side > x1 || cx + (i + 1) * side < x0 || cy + j * side > y1 || cy + (j + 1) * side < y0) continue;
      const v = await Copc.loadPointDataView(get, c, node!), X = v.getter('X'), Y = v.getter('Y'), Z = v.getter('Z'), C = v.getter('Classification');
      for (let i = 0; i < v.pointCount; i++) {
        const x = X(i) - e, z = n - Y(i), at = cells.get(key(x, z));
        if (!at) continue;
        const k = C(i);
        if (k === 1 || k === 2) at.push({ x, z, y: Z(i), ground: k === 2 });
      }
    }
    await fh.close();
    console.log(`${f}: ${c.header.pointCount} points`);
  }
  return new Map(list.map((b) => [b.id, cellsOf(b).flatMap((k) => cells.get(k)!)]));
}
