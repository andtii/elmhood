// The quiet things somebody does in their garden (yardwork.ts): a cup at the table that stands there, and the washing, which hangs on the
// line for an hour or two between being hung up and taken in. The places are worked out in the tile worker, the way round the house to them
// too; when follows from the house's id, the day and the weather, so everybody sees the same. Pure, tested.
import type { XZ } from '@elmhood/town-kit';
import type { Garden, Thing } from '../world/gardens/plan.ts';
import type { GardenRoom } from '../world/gardens/room.ts';
import { chance } from './mood.ts';

/** A chair at the garden's table: the way to it from the door, where one stands beside it, where one sits, and facing which way. */
export type Chair = { way: XZ[]; beside: XZ; seat: XZ; yaw: number };
/** The table: its middle (its deck lies on the ground there), and a chair on each side that one can get to. */
export type Table = { at: XZ; chairs: Chair[] };
/** The rotary clothes line: its middle and how it is turned, the way to it, and where one stands by those of its four sides there is room at (`sides` of them from the one
 *  numbered `first` on), with the corners between. */
export type Line = { at: XZ; yaw: number; way: XZ[]; round: XZ[]; first: number; sides: number };

/** A thing's own (x, z) in the world. */
export const from = (t: Pick<Thing, 'x' | 'z' | 'yaw'>, a: number, b: number): XZ => { const c = Math.cos(t.yaw), s = Math.sin(t.yaw); return [t.x + a * c + b * s, t.z - a * s + b * c]; };

/** The shortest way from `a` to `b` over `hubs`, each stretch of it free; null: none. */
export function wayBy(a: XZ, b: XZ, hubs: readonly XZ[], walks: (p: XZ, q: XZ) => boolean): XZ[] | null {
    const at = [a, ...hubs, b], n = at.length, far = at.map(() => Infinity), prev = at.map(() => -1), d = (i: number, j: number) => Math.hypot(at[i]![0] - at[j]![0], at[i]![1] - at[j]![1]);
    /** Stretches nobody has looked at yet: to `i` over `by`, so long in all. The dear question is asked of the most promising only. */
    const open: { i: number; by: number; s: number; f: number }[] = [];
    const from = (i: number) => { for (let k = 1; k < n; k++) if (far[k] === Infinity) { const s = far[i]! + d(i, k); open.push({ i: k, by: i, s, f: s + d(k, n - 1) }); } };
    far[0] = 0;
    from(0);
    while (far[n - 1] === Infinity) {
        let m = -1;
        for (let k = 0; k < open.length; k++) if (m < 0 || open[k]!.f < open[m]!.f) m = k;
        if (m < 0) return null;
        const [o] = open.splice(m, 1) as [typeof open[0]];
        if (far[o.i]! < Infinity || !walks(at[o.by]!, at[o.i]!)) continue;
        far[o.i] = o.s; prev[o.i] = o.by;
        from(o.i);
    }
    const out: XZ[] = [];
    for (let i = n - 1; i > 0; i = prev[i]!) out.unshift(at[i]!);
    return out;
}

/** Beside the deck a table stands on, and beside the chair on it (m from the table's middle); a chair's own place (gardens/models.ts). */
const OFF = 1.95, BY = 0.98, CHAIR = [0.4, 0.8] as const;
/** One stands so far out from the middle of the line's sides, and at its corners between (m). */
const SIDE = 1.32, CORNER = 1.62;

