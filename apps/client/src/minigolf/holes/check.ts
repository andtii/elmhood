// What every hole made anew is held to (for holes.test.ts; docs/design/minigolf.md says why). Each check gives a
// list of what is wrong, with where: empty is right.
import * as T from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { LANE_UP } from '../build.ts';
import type { Hole, P2, P3, Putt } from '../course.ts';
import { Labels } from '../labels.ts';
import { dress, type Dressed, type Look } from '../look.ts';
import { BALL_R, cupHeight, floorAt, heightOn, moverAt, ready, shoot, speedOf, there, V_MAX, V_MIN, WALL_W, type Floor, type Shot } from '../sim.ts';
import { remaining } from '../solve.ts';

const say = (x: number, y: number, z?: number) => `(${x.toFixed(2)}, ${y.toFixed(2)}${z === undefined ? '' : `, height ${z.toFixed(2)}`})`;
/** At most so many of a kind are told. */
const few = (list: string[], n = 6) => (list.length > n ? [...list.slice(0, n), `… and ${list.length - n} more`] : list);

/** A steady chance. */
export function chance(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ---- the hole as it is drawn

export type Stage = { dressed: Dressed; scene: T.Group; calls: number; triangles: number; hit(a: T.Vector3, b: T.Vector3, glass?: boolean): T.Intersection | null };
export function stage(h: Hole, look: Look): Stage {
    const m = new MeshBuilder(), dressed = dress(h, look, m, new Labels(), { n: h.n, x: 0, y: -LANE_UP, z: 0, yaw: 0 });
    const floors = new T.Mesh(m.geometry(), new T.MeshBasicMaterial({ side: T.DoubleSide })), scene = new T.Group();
    floors.name = 'floors';
    scene.add(floors, dressed.object);
    dressed.lie(0);
    dressed.update({ t: 0, x: h.tee[0], y: h.tee[1], z: 0, hidden: false }, -1, 0, 0.001);
    let calls = 0, triangles = 0;
    scene.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.Points) { calls++; const g = o.geometry as T.BufferGeometry; if (o instanceof T.Mesh) triangles += (g.index?.count ?? g.getAttribute('position').count) / 3; } });
    const ray = new T.Raycaster(), d = new T.Vector3();
    /** Not in the ball's way: what flies about, and what the look has said the ball goes through. */
    const open = (o: T.Object3D | null): boolean => !!o && (o.name === 'fx' || !!o.userData.through || !o.visible || open(o.parent));
    return {
        dressed, scene, calls, triangles,
        hit(a, b, glass = false) {
            d.copy(b).sub(a);
            const l = d.length();
            if (l < 1e-6) return null;
            ray.set(a, d.divideScalar(l)); ray.far = l;
            scene.updateMatrixWorld();
            return ray.intersectObject(scene, true).find((q) => !open(q.object) && (glass || q.object.name !== 'glass')) ?? null;
        },
    };
}
const three = (x: number, y: number, z: number) => new T.Vector3(x, z, -y);

// ---- solid

/** Would a ball lying at (x, y) of `f` be touching something that is solid there at clock `t`? */
function solid(h: Hole, f: Floor, x: number, y: number, t: number, more = 0): boolean {
    const R = ready(h), z = heightOn(f, x, y);
    const d = (ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(x - ax - dx * k, y - ay - dy * k); };
    for (const g of R.floors) for (const w of g.walls) {
        if (!there(g.deck.when, null, t) || (w[4] === 1 && (g === f || g.deck.legs))) continue;
        if (g !== f) { const k = heightOn(g, w[0]!, w[1]!); if (z > k + 0.1 || (g.deck.legs && z + 2 * BALL_R < k - 0.03)) continue; }
        if (d(w[0]!, w[1]!, w[2]!, w[3]!) < BALL_R + WALL_W + more) return true;
    }
    for (const p of R.pegs) if (there(p.when, null, t) && z < p.hi && z + 2 * BALL_R > p.lo && Math.hypot(x - p.x, y - p.y) < p.r + BALL_R + more) return true;
    for (const { m, floor } of R.things) {
        if (floor !== f || !there(m.when, null, t)) continue;
        // (anywhere it may come: what moves has been looked at by itself)
        for (let i = 0; i < 24; i++) for (let a = 0; a < (m.arms ?? 1); a++) { const c = moverAt({ ...m, phase: (a * m.period) / (2 * (m.arms ?? 1)) }, (i / 24) * m.period); if (c && d(c[0]!, c[1]!, c[2]!, c[3]!) < m.r + BALL_R + more + 0.06) return true; }
    }
    return false;
}

