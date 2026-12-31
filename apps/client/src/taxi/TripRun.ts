// A driver's trips as they go: a call, the way to whoever called, they get in, the way there, they get
// out and it is paid (trips.ts, route.ts). It is the driver's own: the others only see that somebody sits
// in the back (the anim). Loaded when somebody first drives a taxi; run by Trips.tsx.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial, Sphere } from 'three';
import type { TownPlace } from '@elmhood/protocol';
import type { Graph } from '@elmhood/traffic';
import { ambienceBus } from '../ambience/bus.ts';
import { loadFolk, line as spoken } from '../folksound/manifest.ts';
import { greetingAt } from '../folksound/rules.ts';
import { say } from '../hud/say.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import type { Avatar } from '../player/avatar.ts';
import { loadPlaces, placeTime } from '../places/store.ts';
import { LOOKS, lookOf } from '../townsfolk/looks.ts';
import { environment } from '../sky/environment.ts';
import { traffic } from '../traffic/store.ts';
import { getPaid, kronor } from '../wallet/store.ts';
import { ROAD_LIFT } from '../world/ground/roads.ts';
import { placeMark, type MarkLook } from '../world/placeMark.ts';
import { standOn } from '../world/ground/standOn.ts';
import { heightAt, standAt } from '../world/terrain.ts';
import { nearestLane } from './lanes.ts';
import { findWay, onWay, type Way } from './route.ts';
import { JOLTS, SOFT, fare, farText, pickTrip, stopsOf, type Stop, type Trip } from './trips.ts';
import { fareSeatTaken } from './along.ts';
import { mine } from './taxis.ts';
import { taxiPress, taxiUi } from './ui.ts';

/** The way's and the stop's colour; the mark over the stop hangs over the car's roof, as wide as the car is long. */
const YELLOW = '#ffd23f', STOP: MarkLook = { r: 2.3, thick: 0.12, up: 2.1 };
/** The first call comes so soon after one sets off, the next so soon after a trip or a no, and one is up for so long (s). */
const FIRST = 5, NEXT = 7, UP = 25;
/** One is there within this of the stop's lane (m), standing still. */
const THERE = 13, STILL = 0.5;
/** They walk to the car and away from it so fast (m/s), and it takes at most so long (s). */
const WALK = 1.6, WALKING = 6;
/** The line on the street: how far ahead it is shown (m), half its width, how far over the street. */
const AHEAD = 130, HALF = 0.32, OVER = 0.05, STEP = 3;
/** The line's buffer has room for so many places along it (two corners each): 44 steps and the bends' points; it ends where that is full. */
const ROOM = 160;
/** Farther off the way than this one drives another: it is looked for again (m), at most so often (s). */
const LOST = 22, AGAIN = 3;
/** The driver's brakes pressed at more than this is a jolt (m/s). */
const JOLT = 7;

type Phase = '' | 'call' | 'fetch' | 'in' | 'drive' | 'out';

export class TripRun {
    readonly root = new Group();
    private phase: Phase = '';
    private trip: Trip | null = null;
    private way: Way | null = null;
    private finding: Generator<void, Way | null> | null = null;
    private wait = FIRST;
    private lost = 0;
    private at = 0;
    private left = 0;
    private metres = 0;
    private jolts = 0;
    private braked = false;
    private last = '';
    private who: Avatar | null = null;
    private readonly feet = { x: 0, y: 0, z: 0, yaw: 0, t: 0 };
    private stops: Stop[] | null = null;
    private graph: Graph | null = null;
    private places: readonly TownPlace[] | null = null;
    private drawn = { x: NaN, z: NaN };
    private readonly line: Mesh<BufferGeometry, MeshBasicMaterial>;
    private ring: Mesh | null = null;
    /** whether it lies on solid ground (else it is made again) */
    private ringSure = false;
    /** the stop it is over */
    private over: Stop | null = null;
    /** so many of the line's corners are drawn */
    private idxs = 0;
    private readonly pos = new BufferAttribute(new Float32Array(ROOM * 2 * 3), 3);
    private readonly idx = new BufferAttribute(new Uint16Array((ROOM - 1) * 6), 1);

