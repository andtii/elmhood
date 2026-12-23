// The town's own sounds near the player: cars, buses (buses/sound.ts), trains and the station's loudspeakers,
// footsteps (yours and other people's), and the church clock. Reads what the other layers draw
// and runs ten times a second from Ambience.tsx.
import { bikes, riders } from '../bikes/store.ts';
import { me } from '../state.ts';
import { avatarGroups } from '../net/RemotePlayers.tsx';
import { feeds } from '../physics/feeds.ts';
import { renderTime } from '../physics/loop.ts';
import { traffic } from '../traffic/store.ts';
import { busSounds } from '../buses/sound.ts';
import { currentPlans, newAt } from '../trains/carPose.ts';
import { poseAt, type Pose } from '../trains/plan.ts';
import { timetable } from '../trains/timetable.ts';
import { at, rail } from '../world/rail/railData.ts';
import { railTownOf, townRailOf } from '../world/rail/towns.ts';
import { tileData } from '../world/tileIndex.ts';
import { heightAt } from '../world/terrain.ts';
import { tileId, tileOfWorld, townTime } from '@elmhood/protocol';
import type { CarPose } from '@elmhood/traffic';
import type { Air } from './air.ts';
import type { AmbienceEngine } from './engine.ts';
import { closings, crossingNear, CROSSINGS_OFF } from '../crossings/store.ts';
import { ringsAt } from '../crossings/layout.ts';
import { carry, panOf } from './mix.ts';
import type { Place } from './sense.ts';
import { announcement, stationNear, stationsAt, toAnnounce } from './station.ts';
import { RARE, rareOf } from '../traffic/rare.ts';
import { boats } from '../boat/riding.ts';
import { balloon } from '../balloon/riding.ts';
import { inPlane, plane } from '../airplane/riding.ts';
import { gardenersHere } from '../townsfolk/tileYards.ts';
import { strokesBy } from '../townsfolk/tools.ts';
import { taxis } from '../taxi/taxis.ts';
import { backs, truckAt } from '../refuse/state.ts';
import { newFrame } from '../buses/frame.ts';
import { skiBoats } from '../waterski/state.ts';
import { BOAT_EAR, BURNER_EAR, PLANE_EAR, planeSound, RARE_EAR, boatSound, burnerSound, braking, carSound, churchAt, hum, MOWER_EAR, mowerSound, rareSound, step, stride, strokes, surfaceAt, TOOL_EAR, toolStroke, trainSound, type Surface } from './town.ts';

const CARS = 3;           // cars heard one by one, the nearest
const WALKERS = 5;        // other people's footsteps, the nearest
const WALK_EAR = 16;      // m
const CROSSING_EAR = 220; // m a level crossing's bell carries
const DING = 480;         // ms between its strokes
const TRUCK_EAR = 110;    // m the refuse truck's engine and beeps carry
const BEEP = 1000;        // ms from one of its beeps to the next as it backs
const PA_EAR = 150;       // m from a platform the loudspeakers carry

// (the short ones too are fetched when they are said, not carried along in the game's code)
const clipFiles = import.meta.glob<string>('./clips/*.mp3', { query: '?url&no-inline', import: 'default', eager: true });
const clips = new Map(Object.entries(clipFiles).map(([p, url]) => [p.replace(/^.*\/|\.mp3$/g, ''), url]));

type Walker = { x: number; z: number; left: number; seen: number };
type Near = { key: string; d: number; x: number; z: number; v: number };

export class TownSounds {
    private engine: AmbienceEngine;
    private place: Place;
    private air: Air;
    private car: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
    private near: Near[] = [];
    private pose: Pose = { line: null!, head: 0, v: 0, flipped: false };
    private point = newAt();
    private walkers = new Map<string, Walker>();
    private said = new Map<string, Set<string>>();
    private speaking = false;
    private stopped = new Set<string>();
    /** strokes made with each tool in the gardens so far */
    private toolAt = new Map<string, number>();
    private myLeft = 0;
    private falling = 0;
    private tickNo = 0;
    private struck = -1;
    private dinged = -1;
    private beeped = -1;
    private readonly truck = newFrame();
    private fx = 0;
    private fz = -1;

    constructor(engine: AmbienceEngine, place: Place, air: Air) { this.engine = engine; this.place = place; this.air = air; }

    private pan(x: number, z: number) { return panOf(x - me.position.x, z - me.position.z, this.fx, this.fz); }