/** Drawn in the ball's way, but nothing it bounces off. */
export function ghosts(h: Hole, s: Stage): string[] {
    const R = ready(h), out: string[] = [], STEP = 0.09;
    const mouths: P2[] = [h.cup, ...(h.rides ?? []).flatMap((r) => [[r.mouth[0], r.mouth[1]] as P2, ...r.ways.map((w): P2 => [w[w.length - 1]![0], w[w.length - 1]![1]])])];
    const free = (f: Floor, x: number, y: number) => R.floors.includes(f) && floorAt(h, x, y, f.i) === f && !solid(h, f, x, y, 0, 0.01) && !mouths.some((q) => Math.hypot(q[0] - x, q[1] - y) < 0.2);
    for (const f of R.floors) {
        if (f.deck.when) continue;
        for (let x = f.box[0]; x <= f.box[2]; x += STEP) for (let y = f.box[1]; y <= f.box[3]; y += STEP) {
            if (!free(f, x, y)) continue;
            for (const [dx, dy] of [[STEP, 0], [0, STEP]] as const) {
                if (!free(f, x + dx, y + dy)) continue;
                const hit = s.hit(three(x, y, heightOn(f, x, y) + BALL_R), three(x + dx, y + dy, heightOn(f, x + dx, y + dy) + BALL_R), true);
                if (hit) out.push(`${f.id} ${say(x, y)}: the ball rolls through "${hit.object.name || hit.object.parent?.name || 'something'}"`);
            }
        }
    }
    return few(out);
}

/** Bounced off, but nothing drawn there. */
export function invisible(h: Hole, s: Stage): string[] {
    const R = ready(h), out: string[] = [];
    const seen = (x: number, y: number, dx: number, dy: number, far: number, z: number) => !!s.hit(three(x, y, z), three(x + dx * far, y + dy * far, z), true);
    for (const f of R.floors) for (const w of f.deck.when ? [] : f.walls) {
        if (w[4] === 1) continue;
        const l = Math.hypot(w[2]! - w[0]!, w[3]! - w[1]!), nx = -(w[3]! - w[1]!) / l, ny = (w[2]! - w[0]!) / l;
        for (let k = 0.08; k < l; k += 0.2) for (const e of [1, -1]) {
            const x = w[0]! + ((w[2]! - w[0]!) * k) / l, y = w[1]! + ((w[3]! - w[1]!) * k) / l, sx = x + nx * e * 0.14, sy = y + ny * e * 0.14;
            if (floorAt(h, sx, sy, f.i) !== f || solid(h, f, sx, sy, 0)) continue;
            if (!seen(sx, sy, -nx * e, -ny * e, 0.14, heightOn(f, sx, sy) + BALL_R)) out.push(`${f.id}: no wall to be seen at ${say(x, y)}`);
        }
    }
    R.pegs.forEach((p, i) => {
        if (p.when || p.lo < -1) return;   // (a floor's legs start at the ground)
        for (let a = 0; a < 6; a++) { const c = Math.cos(a), q = Math.sin(a), d = p.r + 0.12; if (!seen(p.x + c * d, p.y + q * d, -c, -q, 0.17, p.lo + BALL_R)) { out.push(`post ${i} at ${say(p.x, p.y)} isn't drawn, or smaller than it is`); break; } }
    });
    R.things.forEach(({ m, floor }, i) => {
        if (m.when) return;
        // in the middle of its time there, seen from beside it
        const t = -(m.phase ?? 0) + (m.on ?? m.period) * 0.5 + m.period * 3, c = moverAt(m, t);
        s.dressed.update({ t: 0, x: 0, y: 0, z: 0, hidden: false }, -1, t, 0.001);
        if (!c) return;
        const x = (c[0]! + c[2]!) / 2, y = (c[1]! + c[3]!) / 2, a = Math.atan2(c[3]! - c[1]!, c[2]! - c[0]!), nx = -Math.sin(a), ny = Math.cos(a), d = m.r + 0.12, z = heightOn(floor, x, y) + BALL_R;
        if (![1, -1].every((e) => seen(x + nx * d * e, y + ny * d * e, -nx * e, -ny * e, 0.17, z))) out.push(`what moves, number ${i} (${m.look}), isn't drawn where it is solid, at ${say(x, y)}`);
    });
    s.dressed.update({ t: 0, x: 0, y: 0, z: 0, hidden: false }, -1, 0, 0.001);
    return few(out);
}