/** The table and the clothes line in garden `g` one can get to from `door`. `corners`: round the house. */
export function restIn(g: Garden, room: GardenRoom, door: XZ, lawn: readonly XZ[], corners: readonly XZ[]): { table?: Table; line?: Line } {
    const table = g.things.find((t) => t.kind === 'table' && t.s === 1), dryer = g.things.find((t) => t.kind === 'dryer');
    if (!table && !dryer) return {};
    const hubs = [...corners.filter((p) => room.free(p[0], p[1])), ...lawn], walks = (a: XZ, b: XZ) => room.walks(a, b), out: { table?: Table; line?: Line } = {};
    if (table) {
        const chairs = [1, -1].flatMap((side): Chair[] => {
            for (const end of [1, -1]) {
                const foot = from(table, end * OFF, side * CHAIR[1]), way = room.free(...foot) && wayBy(door, foot, hubs, walks);
                if (way) return [{ way, beside: from(table, end * BY, side * CHAIR[1]), seat: from(table, end * CHAIR[0], side * CHAIR[1]), yaw: Math.atan2(side * Math.sin(table.yaw), side * Math.cos(table.yaw)) }];
            }
            return [];
        });
        if (chairs.length) out.table = { at: [table.x, table.z], chairs };
    }
    if (dryer) {
        const round = Array.from({ length: 8 }, (_, i) => { const a = ((i + 1) * Math.PI) / 4, r = i % 2 ? CORNER : SIDE; return from(dryer, Math.cos(a) * r, Math.sin(a) * r); });
        const ok = round.map((p) => room.free(...p)), runs = [0, 1, 2, 3].map((first) => { let sides = ok[first * 2] ? 1 : 0; while (sides && sides < 4 && ok[(first * 2 + sides * 2 - 1) % 8] && ok[(first * 2 + sides * 2) % 8]) sides++; return { first, sides }; }).sort((p, q) => q.sides - p.sides);
        // (two of its sides at the least)
        for (const { first, sides } of runs) if (sides > 1) {
            const by = Array.from({ length: sides * 2 - 1 }, (_, i) => round[(first * 2 + i) % 8]!), way = wayBy(door, by[0]!, hubs, walks);
            if (way) { out.line = { at: [dryer.x, dryer.z], yaw: dryer.yaw, way, round: by, first, sides }; break; }
        }
    }
    return out;
}

/** The washing goes by so many turns (yardwork.ts TURN) at a time: hung up in the first, taken in in the last. */
export const WASH = 4;
/** So many of those who have a line wash in such a time. */
const WASHES = 0.22;
type When = { month: number; hour: number; air: { rain: number; airTemperature: number; wind: number; snowCover: number } };

/** What is done about the washing of house `id` in turn `n`; `of`: the hour and the weather of a turn's start; `from` and `to`: by day (h). */
export function washing(id: string, n: number, of: (n: number) => When, [first, last]: readonly [number, number], always = false): 'hang' | 'hangs' | 'fetch' | null {
    const b = Math.floor(n / WASH) * WASH, a = of(b), hour = (w: When) => w.hour >= first && w.hour < last;
    // (`always`: for looking at it, whatever the day is like)
    if (!always && (chance(`wash:${id}:${b}`) >= WASHES || !hour(a) || !hour(of(b + WASH - 1)) || a.month < 4 || a.month > 10)) return null;
    if (!always && (a.air.rain > 0.02 || a.air.airTemperature < 7 || a.air.wind > 11 || a.air.snowCover > 0)) return null;
    return n === b ? 'hang' : n === b + WASH - 1 ? 'fetch' : 'hangs';
}

/** A piece of washing: where its upper edge's middle is on the line (the thing's own metres), along which way it hangs (radians, as a yaw), how wide and long; its colour (0..1), never that of the pieces beside it. */
export type Piece = { x: number; y: number; z: number; yaw: number; w: number; h: number; shirt: boolean; tint: number };
/** So many pieces hang by each side. */
export const EACH = 3;
export const piecesOn = (l: Pick<Line, 'sides'>) => l.sides * EACH;
/** What house `id` has on its line, in the order it is hung up: by each side the inner rope first, then two on the outer. */
export function piecesOf(id: string, l: Pick<Line, 'first' | 'sides'>): Piece[] {
    return Array.from({ length: piecesOn(l) }, (_, i) => {
        const side = (l.first + Math.floor(i / EACH)) % 4, slot = i % EACH, k = slot ? 1 : 0.8, u = slot === 0 ? 0.5 : slot === 1 ? 0.27 : 0.73, r = (s: string) => chance(`${id} ${s} ${i}`);
        const tip = (j: number) => [Math.cos((j * Math.PI) / 2) * 1.2 * k, Math.sin((j * Math.PI) / 2) * 1.2 * k] as const, [ax, az] = tip(side), [bx, bz] = tip(side + 1), shirt = slot > 0 && r('what') < 0.5;
        return { x: ax + (bx - ax) * u, y: 1.4 + 0.55 * k, z: az + (bz - az) * u, yaw: Math.atan2(-(bz - az), bx - ax), w: slot === 0 ? 0.95 : shirt ? 0.56 : 0.45 + 0.2 * r('w'), h: slot === 0 ? 0.95 : shirt ? 0.6 : 0.55 + 0.3 * r('h'), shirt, tint: ((Math.floor(chance(`${id} tint`) * 8) + i * 3 + (r('tint') < 0.5 ? 1 : 0)) % 8 + 0.5) / 8 };
    });
}