    /** `dt` s since the last tick; looking along (fx, fz). */
    tick(dt: number, now: number, fx: number, fz: number) {
        this.fx = fx; this.fz = fz;
        this.tickNo++;
        const t = renderTime() ?? now;
        this.cars(t);
        busSounds.tick(this.engine, dt, now, fx, fz);
        this.trains(t);
        this.boats(t);
        this.refuse(t);
        this.gardens();
        this.station(now);
        this.myStep(dt);
        this.others(dt);
        this.church(now);
        this.crossing(t);
        this.engine.sweep();
    }

    private cars(t: number) {
        const view = traffic.view, near = this.near;
        let sum = 0, n = 0;
        /** The CARS nearest, in order. */
        const one = (id: number, d: number, x: number, z: number, v: number) => {
            if (d > 55) return;
            let i = Math.min(n, CARS - 1);
            if (n >= CARS && near[i]!.d <= d) return;
            const slot = near[i] ??= { key: '', d: 0, x: 0, z: 0, v: 0 };
            while (i > 0 && near[i - 1]!.d > d) { near[i] = near[i - 1]!; i--; }
            near[i] = slot;
            slot.key = `car${id}`; slot.d = d; slot.x = x; slot.z = z; slot.v = v;
            n = Math.min(CARS, n + 1);
        };
        if (view) for (const id of view.cars.keys()) {
            if (!view.pose(id, t, this.car)) continue;
            const { x, z, v } = this.car, d = Math.hypot(x - me.position.x, z - me.position.z);
            sum += hum(d, v);
            const rare = d < RARE_EAR ? rareOf(this.car.kind, id) : -1;
            if (rare >= 0) {
                // a rare one is heard by its engine, farther off and over the others (traffic/rare.ts)
                const kind = RARE[rare]!.sound, s = rareSound(kind, d, v);
                this.engine.move(`rare${id}`, kind, s.gain, this.pan(x, z), s.bright);
            }
            one(id, d, x, z, v);
        }
        // those players drive (taxi/), one's own too
        const cabs = taxis(performance.now());
        for (let i = 0; i < cabs.n; i++) {
            const c = cabs.list[i]!;
            if (c.driven) one(c.id, Math.max(3, Math.hypot(c.x - me.position.x, c.z - me.position.z)), c.x, c.z, Math.max(1.5, Math.abs(c.v)));
        }
        // (a smooth level: the mix glides after it)
        this.place.traffic = Math.min(1, sum);
        for (let i = 0; i < n; i++) {
            const c = near[i]!, s = carSound(c.d, c.v, this.air.wet);
            this.engine.move(c.key, 'car', s.gain, this.pan(c.x, c.z), s.bright);
        }
    }

    private boat(key: string, x: number, z: number, v: number, pitch: number) {
        const d = Math.hypot(x - me.position.x, z - me.position.z);
        if (d >= BOAT_EAR) return;
        const s = boatSound(d, v), pan = this.pan(x, z);
        this.engine.move(key, 'putter', s.gain, pan, s.bright * pitch);
        if (v > 0.5) this.engine.move(`${key}w`, 'wash', s.wash, pan, s.hiss);
    }

    /** The boats on Möckeln: the engine, slow at the jetties, and the water along the hull. */
    private boats(t: number) {
        for (const b of skiBoats) this.boat(b.key, b.x, b.z, b.v, 1.5);
        // the balloon's burner: a roar while it burns
        const f = balloon.frame, far = f.fire > 0.05 ? Math.hypot(f.x - me.position.x, f.y - me.position.y, f.z - me.position.z) : Infinity;
        if (far < BURNER_EAR) this.engine.move('ballong', 'train', burnerSound(far, f.fire), this.pan(f.x, f.z), 900);
        // the jump plane's engine: idling, harder as it takes off and climbs; dull inside it, but for the open door
        const p = plane.frame, off = !p.standing || (p.at - t < 60_000 && p.at > t && !p.off) ? Math.hypot(p.x - me.position.x, p.y - me.position.y, p.z - me.position.z) : Infinity;
        if (off < PLANE_EAR) { const s = planeSound(inPlane() ? (p.jump ? 60 : 160) : off, p.standing ? 0 : Math.max(0.15, Math.min(1, p.v / 40 + p.slope * 3))); this.engine.move('flygplan', 'putter', s.gain, inPlane() ? 0 : this.pan(p.x, p.z), s.bright); }
        for (const b of boats) this.boat(b.key, b.frame.x, b.frame.z, b.frame.v, 1);
    }

