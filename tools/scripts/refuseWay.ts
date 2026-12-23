// The refuse truck's way through the streets whose bins are out that day (docs/design/refuse-truck.md). Pure; `pnpm refuse`
// (refuse.ts) runs it, refuse.test.ts holds what it wrote.
//
// It drives in the lanes as the buses do (busroads.ts), one pass a street, the nearest street not done yet next. A street one can't drive
// through is backed into: past its mouth, tail first to its last home, and out again nose first, emptying. The same is how it turns round.
import { REFUSE_EACH, TRUCK, type RefuseWay } from '../../packages/protocol/src/refuse.ts';
import { DOOR } from '../../packages/buses/src/plan.ts';
import { hashString } from '../../packages/protocol/src/hash.ts';
import { Heap } from '../../packages/walk/src/heap.ts';
import { at as along, bend, nearest, poly, reference, thin, type Depth, type Net, type XZ } from './busroads.ts';

/** `line`, which begins where the way so far folds: at first right where it came, tail and nose along the same line, or it would turn there on the spot. */
function asBefore(so: readonly XZ[], line: readonly XZ[]): XZ[] {
    const a = poly([...so].reverse()), b = poly([...line]);
    const over = Math.min(SAME * 3, a.len, b.len), out: XZ[] = [];
    for (let s = 0; s < over; s += 0.5) { const u = Math.max(0, Math.min(1, (s - SAME) / (over - SAME))), w = 1 - u * u * (3 - 2 * u), p = along(a, s), q = along(b, s); out.push([p[0] * w + q[0] * (1 - w), p[1] * w + q[1] * (1 - w)]); }
    return [...out, ...b.pts.filter((_, i) => b.cum[i]! >= over)];
}
const SAME = TRUCK * 0.6;

/** `way` led a little aside at some places: so far (x, z, m) at `s`, less and less for SIDLE metres either side of it, and not at all where it folds. */
export function aside(way: Way, at: readonly { s: number; by: XZ }[]): Way {
    const l = poly(way.pts), pts: XZ[] = [], was: number[] = [], near = (s: number) => at.some((a) => Math.abs(a.s - s) < SIDLE + 2);
    // (a straight has no points between its ends: some where it is to give way)
    way.pts.forEach((p, i) => {
        const s = l.cum[i]!, q = way.pts[i + 1], long = q ? l.cum[i + 1]! - s : 0, n = Math.ceil(long / 2);
        pts.push(p); was.push(s);
        for (let k = 1; k < n; k++) { const u = k / n, m = s + long * u; if (near(m)) { pts.push([p[0] + (q![0] - p[0]) * u, p[1] + (q![1] - p[1]) * u]); was.push(m); } }
    });
    const smooth = (u: number) => u * u * (3 - 2 * u), out = pts.map(([x, z], i): XZ => {
        const s = was[i]!, fold = Math.min(1, ...way.back.map((b) => Math.abs(b - s) / 6), s / 6, (l.len - s) / 6);
        let dx = 0, dz = 0, most = 0;
        for (const a of at) { const w = 1 - Math.abs(a.s - s) / SIDLE; if (w > most) { most = w; dx = a.by[0]; dz = a.by[1]; } }
        const w = smooth(Math.max(0, most)) * smooth(Math.max(0, fold));
        return [x + dx * w, z + dz * w];
    });
    const now = poly(out), on = (s: number) => { let i = 0; while (i < was.length - 2 && was[i + 1]! < s) i++; const u = Math.min(1, (s - was[i]!) / (was[i + 1]! - was[i]! || 1)); return now.cum[i]! + (now.cum[i + 1]! - now.cum[i]!) * u; };
    return { pts: out, back: way.back.map(on), homes: way.homes.map((h) => ({ ...h, s: on(h.s) })), missed: way.missed, does: way.does.map((d) => ({ ...d, s: on(d.s) })) };
}
const SIDLE = 14;

/** From its front door, which stands where the timetable has it, to its middle (m). */
export const FRONT = TRUCK / 2 - DOOR;
/** Past a street's mouth it goes so far with its middle before it backs (m), and into one it only turns round in, so far. */
const PAST = 16, TURN = 14;
/** What turning round and backing cost, in metres driven. */
const FOLD = 60;
/** A home so near a street's mouth has its bins emptied from there (m), and one no farther than this from the way is on it. */
const MOUTH = 22, REACH = 30;

/** So many orders of the streets are tried, a street in them counted at most so much dearer than it is (m). */
const TRIES = 60, DEARER = 500;

export type Home = { id: string; road: XZ };
export type Way = { pts: XZ[]; /** from and to, m along it, where it backs */ back: number[]; homes: { id: string; s: number }[]; missed: string[]; /** what it does from where on (m along it), as `not` names it */ does: { s: number; what: string }[] };

