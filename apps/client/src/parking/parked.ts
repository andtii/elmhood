// Which parking bays have a car in them, and what car: a pure function of the bay, the date and
// the hour, so every player sees the same cars. The bays and what they are used for are in
// town/tiles/<id>/streets.gen.json (tools/pipeline/src/streets.ts).
import { COLOURS, MODELS } from '@elmhood/traffic';
import { hashString } from '@elmhood/protocol';
import { inRank } from '../taxi/rank.ts';
import type { Bays } from '../world/ground/streetPaint.ts';

/** When: Swedish hour 0..24, days since 1970, 1 = Monday .. 7 = Sunday. */
export type When = { hour: number; day: number; weekday: number };

type Curve = [hour: number, share: number][];
/** How many of the bays are taken through the day. */
const FULL: Record<NonNullable<Bays['use']>, { week: Curve; end: Curve }> = {
    home: {
        week: [[0, 0.78], [6, 0.76], [8.5, 0.42], [15, 0.42], [18.5, 0.7], [24, 0.78]],
        end: [[0, 0.78], [9, 0.74], [12, 0.6], [16, 0.6], [20, 0.74], [24, 0.78]],
    },
    shop: {
        week: [[0, 0.06], [6.5, 0.06], [9.5, 0.4], [12, 0.6], [14, 0.5], [17, 0.68], [19, 0.4], [21, 0.15], [23, 0.06], [24, 0.06]],
        end: [[0, 0.06], [8, 0.06], [11.5, 0.65], [15, 0.6], [18, 0.3], [21, 0.1], [24, 0.06]],
    },
    work: {
        week: [[0, 0.06], [5.5, 0.07], [8, 0.68], [15, 0.68], [17.5, 0.2], [20, 0.1], [24, 0.06]],
        end: [[0, 0.05], [8, 0.06], [12, 0.12], [17, 0.08], [24, 0.05]],
    },
    // IKEA's and the station's: whoever works or travels, and at weekends the museum's visitors
    station: {
        week: [[0, 0.1], [5, 0.12], [8, 0.95], [15.5, 0.93], [18, 0.4], [21, 0.18], [24, 0.1]],
        end: [[0, 0.1], [9, 0.15], [12, 0.45], [16, 0.42], [19, 0.15], [24, 0.1]],
    },
    mixed: {
        week: [[0, 0.3], [7, 0.3], [11, 0.55], [17, 0.6], [21, 0.4], [24, 0.3]],
        end: [[0, 0.35], [8, 0.33], [13, 0.55], [18, 0.45], [24, 0.35]],
    },
};

/** The share of such bays taken at `w`, 0..1. */
export function shareOf(use: NonNullable<Bays['use']>, w: When): number {
    const c = FULL[use][w.weekday >= 6 ? 'end' : 'week'];
    let i = 0;
    while (i < c.length - 2 && c[i + 1][0] <= w.hour) i++;
    const [h0, s0] = c[i], [h1, s1] = c[i + 1];
    return s0 + (s1 - s0) * Math.min(1, Math.max(0, (w.hour - h0) / (h1 - h0)));
}

/** A bay: where a car's middle stands, its heading (yaw as the traffic's cars: -z forward), and its draw. */
export type Stall = { x: number; z: number; yaw: number; use: NonNullable<Bays['use']>; seed: number; /** the car that always stands here (in a garden's drive) */ car?: number };

/** The cars in the gardens' drives, by tile (world/gardens/gardens.ts, which makes them solid too). */
export const gardenCars = new Map<string, Stall[]>();

/** Is this row the place before a garage? */
export const beforeGarage = (r: Pick<Bays, 'id'>) => r.id.startsWith('garage:');
/** The places before garages where a car may stand, by tile: known once the tile is made (world/gardens/garageDrives.ts). */
export const garageCars = new Map<string, Stall[]>();

/** A car in a garden's drive; `v` (0..1) is its draw. */
export function driveway(c: { x: number; z: number; yaw: number; v: number }): Stall {
    const seed = hashString(`${c.x},${c.z},${c.v}`);
    return { x: c.x, z: c.z, yaw: c.yaw, use: 'home', seed, car: carKind(seed) };
}

/** The bays of one tile a car can stand in. */
export function stallsOf(rows: Bays[]): Stall[] {
    const out: Stall[] = [];
    for (const r of rows) {
        const none = new Set(r.no);
        r.at.forEach(([x, z, a], i) => {
            if (none.has(i) || inRank(x, z)) return;
            const seed = hashString(`${x},${z}`);
            const u = (k: number) => hashString(`${seed}:${k}`) % 1000 / 1000;
            // in a row across, a third have backed in; nobody parks exactly
            const back = r.kind === 'perpendicular' && u(1) < 0.33 ? 0 : Math.PI;
            const side = (u(2) - 0.5) * (r.kind === 'parallel' ? 0.1 : 0.24), on = (u(3) - 0.5) * 0.24;
            const sx = Math.cos(a), sz = -Math.sin(a);
            out.push({ x: x + sx * side + Math.sin(a) * on, z: z + sz * side + Math.cos(a) * on, yaw: a + back + (u(4) - 0.5) * 0.05, use: r.use ?? 'mixed', seed });
        });
    }
    return out;
}

/** The car in a bay (`kind` as the traffic's: model * 16 + colour), or -1. */
export function carIn(s: Stall, w: When): number {
    // at home the same car has the same bay; elsewhere it is another one every day (from 4 in the morning)
    const day = s.use === 'home' ? 0 : Math.floor(w.day + (w.hour - 4) / 24);
    const u = hashString(`${s.seed}|${day}`);
    if ((u % 4096) / 4096 >= shareOf(s.use, w)) return -1;
    const k = hashString(`${u}k`);
    return carKind(k);
}

function carKind(k: number): number {
    const m = k % 10; // mostly ordinary cars, now and then a van
    return (m < 4 ? 0 : m < 7 ? 1 : m < 9 ? 2 : MODELS - 1) * 16 + (k >>> 8) % COLOURS;
}
