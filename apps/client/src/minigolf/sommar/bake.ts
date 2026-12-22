// The island worked out as plain numbers (pure): the ground's sheets and where each tuft of grass stands. It takes
// a second or more, so it is done beside the page (land.worker.ts, baking.ts), a job at a time.
import { coverAt, free, green, groundAt, laneDist, nearest, noise, PLACES, rnd2, toHole, waterAt } from './land.ts';

export type Sheet = { pos: Float32Array; nor: Float32Array; cover: Float32Array; idx: Uint32Array };
/** A square of grass: each tuft's place (4 × 4) and its colour. */
export type Tufts = { at: Float32Array; tint: Float32Array };
/** What to work out: the far ground, the fine ground round hole i, or the grass round it. */
export type Job = { k: 'far' | 'hole' | 'grass'; i: number };
export type Fineness = { cells: number; fine: number; grass: number };
export type Baked = { sheets: Sheet[]; grass: Tufts[] };

const AT = { x: 0, z: -5 };

/** The fine ground round hole i: its corners in the world (the holes' frames lie along the axes). */
const box = (i: number) => { const p = PLACES[i]!; return { x0: p.x - 6.6, x1: p.x + 6.6, z0: p.z - 14.6, z1: p.z + 4.6 }; };

/** A sheet of ground over the lines xs × zs; `skip` leaves a square out, `add` lifts a point. */
function sheet(xs: number[], zs: number[], skip: (i: number, j: number) => boolean, add: (x: number, z: number) => number): Sheet {
    const n = xs.length, l1 = zs.length, pos = new Float32Array(n * l1 * 3), nor = new Float32Array(n * l1 * 3), mix = new Float32Array(n * l1 * 4), h = new Float32Array(n * l1);
    const hidden = (i: number, j: number) => skip(i, j) && skip(i - 1, j) && skip(i, j - 1) && skip(i - 1, j - 1);
    for (let j = 0; j < l1; j++) for (let i = 0; i < n; i++) if (!hidden(i, j)) h[j * n + i] = groundAt(xs[i]!, zs[j]!) + add(xs[i]!, zs[j]!);
    for (let j = 0; j < l1; j++) for (let i = 0; i < n; i++) {
        if (hidden(i, j)) continue;
        const k = j * n + i, l = Math.max(0, i - 1), r = Math.min(n - 1, i + 1), u = Math.max(0, j - 1), d = Math.min(l1 - 1, j + 1);
        const gx = (h[j * n + r]! - h[j * n + l]!) / (xs[r]! - xs[l]!), gz = (h[d * n + i]! - h[u * n + i]!) / (zs[d]! - zs[u]!), q = 1 / Math.hypot(gx, 1, gz);
        pos.set([xs[i]!, h[k]!, zs[j]!], k * 3); nor.set([-gx * q, q, -gz * q], k * 3);
        const c = coverAt(xs[i]!, zs[j]!, h[k]!, laneDist(xs[i]!, zs[j]!, 3) < 2.9 ? 0 : Math.hypot(gx, gz)), w = near(xs[i]!, zs[j]!, h[k]!);
        mix.set(w < 0.05 ? [1, 0, 0, 0] : c, k * 4);
    }
    const idx: number[] = [];
    for (let j = 0; j + 1 < l1; j++) for (let i = 0; i + 1 < n; i++) { if (skip(i, j)) continue; const p = j * n + i; if ((i + j) % 2) idx.push(p, p + n, p + 1, p + 1, p + n, p + n + 1); else idx.push(p, p + n, p + n + 1, p, p + n + 1, p + 1); }
    return { pos, nor, cover: mix, idx: new Uint32Array(idx) };
}
/** How far the edge of a hole's own water is (under 0: in it). */
const near = (x: number, z: number, y: number) => { const i = nearest(x, z), w = waterAt(i, ...toHole(i, x, z)); return !w || y > PLACES[i]!.y + w.up + 0.06 ? 9 : w.d; };

