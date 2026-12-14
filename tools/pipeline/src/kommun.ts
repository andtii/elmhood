// The kommun's border as closed rings, from an OSM boundary relation's ways. Pure, tested (kommun.test.ts).
import { simplify } from './trails.ts';

type XZ = [number, number];
export type BorderMember = { type: string; role: string; geometry?: { lat: number; lon: number }[] };

/** The relation's ways joined end to end into closed rings, in whole world metres, each within `tol` m of the ways. */
export function borderRings(members: BorderMember[], toWorld: (lon: number, lat: number) => XZ, tol: number): number[][] {
  const key = (p: { lat: number; lon: number }) => `${p.lat},${p.lon}`;
  const left = members.filter((m) => m.type === 'way' && m.role !== 'label' && (m.geometry?.length ?? 0) > 1).map((m) => m.geometry!);
  const out: number[][] = [];
  while (left.length) {
    const ring = left.shift()!.slice();
    while (key(ring[0]!) !== key(ring[ring.length - 1]!)) {
      const end = key(ring[ring.length - 1]!);
      const i = left.findIndex((w) => key(w[0]!) === end || key(w[w.length - 1]!) === end);
      if (i < 0) throw new Error(`the border is open at ${end}`);
      const [w] = left.splice(i, 1);
      ring.push(...(key(w![0]!) === end ? w! : w!.toReversed()).slice(1));
    }
    const pts = ring.map((p) => toWorld(p.lon, p.lat));
    // two halves, from the first point to the one farthest from it: a closed line has no chord to go by
    let far = 0, d = 0;
    pts.forEach((p, i) => { const e = Math.hypot(p[0] - pts[0]![0], p[1] - pts[0]![1]); if (e > d) { d = e; far = i; } });
    const line = [...simplify(pts.slice(0, far + 1), tol), ...simplify(pts.slice(far), tol).slice(1, -1)];
    out.push(line.flatMap(([x, z]) => [Math.round(x), Math.round(z)]));
  }
  return out.sort((a, b) => b.length - a.length);
}