/** The way past all the `homes`, in from the road at `from` (a node at a road's end) and out there. `not`: what it can't do without
 *  touching something (refuseRoom.ts): `road <id>`, `turn <id>><id>`, `back <id>` (into that street). */
export function wayPast(net: Net, homes: readonly Home[], from: string, depth: Depth, not: ReadonlySet<string> = new Set(), tries = TRIES): Way {
    const D = net.drives, usable = (k: number) => !D[k]!.service && !D[k]!.terminal && !not.has(`road ${D[k]!.id}`), out = (n: string) => (net.out.get(n) ?? []).filter(usable);
    const roads = (n: string) => new Set([...out(n), ...D.keys()].filter((k) => usable(k) && (D[k]!.from === n || D[k]!.to === n)).map((k) => D[k]!.id)).size;
    const degree = new Map<string, number>(), deg = (n: string) => degree.get(n) ?? degree.set(n, roads(n)).get(n)!;
    /** The street that begins with drive `k`, on to where there is a choice, or its end. */
    const chain = (k: number) => { const c = [k]; for (let n = D[k]!.to; deg(n) === 2;) { const j = out(n).find((x) => x !== D[c[c.length - 1]!]!.rev && !c.includes(x)); if (j === undefined) break; c.push(j); n = D[j]!.to; } return c; };
    const len = (c: readonly number[]) => c.reduce((s, k) => s + D[k]!.line.len, 0), blind = (c: readonly number[]) => deg(D[c[c.length - 1]!]!.to) === 1;
    // each home to its street
    const box = 60, onRoad = new Map<string, { k: number; s: number }[]>();
    for (const h of homes) {
        let best = { k: -1, s: 0, d: REACH };
        D.forEach((d, k) => {
            if (!usable(k) || h.road[0] < d.box[0] - box || h.road[0] > d.box[2] + box || h.road[1] < d.box[1] - box || h.road[1] > d.box[3] + box) return;
            const n = nearest(d.line, h.road);
            if (n.d < best.d - 0.01) best = { k, s: n.s, d: n.d };
        });
        if (best.k >= 0) onRoad.set(D[best.k]!.id, [...(onRoad.get(D[best.k]!.id) ?? []), best]);
    }
    const deep = new Map<number, number>(), todo = new Set<string>(onRoad.keys());
    /** One step on from the end of drive `k`: on along `on`, or past the mouth of `into` on `past` and `deep` metres back into it. */
    type Step = { to: number; cost: number; does: string } & ({ on: number } | { into: number[]; past: number[]; deep: number });
    const known = new Map<number, Step[]>();
    let trap = new Set<number>();
    const steps = (k: number): Step[] => {
        const had = known.get(k);
        if (had) return had;
        const n = D[k]!.to, all = out(n).filter((j) => j !== D[k]!.rev), l: Step[] = all.filter((j) => !trap.has(j) && !not.has(`turn ${D[k]!.id}>${D[j]!.id}`)).map((j) => ({ to: j, cost: D[j]!.line.len, does: D[j]!.id, on: j }));
        if (deg(n) >= 3) for (const x of all) {
            const into = chain(x);
            if (D[x]!.rev < 0 || into.some((j) => D[j]!.rev < 0) || not.has(`back ${D[x]!.id}`)) continue;
            // the straightest way on, long enough to stand in, and not nearly the way it is to back: it would turn on the spot
            const h = heading(D[k]!.line.pts, true), past = all.filter((j) => j !== x).map(chain).filter((c) => len(c) > PAST + TRUCK / 2 && dot(heading(D[c[0]!]!.line.pts), heading(D[x]!.line.pts)) < 0.72).sort((a, b) => dot(h, heading(D[b[0]!]!.line.pts)) - dot(h, heading(D[a[0]!]!.line.pts)))[0];
            if (!past) continue;
            const d = deep.get(x);
            if (d !== undefined) l.push({ to: D[x]!.rev, cost: 2 * d + FOLD, does: `back ${x}`, into, past, deep: d });
            if (len(into) > TURN + TRUCK / 2) l.push({ to: D[x]!.rev, cost: 2 * TURN + FOLD, does: '', into, past, deep: TURN });
        }
        known.set(k, l);
        return l;
    };
    // a street it can't come home from again it doesn't drive into (nowhere to turn at the end of it)
    const first = out(from)[0]!, home = D[first]!.rev, before = new Map<number, number[]>(), safe = new Set([home]);
    for (const k of D.keys()) if (usable(k)) for (const x of steps(k)) before.set(x.to, [...(before.get(x.to) ?? []), k]);
    for (const k of safe) for (const j of before.get(k) ?? []) safe.add(j);
    trap = new Set([...D.keys()].filter((k) => !safe.has(k)));
    // what is to be done: streets to drive along, and blind ones to back into, so deep
    for (const k of D.keys()) {
        if (!usable(k) || deg(D[k]!.from) < 3) continue;
        const c = chain(k);
        if (!(blind(c) || trap.has(k)) || c.some((j) => D[j]!.rev < 0)) continue;
        let before = 0, last = 0;
        for (const j of c) { for (const h of onRoad.get(D[j]!.id) ?? []) last = Math.max(last, before + (h.k === j ? h.s : D[j]!.line.len - h.s)); before += D[j]!.line.len; todo.delete(D[j]!.id); }
        if (last > MOUTH) { deep.set(k, Math.min(before - TRUCK / 2 - 1.5, last + 2)); todo.add(`back ${k}`); }
    }

    /** The cheapest steps from the end of drive `k` to one that `ends`; `more`: how much dearer that one counts than it is. */
    const go = (k: number, ends: (s: Step) => boolean, more: (s: Step) => number = () => 0): Step[] | null => {
        const cost = new Map([[k, 0]]), by = new Map<number, { from: number; step: Step }>(), done = new Set<number>(), heap = new Heap(), fins: { from: number; step: Step }[] = [];
        heap.push(0, k);
        while (heap.size) {
            const v = heap.pop();
            if (v < 0) { const { from, step } = fins[-v - 1]!, way = [step]; for (let n = from; by.has(n) && n !== k; n = by.get(n)!.from) way.unshift(by.get(n)!.step); return way; }
            if (done.has(v)) continue;
            done.add(v);
            for (const step of steps(v)) {
                const c = cost.get(v)! + step.cost;
                if (ends(step)) { fins.push({ from: v, step }); heap.push(c + more(step), -fins.length); }
                if (step.to !== k && c < (cost.get(step.to) ?? Infinity)) { cost.set(step.to, c); by.set(step.to, { from: v, step }); heap.push(c, step.to); }
            }
        }
        return null;
    };

    known.clear();
    // the nearest street not done next, and home; again and again with some streets counted a little dearer, and the shortest of all those
    const all0 = [...todo];
    let way: Step[] = [], least = Infinity, short = Infinity;
    for (let turn = 0; turn < tries; turn++) {
        const left = new Set(all0), mine: Step[] = [], dear = (x: Step) => (turn ? ((hashString(`${turn} ${x.does}`) % 1000) / 1000) * DEARER : 0);
        let at = first, cost = 0;
        left.delete(D[first]!.id);
        for (; short || cost < least;) {
            const l = go(at, (x) => left.has(x.does), dear);
            if (!l) break;
            for (const x of l) { mine.push(x); left.delete(x.does); cost += x.cost; }
            at = l[l.length - 1]!.to;
        }
        const last = go(at, (x) => x.to === home);
        if (last) { mine.push(...last); for (const x of last) cost += x.cost; }
        // (one that got stuck somewhere with streets left is no way, unless they all do)
        if (left.size < short || (left.size === short && cost < least)) { short = left.size; least = cost; way = mine; }
    }

    // the steps as lines: nose first, tail first, nose first ...
    const pts: XZ[] = [], back: number[] = [], does: Way['does'] = [];
    let total = 0, at = 0;
    const add = (route: number[], start: number, stop: number, tail: boolean) => {
        const ref = reference(net, route, start, stop, []).pts; let line = thin(bend(ref, depth, []), 0.03); const whole = poly(line), began = total;
        // (its drives by where they meet: ten metres either side of there it turns)
        const joints = route.slice(1).map((k) => nearest(whole, D[k]!.line.pts[0]!).s);
        if (tail) does.push({ s: total, what: `back ${D[route[route.length - 2]!]!.id}` });
        else route.forEach((k, i) => { does.push({ s: began + (i ? joints[i - 1]! + 10 : 0), what: `road ${D[k]!.id}` }); if (i + 1 < route.length) does.push({ s: began + Math.max(0, joints[i]! - 10), what: `turn ${D[k]!.id}>${D[route[i + 1]!]!.id}` }); });
        if (tail) { line.reverse(); back.push(total); }
        if (back.length) line = asBefore(pts.slice(at), line);
        at = Math.max(0, pts.length - 1);
        for (const p of line) { const q = pts[pts.length - 1], d = q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0; if (q && d < 0.02) continue; pts.push(p); total += d; }
        if (tail) back.push(total);
    };
    let route = [first], start = 1;
    /** The drives of a street up to `m` metres of it, and what is left of the last one's length there. */
    const upTo = (c: readonly number[], m: number) => { const r: number[] = []; for (const k of c) { r.push(k); if (D[k]!.line.len >= m) return { r, at: m }; m -= D[k]!.line.len; } return { r, at: D[r[r.length - 1]!]!.line.len }; };
    for (const x of way) {
        if ('on' in x) { route.push(x.on); continue; }
        const f = upTo(x.past, PAST), b = upTo(x.into, x.deep), outward = b.r.map((k) => D[k]!.rev).reverse(), begin = D[outward[0]!]!.line.len - b.at;
        add([...route, ...f.r], start, f.at, false);
        add([...outward, ...f.r], begin, f.at, true);
        does[does.length - 1]!.what = `back ${D[x.into[0]!]!.id}`;
        route = outward; start = begin;
    }
    add(route, start, D[route[route.length - 1]!]!.line.len - 1, false);

    // the homes, each as it is passed first nose first
    const all = poly(pts), ahead: [number, number][] = [];
    for (let i = 0, a = 0; i <= back.length; i += 2) { ahead.push([a, back[i] ?? all.len]); a = back[i + 1] ?? all.len; }
    const found: Way['homes'] = [], missed: string[] = [];
    for (const h of homes) {
        const by = ahead.map(([a, b]) => nearest(all, h.road, a, b)), near = Math.min(...by.map((n) => n.d));
        if (near > REACH) { missed.push(h.id); continue; }
        found.push({ id: h.id, s: by.find((n) => n.d < near + 1.5)!.s });
    }
    return { pts, back, homes: found.sort((a, b) => a.s - b.s), missed, does: does.sort((a, b) => a.s - b.s) };
}

