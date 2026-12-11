// The town's own sounds near the player: cars, buses, trains and the station's loudspeakers,
// footsteps (yours and other people's), and the church clock. Reads what the other layers draw
// and runs ten times a second from Ambience.tsx.
import { bikes, riders } from '../bikes/store.ts';
import { me } from '../state.ts';
import { avatarGroups } from '../net/RemotePlayers.tsx';
import { feeds } from '../physics/feeds.ts';
import { renderTime } from '../physics/loop.ts';
import { traffic } from '../traffic/store.ts';
import { liveBuses } from '../buses/Buses.tsx';
import { currentPlans, newAt } from '../trains/carPose.ts';
import { poseAt, type Pose } from '../trains/plan.ts';
import { timetable } from '../trains/timetable.ts';
import { at, rail } from '../world/rail/railData.ts';
import { segDist } from '../hud/context.ts';
import { tileData } from '../world/tileIndex.ts';
import { heightAt } from '../world/terrain.ts';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import type { CarPose } from '@elmhood/traffic';
import type { Air } from './air.ts';
import type { AmbienceEngine } from './engine.ts';
import { carry, panOf } from './mix.ts';
import type { Place } from './sense.ts';
import { announcement, toAnnounce } from './station.ts';
import { carSound, CHURCH, hum, step, stride, strokes, surfaceAt, trainSound, type Surface } from './town.ts';

const CARS = 3;           // cars heard one by one, the nearest
const WALKERS = 5;        // other people's footsteps, the nearest
const WALK_EAR = 16;      // m
const BUS_EAR = 45;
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
    private buses = new Map<string, { x: number; z: number; doors: boolean; seen: number }>();
    private said = new Set<string>();
    private speaking = false;
    private stopped = new Set<string>();
    private myLeft = 0;
    private falling = 0;
    private tickNo = 0;
    private struck = -1;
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
        this.busStops(dt);
        this.trains(t);
        this.station(now);
        this.myStep(dt);
        this.others(dt);
        this.church(now);
        this.engine.sweep();
    }

    private cars(t: number) {
        const view = traffic.view, near = this.near;
        let sum = 0, n = 0;
        if (view) for (const id of view.cars.keys()) {
            if (!view.pose(id, t, this.car)) continue;
            const { x, z, v } = this.car, d = Math.hypot(x - me.position.x, z - me.position.z);
            sum += hum(d, v);
            if (d > 55) continue;
            // the CARS nearest, in order
            let i = Math.min(n, CARS - 1);
            if (n >= CARS && near[i]!.d <= d) continue;
            const slot = near[i] ??= { key: '', d: 0, x: 0, z: 0, v: 0 };
            while (i > 0 && near[i - 1]!.d > d) { near[i] = near[i - 1]!; i--; }
            near[i] = slot;
            slot.key = `car${id}`; slot.d = d; slot.x = x; slot.z = z; slot.v = v;
            n = Math.min(CARS, n + 1);
        }
        // (a smooth level: the mix glides after it)
        this.place.traffic = Math.min(1, sum);
        for (let i = 0; i < n; i++) {
            const c = near[i]!, s = carSound(c.d, c.v, this.air.wet);
            this.engine.move(c.key, 'car', s.gain, this.pan(c.x, c.z), s.bright);
        }
    }

    private busStops(dt: number) {
        for (const [key, v] of liveBuses) {
            const { x, z } = v.group.position;
            let b = this.buses.get(key);
            if (!b) this.buses.set(key, b = { x, z, doors: v.doors.visible, seen: 0 });
            const speed = Math.min(25, Math.hypot(x - b.x, z - b.z) / dt);
            b.x = x; b.z = z; b.seen = this.tickNo;
            const d = Math.hypot(x - me.position.x, z - me.position.z), pan = this.pan(x, z);
            if (d < BUS_EAR) this.engine.move(`bus${key}`, 'bus', carry(d, BUS_EAR) * (0.3 + 0.3 * Math.min(1, speed / 12)), pan, 260 + speed * 60);
            if (v.doors.visible !== b.doors) {
                b.doors = v.doors.visible;
                // air let out, the leaves swing, and a knock at the end
                this.engine.puff([{ t: 0, d: 0.5, f: 5200, q: 0.6, g: 0.8 }, { t: 0.25, d: 0.7, f: 900, q: 0.8, g: 0.5 }, { t: 0.95, d: 0.08, f: 220, q: 0.7, g: 1.4, low: true }], 0.3 * carry(d, BUS_EAR), pan);
            }
        }
        for (const [key, b] of this.buses) if (b.seen !== this.tickNo) this.buses.delete(key);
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
            const s = trainSound(d, v), pan = this.pan(x, z), id = p.call.id;
            this.engine.move(`train${id}`, 'train', s.gain, pan, s.bright);
            // the brakes sing on the last stretch, and sigh when it has stopped
            if (!stand && v > 0.5 && v < 7 && t < (p.phases[0]?.to ?? 0)) this.engine.move(`brake${id}`, 'squeal', 0.16 * carry(d, 120), pan, 2500 + v * 90);
            if (stand && since !== undefined && since < 2000 && !this.stopped.has(id)) {
                this.stopped.add(id);
                this.engine.puff([{ t: 0, d: 1.4, f: 3800, q: 0.5, g: 0.9 }], 0.3 * carry(d, 120), pan);
            }
        }
    }

    /** "Öresundståg mot Malmö ankommer till spår ett." One thing at a time. */
    private station(now: number) {
        if (this.speaking) return;
        const a = toAnnounce(timetable.trains, now, this.said);
        if (!a) return;
        let d = Infinity, bx = 0, bz = 0;
        for (const s of rail.stops) {
            const e = segDist(me.position.x, me.position.z, s.a, s.b);
            if (e < d) { d = e; bx = (s.a[0] + s.b[0]) / 2; bz = (s.a[1] + s.b[1]) / 2; }
        }
        const say = announcement(a.train, a.news, (k) => clips.has(k));
        if (d > PA_EAR || !say) return;
        this.speaking = true;
        // the loudspeakers stand all along the platform: only a little to one side
        void this.engine.say(say.map((k) => clips.get(k)!), 0.5 * carry(d, PA_EAR), this.pan(bx, bz) * 0.4).then(() => { this.speaking = false; });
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
        if (me.anim === 'fly' || bikes.mine || v < 0.4 || Math.abs(y) > 2.5) { this.myLeft = 0.2; return; }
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
        for (const name of ['commuters', 'townsfolk']) {
            const f = feeds.get(name);
            if (f) for (let i = 0; i < f.n; i++) { const it = f.items[i]!; if (this.walker(it.key, it.x, it.y, it.z, dt, budget)) budget--; }
        }
        for (const [k, w] of this.walkers) if (w.seen !== this.tickNo) this.walkers.delete(k);
    }

    private church(now: number) {
        const sec = (now % 3_600_000) / 1000; // Swedish time is whole hours from UTC
        const n = sec < 60 ? strokes(Number(hourFmt.format(now)), sec) : 0;
        if (n === this.struck) return;
        // only a stroke that begins now: not the ones missed before, nor the end of the hour
        const fresh = this.struck >= 0 && n === this.struck + 1;
        this.struck = n;
        if (!fresh) return;
        const m = Math.hypot(CHURCH.x - me.position.x, CHURCH.z - me.position.z);
        this.engine.bell(CHURCH.note, 0.7 * carry(m, CHURCH.reach), this.pan(CHURCH.x, CHURCH.z), m);
    }
}

const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', hour: '2-digit', hourCycle: 'h23' });
