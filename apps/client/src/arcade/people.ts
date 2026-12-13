// The people of an arcade drawn (crew.ts says who is where): Kuller figures, the staff in the
// house's clothes (bartenders in navy t-shirts, the floor staff in pink hoodies, the DJ in a cap),
// the guests in the townsfolk's own. A guest changes only where the player doesn't see it, so
// nobody pops up before their eyes; a guest at a machine steps aside for the player, and the
// nearest bartender turns and waves to a player who walks up to the bar. Those standing are solid
// near the player (physics feeds).
import { Frustum, Group, Matrix4, Vector3, type Camera } from 'three';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { randomLook, type CharacterLook } from '../kuller/look.ts';
import type { Avatar } from '../player/avatar.ts';
import { lookOf } from '../townsfolk/looks.ts';
import { rng } from '../world/nature/rand.ts';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { RADIUS, HEIGHT } from '../physics/playerBody.ts';
import { allSpots, crewAt, yawOf, type Person } from './crew.ts';
import type { Arcade } from './types.ts';

/** Where a sitting figure's seat is above its feet (m): the seat's top less this is where it stands. */
const SIT_TOP = 0.42;
/** Figures are animated within this far (m), made at most this many a frame. */
const ANIMATE = 40, MAKE_PER_FRAME = 2;
/** A guest isn't changed in sight within this far (m), for at most this long (s). */
const SEEN = 28, HOLD = 90;

/** The house's clothes. */
function staffLook(role: Person['role'], n: number): CharacterLook {
    const look = randomLook(rng(4401 + n * 37 + (role === 'floor' ? 500 : role === 'dj' ? 900 : 0)));
    look.accessories = look.accessories.filter((a) => a === 'glasses' || a === 'beard');
    look.hat = 'none';
    look.bottom = 'trousers';
    if (role === 'bar') { look.top = 'tshirt'; look.jacket = '#3B4A6B'; look.trousers = '#2E3A5C'; }
    else if (role === 'floor') { look.top = 'hoodie'; look.jacket = '#F08F86'; look.trousers = '#2E3A5C'; }
    else { look.top = 'hoodie'; look.jacket = '#2E3A5C'; look.hat = 'cap'; look.knit = '#F2C14E'; if (!look.accessories.includes('glasses')) look.accessories.push('glasses'); }
    return look;
}
/** A guest's clothes indoors: the townsfolk's, coats and scarves off. */
function guestLook(i: number): CharacterLook {
    const l = { ...lookOf(i) };
    if (l.top === 'jacket') l.top = i % 3 ? 'tshirt' : 'hoodie';
    l.accessories = l.accessories.filter((a) => a !== 'scarf');
    if (l.hat === 'sunhat' || (l.hat === 'beanie' && i % 2)) l.hat = 'none';
    return l;
}

type Live = { p: Person; a: Avatar; who: string; aside: number; wave: number; held: number };

export class People {
    readonly root = new Group();
    private live = new Map<string, Live>();
    private readonly solid = feed('arcade-people');
    private readonly frustum = new Frustum();
    private readonly m4 = new Matrix4();
    private readonly v3 = new Vector3();
    private atBar = false;
    /** s since the arcade loaded: everybody comes at once at first */
    private age = 0;

    /** A guest's place a player sits on (seats/): no guest comes to it, and one there gets up. */
    playerOn: (spot: number) => boolean = () => false;

    constructor(private readonly hall: Arcade) { this.root.name = `arcade-people-${hall.id}`; }

    /** The places guests sit on now (their indexes in the crew's spots). */
    seated(): Set<number> {
        const out = new Set<number>();
        for (const e of this.live.values()) if (e.p.role === 'guest' && e.p.seat) out.add(e.p.spot);
        return out;
    }

    private seen(cam: Camera | null, x: number, y: number, z: number, px: number, pz: number) {
        if (!cam || Math.hypot(x - px, z - pz) > SEEN) return false;
        return this.frustum.containsPoint(this.v3.set(x, y + 1, z));
    }