const heading = (p: readonly XZ[], end = false): XZ => { const [a, b] = end ? [p[p.length - 2]!, p[p.length - 1]!] : [p[0]!, p[1]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const dot = (a: XZ, b: XZ) => a[0] * b[0] + a[1] * b[1];

/** When it comes in to Älmhult and to the other towns (s; a village is done in half an hour, so not before most are up), how fast it drives between its stops and backs (m/s). */
export const BEGINS = 7 * 3600, LATER = 11 * 3600, PACE = 8.5, BACKS = 1.4;
/** Homes no farther apart along the way than this are emptied from one place (m), at most so many; its tail is so far behind its middle (m). */
const TOGETHER = 6, MOST = 4, TAIL = TRUCK / 2 + 1;

/** The way as a timetable of one trip: its stops are where it empties and where it turns. */
export function fileOf(way: Way, begins: number): RefuseWay {
    const line = poly(way.pts), stops: { s: number; stand: number; homes: string[] }[] = [];
    for (const s of way.back) stops.push({ s, stand: 9, homes: [] });
    /** the end of the stretch it drives nose first that `s` is on */
    const endOf = (s: number) => way.back.find((b, i) => i % 2 === 0 && b >= s) ?? line.len;
    for (let i = 0; i < way.homes.length;) {
        const h = way.homes[i]!.s, end = endOf(h);
        let n = 1;
        while (n < MOST && i + n < way.homes.length && way.homes[i + n]!.s - h < TOGETHER && way.homes[i + n]!.s <= end) n++;
        // its tail by the last of them
        stops.push({ s: Math.min(end, way.homes[i + n - 1]!.s + TAIL), stand: n * REFUSE_EACH, homes: way.homes.slice(i, i + n).map((q) => q.id) });
        i += n;
    }
    stops.sort((a, b) => a.s - b.s);
    // (two in one place are one)
    const at = stops.reduce<typeof stops>((l, x) => { const p = l[l.length - 1]; if (p && x.s - p.s < 3) { p.stand += x.stand; p.homes = [...p.homes, ...x.homes]; if (way.back.includes(x.s)) p.s = x.s; } else l.push({ ...x }); return l; }, []);
    const homes = at.flatMap((x) => x.homes), by = at.flatMap((x, i) => x.homes.map(() => i));
    const round = (v: number) => Math.round(v * 10) / 10, out: number[] = [];
    let t = begins, s = 0, backs = 0;
    for (const x of at) {
        while (backs < way.back.length && way.back[backs]! <= s + 0.01) backs++;
        t += (x.s - s) / (backs % 2 ? BACKS : PACE) + 4;
        out.push(round(t), round(t + x.stand), round(x.s + FRONT));
        t += x.stand; s = x.s;
    }
    t += (line.len - FRONT * 2 - s) / PACE + 5;
    out.push(round(t), round(t), round(line.len));
    let px = 0, pz = 0;
    const pts = way.pts.flatMap(([x, z]) => { const cx = Math.round(x * 100), cz = Math.round(z * 100), d = [cx - px, cz - pz]; px = cx; pz = cz; return d; });
    // (the folds are points of the way: which)
    const back = way.back.map((b) => { let k = 0; line.cum.forEach((s, i) => { if (Math.abs(s - b) < Math.abs(line.cum[k]! - b)) k = i; }); return k; });
    return { pts, back, stops: out, from: begins, at: round(FRONT), homes, by };
}