/** The ball goes through something on its way along `putts`. */
export function through(h: Hole, s: Stage, putts: Putt[]): string[] {
    const out: string[] = [], a = new T.Vector3(), b = new T.Vector3();
    for (const { shot, state } of replay(h, putts).shots) {
        let i = 0;
        s.dressed.lie(state);
        shot.path.forEach((p, k) => {
            while (i < shot.events.length && shot.events[i]!.t <= p.t) { const e = shot.events[i++]!; s.dressed.event(e, shot.t0 + e.t); }
            s.dressed.update(p, p.t, shot.t0 + p.t, 1 / 60);
            b.copy(three(p.x, p.y, p.z + BALL_R));
            if (k && k % 2 === 0) { const q = s.hit(a, b, true); if (q && Math.hypot(p.x - h.cup[0], p.y - h.cup[1]) > 0.12) out.push(`${p.t.toFixed(2)} s, ${say(p.x, p.y, p.z)}: through "${q.object.name || q.object.parent?.name || 'something'}"`); }
            if (k % 2 === 0) a.copy(b);
        });
    }
    return few(out);
}

// ---- seen before one putts

/** The ways in, the ways out and the cup that neither the tee nor the flight over the hole shows. */
export function unseen(h: Hole, s: Stage, tee: { eye: readonly [number, number, number]; at: readonly [number, number, number] }): string[] {
    const V = (p: P3) => three(p[0], p[1], p[2]), eyes = [{ eye: new T.Vector3(...tee.eye), at: new T.Vector3(...tee.at) }];
    (h.opening ?? []).forEach((v, i, all) => { const n = all[i + 1]; for (const k of n ? [0, 0.5] : [0]) eyes.push({ eye: V(v.eye).lerp(V(n?.eye ?? v.eye), k), at: V(v.at).lerp(V(n?.at ?? v.at), k) }); });
    const what: [string, P3][] = [['the cup', [h.cup[0], h.cup[1], cupHeight(h) + 0.12]]];
    for (const r of h.rides ?? []) {
        const f = ready(h).rides.find((q) => q.r === r)!.floor;
        what.push([`the way into ${r.id}`, [r.mouth[0], r.mouth[1], heightOn(f, r.mouth[0], r.mouth[1]) + 0.06]]);
        r.ways.forEach((w, i) => { const e = w[w.length - 1]!; what.push([`the way out of ${r.id}${r.ways.length > 1 ? ` (${i + 1})` : ''}`, [e[0], e[1], e[2] + 0.06]]); });
    }
    for (const p of h.pads ?? []) what.push([`the pad ${p.id}`, [p.c[0], p.c[1], heightOn(p.deck ? ready(h).byId.get(p.deck)! : ready(h).floors[0]!, p.c[0], p.c[1]) + 0.03]]);
    // half the picture's height is 21 degrees up from its middle; a phone's is narrower, so no more to the sides
    return what.filter(([, p]) => !eyes.some(({ eye, at }) => { const q = V(p); return at.clone().sub(eye).angleTo(q.clone().sub(eye)) < 0.36 && !s.hit(eye, q.clone().lerp(eye, 0.03)); })).map(([n, p]) => `${n} at ${say(...p)}`);
}

// ---- how it plays

