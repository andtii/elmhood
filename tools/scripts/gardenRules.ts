// The rules of `pnpm audit:town --gardens`: what in the gardens, as the page plans them (apps/client/src/world/gardens/plan.ts),
// can't be so in life. Pure; plans in, faults out. What lies in a roadway or on the railway is townRules.ts' already.
import type { Garden } from '../../apps/client/src/world/gardens/plan.ts';
import { cornersOf } from '../../apps/client/src/world/gardens/models.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import { edgeDist, lineDist, segDist } from '../../packages/protocol/src/segment.ts';
import type { XZ } from '../../packages/protocol/src/street.ts';
import { boxOf, isOpen, type Fault, type Kind } from './townRules.ts';

export type Gardens = {
    gardens: readonly Garden[]; houses: readonly { id: string; kind: string; footprint: XZ[] }[];
    /** the map's hedges, fences and walls, as drawn */ barriers: readonly { id: string; kind: string; pts: XZ[] }[];
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    ground(x: number, z: number): number; parking(x: number, z: number): boolean; /** on a pavement, a path or a cycle path */ walked(x: number, z: number): boolean; /** on a works' or a shop's hard ground, where a door needs no path */ yard(x: number, z: number): boolean; /** on paving in the next tile, which a door by the edge may open on */ past?(x: number, z: number): boolean;
};
const STEP = 0.25, CAR = 2.1;
/** Whose garden: a part of one in the next tile goes by its house there. */
const nameOf = (g: Garden) => g.id || (g.house?.id ?? 'a house in the next tile');
const points = (pts: readonly XZ[]): XZ[] => pts.slice(1).flatMap((b, i) => { const a = pts[i]!, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); return Array.from({ length: n + 1 }, (_, k): XZ => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });

/** What one goes or parks on, for treeFaults: lines with half their width, and bays. */
export type Ways = { drives: readonly { a: XZ; b: XZ; w: number; kind: string; of: string }[]; paths: readonly { pts: readonly XZ[]; half: number }[]; roads: readonly { pts: readonly XZ[]; half: number }[]; bays: readonly { w: number; l: number; no?: readonly number[]; at: readonly [number, number, number][] }[] };
/** The trees whose trunk stands in one of them: its middle and most of it. `mapped`: OpenStreetMap has just this tree; else the pipeline or a garden put it there. */
export function treeFaults(tile: string, trees: readonly { x: number; z: number; mapped: boolean }[], w: Ways): Fault[] {
    return trees.flatMap(({ x, z, mapped }) => {
        const d = w.drives.find((s) => segDist(x, z, s.a, s.b) < s.w / 2), bay = () => w.bays.some((b) => b.at.some(([bx, bz, yaw], i) => { const dx = x - bx, dz = z - bz, s = Math.sin(yaw), c = Math.cos(yaw); return !b.no?.includes(i) && Math.abs(dx * s + dz * c) < b.l / 2 && Math.abs(dx * c - dz * s) < b.w / 2; }));
        const on = (l: Ways['paths']) => l.some((p) => lineDist(p.pts, x, z) < p.half);
        const where = d ? `the ${d.kind} of ${d.of}` : on(w.roads) ? 'a roadway' : on(w.paths) ? 'a path' : bay() ? 'a parking bay' : null;
        return where ? [{ kind: 'tree-way' as const, tile, x, z, size: 1, what: `a ${mapped ? 'mapped' : 'made-up'} tree in ${where}` }] : [];
    });
}

