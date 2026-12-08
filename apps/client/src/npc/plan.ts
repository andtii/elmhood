// Who the villagers are and where they are at any moment. Like the deer and the trains they are
// not network entities: every client derives the same people from the tile data and the same
// positions from the shared server clock, so all players see the same villager on the same bench.
//
// The day is cut into slots. In each slot a villager walks (along the network in graph.ts) from
// where the last slot ended to a new place, then stays there: sits on a bench, waits on the
// platform, looks in a shop window, plays. Which places depends on who they are and on the
// Swedish clock: commuters and children in the morning, shoppers and dog walkers in the day,
// commuters home and children playing in the afternoon, few people in the evening and someone
// waiting for the last train. Off duty they walk home and are gone.
import { randomLook, type CharacterLook } from '../kuller/look.ts';
import { hashStr, rng } from '../world/nature/rand.ts';
import { route, yawTo, type Graph, type Poi, type PoiKind, type XZ } from './graph.ts';

export const SLOT = 150;          // seconds per slot
const WALK = 1.25, CHILD_WALK = 1.45;  // m/s
const MAX_WALK_SHARE = 0.8;       // of a slot; longer walks go faster

export type Role = 'commuter' | 'child' | 'shopper' | 'dogwalker' | 'nightowl';
export type Villager = {
    id: string; name: string; role: Role; child: boolean; dog: boolean;
    look: CharacterLook; seed: number; shift: number; home: number; // index into graph.pois
};
export type Doing = 'walk' | 'sit' | 'wait' | 'shop' | 'play' | 'stand' | 'gone';
export type VillagerPose = {
    x: number; z: number; yaw: number; speed: number; doing: Doing; visible: boolean;
    /** the dog, a step behind */
    dx: number; dz: number; dyaw: number;
};

const NAMES = ['Greta', 'Sven', 'Elsa', 'Nils', 'Karin', 'Olle', 'Maj', 'Bertil', 'Linnea', 'Gösta', 'Ingrid', 'Arvid'];
const ROLES: Role[] = ['commuter', 'commuter', 'child', 'shopper', 'dogwalker', 'commuter', 'shopper', 'child', 'commuter', 'dogwalker', 'shopper', 'nightowl'];

export function makeVillagers(tileId: string, g: Graph): Villager[] {
    const homes = g.pois.map((p, i) => [p, i] as const).filter(([p]) => p.kind === 'home').map(([, i]) => i);
    if (!homes.length) return [];
    return ROLES.map((role, i) => {
        const seed = hashStr(`villager:${tileId}:${i}`);
        const r = rng(seed);
        const child = role === 'child';
        const look = randomLook(r);
        if (child) look.accessories = look.accessories.filter((a) => a !== 'beard' && a !== 'bag');
        return {
            id: `${tileId}/${i}`, name: NAMES[i % NAMES.length], role, child, dog: role === 'dogwalker',
            look, seed, shift: Math.floor(r() * SLOT), home: homes[Math.floor(r() * homes.length)],
        };
    });
}

/** Hours since midnight, Swedish time, at `ms` (epoch). */
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function stockholmHour(ms: number) {
    const [h, m] = fmt.format(ms).split(':').map(Number);
    return h + m / 60;
}

type Want = { kinds: PoiKind[] } | null; // null: at home (not shown)

/** Where a villager wants to be at this hour; `r` decides between equal choices. */
export function wantAt(role: Role, h: number, r: () => number): Want {
    const any = (...k: PoiKind[]) => ({ kinds: k });
    switch (role) {
        case 'commuter':
            if (h >= 6.3 && h < 8.8) return r() < 0.7 ? any('platform') : any('stroll');
            if (h >= 11.5 && h < 13) return r() < 0.5 ? any('shop') : null;
            if (h >= 15.5 && h < 18.3) return r() < 0.5 ? any('platform') : any('shop', 'stroll');
            return null;
        case 'child':
            if (h >= 7.3 && h < 8.3) return any('stroll'); // on the way to school
            if (h >= 14 && h < 18.5) return r() < 0.7 ? any('play') : any('stroll', 'bench');
            return null;
        case 'shopper':
            if (h >= 9 && h < 18.5) return r() < 0.55 ? any('shop') : any('bench', 'stroll');
            if (h >= 18.5 && h < 20.5) return r() < 0.3 ? any('bench') : null;
            return null;
        case 'dogwalker':
            if ((h >= 6.5 && h < 9) || (h >= 11 && h < 13.5) || (h >= 16 && h < 21.5)) return r() < 0.75 ? any('stroll', 'home') : any('bench');
            return null;
        case 'nightowl':
            if (h >= 21 && h < 23.7) return any('platform'); // waiting for the last train
            if (h >= 10 && h < 16) return r() < 0.6 ? any('bench') : any('shop');
            return null;
    }
}

const DOING: Record<PoiKind, Doing> = { bench: 'sit', platform: 'wait', shop: 'shop', play: 'play', home: 'stand', stroll: 'stand' };

