// What a hole looks like, and what happens on it: holes/hNN.look.ts fills in a Look, and `dress` makes it. The kit
// has everything two holes could share, so a look only says what is where: still things and glowing ones, things that
// follow the clock (posed as the ball meets them), rides drawn from the very way the ball takes, bulbs, sparks, light,
// sound, signs, and where the camera goes when the ball sets something off. All in the hole's own frame: `k.at(x, y, h)`.
import * as T from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { LITE } from '../device.ts';
import { Model } from '../world/model.ts';
import { joined, painted } from '../world/painted.ts';
import { buildHole, HoleFrame, loneFloor } from './build.ts';
import type { Hole, HolePlace, Mover, P2, P3, Ride } from './course.ts';
import { Bulbs, Specks, type BulbStyle, type Burst, type Row } from './fx.ts';
import { board, type Labels } from './labels.ts';
import { comesAndGoes, deckThere, BALL_R, carriedFar, CUP_R, heightOn, MOVER_H, moverAt, ready, smooth, stretch, switchesOf, there, turnOf, wayAt, type Sample, type ShotEvent, type Way } from './sim.ts';
import { sounds, voice } from './sound.ts';
import { is, type Slow } from './tempo.ts';
import type { Theme } from './themes.ts';

type V = [number, number, number];
/** Now: the hole's clock (s of the day), the frame's length, the ball, how long it has rolled (-1: it lies still). */
export type Now = {
    t: number; dt: number; ball: Sample; since: number;
    /** how long ago switch `id` was set off (s), -1 when it isn't */
    on(id: string): number;
    /** 0..1: eases up when switch `id` is set off (`up` s), and down when it no longer is */
    ease(id: string, up?: number, down?: number): number;
    /** less motion asked for: nothing blinks or shakes */
    calm: boolean;
};
/** The camera's place in a big moment: from event `on` for `for` s of the ball's time, from `eye` at the ball (or at `at`).
 *  `round`: it goes along with the ball round that middle, and `eye` is how far from the ball: outwards, ahead (anticlockwise seen from above), up.
 *  Several with the same `on`, each with its `after`, follow one another.
 *  `follow`: it goes along with the ball, `eye` from it (right, ahead, up in the hole's frame). `tilt`: the picture leans so many degrees to the
 *  right (below 0: to the left), 12 at most. `snap`: there at once, and away again at once, for a place the ball goes that can't be seen from
 *  outside (under a floor): the camera doesn't travel through what is between. From a fixed `eye` only (no `round`, no `follow`). The only cuts that are
 *  shown with reduced motion and over the view from above too: the ball would be out of sight. */
export type Cut = { on: string; after?: number; for: number; eye: P3; at?: P3; tall?: { eye?: P3; at?: P3 }; round?: P2; follow?: boolean; tilt?: number; snap?: boolean };
/** What a ride is drawn as: half a pipe, half a pipe of glass with rims, a pipe of glass, two rails, a flat track with edges, that
 *  track with a floor of coloured glass between its edges (the ball is seen from below and behind too), or nothing (its look draws it). A ride that is carried first (`until`) is drawn from where it is let go: what carries it is the look's to draw. */
export type Track = 'gutter' | 'slide' | 'pipe' | 'rails' | 'track' | 'glassTrack' | 'none';

export type Look = {
    colours: { felt: string; wall: string; top: string; flag: string; sign: string; accent: string; post?: string; sky?: string };
    /** a deck by its id that has colours of its own; `sand`: of its `sand` zones, where they are something else that is slow (a crash mat, flour) */
    decks?: Record<string, { felt?: string; sand?: string; wall?: string; top?: string }>;
    /** its floors and walls are no felt but snow or the like: no fibres on them */
    smooth?: boolean;
    /** by the ride's id; a gutter in the accent's colour when left out. `from`, `to`: only that stretch of its way is drawn, in metres from its
     *  beginning, or below 0 from its end (rides that share a pipe as far as a fork, a pipe that ends short of the floor) */
    rides?: Record<string, { as: Track; colour?: string; colour2?: string; legs?: boolean; from?: number; to?: number }>;
    /** the camera so much higher and so much farther back (m) while the ball lies by the tee: one looks over a high tee at what is behind it */
    teeLift?: [up: number, back: number];
    slow?: Slow[];
    cuts?: Cut[];
    /** the hole stays so many seconds (4 at most, the course's last hole 6) once the ball is in the cup, before the next putt or the next hole: for a big moment that begins there */
    stay?: number;
    build(k: Kit): void;
};
/** So that a look file is checked as it is written. */
export const look = (l: Look) => l;