    /** The refuse truck: its engine, working while it stands and takes the bins, and its beeps as it backs. */
    private refuse(t: number) {
        const f = this.truck, n = Math.floor(t / BEEP);
        if (!truckAt(t, f)) return;
        const d = Math.hypot(f.x - me.position.x, f.z - me.position.z);
        if (d >= TRUCK_EAR) return;
        const s = trainSound(d, f.standing ? 5 : f.v), pan = this.pan(f.x, f.z);
        this.engine.move('sopbil', 'putter', s.gain * 0.8, pan, f.standing ? 520 : 380 + f.v * 35);
        if (n !== this.beeped && f.v > 0.1 && backs(f)) this.engine.bell(1250, 0.3 * carry(d, TRUCK_EAR), pan, d, 0.18);
        this.beeped = n;
    }

    private trains(t: number) {
        for (const p of currentPlans()) {
            if (!poseAt(p, t, this.pose)) continue;
            const { line, head, v, stand, since } = this.pose;
            // its nearest part
            let d = Infinity, x = 0, z = 0;
            for (let s = 0; s <= p.length; s += 20) {
                const c = head - s;
                if (c < 0 || c > line.len) continue;
                at(line, c, this.point, this.point.i);
                const e = Math.hypot(this.point.x - me.position.x, this.point.z - me.position.z);
                if (e < d) { d = e; x = this.point.x; z = this.point.z; }
            }
            if (d > 260) continue;
            const s = trainSound(d, v), pan = this.pan(x, z), id = p.set;
            this.engine.move(`train${id}`, 'train', s.gain, pan, s.bright);
            // the brakes sing on the last stretch, and sigh when it has stopped
            if (!stand && v > 0.5 && v < 7 && braking(p.phases, t)) this.engine.move(`brake${id}`, 'squeal', 0.16 * carry(d, 120), pan, 2500 + v * 90);
            if (stand && since !== undefined && since < 2000 && !this.stopped.has(id)) {
                this.stopped.add(id);
                this.engine.puff([{ t: 0, d: 1.4, f: 3800, q: 0.5, g: 0.9 }], 0.3 * carry(d, 120), pan);
            }
        }
    }

    /** "Öresundståg mot Malmö ankommer till spår ett." One thing at a time: Älmhult's loudspeakers,
     *  or those of the town of the line the player is in (Diö), with its own calls. */
    private station(now: number) {
        if (this.speaking) return;
        const x = me.position.x, z = me.position.z, tile = tileOfWorld(x, z);
        const stations = stationsAt(railTownOf(tile.tx, tile.ty), townRailOf(tile.tx, tile.ty)?.stops ?? [], rail.stops, timetable.trains, timetable.others);
        const near = stationNear(x, z, stations, PA_EAR);
        let say: string[] | null = null;
        // (each station's moments pass whether anybody hears them, as they always have in Älmhult:
        // somebody who comes up to the platform later doesn't hear what was said before)
        for (const st of stations) {
            const said = this.said.get(st.name) ?? this.said.set(st.name, new Set()).get(st.name)!;
            const a = toAnnounce(st.trains, now, said);
            if (a && st === near?.station) say = announcement(a.train, a.news, (k) => clips.has(k));
        }
        if (!near || !say) return;
        this.speaking = true;
        // the loudspeakers stand all along the platform: only a little to one side
        void this.engine.say(say.map((k) => clips.get(k)!), 0.5 * carry(near.d, PA_EAR), this.pan(near.x, near.z) * 0.4).then(() => { this.speaking = false; });
    }

    /** What is underfoot; `y`: the feet, to tell a bridge or a floor from the ground. */
    private surface(x: number, y: number, z: number): Surface {
        if (this.place.hall) return 'stone';
        const tile = tileOfWorld(x, z), t = tileData.get(tileId(tile.tx, tile.ty));
        if (!t) return 'grass';
        const ground = heightAt(x, z);
        if (ground !== null && y - ground > 1.2) return 'stone'; // a footbridge, a stair
        return surfaceAt(t, x, z, this.air.snow);
    }

    private myStep(dt: number) {
        const { x, y, z } = me.velocity, v = Math.hypot(x, z);
        const p = me.position;
        if (y < -3) this.falling = -y;
        else if (this.falling && Math.abs(y) < 1) { // landed
            if (me.anim !== 'fly') this.engine.puff(step(this.surface(p.x, p.y, p.z), Math.random, this.air.wet), Math.min(0.35, 0.05 * this.falling), 0, true);
            this.falling = 0;
        }
        // (riding a bus or a train moves you too: only your own walking makes steps)
        if ((me.anim !== 'walk' && me.anim !== 'run') || bikes.mine || v < 0.4 || Math.abs(y) > 2.5) { this.myLeft = 0.2; return; }
        this.myLeft -= v * dt;
        if (this.myLeft > 0) return;
        this.myLeft = stride(v);
        this.engine.puff(step(this.surface(p.x, p.y, p.z), Math.random, this.air.wet), 0.1 + 0.012 * Math.min(7, v), Math.random() * 0.2 - 0.1, true);
    }