/** The ground: all of it, coarse but where the holes are (`far`), or fine round one of them. */
function ground(job: Job, { cells, fine }: Fineness): Sheet {
    const a = 4.2, b = 5.35, along = (i: number) => a * Math.sinh(b * ((i / cells) * 2 - 1)), line = (from: number, to: number) => { const n = Math.round((to - from) / fine); return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n); };
    const all = PLACES.map((_, i) => box(i)), IN = 0.3;
    if (job.k === 'far') {
        // its lines run along the fine squares' edges too, or a coarse cell half over one would lie as a lid over what is dug there
        const lines = (at: number, own: number[]) => { const l = [...new Set(own)].sort((u, v) => u - v), rest = Array.from({ length: cells + 1 }, (_, i) => at + along(i)).filter((v) => l.every((w) => Math.abs(w - v) > 0.12)); return [...rest, ...l].sort((u, v) => u - v); };
        const xs = lines(AT.x, all.flatMap((q) => [q.x0 + IN, q.x1 - IN])), zs = lines(AT.z, all.flatMap((q) => [q.z0 + IN, q.z1 - IN])), e = 1e-6;
        return sheet(xs, zs, (i, j) => all.some((q) => xs[i]! > q.x0 + IN - e && (xs[i + 1] ?? 1e9) < q.x1 - IN + e && zs[j]! > q.z0 + IN - e && (zs[j + 1] ?? 1e9) < q.z1 - IN + e), () => 0);
    }
    const q = all[job.i]!; return sheet(line(q.x0, q.x1), line(q.z0, q.z1), () => false, (x, z) => 0.012 - 0.05 * Math.max(0, 1 - Math.min(x - q.x0, q.x1 - x, z - q.z0, q.z1 - z) / 0.12));
}

/** The grass round hole i, in squares so that what is behind one isn't drawn. */
function grass(i: number, share: number): Tufts[] {
    // near the lane thick and short, further out taller and thinner
    const spots: { x: number; z: number; s: number; tall: number }[] = [], R = 16;
    const p = PLACES[i]!, size = 7;
    for (let k = i * 200000; k < i * 200000 + 62000 * share; k++) {
        const u = rnd2(k, 71), v = rnd2(k, 72), a = v * 6.2832, r = 1.2 * R * Math.pow(u, 0.72), x = p.x + Math.cos(a) * r * 0.85, z = p.z - 5.5 + Math.sin(a) * r; if (nearest(x, z) !== i) continue;
        const d = laneDist(x, z, 8);
        if (d < 0.085 || (Math.abs(x - 0.4) < 1.7 && z < -11.9 && z > -13.3) || !free(x, z, 0.07) || green(x, z) < 12.2 + noise(x / 1.7, z / 1.7) * 2) continue;
        const tall = 0.34 + 1.15 * Math.min(1, Math.max(0, (d - 0.12) / 2.6)) * (0.45 + 0.9 * noise(x / 1.9 + 7, z / 1.9)); spots.push({ x, z, s: 0.85 + 0.4 * rnd2(k, 73), tall });
    }
    const squares = new Map<string, typeof spots>(); for (const q of spots) { const k = `${Math.floor(q.x / size)},${Math.floor(q.z / size)}`; if (!squares.has(k)) squares.set(k, []); squares.get(k)!.push(q); }
    return [...squares.values()].map((list) => {
        const at = new Float32Array(list.length * 16), tint = new Float32Array(list.length * 3);
        list.forEach((q, n) => {
            const a = rnd2(n, 81) * 6.28, cs = Math.cos(a) * q.s, sn = Math.sin(a) * q.s;
            at.set([cs, 0, -sn, 0, 0, q.s * q.tall, 0, 0, sn, 0, cs, 0, q.x, groundAt(q.x, q.z) - 0.006, q.z, 1], n * 16);
            tint.set([0.10 + 0.07 * rnd2(n, 83), 0.27 + 0.10 * rnd2(n, 84), 0.03], n * 3);
        });
        return { at, tint };
    });
}

export const jobs = (): Job[] => [{ k: 'far', i: 0 }, ...PLACES.map((_, i): Job => ({ k: 'hole', i })), ...PLACES.map((_, i): Job => ({ k: 'grass', i }))];
export const work = (job: Job, f: Fineness): Baked => (job.k === 'grass' ? { sheets: [], grass: grass(job.i, f.grass) } : { sheets: [ground(job, f)], grass: [] });
export const join = (all: Baked[]): Baked => ({ sheets: all.flatMap((b) => b.sheets), grass: all.flatMap((b) => b.grass) });