/** Where villager v is headed in slot s (index into g.pois), or -1 for home and out of sight. */
const targets = new Map<string, number>();
export function targetOf(g: Graph, v: Villager, s: number): number {
    const k = `${v.id}:${s}`;
    let t = targets.get(k);
    if (t === undefined) {
        t = pickTarget(g, v, s);
        if (targets.size > 2000) targets.clear();
        targets.set(k, t);
    }
    return t;
}
function pickTarget(g: Graph, v: Villager, s: number): number {
    const r = rng(hashStr(`${v.seed}:${s}`));
    const want = wantAt(v.role, stockholmHour((s * SLOT - v.shift) * 1000), r);
    if (!want) return -1;
    const pool: number[] = [];
    g.pois.forEach((p, i) => { if (want.kinds.includes(p.kind)) pool.push(i); });
    if (!pool.length) return v.home;
    // stay near home: prefer the closer half of the choices
    const hp = g.pois[v.home].p;
    pool.sort((a, b) => dist2(g.pois[a].p, hp) - dist2(g.pois[b].p, hp) || a - b);
    const near = pool.slice(0, Math.max(3, Math.ceil(pool.length * 0.6)));
    return near[Math.floor(r() * near.length)];
}
const dist2 = (a: XZ, b: XZ) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

type Leg = { pts: XZ[]; cum: number[]; len: number; from: Poi; to: Poi; show: boolean; hideAtEnd: boolean; speed: number; leave: number };
const legs = new Map<string, Leg>();

/** The walk of slot s: from the end of slot s-1 to the target of slot s, as an offset polyline. */
export function legOf(g: Graph, v: Villager, s: number): Leg {
    const k = `${v.id}:${s}`;
    let leg = legs.get(k);
    if (leg) return leg;
    const a = targetOf(g, v, s - 1), b = targetOf(g, v, s);
    const from = g.pois[a < 0 ? v.home : a], to = g.pois[b < 0 ? v.home : b];
    const path = route(g, from.node, to.node);
    const pts: XZ[] = [from.p];
    for (let i = 1; i < path.length; i++) {
        const p = g.pts[path[i - 1]], q = g.pts[path[i]];
        const e = g.edges[path[i - 1]].find((x) => x.to === path[i]);
        const off = e?.off ?? 0, dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
        const rx = (-dz / l) * off, rz = (dx / l) * off; // keep to the right
        pts.push([p[0] + rx, p[1] + rz], [q[0] + rx, q[1] + rz]);
    }
    pts.push(to.p);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1];
    const r = rng(hashStr(`${v.seed}:leave:${s}`));
    const leave = r() * 12;
    const speed = Math.max(v.child ? CHILD_WALK : WALK, len / (SLOT * MAX_WALK_SHARE - leave));
    leg = { pts, cum, len, from, to, show: a >= 0 || b >= 0, hideAtEnd: b < 0, speed, leave };
    if (legs.size > 400) legs.clear();
    legs.set(k, leg);
    return leg;
}

function along(leg: Leg, d: number, out: { x: number; z: number; yaw: number }) {
    const { pts, cum } = leg;
    d = Math.max(0, Math.min(leg.len, d));
    let i = 1;
    while (i < pts.length - 1 && cum[i] < d) i++;
    const seg = cum[i] - cum[i - 1], u = seg > 0 ? (d - cum[i - 1]) / seg : 1;
    out.x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u;
    out.z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u;
    if (seg > 0.01) out.yaw = yawTo(pts[i - 1], pts[i]);
    return out;
}

const tmp = { x: 0, z: 0, yaw: 0 };

/** Pose of villager v at server time `ms`. */
export function villagerPose(g: Graph, v: Villager, ms: number, out: VillagerPose): VillagerPose {
    const t = ms / 1000 + v.shift;
    const s = Math.floor(t / SLOT), u = t - s * SLOT;
    const leg = legOf(g, v, s);
    const d = (u - leg.leave) * leg.speed;
    out.visible = leg.show;
    if (d <= 0 || leg.len < 0.05) { // not off yet: still where the last slot ended
        const p = d <= 0 ? leg.from : leg.to;
        out.x = p.p[0]; out.z = p.p[1]; out.yaw = p.yaw; out.speed = 0;
        const target = targetOf(g, v, d <= 0 ? s - 1 : s);
        out.doing = target < 0 ? 'gone' : DOING[p.kind];
        if (target < 0) out.visible = false;
    } else if (d < leg.len) {
        along(leg, d, out); out.speed = leg.speed; out.doing = 'walk';
    } else {
        const p = leg.to;
        out.x = p.p[0]; out.z = p.p[1]; out.yaw = p.kind === 'home' || p.kind === 'stroll' ? (along(leg, leg.len, tmp), tmp.yaw) : p.yaw;
        out.speed = 0; out.doing = leg.hideAtEnd ? 'gone' : DOING[p.kind];
        if (leg.hideAtEnd) out.visible = false;
    }
    // the dog trots a metre behind, a little to the left
    if (v.dog) {
        along(leg, Math.max(0, Math.min(leg.len, d) - 1.1), tmp);
        const l = 0.45;
        out.dx = tmp.x - Math.cos(tmp.yaw) * l; out.dz = tmp.z + Math.sin(tmp.yaw) * l; out.dyaw = tmp.yaw;
        if (out.doing !== 'walk') { out.dx = out.x - Math.cos(out.yaw) * 0.8; out.dz = out.z + Math.sin(out.yaw) * 0.8; out.dyaw = out.yaw + 1.2; }
    }
    return out;
}