export type Kit = {
    hole: Hole;
    /** (x right, y ahead, h up from the ground) as three has it */
    at(x: number, y: number, h?: number): V;
    /** the floor's height at (x, y), on `deck` (else the first) */
    floor(x: number, y: number, deck?: string): number;
    /** still things, in the light; and things that shine by themselves */
    still: Model; glow: Model;
    /** still panes one sees the ball through, tinted by their colour ('#d6f1ff' is clear); all in one draw */
    glass: Model;
    /** something by itself, to be moved in `each`: made round its own middle, stood at `at` */
    part(make: (m: Model, glow: Model) => void, at?: V): T.Group;
    /** A part that can turn to glass (a roof over a ball that lies under it): call what comes back with how much of it shows, 1 all of it. */
    fade(part: T.Group): (shows: number) => void;
    /** thing `i` that moves (hole.movers) made round its own middle, its long way along x, standing on y = 0; posed by the clock.
     *  `pose`: more than that (a barrier that swings up instead of being gone): `there` 0..1 eases in and out */
    mover(i: number, make: (m: Model, glow: Model, mv: Mover) => void, pose?: (g: T.Group, there: number, n: Now) => void): T.Group;
    /** post `i` (hole.posts), made round its foot; the look's to move */
    post(i: number, make: (m: Model, glow: Model) => void): T.Group;
    /** a floor that comes or goes (`when`), the look's to show and move: its origin is the hole's */
    deck(id: string): T.Group;
    /** a model along a ride's own way: `s` 0..1 of it, where and which way (a wagon under the ball) */
    along(ride: string, s: number, way?: number): { at: V; way: V };
    /** a ride's own way every `gap` metres: the ball's middle there, across it and up from it (turned with a loop), to stripe a track or set lamps along it */
    frames(ride: string, gap: number, way?: number): { p: T.Vector3; a: T.Vector3; u: T.Vector3 }[];
    /** A railway through `line` (smoothed as a ride's way is), for what is no ride of the ball's (the train's way home) or wants another gauge:
     *  `gauge` between the rails (0.06), their top `top` over the line (0.0085; below 0: under it). Gives where one is `s` (0..1) of the way along, as `along`. */
    track(line: P3[], o?: { colour?: string; colour2?: string; gauge?: number; top?: number }): (s: number) => { at: V; way: V };
    /** How much of its way (0..1) what carries the ball has gone `since` seconds after it set off, as the ball does: for
     *  a train that also goes empty, `k.along(id, k.carried(id, into(clock, n.t)))` (`into`: sim.ts). */
    carried(ride: string, since: number, way?: number): number;
    /** the points along a line, `gap` m apart, `h` over the floor (for bulbs, posts, a fence) */
    row(line: P2[], gap: number, h?: number, deck?: string): V[];
    bulbs(at: V[], style?: BulbStyle): Row;
    /** A lamp's light on the felt round (x, y), `r` m wide and fading to nothing (round the cup: beside its hole). Keep it within the floor's
     *  edges. Its material's `opacity` is how strong it is. A draw call each. */
    pool(x: number, y: number, r: number, colour?: string, deck?: string): T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
    /** Several lamps' light of one colour in one draw call, plainer than a `pool`: [x, y, r] each, all as strong as its material's `opacity`. */
    pools(at: [x: number, y: number, r: number][], colour?: string, deck?: string): T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
    each(fn: (n: Now) => void): void;
    /** when the ball sets off switch `name`, or for every event of that kind ('land', 'cup', 'wall', …) */
    when(name: string, fn: (e: ShotEvent) => void): void;
    fx: {
        sparks(at: V, b?: Burst): void; puff(at: V, b?: Burst): void; drops(at: V, b?: Burst): void; crumbs(at: V, b?: Burst): void;
        /** a light that flares up and dies (one at a time) */
        flash(at: V, colour?: string, strength?: number, s?: number): void;
        /** a ring that widens over the floor, `r` m at last */
        ring(at: V, colour?: string, r?: number): void;
        /** the camera trembles, 1 a lot */
        shake(k?: number): void;
        /** Dusk to blue night over the hole and all round it, 0 (as it was) to 1: said every frame it is so (`each`), eased by the look. What
         *  shines by itself stays as bright. */
        night(k: number): void;
    };
    /** sounds.ts's, and `tone` and `hiss` for one's own */
    sound: typeof sounds & typeof voice;
    /** a painted board, its foot's middle at (x, y, h), facing the tee (or `turn` radians from that) */
    sign(x: number, y: number, h: number, w: number, high: number, text: string, more?: { small?: string[]; bg?: string; fg?: string; turn?: number }): void;
};