    constructor() {
        this.root.name = 'taxi trip';
        const flat = (o: number) => new MeshBasicMaterial({ color: new Color(YELLOW), transparent: true, opacity: o, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        // one buffer for good, written anew as one drives on
        const geo = new BufferGeometry();
        geo.setAttribute('position', this.pos.setUsage(DynamicDrawUsage));
        geo.setIndex(this.idx.setUsage(DynamicDrawUsage));
        geo.setDrawRange(0, 0);
        geo.boundingSphere = new Sphere(undefined, AHEAD);
        this.line = new Mesh(geo, flat(0.62));
        this.line.frustumCulled = false;
        this.line.visible = false;
        this.root.add(this.line);
        void loadPlaces().then((l) => { this.places = l; });
        void loadFolk();
    }

    /** Where the trip goes now. */
    private get goal(): Stop | null { return this.trip && (this.phase === 'fetch' ? this.trip.from : this.phase === 'drive' ? this.trip.to : null); }

    update(dt: number) {
        // (trips are a taxi's: a monster truck fetches nobody)
        if (!mine.on || mine.kind !== 'taxi') { if (this.phase || taxiUi.trip) this.stop(); return; }
        const g = traffic.graph;
        // only in Älmhult: a town of the region has its own streets, and its places aren't these
        if (!g || traffic.area !== '' || !this.places) { if (this.phase) this.stop(); return; }
        if (g !== this.graph) { this.graph = g; this.stops = stopsOf(g, this.places); if (this.phase) this.stop(); }
        // (a townsperson needs the last back seat: while a friend has it nobody calls, and whoever was on the way in takes another)
        if (fareSeatTaken()) {
            if (this.phase === 'fetch' || this.phase === 'in') say('Bilen är full, så kunden tar nästa taxi.');
            if (this.phase === 'call' || this.phase === 'fetch' || this.phase === 'in') this.end(NEXT);
            else if (this.phase === '') this.wait = NEXT;
        }
        this.find(dt);
        this.walkers(dt);
        if (this.phase === '') { this.wait -= dt; if (this.wait <= 0) this.call(); }
        else if (this.phase === 'call') this.answer(dt);
        else if (this.phase === 'fetch' || this.phase === 'drive') this.drive();
        this.draw();
    }

    private call() {
        this.wait = NEXT;
        const t = pickTrip(this.stops!, mine, placeTime(), Math.random, this.last);
        if (!t) return;
        this.trip = t;
        this.phase = 'call';
        this.wait = UP;
        // (what it pays is known once its way is)
        this.metres = 0;
        this.finding = findWay(this.graph!, t.from.on, t.to.on);
    }

    private answer(dt: number) {
        const t = this.trip!;
        this.wait -= dt;
        if (this.finding) return;
        if (!this.metres) {
            // no way there (a street one can't get out of): another
            if (!this.way) { this.end(1); return; }
            this.metres = this.way.len;
            this.way = null;
            // and there has to be a way from here to whoever calls (a lane one only gets out of has none)
            const on = nearestLane(this.graph!, mine.x, mine.z, mine.yaw);
            if (!on) { this.end(1); return; }
            this.finding = findWay(this.graph!, on, t.from.on);
            return;
        }
        if (!taxiUi.offer) {
            if (!this.way) { this.end(1); return; }
            this.way = null;
            taxiUi.offer = `${t.from.name} → ${t.to.name} · ${fare(this.metres)} kr`;
        }
        if (taxiUi.asks.length) return;   // (the card is somebody's who asks to come along: along.ts)
        if (taxiPress.take) { taxiPress.take = false; this.set('fetch'); this.appear(t.from); return; }
        if (taxiPress.pass || this.wait <= 0) { taxiPress.pass = false; this.end(NEXT); }
    }

    private set(p: Phase) {
        this.phase = p;
        taxiUi.offer = '';
        this.way = null; this.finding = null; this.at = 0; this.lost = 0;
        this.drawn.x = NaN;
        if (p === 'fetch' || p === 'drive') this.look();
    }

    /** Looks for the way from here to where it goes now. */
    private look() {
        const on = nearestLane(this.graph!, mine.x, mine.z, mine.yaw), to = this.goal;
        this.lost = AGAIN;
        if (on && to) this.finding = findWay(this.graph!, on, to.on);
    }

    private find(dt: number) {
        this.lost = Math.max(0, this.lost - dt);
        if (!this.finding) return;
        // a few pieces a frame: about a millisecond each
        for (let k = 0; k < 2; k++) {
            const r = this.finding.next();
            if (!r.done) continue;
            this.finding = null;
            if (r.value || this.phase === 'call') this.way = r.value;
            this.at = 0; this.drawn.x = NaN;
            return;
        }
    }

    private drive() {
        const to = this.goal!, d = Math.hypot(mine.x - to.on.x, mine.z - to.on.z);
        if (this.way) {
            const w = onWay(this.way, mine.x, mine.z, this.at);
            this.left = w.left;
            if (w.off > LOST && !this.finding && this.lost === 0) this.look();
            else if (w.off < LOST) this.at = w.i;
        } else { this.left = d; if (!this.finding && this.lost === 0) this.look(); }
        if (this.phase === 'drive') {
            // how soft: the driver's own brakes, not the car's
            const hard = mine.pressed && Math.abs(mine.v) > JOLT;
            if (hard && !this.braked) this.jolts++;
            this.braked = hard;
        }
        const name = to.name, near = d < THERE;
        const line = this.phase === 'fetch' ? (near ? 'Stanna, så kliver kunden in' : `Hämta vid ${name}`) : near ? 'Stanna, så kliver kunden av' : `Kör till ${name}`;
        const small = near ? name : `${farText(Math.max(d, this.left))} kvar · ${fare(this.metres)} kr`;
        if (taxiUi.trip !== line) taxiUi.trip = line;
        if (taxiUi.tripSmall !== small) taxiUi.tripSmall = small;
        if (!near || Math.abs(mine.v) > STILL) return;
        if (this.phase === 'fetch') { this.set('in'); this.feet.t = 0; this.speak(greetingAt(environment.hour)); }
        else this.arrive();
    }

    private arrive() {
        const soft = this.jolts <= JOLTS, kr = fare(this.metres) + (soft ? SOFT : 0);
        getPaid(kr);
        mine.fare = false;
        say(`+${kr} kr${soft ? ' · mjukt kört!' : ''} Du har ${kronor()} kr.`, 5000);
        this.speak('hejda');
        // out on the kerb's side, and off to the door
        const to = this.trip!.to, side = Math.sign((to.x - mine.x) * Math.cos(mine.yaw) - (to.z - mine.z) * Math.sin(mine.yaw)) || 1;
        this.last = to.id;
        this.set('out');
        this.feet.x = mine.x + Math.cos(mine.yaw) * 1.5 * side; this.feet.z = mine.z - Math.sin(mine.yaw) * 1.5 * side;
        this.feet.t = 0;
        if (this.who) this.who.group.visible = true;
    }

    /** Whoever is fetched stands at the kerb and waves. */
    private appear(s: Stop) {
        this.who = makeKullerAvatar(lookOf(Math.floor(Math.random() * LOOKS)), undefined, Math.random());
        this.root.add(this.who.group);
        Object.assign(this.feet, { x: s.x, z: s.z, yaw: Math.atan2(s.x - s.on.x, s.z - s.on.z), t: 0 });
    }

    /** They stand and wave, walk to the car, or away from it. */
    private walkers(dt: number) {
        const w = this.who, f = this.feet;
        if (!w || this.phase === 'drive') return;
        let v = 0, anim = 'idle';
        f.t += dt;
        const go = (x: number, z: number) => {
            const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz), s = Math.min(d, WALK * dt);
            if (d > 0.05) { f.x += (dx / d) * s; f.z += (dz / d) * s; f.yaw = Math.atan2(-dx, -dz); v = WALK; anim = 'walk'; }
            return d;
        };
        if (this.phase === 'fetch') { if (Math.hypot(mine.x - f.x, mine.z - f.z) < 60) anim = 'wave'; }
        else if (this.phase === 'in') {
            // to the back door on their side
            const side = Math.sign((f.x - mine.x) * Math.cos(mine.yaw) - (f.z - mine.z) * Math.sin(mine.yaw)) || 1;
            const d = go(mine.x + Math.cos(mine.yaw) * 1.25 * side + Math.sin(mine.yaw) * 0.6, mine.z - Math.sin(mine.yaw) * 1.25 * side + Math.cos(mine.yaw) * 0.6);
            // (it drove off before they were in: they wait again)
            if (d > THERE + 8) { const s = this.trip!.from; f.x = s.x; f.z = s.z; f.yaw = Math.atan2(s.x - s.on.x, s.z - s.on.z); this.set('fetch'); return; }
            if (d < 0.35 || (f.t > WALKING && Math.abs(mine.v) < STILL)) { w.group.visible = false; mine.fare = true; this.jolts = 0; this.braked = true; this.set('drive'); return; }
        } else if (this.phase === 'out') {
            const to = this.trip!.to, d = go(to.x + (to.x - to.on.x) * 0.6, to.z + (to.z - to.on.z) * 0.6);
            if (d < 0.3 || f.t > WALKING) { this.end(NEXT); return; }
        }
        const y = standAt(f.x, f.z);
        if (y === null) { w.group.visible = false; return; }
        w.group.visible = true;
        w.group.position.set(f.x, y, f.z);
        w.group.rotation.y = f.yaw;
        w.update(dt, v, anim, 0);
    }

    /** The line along the street ahead, and the ring where one stops. */
    private draw() {
        const to = this.goal, w = this.way;
        if (to !== this.over) this.unmark();
        if (to && !this.ringSure) {
            // on what is drawn there, the pavement too; made once more when the ground there is solid (standOn.ts)
            const { x, z } = to.on, foot = standOn(x, z);
            if (foot && (!this.ring || foot.sure)) {
                this.unmark();
                this.root.add(this.ring = placeMark(YELLOW, (dx, dz) => (standOn(x + dx, z + dz)?.y ?? foot.y) - foot.y, STOP));
                this.ring.position.set(x, foot.y + ROAD_LIFT, z);
                this.over = to; this.ringSure = foot.sure;
            }
        }
        this.line.visible = !!to && !!w && this.idxs > 0;
        if (!to || !w || Math.hypot(mine.x - this.drawn.x, mine.z - this.drawn.z) < 2) return;
        this.drawn.x = mine.x; this.drawn.z = mine.z;
        const here = onWay(w, mine.x, mine.z, this.at), pos = this.pos.array, idx = this.idx.array;
        let x = here.x, z = here.z, i = here.i + 2, gone = 0, last = -1, n = 0, m = 0;
        const put = (px: number, pz: number, ux: number, uz: number) => {
            const y = heightAt(px, pz);
            if (y === null) { last = -1; return; }
            const h = y + ROAD_LIFT + OVER;
            pos[n * 3] = px - uz * HALF; pos[n * 3 + 1] = h; pos[n * 3 + 2] = pz + ux * HALF;
            pos[n * 3 + 3] = px + uz * HALF; pos[n * 3 + 4] = h; pos[n * 3 + 5] = pz - ux * HALF;
            if (last >= 0) { idx[m++] = last; idx[m++] = last + 1; idx[m++] = n; idx[m++] = last + 1; idx[m++] = n + 1; idx[m++] = n; }
            last = n; n += 2;
        };
        while (i + 1 < w.pts.length && gone < AHEAD && n < ROOM * 2) {
            const dx = w.pts[i]! - x, dz = w.pts[i + 1]! - z, l = Math.hypot(dx, dz);
            if (l < 0.05) { i += 2; continue; }
            const s = Math.min(l, STEP);
            // (it begins a little before the bonnet)
            if (gone > 3.5) put(x, z, dx / l, dz / l);
            x += (dx / l) * s; z += (dz / l) * s; gone += s;
            if (s === l) i += 2;
        }
        this.pos.needsUpdate = this.idx.needsUpdate = true;
        const geo = this.line.geometry;
        geo.setDrawRange(0, m);
        this.line.visible = (this.idxs = m) > 0;
        // (three.js goes by its middle for what is drawn over what)
        geo.boundingSphere!.center.set(mine.x, mine.y, mine.z);
    }

    /** A line of the townsfolk's own voices. */
    private speak(cat: string) {
        void loadFolk().then((m) => {
            const l = m && spoken(m, Math.floor(Math.random() * m.voices.length), cat);
            if (!l) return;
            const bus = ambienceBus();
            if (bus.ac.state !== 'running') return;
            void fetch(l.url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => bus.ac.decodeAudioData(b)).then((b) => {
                const s = bus.ac.createBufferSource(), v = bus.ac.createGain();
                s.buffer = b; v.gain.value = 0.5;
                s.connect(v).connect(bus.outdoors);
                s.onended = () => v.disconnect();
                s.start();
            }).catch(() => {});
        });
    }

    /** No trip any more; the next call in `next` s. */
    private end(next: number) {
        this.phase = ''; this.trip = null; this.way = null; this.finding = null;
        this.wait = next;
        this.jolts = 0;
        mine.fare = false;
        taxiPress.take = taxiPress.pass = false;
        if (this.who) { this.root.remove(this.who.group); this.who.dispose(); this.who = null; }
        this.line.visible = false; this.unmark();
        Object.assign(taxiUi, { offer: '', trip: '', tripSmall: '' });
    }

    /** Out of the taxi, or out of town: whoever sat in it gets out there. */
    stop() {
        if (this.phase === 'drive') say('Kunden gick av här.');
        this.end(FIRST);
    }

    /** For the checks: how it goes, and a point of the way some metres ahead. */
    probe() {
        const w = this.way, at = w && onWay(w, mine.x, mine.z, this.at);
        let ahead: number[] | null = null;
        if (w && at) { let i = at.i + 2; while (i + 3 < w.pts.length && Math.hypot(w.pts[i]! - mine.x, w.pts[i + 1]! - mine.z) < 7) i += 2; const dx = w.pts[i]! - at.x, dz = w.pts[i + 1]! - at.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l, 7); ahead = [at.x + (dx / l) * s, at.z + (dz / l) * s]; }
        return { ahead, phase: this.phase, from: this.trip?.from, to: this.trip?.to, left: this.left, metres: this.metres, way: this.way?.pts.length ?? 0, stops: this.stops?.length ?? 0, jolts: this.jolts };
    }

    dispose() { this.end(0); this.line.geometry.dispose(); this.line.material.dispose(); }
    private unmark() { this.ring?.geometry.dispose(); this.ring?.removeFromParent(); this.ring = this.over = null; this.ringSure = false; }
}