export function replay(h: Hole, putts: readonly Putt[]): { shots: { shot: Shot; state: number }[]; holed: boolean; lost: number } {
    let [x, y] = h.tee, s = 0, lost = 0;
    const shots: { shot: Shot; state: number }[] = [];
    for (const p of putts) {
        const shot = shoot(h, x, y, p.aim, p.v, p.t, s);
        shots.push({ shot, state: s });
        if (shot.holed) return { shots, holed: true, lost };
        if (shot.water) lost++; else { x = shot.x; y = shot.y; s = shot.s; }
    }
    return { shots, holed: false, lost };
}
export const setsOff = (shot: Shot, id: string) => shot.events.some((e) => e.k === 'on' && e.id === id);

/** A putt nearly as meant: half a degree, two hundredths, a sixth of a second. */
export function nearly(p: Putt): Putt[] {
    const A = Math.PI / 360;
    return [[A, 0, 0], [-A, 0, 0], [0, 0.02, 0], [0, -0.02, 0], [A, 0.02, 0], [-A, -0.02, 0], [0, 0, 0.17], [0, 0, -0.17]].map(([a, v, t]) => ({ aim: p.aim + a!, v: Math.min(V_MAX, p.v * (1 + v!)), t: p.t + t! }));
}

/** The share of plain putts, straight ahead or at the flag, any strength, any moment, that go in. */
export function straight(h: Hole): number {
    const aims = [...new Set([0, Math.atan2(h.cup[0] - h.tee[0], h.cup[1] - h.tee[1])])];
    let n = 0, all = 0;
    for (const aim of aims) for (let i = 1; i <= 40; i++) for (let t = 0; t < 14; t++) { all++; if (shoot(h, h.tee[0], h.tee[1], aim, V_MIN + ((V_MAX - V_MIN) * i) / 40, t * 1.37).holed) n++; }
    return n / all;
}

/** Putts at random from the tee, and on from where they end: what goes wrong with any of them. */
export function anyhow(h: Hole, n: number): { wrong: string[]; lost: number; longest: number; ride: number } {
    const next = chance(7), wrong: string[] = [];
    let lost = 0, longest = 0, ride = 0, x = 0, y = 0, s = 0;
    for (let i = 0; i < n; i++) {
        if (i % 4 === 0) { [x, y] = h.tee; s = 0; }
        const aim = next() * 2 * Math.PI, v = speedOf(next()), t = next() * 40, r = shoot(h, x, y, aim, v, t, s), from = `from ${say(x, y)} state ${s}, aim ${aim.toFixed(3)}, ${v.toFixed(2)} m/s, clock ${t.toFixed(2)}`;
        longest = Math.max(longest, r.time);
        r.events.forEach((e, k) => { if (e.k === 'ride') ride = Math.max(ride, (r.events.slice(k).find((q) => q.k === 'off' || q.k === 'back')?.t ?? 99) - e.t); });
        if (r.time >= 29.9) wrong.push(`rolls for ever: ${from}`);
        if (r.water) { lost++; continue; }
        if (r.holed) { i += 3 - (i % 4); continue; }
        const f = floorAt(h, r.x, r.y, r.s);
        if (!f || f.i !== r.s % 64) wrong.push(`ends on no floor at ${say(r.x, r.y)}: ${from}`);
        ({ x, y, s } = r);
    }
    return { wrong: few(wrong), lost: lost / n, longest, ride };
}

/** Where two floors meet the edge has to be open in both. */
export function edges(h: Hole): string[] {
    const out: string[] = [], same = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
    for (const a of h.decks ?? []) for (const i of a.open ?? []) {
        const p = a.ring[i]!, q = a.ring[(i + 1) % a.ring.length]!;
        for (const b of h.decks!) if (b !== a) b.ring.forEach((r, j) => { const e = b.ring[(j + 1) % b.ring.length]!; if (((same(p, r) && same(q, e)) || (same(p, e) && same(q, r))) && !b.open?.includes(j)) out.push(`${a.id}'s edge ${i} is open, but ${b.id}'s (${j}) there is a wall`); });
        if (!p || !q) out.push(`${a.id} has no edge ${i}`);
    }
    return out;
}

/** How far a ball at the end of `r` has left to the cup, by the line of play. */
export const left = (h: Hole, r: Shot) => (r.holed ? 0 : remaining(h, r.x, r.y, r.s));