export function gardenFaults(tile: string, t: Gardens): Fault[] {
    const out: Fault[] = [], say = (kind: Kind, [x, z]: XZ, size: number, what: string) => out.push({ kind, tile, x, z, size, what });
    const boxes = t.houses.map((h) => ({ h, box: boxOf(h.footprint) }));
    const houseAt = (x: number, z: number, deep: number) => boxes.find(({ h, box }) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && !isOpen(h) && inRing(h.footprint, x, z) && edgeDist(h.footprint, x, z) > deep)?.h;
    const strips = t.gardens.flatMap((g) => g.strips.map((s) => ({ g, s }))), lines = [...t.gardens.flatMap((g) => g.fences.map((f) => ({ id: g.id, kind: f.kind as string, pts: f.pts }))), ...t.barriers.filter((b) => b.kind !== 'guard_rail')];
    for (const g of t.gardens) {
        g.fences.forEach((f) => {
            const pts = points(f.pts), name = `the ${f.kind} of ${nameOf(g)}`;
            /** The spots of it where `at` holds, as one fault when they are more than `least` metres. */
            const where = (kind: Kind, least: number, what: string, at: (p: XZ) => unknown) => { const l = pts.filter(at); if (l.length * STEP > least) say(kind, l[l.length >> 1]!, l.length * STEP, `${name} ${what}`); };
            where('fence-house', 0.3, 'goes through a building', (p) => houseAt(...p, 0.1));
            for (const o of t.gardens) if (o !== g && !o.fences.includes(f)) { const box = boxOf(o.plot); where('fence-plot', 1, `stands in the plot of ${nameOf(o)}`, ([x, z]) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && inRing(o.plot, x, z) && edgeDist(o.plot, x, z) > 0.8); }
            where('fence-way', 0.2, 'stands in a drive or a path', ([x, z]) => strips.some(({ s }) => segDist(x, z, s.a, s.b) < s.w / 2 - 0.15));
            where('in-parking', 1, 'stands in a car park', ([x, z]) => t.parking(x, z));
            // another one within a metre along it (told once a pair)
            // (a seen hedge along the street that the map has too grows into it: one hedge to the eye)
            for (const o of lines.filter((o) => o.pts !== f.pts && o.id !== g.id && !(f.laid && f.kind === o.kind) && !(o.id < g.id && t.gardens.some((q) => q.id === o.id)))) where('fence-double', 2.5, `runs beside the ${o.kind} of ${o.id}`, ([x, z]) => lineDist(o.pts, x, z) < 1.1);
        });
        for (const x of g.things) {
            const at = cornersOf(x), name = `the ${x.kind} of ${nameOf(g)}`, p: XZ = [x.x, x.z];
            const inside = at.map((q) => houseAt(...q, 0.1)).find(Boolean);
            if (inside) say('thing-house', p, 1, `${name} stands in ${inside.id}`);
            if (at.some((q) => t.parking(...q))) say('in-parking', p, 1, `${name} stands in a car park`);
            if (at.some((q) => t.walked(...q))) say('thing-pavement', p, 1, `${name} stands on a pavement or a path`);
            if (x.kind !== 'car' && at.some(([a, b]) => strips.some(({ s }) => segDist(a, b, s.a, s.b) < s.w / 2 - 0.1))) say('thing-way', p, 1, `${name} stands in a drive or a path`);
            const y = at.map((q) => t.ground(...q)), off = Math.max(...y.map((v) => Math.abs(v - y[0]!)));
            if (x.kind !== 'car' && off > 0.35) say('thing-slope', p, off, `${name}: the ground under it lies ${off.toFixed(1)} m from its foot`);
            if (x.kind === 'car') {
                const d = g.strips.filter((s) => s.kind === 'drive').sort((a, b) => segDist(x.x, x.z, a.a, a.b) - segDist(x.x, x.z, b.a, b.b))[0], ends = [-CAR, CAR].map((k): XZ => [x.x + Math.sin(x.yaw) * k, x.z + Math.cos(x.yaw) * k]);
                const over = d ? Math.max(...ends.map((e) => segDist(...e, d.a, d.b))) : CAR;
                if (over > 0.4) say('car-out', p, over, `${name} reaches ${over.toFixed(1)} m out of its drive`);
            }
        }
        const doors = g.doors ?? [];
        for (const s of g.strips) if (s.kind === 'drive' && !s.laid) {   // (a seen one is laid up to the whole front)
            const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1, u: XZ = [(s.a[0] - s.b[0]) / L, (s.a[1] - s.b[1]) / L], on: XZ = [s.a[0] + u[0] * 0.8, s.a[1] + u[1] * 0.8], house = houseAt(...on, 0);
            // (a small building of the map's is a garage: its door is where the drive comes)
            if (house && house.id === g.id && !doors.some((d) => d.r > 0.9 && Math.hypot(d.x - s.a[0], d.z - s.a[1]) < d.r + s.w / 2)) say('drive-wall', s.a, s.w, `the drive of ${g.id} ends at its wall`);
        }
        const door = doors[0];
        if (door && !t.yard(door.x, door.z) && !t.past?.(door.x + (door.nx ?? 0), door.z + (door.nz ?? 0)) && !g.strips.some((s) => segDist(door.x, door.z, s.a, s.b) < s.w / 2 + 0.3)) say('path-door', [door.x, door.z], 1, `no path to the door of ${g.id}`);
    }
    // (each by the tile it is in: things past the edge are the next one's)
    return out.filter((f) => f.x >= t.bounds.minX && f.x < t.bounds.maxX && f.z >= t.bounds.minZ && f.z < t.bounds.maxZ);
}
