// Draws the townsfolk near the player (docs/design/townsfolk.md): the nearest as Kuller figures, the
// rest as simple ones (pawns.ts). On top of the shared walk each client holds people up at the
// kerb while a car comes, and has them step aside for the player and for each other.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { Euler, Group, Matrix4, Vector3, type Mesh, type SkinnedMesh } from 'three';
import type { CarPose } from '@elmhood/traffic';
import { light } from '../sky/materials.ts';
import { DOORWAY, doorOf, doorways, HomeDoors, inside, WAITS, waitsAt } from './homeDoors.ts';
import { environment } from '../sky/environment.ts';
import { FB } from '../kuller/figure.ts';
import { poseAt, remotes } from '../net/net.ts';
import { LITEST, LITE } from '../device.ts';
import { me } from '../state.ts';
import { serverNow } from '../trains/timetable.ts';
import { traffic } from '../traffic/store.ts';
import { taxis } from '../taxi/taxis.ts';
import { contactAt, contacts, SMALL_FAR, UNDER_FEET } from '../world/contact.ts';
import { heightAt } from '../world/terrain.ts';
import { buildingMaterial } from '../world/tileMeshes.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import type { Avatar } from '../player/avatar.ts';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { HEIGHT, RADIUS } from '../physics/playerBody.ts';
import { stance } from '../bikes/pose.ts';
import { underOnPath } from '../bikes/wheelGround.ts';
import { Carried, SEEN } from './carry.ts';
import { figureOf, makeCompany, type Company } from './company.ts';
import { childLook, lookOf } from './looks.ts';
import { Pawns, stepOn, type Gait } from './pawns.ts';
import { crowdDoes } from '../konsert/state.ts';
import { meeting, NEAR } from './pauses.ts';
import { byTracks } from './tracks.ts';
import { followPlayer, gatherForEvents, loadTown, postRounds, state, townMoment } from './state.ts';
import { GRIP, makeUmbrella } from './umbrella.ts';
import { chance, dressed, umbrella, wearAt } from './mood.ts';
import { Dogs, meets, MEETS } from '../wildlife/dogs.ts';
import { sniffing } from './sniffs.ts';
import { atStop, busFolk, waits } from './busFolk.ts';
import { CATCH_UP, stoodFor, type Walker } from './town.ts';
import { DOOR, pathAt, roadClear, type Car, type Spot } from '@elmhood/walk';
import { RIDE_ANIM } from '../trains/ride.ts';
import { otherOn } from '../seats/others.ts';
import { mySeatKey } from '../seats/sitting.ts';
import { benchPlace, MAKE_ROOM, seated, SIT_LIFT, toward } from './bench.ts';
import type { Place } from '@elmhood/walk';
import { tileData } from '../world/tileIndex.ts';
import { atWheel, tileId, tileOfWorld, wrapAngle } from '@elmhood/protocol';
import { folkNear, nearPush, says, turnToTalk } from '../folksound/near.ts';
import { snowmen, snowmanPush } from '../snowmen/state.ts';
import { isSnowman } from '../snowmen/rules.ts';
import { sightings } from '../sightings.ts';
import { AGAIN, FOLK_WORDS, NOTICE, RARE_FOLK, rareFolk, SEEN_AT, SHOW } from './rare.ts';

/** How many get a figure, how near (m), and how far people are drawn at all. */
const BUDGET = LITEST ? { figures: 16, near: 60, view: 160 } : LITE ? { figures: 20, near: 70, view: 200 } : { figures: 32, near: 90, view: 260 };
/** Figures kept for the next person who looks like that. */
const SPARE = 12;
/** Beyond this a figure's animation runs every other frame (m). */
const DETAIL = 35;
/** Half as long as a dog or a pram is from its fore feet to its hind ones (m). */
const HALF = 0.26;
/** Within this a figure throws a shadow (m). */
const SHADOW = LITE ? 22 : 40;
/** Furthest a person steps aside (m), and from how far ahead (m). */
const ASIDE = 0.4, AHEAD = 2.4;
/** Somebody on a bicycle slows down over this far (m). */
const BRAKE = 4;
/** People this near may be seen to meet and talk (m). */
const MEETING = 60;
/** Held up longer than this, they go home another way: gone (ms). */
const PATIENCE = 90_000;