    private walker(key: string, x: number, y: number, z: number, dt: number, budget: number): boolean {
        const d = Math.hypot(x - me.position.x, y - me.position.y, z - me.position.z);
        if (d > WALK_EAR) return false;
        let w = this.walkers.get(key);
        if (!w) this.walkers.set(key, w = { x, z, left: Math.random(), seen: 0 });
        const moved = Math.hypot(x - w.x, z - w.z);
        w.x = x; w.z = z; w.seen = this.tickNo;
        if (moved < 0.02 || moved > 2 || budget <= 0) return false;
        w.left -= moved;
        if (w.left > 0) return true;
        w.left = stride(moved / dt);
        this.engine.puff(step(this.surface(x, y, z), Math.random, this.air.wet), 0.14 * carry(d, WALK_EAR), this.pan(x, z), this.place.hall > 0);
        return true;
    }

    private others(dt: number) {
        let budget = WALKERS;
        for (const [id, g] of avatarGroups) if (g.parent && !riders.has(id) && this.walker(`p${id}`, g.position.x, g.position.y, g.position.z, dt, budget)) budget--;
        for (const name of ['commuters', 'townsfolk', 'gardeners', 'children']) {
            const f = feeds.get(name);
            if (f) for (let i = 0; i < f.n; i++) { const it = f.items[i]!; if (this.walker(it.key, it.x, it.y, it.z, dt, budget)) budget--; }
        }
        for (const [k, w] of this.walkers) if (w.seen !== this.tickNo) this.walkers.delete(k);
    }

    /** Those who work in their gardens (townsfolk/Gardeners.tsx): the mower, the water, each stroke of the rest. */
    private gardens() {
        for (const [key, g] of gardenersHere) {
            const d = Math.hypot(g.x - me.position.x, g.z - me.position.z), { work } = g.o;
            if (work === 'mower') { if (d < MOWER_EAR) { const s = mowerSound(d, g.works); this.engine.move(`klipp${key}`, 'mower', s.gain, this.pan(g.x, g.z), s.bright); } continue; }
            if (work === 'sit' || work === 'wash') continue;
            const n = Math.floor(strokesBy(work, g.t)), was = this.toolAt.get(key);
            this.toolAt.set(key, n);
            if (!g.works || d >= TOOL_EAR) continue;
            if (work === 'can') this.engine.move(`vatten${key}`, 'wash', 0.05 * carry(d, TOOL_EAR), this.pan(g.x, g.z), 3200);
            else if (was !== undefined && n !== was) this.engine.puff(toolStroke(work, Math.random), 0.6 * carry(d, TOOL_EAR), this.pan(g.x, g.z));
        }
        for (const k of this.toolAt.keys()) if (!gardenersHere.has(k)) this.toolAt.delete(k);
    }

    /** The bell at a level crossing, from its red light until the barriers are down. */
    private crossing(t: number) {
        const near = CROSSINGS_OFF ? null : crossingNear(me.position.x, me.position.z, CROSSING_EAR), n = Math.floor(t / DING);
        if (n === this.dinged) return;
        this.dinged = n;
        if (!near || !ringsAt(closings(t), near.crossing.id, t)) return;
        this.engine.bell(740, 0.5 * carry(near.d, CROSSING_EAR), this.pan(near.crossing.x, near.crossing.z), near.d, 0.12);
    }

    private church(now: number) {
        const sec = (now % 3_600_000) / 1000; // Swedish time is whole hours from UTC
        const n = sec < 60 ? strokes(Math.floor(townTime(now).min / 60), sec) : 0;
        if (n === this.struck) return;
        // only a stroke that begins now: not the ones missed before, nor the end of the hour
        const fresh = this.struck >= 0 && n === this.struck + 1;
        this.struck = n;
        if (!fresh) return;
        const near = churchAt(me.position.x, me.position.z);
        if (!near) return;
        const { church: c, d } = near;
        this.engine.bell(c.note, 0.7 * carry(d, c.reach), this.pan(c.x, c.z), d);
    }
}
