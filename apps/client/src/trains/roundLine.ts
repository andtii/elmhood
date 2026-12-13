// The line between the towns (town/line.gen.json) rounded where it bends: its points are joined by
// straight pieces, so at every point the map had there is a corner. Rounded once as the line loads
// (lineGraph.ts), so the trains and the drawing (the light ground's tracks) go by the same rails.
// Points in a town with tiles stay where they are: there the trains meet the town's own tracks. Pure.
import type { RailData } from '../world/rail/railData.ts';

/** Half the length of track each point is averaged over (m): a corner becomes a curve this long each way. */
const REACH = 30;

/** `pts` with each point outside `keep` moved to the mean of the track round it, weighted by distance
 *  along it (a triangle `reach` metres each way, sampled every metre), so uneven spacing doesn't pull
 *  it aside. The ends join other edges at switches: they stay, and the reach shrinks towards them. */
export function roundPts(pts: [number, number, number][], keep: (x: number, z: number) => boolean, reach = REACH): [number, number, number][] {
    const n = pts.length;
    if (n < 3) return pts.map((p) => [...p] as [number, number, number]);
    const s = [0];
    for (let i = 1; i < n; i++) s.push(s[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![2] - pts[i - 1]![2]));
    const total = s[n - 1]!;
    let seg = 0;
    const at = (d: number): [number, number, number] => {
        // the point d metres along (seg is moved back and forth from the last call)
        while (seg > 0 && s[seg]! > d) seg--;
        while (seg < n - 2 && s[seg + 1]! < d) seg++;
        const a = pts[seg]!, b = pts[seg + 1]!, len = s[seg + 1]! - s[seg]!;
        const t = len > 0 ? Math.min(1, Math.max(0, (d - s[seg]!) / len)) : 0;
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    };
    const out: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
        const p = pts[i]!;
        const r = Math.floor(Math.min(reach, s[i]!, total - s[i]!));
        if (r < 1 || keep(p[0], p[2])) { out.push([...p] as [number, number, number]); continue; }
        let x = 0, y = 0, z = 0, w = 0;
        for (let k = -r; k <= r; k++) {
            const q = at(s[i]! + k), wk = r + 1 - Math.abs(k);
            x += q[0] * wk; y += q[1] * wk; z += q[2] * wk; w += wk;
        }
        out.push([Math.round((x / w) * 100) / 100, Math.round((y / w) * 1000) / 1000, Math.round((z / w) * 100) / 100]);
    }
    return out;
}

/** The line with every edge rounded (a new graph: the one fetched is left as it came). */
export function roundLine<T extends RailData>(data: T, keep: (x: number, z: number) => boolean): T {
    return { ...data, edges: data.edges.map((e) => { const pts = roundPts(e.pts, keep); return { ...e, pts, len: flatLength(pts) }; }) };
}

/** Length along `pts` over the ground (as the pipeline's `len`), to the centimetre. */
export function flatLength(pts: [number, number, number][]): number {
    let l = 0;
    for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![2] - pts[i - 1]![2]);
    return Math.round(l * 100) / 100;
}

/** The sharpest turn between neighbouring pieces of `pts` (radians). */
export function sharpest(pts: [number, number, number][]): number {
    let worst = 0;
    for (let i = 1; i + 1 < pts.length; i++) {
        const a = pts[i - 1]!, b = pts[i]!, c = pts[i + 1]!;
        const t1 = Math.atan2(b[2] - a[2], b[0] - a[0]), t2 = Math.atan2(c[2] - b[2], c[0] - b[0]);
        let d = Math.abs(t2 - t1); if (d > Math.PI) d = 2 * Math.PI - d;
        worst = Math.max(worst, d);
    }
    return worst;
}