/** Somebody near enough to draw this frame. */
type Seen = { k: Walker; d: number; x: number; y: number; z: number; s: number; speed: number; figure: Figure | null; used: number;
    /** waves from this moment (performance.now(); 0: doesn't), at a player at x, z; turned towards somebody (radians) */
    wave: number; wx: number; wz: number; turn: number;
    /** on a bicycle: how far its front is up (radians) */
    pitch: number;
    /** how far down on a bench (bench.ts seated), and how far their place is theirs (1) or a player's (0; bench.ts toward) */
    sat: number; give: number;
    /** how far into their stride, drawn from afar (0..1) */
    phase: number;
    /** which of the rare ones (rare.ts), or -1 */
    rare: number;
    /** getting on a bus: how far still to go (m; else 1) */
    in: number;
    /** their own door stands open for them */
    door: boolean;
    /** the post: at a mailbox since so long (ms), or -1 */
    gives: number;
    /** what they have stopped for (pauses.ts), or null; talks with this one until then (performance.now()) */
    does: 'window' | 'phone' | null; meets: string; until: number };
/** A figure of somebody; `kind`: who it can stand in for (look, child or grown, and what they have along). */
type Figure = { kind: string; a: Avatar; with: Company | null; mesh: SkinnedMesh | null; umbrella: Mesh | null };

/** A player passing nearer than this is glanced at; one who waves nearer than that is waved back to (m). */
const GLANCE = 5, WAVE = 12;
/** Who is passed on to the folk sounds (m). */
const HEARD = 45;
/** How long a wave lasts (ms). */
const WAVING = 1700;


/** Where a bench stands: on the pavement it is on (its prop's `top`, world/ground/tops.ts) or the ground; by bench, once its tile is here. */
const benchFeet = new Map<string, number>();
function benchFoot(bench: Place, x: number, z: number): number | null {
    const had = benchFeet.get(bench.id);
    if (had !== undefined) return had;
    const c = tileOfWorld(bench.s![0], bench.s![1]), t = tileData.get(tileId(c.tx, c.ty));
    if (!t) return heightAt(x, z);
    const p = t.props.find((q) => q.id === bench.id), y = p?.y ?? p?.top;
    // (before its tile is made it has no top yet: then not kept)
    if (y === undefined) return heightAt(x, z);
    if (benchFeet.size > 500) benchFeet.clear();
    benchFeet.set(bench.id, y);
    return y;
}

/** How far aside (m, to the right) one walking along (fx, fz) goes for somebody dx, dz from them. */
function round(dx: number, dz: number, fx: number, fz: number): number {
    const ahead = dx * fx + dz * fz;
    if (ahead < -0.3 || ahead > AHEAD) return 0;
    const right = -dx * fz + dz * fx, off = Math.abs(right);
    return off > 0.8 ? 0 : (0.8 - off) * (right > 0.05 ? -1 : 1);
}

const sawFolk = sightings('elmhood:rare-folk', RARE_FOLK, FOLK_WORDS);