export type Dressed = {
    /** in the hole's frame, but the signs */
    object: T.Group;
    look: Look; theme: Theme;
    /** the switches as they are when a ball lies in state `s` */
    lie(s: number): void;
    event(e: ShotEvent, t: number): void;
    update(ball: Sample, since: number, t: number, dt: number): void;
    /** the camera's trembling, and its place now if a big moment has it */
    shake(): number;
    /** how much of night it is (0..1) */
    night(): number;
    /** The camera's place now; `along`: it goes with the ball, so it must keep up. `snap`: at once. */
    cut(tallScreen?: boolean): { tall: boolean; eye: V; at: V | null; along?: boolean; tilt?: number; snap?: boolean } | null;
    light: T.PointLight | null;
    dispose(): void;
};

const theme = (l: Look): Theme => {
    const c = l.colours, lane = (o: { felt?: string; sand?: string; wall?: string; top?: string }) => { const felt = new T.Color(o.felt ?? c.felt); return { felt, felt2: felt.clone().multiplyScalar(0.93), ...(o.sand && { sand: new T.Color(o.sand) }), wall: new T.Color(o.wall ?? c.wall), top: new T.Color(o.top ?? c.top) }; };
    return { ...lane({}), decks: Object.fromEntries(Object.entries(l.decks ?? {}).map(([id, o]) => [id, lane(o)])), post: new T.Color(c.post ?? c.accent), flag: new T.Color(c.flag), sign: c.sign, accent: c.accent };
};

/** The frames along a way: the ball's middle, across, up. Its up is turned with it, so a loop's inside stays its inside; `upright`: it never leans
 *  to a side (a slide round a tower, a train's track: turned with it they would roll over bit by bit). */