    /** Everybody where they are at server time t (s); the player at (px, py, pz). */
    update(dt: number, t: number, hour: number, weekday: number, cam: Camera | null, px: number, py: number, pz: number) {
        const crew = this.hall.crew;
        this.solid.n = 0; this.solid.t = performance.now();
        if (!crew) return;
        this.age += dt;
        if (cam) { cam.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
        const want = new Map<string, Person>(), held = new Set<string>();
        for (const p of crewAt(crew, this.hall.machines, t, hour, weekday)) if (!(p.role === 'guest' && p.seat && this.playerOn(p.spot))) want.set(p.key, p);
        // who is gone, or someone else now: only out of sight (or after a while)
        for (const [key, e] of this.live) {
            const p = want.get(key), who = p ? this.who(p) : '';
            if (who === e.who) continue;
            e.held += dt;
            if (e.held < HOLD && this.seen(cam, e.p.x, e.p.y, e.p.z, px, pz)) { held.add(key); continue; }
            this.root.remove(e.a.group); e.a.dispose(); this.live.delete(key);
        }
        let made = 0;
        for (const [key, p] of want) {
            if (held.has(key)) continue;
            let e = this.live.get(key);
            if (!e) {
                if (made >= (this.age > 3 ? MAKE_PER_FRAME : 6)) continue;
                // a guest only comes where the player doesn't see the place
                if (p.role === 'guest' && this.seen(cam, p.x, p.y, p.z, px, pz) && this.age > 3) continue;
                made++;
                const look = p.role === 'guest' ? guestLook(p.look) : staffLook(p.role, p.look);
                e = { p, a: makeKullerAvatar(look, undefined, ((p.look * 0.137) + (p.role === 'guest' ? 0.5 : 0)) % 1), who: this.who(p), aside: 0, wave: 0, held: 0 };
                this.live.set(key, e);
                this.root.add(e.a.group);
            } else if (e.who === this.who(p)) { e.p = p; e.held = 0; }
        }
        this.react(dt, px, py, pz);
        for (const e of this.live.values()) this.pose(e, dt, px, pz);
    }

    private who(p: Person) { return `${p.role}:${p.look}`; }

    /** The local player's: the nearest bartender greets one who comes up to the bar. */
    private react(dt: number, px: number, py: number, pz: number) {
        const bar = this.hall.crew?.bar;
        if (!bar) return;
        const near = Math.hypot(px - bar.x, pz - bar.z) < bar.r + 2.6 && Math.abs(py - bar.floor) < 1.5;
        if (near && !this.atBar) {
            let best: Live | null = null, d = Infinity;
            for (const e of this.live.values()) if (e.p.role === 'bar') { const k = Math.hypot(e.p.x - px, e.p.z - pz); if (k < d) { d = k; best = e; } }
            if (best) best.wave = 2.4;
        }
        this.atBar = near;
        for (const e of this.live.values()) e.wave = Math.max(0, e.wave - dt);
    }

    private pose(e: Live, dt: number, px: number, pz: number) {
        const p = e.p, g = e.a.group;
        let x = p.x, z = p.z, yaw = p.yaw, anim: string = p.anim;
        // a guest at a machine steps aside for the player who comes to play it
        if (p.role === 'guest' && !p.seat && p.anim === 'idle') {
            const want = Math.hypot(px - p.x, pz - p.z) < 1.1 ? 1 : 0;
            e.aside += (want - e.aside) * Math.min(1, dt * 3);
            if (e.aside > 0.01) {
                const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
                x += fz * 0.95 * e.aside - fx * 0.3 * e.aside; z += -fx * 0.95 * e.aside - fz * 0.3 * e.aside;
            }
        }
        if (e.wave > 0 && p.anim !== 'walk') { yaw = yawOf(px - x, pz - z); anim = e.wave > 0.6 ? 'wave' : 'idle'; }
        g.position.set(x, p.seat ? p.y - SIT_TOP : p.y, z);
        g.rotation.y = yaw;
        const far = Math.hypot(x - px, z - pz);
        if (far < ANIMATE) e.a.update(dt, p.speed, anim, 0);
        if (!p.seat && far < FEED_RANGE) feedPush(this.solid, `${this.hall.id}:${p.key}`, x, p.y, z, RADIUS, HEIGHT);
    }

    /** How many are drawn (for checks). */
    get count() { return this.live.size; }

    dispose() {
        for (const e of this.live.values()) { this.root.remove(e.a.group); e.a.dispose(); }
        this.live.clear();
        this.solid.n = 0;
    }
}

/** For the tests and checks: the guests' places. */
export const spotsOf = (hall: Arcade) => (hall.crew ? allSpots(hall.crew, hall.machines) : []);