export const Townsfolk = component((ctx) => {
    const root = new Group();
    root.name = 'townsfolk';
    const pawns = new Pawns(root, 200);
    const dogs = new Dogs(root, 6), carried = new Carried(root), doors = new HomeDoors(root, buildingMaterial), { turns } = doorways;
    doorways.doors = doors;
    const seen = new Map<string, Seen>();
    const list: Seen[] = [];
    const spare: Figure[] = [];
    const cars: Car[] = [];
    let nCars = 0, carsAt = -1;
    const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
    const spot: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
    const m = new Matrix4(), scale = new Vector3(), turned = new Euler(0, 0, 0, 'YXZ'), stands = { y: 0, pitch: 0 };
    const gait: Gait = { phase: 0, speed: 0, sat: 0 };
    const solid = feed('townsfolk');
    let lastNow = Infinity, since = 1, frame = 0, waited = 0, looked = 0;

    /** The cars near the player, looked up ten times a second at most. */
    function carsNow(now: number) {
        if (now - carsAt < 100) return;
        carsAt = now;
        nCars = 0;
        const add = (x: number, z: number, yaw: number, v: number) => {
            if (Math.hypot(x - me.position.x, z - me.position.z) > BUDGET.view + 40) return;
            const c = cars[nCars] ??= { x: 0, z: 0, hx: 0, hz: 0, v: 0 };
            nCars++;
            c.x = x; c.z = z; c.hx = -Math.sin(yaw); c.hz = -Math.cos(yaw); c.v = v;
        };
        // the taxis players drive (taxi/)
        const cabs = taxis(performance.now());
        for (let i = 0; i < cabs.n; i++) { const c = cabs.list[i]!; if (c.driven) add(c.x, c.z, c.yaw, c.v); }
        const view = traffic.view;
        if (!view || traffic.mismatch) return;
        for (const id of view.cars.keys()) {
            if (!view.exact(id, now, pose)) continue;
            add(pose.x, pose.z, pose.yaw, pose.v);
        }
    }

    function dropFigure(e: Seen) {
        if (!e.figure) return;
        root.remove(e.figure.a.group);
        spare.push(e.figure);
        e.figure = null;
        if (spare.length > SPARE) discard(spare.shift()!);
    }
    function discard(f: Figure) { f.with?.dispose(); f.a.dispose(); }
    function takeFigure(e: Seen): boolean {
        const { p } = e.k.w, along = e.k.w.bike ? 'bike' : e.k.w.along, child = p.role === 'child';
        const wear = wearAt(environment.airTemperature), look = p.look;
        // whoever has company brings their own
        const rare = RARE_FOLK[e.rare], kind = rare ? `rare ${rare.id} ${look}` : `${child ? 'child' : 'grown'} ${wear} ${look}${along ? ` ${along} ${p.id}` : ''}`;
        const i = spare.findIndex((s) => s.kind === kind);
        if (i >= 0) e.figure = spare.splice(i, 1)[0];
        else {
            const a = rare ? makeKullerAvatar({ ...lookOf(look), ...rare.look }, undefined, (p.id % 97) / 97, false, rare.costume)
                : makeKullerAvatar(dressed(child ? childLook(look) : lookOf(look), wear, kind), undefined, (p.id % 97) / 97, child);
            e.figure = { kind, a, with: along ? makeCompany(along, p.id, a, child) : null, mesh: figureOf(a), umbrella: null };
            if (e.figure.with) a.group.add(e.figure.with.group);
        }
        root.add(e.figure.a.group);
        return i < 0;
    }

    /** How far aside (m, to the right) somebody at (x, z) walking along (fx, fz) goes for who is ahead. */
    function aside(e: Seen, x: number, z: number, fx: number, fz: number): number {
        let out = 0;
        if (e.d < 6 && me.anim !== RIDE_ANIM && !atWheel(me.anim)) out += round(me.position.x - x, me.position.z - z, fx, fz);
        if (e.d < 40) for (const o of list) if (o !== e && Math.abs(o.x - x) < 3 && Math.abs(o.z - z) < 3) out += round(o.x - x, o.z - z, fx, fz);
        return out > ASIDE ? ASIDE : out < -ASIDE ? -ASIDE : out;
    }

    const waving = new Map<number | string, boolean>(), other = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
    /** Players who start waving are waved back to by whoever is near and sees it. */
    function waves(ms: number) {
        const one = (id: number | string, x: number, z: number, anim: string) => {
            const on = anim === 'wave';
            if (on && !waving.get(id)) for (const e of list) {
                // (not from a bench)
                if (ms < e.wave + 4000 || e.sat > 0 || (e.x - x) ** 2 + (e.z - z) ** 2 > WAVE * WAVE) continue;
                // not behind their back, unless close by
                const dx = x - e.x, dz = z - e.z, fx = -Math.sin(e.k.yaw), fz = -Math.cos(e.k.yaw);
                if (dx * fx + dz * fz < -3) continue;
                e.wave = ms + 350 + 700 * chance(e.k.w.id); e.wx = x; e.wz = z;
            }
            if (on !== (waving.get(id) ?? false)) { if (on) waving.set(id, true); else waving.delete(id); }
        };
        one('me', me.position.x, me.position.z, me.anim);
        for (const [id, r] of remotes) {
            if (r.kind !== 'player' || !r.samples.length) continue;
            poseAt(r, ms, other);
            one(id, other.x, other.z, other.anim);
        }
    }

    /** How far to the right (m) somebody on a bicycle keeps for a car passing from behind. */
    function keepIn(e: Seen, x: number, z: number, fx: number, fz: number): number {
        if (e.d > 60) return 0;
        for (let i = 0; i < nCars; i++) {
            const c = cars[i], dx = c.x - x, dz = c.z - z;
            if (c.hx * fx + c.hz * fz < 0.5) continue;
            const ahead = dx * fx + dz * fz;
            if (ahead < -16 || ahead > 5 || Math.abs(dz * fx - dx * fz) > 3.5) continue;
            return 0.45;
        }
        return 0;
    }

    /** Two who come towards each other may stop for a word. */
    function meet(ms: number) {
        for (let i = 0; i < list.length; i++) {
            const a = list[i]!;
            if (a.d > MEETING || a.speed === 0 || ms < a.until + 30_000 && a.until > 0) continue;
            for (let j = i + 1; j < list.length; j++) {
                const b = list[j]!;
                if (Math.abs(a.x - b.x) > NEAR || Math.abs(a.z - b.z) > NEAR || b.speed === 0 || ms < b.until + 30_000 && b.until > 0) continue;
                // (nobody stands in a street, nor on or by a level crossing, nor in the way at a front door)
                if ([a, b].some((e) => e.k.lag > 20_000 || e.rare >= 0 || e.door || byTracks(e.k.tracks, e.s) || e.k.path.cross.some((c) => e.s > c.from - 2 && e.s < c.to + 1))) continue;
                const long = meeting({ w: a.k.w, x: a.x, z: a.z, yaw: a.k.yaw }, { w: b.k.w, x: b.x, z: b.z, yaw: b.k.yaw });
                if (!long) continue;
                a.meets = b.k.w.id; b.meets = a.k.w.id; a.until = b.until = ms + long;
                break;
            }
        }
    }

    useTimedFrame('bybor', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        solid.n = 0; solid.t = performance.now(); folkNear.n = 0; snowmen.n = 0;
        if (++looked % 60 === 0) followPlayer(me.position.x, me.position.z);
        const town = state.off ? null : state.town;
        if (!town) { // after the first rush of loading
            if (list.length) { for (const e of list) dropFigure(e); list.length = 0; seen.clear(); pawns.flush(); dogs.flush(); carried.flush(); }
            waited += dt;
            if (waited > 4) loadTown(me.position.x, me.position.z);
            return;
        }
        const now = serverNow(), t = townMoment(now), px = me.position.x, pz = me.position.z;
        // since the last picture by the clock their walks go by (ms): a frame's dt is never more than 0.1 s, and who is held up would creep on in a slow one
        const passed = Math.max(0, Math.min(5000, now - lastNow));
        lastNow = now;
        frame++;
        turns.next();
        since += dt;
        if (since > 0.5) { since = 0; gatherForEvents(t); postRounds(t, px, pz, BUDGET.view); if (state.fixed === null) busFolk(town, t, now, px, pz, BUDGET.view); town.refresh(t, px, pz, BUDGET.view); }
        town.step(t);
        carsNow(now);
        const ms = performance.now();
        waves(ms);

        list.length = 0;
        for (const k of town.walkers.values()) {
            const id = k.w.id;
            let s = town.along(k, t);
            // held up at the kerb
            let held = false, slow = 1;
            const brake = k.w.bike ? BRAKE : 0.5;
            for (const c of k.path.cross) {
                if (s < c.from - brake || s >= c.from) continue;
                held = !roadClear(c.x, c.z, cars, nCars);
                // a bicycle comes to a stop over the last few metres
                if (held && k.w.bike) slow = Math.max(0, Math.min(1, (c.from - 0.4 - s) / BRAKE));
                else if (held) slow = 0;
                break;
            }
            const known = seen.get(id), busy = !!known && ms > known.wave && ms < known.wave + (known.rare < 0 ? WAVING : SHOW);
            // stops to wave
            if (busy && !k.w.bike) { held = true; slow = 0; }
            // ... or for a word with somebody they have met
            if (known && ms < known.until) { held = true; slow = 0; }
            // one at a time through a door that opens (one still inside waits there)
            const near = Number.isNaN(k.s) ? s : Math.max(0, k.s), mine = k.w.bike || near > DOORWAY && k.path.len - near > WAITS ? null : near < k.path.len / 2 ? doorOf(k.path.x[0]!, k.path.z[0]!) : doorOf(k.path.x.at(-1)!, k.path.z.at(-1)!);
            if (mine && s >= 0 && s < k.path.len && waitsAt(near < k.path.len / 2 ? near : Infinity, near < k.path.len / 2 ? Infinity : k.path.len - near, () => turns.may(mine, id))) { held = true; slow = 0; }
            if (held) k.lag += passed * (1 - slow);
            else if (k.lag > 0) {
                k.lag = Math.max(0, k.lag - dt * 1000 * CATCH_UP);
                k.shut = Math.min(k.shut, k.lag);
            }
            if (k.lag !== 0) s = town.along(k, t);
            // before a closed level crossing: last, so that nothing moves them past it
            const was = k.s, track = k.tracks.length ? town.wait(k, t, k.w.bike ? BRAKE : 0) : null;
            if (track) {
                s = town.along(k, t);
                held = true;
                slow = rawDt > 0 && !Number.isNaN(was) ? Math.max(0, Math.min(1, (s - was) / (rawDt * k.w.speed * k.w.hurry))) : 0;
            }
            k.s = s;
            const pausing = !!k.pause && s >= k.pause.s && s < k.pause.s + 0.01;
            // waits for a bus, and gets on it: then they are gone
            const stop = pausing && k.w.bus ? k.w.bus : null;
            if (stop && !waits(town, k, stop, t, now, Math.min(rawDt, 1))) continue;
            const gone = s < 0 || s >= k.path.len || k.lag - k.shut > PATIENCE;
            // (their door is on its way open as they come)
            if (s < 0 && s > -1 && !k.w.bike) { const door = doorOf(k.path.x[0]!, k.path.z[0]!); if (door) doors.wants(door); }
            if (!gone) pathAt(k.path, s, spot);
            const d = gone ? Infinity : Math.hypot(spot.x - px, spot.z - pz);
            let e = seen.get(id);
            if (d > BUDGET.view) {
                if (e) { dropFigure(e); seen.delete(id); }
                continue;
            }
            // at their own front door, which opens for them: they come from the hall behind it
            const home = k.s < 3.2 ? 0 : k.path.len - k.s < 3.2 ? k.path.x.length - 1 : -1, door = home < 0 || k.w.bike || d > 40 ? null : doorOf(k.path.x[home]!, k.path.z[home]!);
            if (door && (home ? k.path.len - k.s < 2.2 : k.s < 1.9)) doors.wants(door);
            const ground = Number.isNaN(spot.y) ? heightAt(spot.x, spot.z) : spot.y;
            if (ground === null) { if (e) { dropFigure(e); seen.delete(id); } continue; }
            const fresh = !e;
            if (!e) seen.set(id, e = { k, d, x: 0, y: 0, z: 0, s, speed: 0, figure: null, used: 0, wave: 0, wx: 0, wz: 0, turn: 0, pitch: 0, sat: 0, give: NaN, phase: 0, door: false, rare: rareFolk(k.w.p.id, k.w.p.role === 'child', !!k.w.bike, k.w.along), in: 1, gives: -1, does: null, meets: '', until: 0 });
            e.k = k; e.d = d; e.s = s; e.used = frame;
            const stood = k.sniffs && sniffing(k.sniffs, s);
            e.speed = pausing || stood ? 0 : k.w.speed * k.w.hurry * (held ? slow : k.lag > 0 ? 1 + CATCH_UP : 1);
            const fx = -Math.sin(spot.yaw), fz = -Math.cos(spot.yaw);
            const want = track ? track.side : k.w.bike ? keepIn(e, spot.x, spot.z, fx, fz) : held || (pausing && k.w.sit) || stop ? 0 : aside(e, spot.x - fz * k.side, spot.z + fx * k.side, fx, fz);
            k.side += (want - k.side) * Math.min(1, dt * 2.5);
            e.x = spot.x - fz * k.side; e.z = spot.z + fx * k.side;
            let y = ground + (Number.isNaN(spot.y) ? spot.lift : 0);
            // on a bench: from where they stand up in front of it onto their place, unless a player sits there
            e.sat = 0;
            const place = pausing && k.w.sit && k.w.seat !== undefined ? benchPlace(k.w.sit, k.w.seat) : null;
            if (place && k.w.sit!.s) {
                // a player who sits on their place has it: they get up and stand a little further out, and sit down again after
                e.give = toward(e.give, place.key !== mySeatKey() && !otherOn(place.key) ? 1 : 0, dt);
                const into = t - k.w.start - k.lag - (k.pause!.s / (k.w.speed * k.w.hurry)) * 1000;
                const f = seated(into, k.pause!.ms), g = e.give * e.give * (3 - 2 * e.give), foot = benchFoot(k.w.sit!, place.x, place.z);
                if (f > 0 && foot !== null) {
                    const a = k.w.sit!.s[2], out = f * (1 - g) * MAKE_ROOM, down = f * g;
                    e.sat = down;
                    e.x += Math.sin(a) * out; e.z += Math.cos(a) * out;
                    e.x += (place.x - e.x) * down; e.z += (place.z - e.z) * down;
                    y += (foot + SIT_LIFT - y) * down;
                }
            } else e.give = NaN;
            e.door = !!door;
            if (door) { const back = inside(home ? k.path.len - k.s : k.s); e.x -= door.nx * back; e.z -= door.nz * back; }
            if (stop && atStop.on) { e.x = atStop.x; y = atStop.y; e.z = atStop.z; e.speed = atStop.speed; }
            // out of a bus: down from its floor
            e.in = stop && atStop.on ? atStop.left : 1;
            if (k.w.bus?.off && s < 1.1) y += 0.32 * (1 - s / 1.1);
            const yaw = stop && atStop.on ? atStop.yaw : pausing && !Number.isNaN(k.pause!.yaw) ? k.pause!.yaw : stood?.yaw ?? spot.yaw;
            e.gives = k.w.post && stood && !busy ? stoodFor(k, stood, t) : -1;
            k.yaw = fresh || Number.isNaN(k.yaw) ? yaw : k.yaw + wrapAngle(yaw - k.yaw) * Math.min(1, dt * 6);
            if (k.w.bike) { // both wheels on the ground, up and down kerbs in a moment
                stance(underOnPath, e.x, y, e.z, k.yaw, stands);
                const u = fresh ? 1 : Math.min(1, dt * 18);
                e.y += (stands.y - e.y) * u; e.pitch += (stands.pitch - e.pitch) * u;
            } else e.y = y;
            e.does = stood?.does ?? null;
            // a wave is turned to all the way, whom they talk with too, a player passing with a glance
            // (not those who came to see a band: they face it)
            const talk = e.speed === 0 && !k.w.post && (!k.w.stand || k.w.bus) ? turnToTalk(id, e.x, e.z, k.yaw) : 0;
            let to = 0;
            if (stop && !busy && !Number.isNaN(atStop.see)) to = Math.max(-1.2, Math.min(1.2, wrapAngle(atStop.see - k.yaw)));
            else if (d < WAVE + 10 && !k.w.bike && e.sat < 0.5) {
                if (busy) to = wrapAngle(Math.atan2(e.x - e.wx, e.z - e.wz) - k.yaw);
                else if (talk !== 0) to = talk;
                else if (ms < e.until) { const o = seen.get(e.meets); if (o) to = wrapAngle(Math.atan2(e.x - o.x, e.z - o.z) - k.yaw); }
                // looks over what there is in the window
                else if (e.does === 'window') to = 0.4 * Math.sin(ms / 1300 + k.w.p.id);
                else if (d < GLANCE && me.anim !== RIDE_ANIM) {
                    const a = wrapAngle(Math.atan2(e.x - px, e.z - pz) - k.yaw);
                    if (Math.abs(a) < 1.9) to = Math.max(-0.65, Math.min(0.65, a));
                }
            }
            e.turn += (to - e.turn) * Math.min(1, dt * 5);
            // a rare one stops for the player and does their thing, now and then
            if (e.rare >= 0 && e.sat === 0 && !track && me.anim !== RIDE_ANIM && d < SEEN_AT && !(snowmen.on && isSnowman(k.w.p.id, false, null))) {
                const ahead = -Math.sin(me.yaw) * (e.x - px) - Math.cos(me.yaw) * (e.z - pz);
                if (ahead > 0.6 * d) sawFolk(e.rare);
                if (d < NOTICE && !held && !pausing && (e.wave === 0 || ms > e.wave + AGAIN)) { e.wave = ms; e.wx = px; e.wz = pz; }
            }
            list.push(e);
        }
        meet(ms);
        for (const [id, e] of seen) if (e.used !== frame) { dropFigure(e); seen.delete(id); }

        // the nearest get a figure; the list is nearly in order from the last frame on, and short
        list.sort((a, b) => a.d - b.d);
        let made = false;
        for (let i = 0; i < list.length; i++) {
            const e = list[i], p = e.k.path;
            // in winter a few walk as snowmen, drawn by snowmen/Snowmen.tsx
            const snow = snowmen.on && isSnowman(e.k.w.p.id, !!e.k.w.bike, e.k.w.along);
            if (snow || i >= BUDGET.figures + 3 || e.d > BUDGET.near + 8) dropFigure(e);
            else if (!e.figure && !made && i < BUDGET.figures && e.d < BUDGET.near) made = takeFigure(e);
            // in and out of doors
            const size = Math.max(0.02, Math.min(1, e.door ? 1 : Math.min(e.s, p.len - e.s) / DOOR, e.in / DOOR));
            const brolly = (environment.rain > 0.12 || environment.snowfall > 0.3) && umbrella(e.k.w.p.id, e.k.w, environment.rain, environment.snowfall);
            if (snow) {
                // a throw turns them to the player and holds them still, as a wave does
                if (snowmanPush(e.k.w.id, e.k.w.p.id, e.x, e.y, e.z, e.k.yaw + e.turn, e.speed, e.d, size, e.k.w.p.role === 'child', e.wave, ms)) { e.wave = ms; e.wx = px; e.wz = pz; }
            } else if (e.figure) {
                const g = e.figure.a.group, rare = RARE_FOLK[e.rare], hello = e.wave > 0 && ms > e.wave && ms < e.wave + (rare ? SHOW : WAVING), anim = e.sat > 0.5 ? 'sit' : hello ? rare?.does ?? 'wave' : e.k.w.bike ? 'still' : rare?.goes && e.speed > 0 ? rare.goes : e.speed > 2.2 ? 'run' : e.speed > 0 ? 'walk' : e.k.w.stand && !e.k.w.bus ? crowdDoes(e.k.w.p.id, now) : 'idle';
                g.position.set(e.x, e.y, e.z);
                g.rotation.set(e.pitch, e.k.yaw + e.turn, 0, 'YXZ');
                g.scale.setScalar(size);
                if (e.figure.mesh) e.figure.mesh.castShadow = e.d < SHADOW;
                const step = e.d < DETAIL ? dt : (frame + i) % 2 === 0 ? dt * 2 : 0;
                // (too far off to be heard one sees that they talk, in turns)
                e.figure.a.talk(e.d < HEARD && says(e.k.w.id, ms) || e.d > 14 && ms < e.until && (Math.floor(ms / 2300) % 2 === 0) === (e.k.w.id < e.meets));
                if (e.figure.with?.post) e.figure.with.post.at = e.gives;
                if (step) { e.figure.a.update(step, e.k.w.bike ? 0 : e.speed, anim, 0); e.figure.with?.update(step, e.speed); }
                const under = e.figure.with?.under;
                // on a slope what they have along stands on its own ground, not on the walker's (a bicycle has its own: bikes/pose.ts)
                const own = under ?? e.figure.with?.by;
                let up = 0, lean = 0;
                if (own && !e.k.w.bike && e.d < DETAIL) {
                    const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), h = (z: number) => heightAt(e.x + own.x * c + z * s, e.z + z * c - own.x * s), here = heightAt(e.x, e.z), fore = h(own.z - HALF), hind = h(own.z + HALF);
                    if (here !== null && fore !== null && hind !== null) { up = Math.max(-0.4, Math.min(0.4, (fore + hind) / 2 - here)); lean = Math.max(-0.5, Math.min(0.5, Math.atan2(fore - hind, 2 * HALF))); }
                    const { group, dog } = e.figure.with!;
                    group.rotation.x = dog || !under ? 0 : lean;
                    group.position.y = up + own.z * Math.sin(group.rotation.x);
                }
                if (under && e.d < SMALL_FAR) {
                    g.updateWorldMatrix(true, false);
                    contacts.push(m.makeTranslation(under.x, up, under.z).premultiply(g.matrixWorld), under.wide, under.long, UNDER_FEET * size * contactAt(e.d, SMALL_FAR));
                }
                const dog = e.figure.with?.dog;
                // (two out with their dogs pass each other: the dogs greet)
                if (dog && e.d < 40) for (const q of list) {
                    if (q === e || !q.figure?.with?.dog || Math.hypot(q.x - e.x, q.z - e.z) > MEETS) continue;
                    meets(dog, wrapAngle(Math.atan2(e.x - q.x, e.z - q.z) - g.rotation.y));
                    break;
                }
                if (dog && under) { g.updateWorldMatrix(true, false); dogs.walks(dog, g.matrixWorld, under.x, up, under.z, lean, e.d, dt); }
                const f = e.figure, shelters = brolly && !hello && !rare;
                if (shelters && !f.umbrella) g.add(f.umbrella = makeUmbrella(e.k.w.p.id));
                if (f.umbrella) f.umbrella.visible = shelters;
                if (shelters && step) f.mesh?.skeleton.bones[FB.handR]?.position.set(GRIP.x, GRIP.y, GRIP.z);
                // (no cup in the hand that holds the umbrella or waves)
                const { holds } = e.k.w;
                if (e.does === 'phone' && f.mesh && !shelters && !hello && !rare && e.d < SEEN) {
                    const child = e.k.w.p.role === 'child', { bones } = f.mesh.skeleton;
                    if (step) carried.hold('phone', bones, 0, 0, child ? 0.8 : 1);
                    carried.push('phone', bones, 0, 0, child);
                }
                if (holds && f.mesh && !rare && size > 0.9 && e.d < SEEN && !(holds === 'cup' && (shelters || hello))) {
                    const child = e.k.w.p.role === 'child', { bones } = f.mesh.skeleton;
                    if (step) carried.hold(holds, bones, now / 1000, e.k.w.p.id);
                    carried.push(holds, bones, now / 1000, e.k.w.p.id, child, holds === 'bag' && !shelters && !hello && e.does !== 'phone' && lookOf(e.k.w.p.look).accessories.includes('bag'));
                }
            } else {
                const grown = e.k.w.p.role === 'child' ? 0.7 : 1, tall = grown * size;
                gait.speed = e.speed / grown; gait.sat = e.sat;
                gait.phase = e.phase = e.k.w.bike ? (e.phase + dt * e.speed * 0.25) % 1 : stepOn(e.phase, e.speed, grown, dt);
                m.makeRotationFromEuler(turned.set(e.pitch, e.k.yaw, 0, 'YXZ')).scale(scale.set(tall, tall, tall)).setPosition(e.x, e.y, e.z);
                pawns.push(m, e.k.w.p.look, !!e.k.w.bike, gait);
                if (brolly) pawns.umbrella(m, e.k.w.p.id);
            }
            if (e.d < FEED_RANGE && size > 0.9) feedPush(solid, e.k.w.id, e.x, e.y, e.z, RADIUS, HEIGHT);
            // for the folk sounds (folksound/): who is near, what they have along, how they move
            if (e.d < HEARD && size > 0.5 && !snow) nearPush(e.k.w.id, e.k.w.p.id, e.x, e.y, e.z, e.d, e.k.yaw, e.speed, e.k.w.p.role === 'child', e.k.w.along ?? null,
                !!e.k.w.bike, !!e.k.pause && e.speed === 0 && Math.abs(e.s - e.k.pause.s) < 0.05, e.wave, e.s, p.len);
        }
        pawns.flush();
        dogs.flush();
        carried.flush();
        doors.update(dt, light.night);
    });

    state.drawn = () => list.map((e) => [e.k.w.id, e.x, e.z]);
    ctx.onUnmounted(() => {
        state.drawn = null;
        solid.n = 0; folkNear.n = 0; snowmen.n = 0;
        for (const e of seen.values()) if (e.figure) discard(e.figure);
        for (const s of spare) discard(s);
        seen.clear();
        pawns.dispose();
        dogs.dispose();
        carried.dispose();
        doors.dispose();
        doorways.doors = null;
    });
    return () => <primitive object={root} />;
});