function framesOf(w: Way, step: number, upright = false) {
    const out: { p: T.Vector3; a: T.Vector3; u: T.Vector3 }[] = [], n = Math.max(2, Math.round(w.len / step)), up = new T.Vector3(0, 1, 0), d = new T.Vector3(), was = new T.Vector3();
    const P = (i: number) => { const k = Math.round((i / n) * (w.p.length - 1)), p = w.p[k]!; return new T.Vector3(p[0], p[2] + BALL_R, -p[1]); };
    for (let i = 0; i <= n; i++) {
        d.copy(P(Math.min(n, i + 1))).sub(P(Math.max(0, i - 1))).normalize();
        if (upright && Math.abs(d.y) < 0.95) up.set(0, 1, 0); else if (i) up.applyQuaternion(new T.Quaternion().setFromUnitVectors(was, d)); else if (Math.abs(d.y) > 0.95) up.set(d.x, 0, d.z).negate();
        up.addScaledVector(d, -up.dot(d)).normalize();
        was.copy(d);
        out.push({ p: P(i), a: new T.Vector3().crossVectors(d, up).normalize(), u: up.clone() });
    }
    return out;
}
/** A profile (across, up from the ball's middle) drawn along a way. `closed`: its last point joins its first. */
function swept(w: Way, profile: P2[], step = 0.05, closed = false, upright = false): T.BufferGeometry {
    const f = framesOf(w, step, upright), pos: number[] = [], idx: number[] = [], m = profile.length, q = new T.Vector3();
    for (const { p, a, u } of f) for (const [x, y] of profile) { q.copy(p).addScaledVector(a, x).addScaledVector(u, y); pos.push(q.x, q.y, q.z); }
    for (let i = 0; i + 1 < f.length; i++) for (let j = 0; j < (closed ? m : m - 1); j++) {
        const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m;
        idx.push(a, b, c, b, d, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
}
const circle = (r: number, n: number, x = 0, y = 0): P2[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
/** Both sides of a thin sheet. */
const sheet = (p: P2[], thick: number): P2[] => [...p, ...p.map(([x, y]): P2 => { const l = Math.hypot(x, y) || 1; return [x * (1 + thick / l), y * (1 + thick / l)]; }).reverse()];

/** Makes hole `h` as its look has it. The floors go into `floors` and the signs into `labels` (the hall draws many holes'
 *  as one); `quiet`: seen in the hall, not played (no specks, no sound, no light). */
export function dress(h: Hole, l: Look, floors: MeshBuilder, labels: Labels, place: HolePlace, quiet = false): Dressed {
    const R = ready(h), object = new T.Group(), th = theme(l), f = new HoleFrame(place), own = new HoleFrame({ n: h.n, x: 0, y: -0.1, z: 0, yaw: 0 });
    const faded: T.Material[] = [];
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04, side: T.DoubleSide }), shine = new T.MeshBasicMaterial({ vertexColors: true });
    const glass = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false, envMapIntensity: 2 });
    const still = new Model(), glow = new Model(), panes = new Model(), clearGlass = '#d6f1ff';
    const specks = quiet ? null : new Specks(), bulbs = new Bulbs(), light = quiet ? null : new T.PointLight('#ffffff', 0, 4, 1.6);
    const each: ((n: Now) => void)[] = [], whens: [string, (e: ShotEvent) => void][] = [];
    const on = new Map<string, number>(), eased = new Map<string, number>(), took = { movers: new Set<number>(), posts: new Set<number>(), decks: new Set<string>() };
    const at = (x: number, y: number, k = 0): V => [x, k, -y];
    const onWay = (w: Way, s: number) => {
        const on = { p: [0, 0, 0] as P3, d: [0, 0, 0] as P3 };
        wayAt(w, Math.min(1, Math.max(0, s)) * w.len, on);
        return { at: at(on.p[0], on.p[1], on.p[2]), way: [on.d[0], on.d[2], -on.d[1]] as V };
    };
    /** Two rails on sleepers along a way, as wide as a ball needs, or a train. */
    const rails = (w: Way, { colour, colour2, gauge = 0.06, top = 0.0085 }: { colour: string; colour2: string; gauge?: number; top?: number }, upright = false) => {
        const y = top - 0.0075 - BALL_R;
        for (const x of [-gauge / 2, gauge / 2]) still.parts.push(painted(swept(w, circle(0.0075, 6, x, y), 0.05, true, upright), colour));
        framesOf(w, 0.1, upright).forEach(({ p, a, u }) => { const b = new T.BoxGeometry(gauge + 0.04, 0.008, 0.022); b.applyMatrix4(new T.Matrix4().makeBasis(a, u, new T.Vector3().crossVectors(a, u)).setPosition(p.clone().addScaledVector(u, y - 0.013))); still.parts.push(painted(b, colour2)); });
    };
    const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let now = 0, trembling = 0, dusk = 0, flare = { s: 1, left: 0, k: 0 }, cutting: { c: Cut; at: number }[] = [];

    const solid = (m: Model, g: Model, to: T.Object3D, name = '') => {
        for (const [q, w] of [[m, mat], [g, shine]] as const) if (q.parts.length) { const mesh = new T.Mesh(joined(q.parts), w); mesh.castShadow = w === mat; mesh.receiveShadow = w === mat; mesh.name = name; to.add(mesh); }
    };
    const part: Kit['part'] = (make, p) => { const g = new T.Group(), m = new Model(), s = new Model(); make(m, s); solid(m, s, g); if (LITE) g.traverse((o) => { o.castShadow = false; }); if (p) g.position.set(...p); object.add(g); return g; };
    const rings = quiet ? [] : Array.from({ length: 3 }, () => { const r = new T.Mesh(new T.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); r.visible = false; r.name = 'fx'; object.add(r); return { r, left: 0, to: 1 }; });
    let ring = 0;
    const none = () => {};
    /** a lamp's light laid on the floor, fading to nothing at its edge */
    const poolAt = (x: number, y: number, r: number, colour: string, deck: string | undefined, round: number, steps: number) => {
        const inner = Math.hypot(x - h.cup[0], y - h.cup[1]) < 0.05 ? CUP_R + 0.013 : 0, geo = new T.RingGeometry(inner, r, round, steps), p = geo.getAttribute('position'), c = new T.Color(colour), tint: number[] = [];
        for (let i = 0; i < p.count; i++) {
            const px = p.getX(i), py = p.getY(i), k = T.MathUtils.smoothstep(1 - Math.hypot(px, py) / r, 0, 1);
            tint.push(c.r * k, c.g * k, c.b * k);
            p.setXYZ(i, x + px, kit.floor(x + px, y + py, deck) + 0.005, -y - py);
        }
        geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
        return geo;
    };
    const lamplight = (geos: T.BufferGeometry[]) => {
        const m = new T.Mesh(joined(geos), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.38, blending: T.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        m.name = 'fx'; object.add(m); faded.push(m.material);
        return m;
    };
    const kit: Kit = {
        hole: h, at, still, glow, glass: panes, part,
        floor: (x, y, d) => heightOn(d ? R.byId.get(d)! : R.floors[0]!, x, y),
        mover(i, make, pose) {
            const mv = h.movers![i]!, g = part((m, s) => make(m, s, mv)), fl = R.things[i]!.floor, end = [0, 0, 0, 0];
            took.movers.add(i);
            g.name = `mover ${i}`;
            each.push((n) => {
                const cap = there(mv.when, on, n.t) ? moverAt(mv, n.t, end) : null, on2 = mv.on ?? mv.period, ph = (((n.t + (mv.phase ?? 0)) % mv.period) + mv.period) % mv.period;
                const x = cap ? (cap[0]! + cap[2]!) / 2 : mv.p0[0], y = cap ? (cap[1]! + cap[3]!) / 2 : mv.p0[1];
                g.position.set(x, heightOn(fl, x, y), -y);
                g.rotation.y = cap ? (mv.k === 'spin' ? (mv.ang ?? 0) + (2 * Math.PI * ph) / mv.period : Math.atan2(cap[3]! - cap[1]!, cap[2]! - cap[0]!)) : mv.ang ?? 0;
                if (mv.len === 0 && !mv.orbit) g.rotation.y = mv.ang ?? 0;
                if (!pose) { g.visible = !!cap; return; }
                // half a second to come and to go, half of it on either side of the moment the ball meets it
                pose(g, mv.k === 'gate' ? (cap ? Math.min(1, 0.5 + Math.min(ph, on2 - ph) / 0.4) : Math.max(0, 0.5 - Math.min(ph - on2, mv.period - ph) / 0.4)) : cap ? 1 : 0, n);
            });
            return g;
        },
        fade(g) {
            // materials of its own, or all that shares them would fade with it
            const own = new Map<T.Material, T.Material>();
            g.traverse((o) => { if (o instanceof T.Mesh) { const m = o.material as T.Material; if (!own.has(m)) { const c = m.clone(); own.set(m, c); faded.push(c); } o.material = own.get(m)!; } });
            return (shows) => { for (const m of own.values()) { const clear = shows < 0.99; if (m.transparent !== clear) { m.transparent = clear; m.depthWrite = !clear; m.needsUpdate = true; } m.opacity = clear ? shows : 1; } g.userData.through = shows < 0.6; };
        },
        post(i, make) { took.posts.add(i); const p = R.pegs[i]!; const g = part(make, at(p.x, p.y, p.lo)); g.name = `post ${i}`; return g; },
        deck(id) {
            const g = new T.Group(), m = new MeshBuilder();
            took.decks.add(id);
            loneFloor(m, R.byId.get(id)!, own, th);
            const mesh = new T.Mesh(m.geometry(), mat);
            mesh.castShadow = mesh.receiveShadow = true;
            g.name = `deck ${id}`;
            g.add(mesh); object.add(g);
            return g;
        },
        along(id, s, way = 0) {
            return onWay(R.rides.find((r) => r.r.id === id)!.ways[way]!, s);
        },
        track(line, o = {}) { const w = smooth(line); rails(w, { colour: o.colour ?? l.colours.accent, colour2: o.colour2 ?? l.colours.top, gauge: o.gauge, top: o.top }, true); return (s) => onWay(w, s); },
        frames: (id, gap, way = 0) => framesOf(R.rides.find((q) => q.r.id === id)!.ways[way]!, gap),
        carried(id, since, way = 0) {
            const r = R.rides.find((q) => q.r.id === id)!;
            return Math.min(1, carriedFar(r.r.carry!, since) / r.ways[way]!.len);
        },
        row(line, gap, k = 0.03, d) {
            const out: V[] = [];
            let left = 0;
            for (let i = 0; i + 1 < line.length; i++) {
                const a = line[i]!, b = line[i + 1]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
                for (; left <= len; left += gap) { const x = a[0] + ((b[0] - a[0]) * left) / len, y = a[1] + ((b[1] - a[1]) * left) / len; out.push(at(x, y, kit.floor(x, y, d) + k)); }
                left -= len;
            }
            return out;
        },
        bulbs: (p, s) => bulbs.add(p, s),
        pool: (x, y, r, colour = '#ffd98a', deck) => lamplight([poolAt(x, y, r, colour, deck, 40, 10)]),
        pools: (list, colour = '#ffd98a', deck) => lamplight(list.map(([x, y, r]) => poolAt(x, y, r, colour, deck, 12, 4))),
        each: (fn) => { each.push(fn); },
        when: (name, fn) => { whens.push([name, fn]); },
        fx: quiet ? { sparks: none, puff: none, drops: none, crumbs: none, flash: none, ring: none, shake: none, night: none } : {
            sparks: (p, b) => specks!.sparks(p, b), puff: (p, b) => specks!.puff(p, b), drops: (p, b) => specks!.drops(p, b), crumbs: (p, b) => specks!.crumbs(p, b),
            flash(p, colour = '#ffe2a8', k = 1, s = 0.5) { light!.position.set(p[0], p[1] + 0.25, p[2]); light!.color.set(colour); flare = { s, left: s, k: k * (calm ? 1.5 : 6) }; },
            ring(p, colour = '#ffffff', r = 0.5) { const q = rings[ring = (ring + 1) % 3]!; q.r.position.set(p[0], p[1] + 0.02, p[2]); (q.r.material as T.MeshBasicMaterial).color.set(colour); q.left = 0.5; q.to = r; },
            shake(k = 0.5) { if (!calm) trembling = Math.max(trembling, k); },
            night(k) { dusk = k; },
        },
        sound: quiet ? new Proxy({}, { get: () => none }) as Kit['sound'] : { ...sounds, ...voice },
        sign(x, y, k, w, high, text, more = {}) {
            const c = Math.cos(more.turn ?? 0) * w / 2, s = Math.sin(more.turn ?? 0) * w / 2;
            labels.add(f.P(x - c, y - s, k), f.P(x + c, y + s, k), high, board(more.bg ?? l.colours.sign, more.fg ?? '#fff', text, more.small), w / high > 3 ? 2 : 1);
        },
    };
    l.build(kit);

    // what the look didn't make itself: the floors and their walls, the posts, what moves, the rides
    buildHole(floors, h, place, labels, th, (i) => took.posts.has(i) || !!R.pegs[i]!.when);
    for (const fl of R.floors) if (comesAndGoes(fl.deck) && !took.decks.has(fl.id)) { const g = kit.deck(fl.id); each.push((n) => { g.visible = deckThere(fl.deck, on, n.t); }); }
    R.pegs.forEach((p, i) => { if (p.when && !took.posts.has(i)) { const g = kit.post(i, (m) => m.add(new T.CylinderGeometry(p.r, p.r, p.hi - p.lo, 16), `#${th.post.getHexString()}`, [0, (p.hi - p.lo) / 2, 0])); each.push((n) => { g.visible = there(p.when, on, n.t); }); } });
    (h.movers ?? []).forEach((mv, i) => { if (!took.movers.has(i)) kit.mover(i, (m) => { const tall = mv.tall ?? MOVER_H; for (let a = 0; a < (mv.arms ?? 1); a++) m.block(l.colours.accent, [0, tall / 2, 0], [2 * (mv.len + mv.r), tall, 2 * mv.r], [0, (a * Math.PI) / (mv.arms ?? 1), 0]); }); });
    for (const fl of R.floors) for (const z of fl.zones) if (z.k === 'turn') {
        // a floor that turns: wedges of felt in a brass rim, going round as the ball feels it
        const [x, y, r] = z.c, g = part((m) => {
            for (let i = 0; i < 12; i++) m.add(new T.CircleGeometry(r, 4, (i * Math.PI) / 6, Math.PI / 6).rotateX(-Math.PI / 2), i % 2 ? l.colours.accent : `#${th.felt2.getHexString()}`, [0, 0, 0]);
            m.add(new T.RingGeometry(r - 0.02, r, 48).rotateX(-Math.PI / 2), '#e8c06a', [0, 0.001, 0]);
        }, at(x, y, heightOn(fl, x, y) + 0.003));
        g.name = 'turn';
        each.push((n) => { g.rotation.y = (2 * Math.PI * (n.t % Math.abs(z.period))) / z.period; });
    }
    for (const { r, ways } of R.rides) drawRide(r, ways);
    function drawRide(r: Ride, ways: Way[]) {
        const s = l.rides?.[r.id] ?? { as: 'gutter' as Track }, colour = s.colour ?? l.colours.accent, colour2 = s.colour2 ?? l.colours.top;
        if (s.as === 'none') return;
        const bowl = (n: number) => Array.from({ length: n }, (_, i): P2 => { const a = Math.PI + (i / (n - 1)) * Math.PI; return [0.062 * Math.cos(a), 0.062 * Math.sin(a) + 0.024]; }), half = (n: number) => sheet(bowl(n), 0.008);
        ways.map((w) => stretch(w, s.from ?? (r.carry && r.until ? r.until : 0), s.to)).forEach((w) => {
            const add = (g: T.BufferGeometry, c: string) => still.parts.push(painted(g, c));
            if (s.as === 'pipe') {
                panes.parts.push(painted(swept(w, circle(0.064, 12), 0.06, true), clearGlass));
                // brass collars, close enough to show the way it goes
                framesOf(w, 0.45).forEach(({ p, a, u }, i, all) => { const q = all[Math.min(all.length - 1, i + 1)]!.p.clone().sub(all[Math.max(0, i - 1)]!.p).normalize(); const g = new T.TorusGeometry(0.066, 0.0065, 6, 18); g.applyMatrix4(new T.Matrix4().makeBasis(a, u, q).setPosition(p)); add(g, i % 2 ? colour2 : colour); });
            } else if (s.as === 'gutter') add(swept(w, half(9), 0.05, true, true), colour);
            else if (s.as === 'slide') { panes.parts.push(painted(swept(w, bowl(7), 0.07, false, true), clearGlass)); for (const x of [-0.066, 0.066]) add(swept(w, circle(0.009, 4, x, 0.026), 0.07, true, true), colour); }
            else if (s.as === 'track') add(swept(w, [[-0.085, 0.01], [-0.072, 0.01], [-0.066, -BALL_R], [0.066, -BALL_R], [0.072, 0.01], [0.085, 0.01], [0.08, -BALL_R - 0.014], [-0.08, -BALL_R - 0.014]], 0.05, true), colour);
            else if (s.as === 'glassTrack') {
                panes.parts.push(painted(swept(w, [[-0.066, -BALL_R], [0.066, -BALL_R], [0.066, -BALL_R - 0.01], [-0.066, -BALL_R - 0.01]], 0.05, true), colour));
                for (const edge of [[-0.085, -0.07, -0.064], [0.07, 0.085, 0.085]]) add(swept(w, [[edge[0]!, 0], [edge[1]!, 0], [edge[2]!, -BALL_R - 0.012], [edge[0]! < 0 ? -0.085 : 0.064, -BALL_R - 0.012]], 0.05, true), colour);
            }
            else {
                rails(w, { colour, colour2 });
            }
            // legs under the parts that lie low enough and the right way up, not on the floors the ball rolls on
            if (s.legs === false) return;
            framesOf(w, 0.5).forEach(({ p, u }) => { const y = p.y - BALL_R - 0.03; if (u.y > 0.5 && y > 0.12 && !R.floors.some((q) => !comesAndGoes(q.deck) && p.x > q.box[0] && p.x < q.box[2] && -p.z > q.box[1] && -p.z < q.box[3])) still.stick(colour2, [p.x, -0.1, p.z], [p.x, y, p.z], 0.012); });
        });
    }
    solid(still, glow, object, 'still');
    if (panes.parts.length) { const g = new T.Mesh(joined(panes.parts), glass); g.name = 'glass'; g.renderOrder = 3; object.add(g); }
    if (specks) object.add(specks.object);
    if (light) object.add(light);
    object.add(bulbs.object);
    bulbs.object.name = 'fx'; if (specks) specks.object.name = 'fx';
    let last: Sample | null = null;
    const clear = (id: string) => { const a = on.get(id); return a === undefined ? -1 : Math.max(0, now - a); };

    return {
        object, look: l, theme: th, light,
        lie(s) { on.clear(); for (const [k, v] of switchesOf(h, s)) on.set(k, v); cutting = []; },
        event(e, t) {
            if (e.k === 'on' && e.id && !on.has(e.id)) on.set(e.id, t);
            now = t;
            for (const [name, fn] of whens) if (is(e, name)) fn(e);
            const cs = l.cuts?.filter((q) => is(e, q.on)) ?? [];
            if (cs.length) cutting = cs.map((c) => ({ c, at: t + (c.after ?? 0) }));
        },
        update(ball, since, t, dt) {
            now = t; last = ball;
            const wanted = new Map<string, number>();
            const n: Now = {
                t, dt, ball, since, calm, on: clear,
                ease(id, up = 0.35, down = 0.7) { const k = `${id} ${up} ${down}`, v = eased.get(k) ?? 0, q = clear(id) >= 0 ? Math.min(1, clear(id) > 3600 ? 1 : v + dt / up) : Math.max(0, v - dt / down); wanted.set(k, q); return q; },
            };
            for (const fn of each) fn(n);
            for (const [k, v] of wanted) eased.set(k, v);
            specks?.step(dt);
            bulbs.step(t, calm);
            if (light) { flare.left = Math.max(0, flare.left - dt); light.intensity = flare.k * (flare.left / flare.s) ** 2; }
            trembling *= Math.exp(-dt * 6);
            for (const q of rings) { q.left = Math.max(0, q.left - dt); q.r.visible = q.left > 0; q.r.scale.setScalar(0.04 + q.to * (1 - (q.left / 0.5) ** 2)); (q.r.material as T.MeshBasicMaterial).opacity = q.left / 0.5; }
            cutting = since < 0 ? [] : cutting.filter((q) => t <= q.at + q.c.for);
        },
        shake: () => trembling,
        night: () => dusk,
        cut(tallScreen) {
            const cut = cutting.findLast((q) => now >= q.at);
            if (!cut || (calm && !cut.c.snap)) return null;
            const { round, follow, tilt, snap } = cut.c;
            const frame = tallScreen ? cut.c.tall : undefined, tall = !!frame;
            const eye = frame?.eye ?? cut.c.eye, to = frame?.at ?? cut.c.at, a = to ? at(...to) : null;
            if (snap) return { tall, eye: at(...eye), at: a, tilt: calm ? 0 : tilt, snap };
            if (follow && last) return { tall, eye: at(last.x + eye[0], last.y + eye[1], last.z + eye[2]), at: a, along: true, tilt };
            if (!round || !last) return { tall, eye: at(...eye), at: a, tilt };
            const l = Math.hypot(last.x - round[0], last.y - round[1]) || 1, ox = (last.x - round[0]) / l, oy = (last.y - round[1]) / l;
            return { tall, eye: at(last.x + ox * eye[0] - oy * eye[1], last.y + oy * eye[0] + ox * eye[1], last.z + eye[2]), at: a, along: true, tilt };
        },
        dispose() {
            object.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); });
            for (const q of rings) (q.r.material as T.Material).dispose();
            [mat, shine, glass, ...faded].forEach((m) => m.dispose());
            specks?.dispose(); bulbs.dispose();
        },
    };
}

/** Which of a ride's ways the ball would take at `t` (its lamp, its pointer). */
export const wayOf = (r: Ride, t: number) => turnOf(r.ways.length, r.every, t);

const files = import.meta.glob<Look>('./holes/h[0-9][0-9].look.ts', { import: 'default' });
/** The look of hole `n` (fetched once), or null for one of the first course's. */
export async function lookOf(n: number): Promise<Look | null> {
    const load = files[`./holes/h${String(n).padStart(2, '0')}.look.ts`];
    return load ? load() : null;
}
