// Buses driving through Älmhult on the real timetable, late or early as the live feed says (see
// packages/buses and store.ts). Every client computes the same bus at the same place from the timetable,
// the live delays and the shared server clock; nothing is streamed per frame.
//
// A handful of buses are on the road at once, so each visible bus has a small group of its own: its
// destination signs with a canvas texture of its own ("1 Handelsområdet"),
// on its body, which moves on its springs (vehicles/ride.ts). The buses themselves are drawn
// together (vehicles/fleet.ts).
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three';
import { environment } from '../sky/environment.ts';
import { RoadBeams, lightsOn } from '../sky/headlights.ts';
import { light } from '../sky/materials.ts';
import { me } from '../state.ts';
import { toSwedish } from '@elmhood/protocol';
import { Fleet, NEAR } from '../vehicles/fleet.ts';
import { BRAKING, DRIVING, HOLLOW, NIGHT, SPRUNG_AT, vehicleMaterial } from '../vehicles/material.ts';
import { LITE } from '../device.ts';
import { BRAKE_LAMP, RED_LAMP, WHITE_LAMP, mirrored, streaks } from '../sky/streaks.ts';
import { cabinLight } from '../vehicles/insideMaterial.ts';
import { busGroundAhead } from './ground.ts';
import { BusGlow, GLOW, nowhere } from './glow.ts';
import { Interior } from './interior.ts';
import { seedOf, sitting } from './passengers.ts';
import { displayText, nextCall } from './next.ts';
import { OPEN } from './board.ts';
import { BUS, newRide, ride, type Springs } from '../vehicles/ride.ts';
import { LINE_SHARE, busModels, type BusModel } from './models.ts';
import { liveryOf } from './livery.ts';
import { busOffset, busPlan, busDelays, busesDrawn, followBuses, startBuses, BUSES_OFF } from './store.ts';
import { ride as myRide } from './riding.ts';
import { headAt, schedOf, seenAt, type Prepared } from '@elmhood/buses';
import { frameAt, newFrame, tauOf, type BusRun } from './frame.ts';
import { renderTime } from '../physics/loop.ts';
import { serverNow } from '../net/clock.ts';

/** Draw buses within this distance of the player (m). */
const VIEW = 650;
/** How fast a bus catches up with a changed delay (s of delay per s). */
const CATCH_UP = 2;
/** A delay change larger than this (s) jumps instead. */
const JUMP = 150;
/** How fast a bus's place in a queue may change when a delay changes the order (m per s). */
const SHUFFLE = 4;
/** A bus nearer than this has its inside drawn (m from its middle); at most INSIDES of them. */
const INSIDE_NEAR = LITE ? 22 : 32;
const INSIDES = LITE ? 1 : 2;
/** ...and keeps it until it is this much farther (m). */
const INSIDE_KEEP = 10;

/** A destination sign texture: amber LED text on black. */
function signTexture(line: string, head: string, w: number, h: number): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512; c.height = Math.round((512 * h) / w);
    const g = c.getContext('2d')!;
    g.fillStyle = '#0b0b0a';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#ffb21a';
    g.textBaseline = 'middle';
    const fs = Math.round(c.height * 0.72);
    g.font = `bold ${fs}px system-ui, sans-serif`;
    // (the number in a field of its own, as the sign at the back shows that alone)
    const field = c.width * LINE_SHARE;
    g.textAlign = 'center';
    g.fillText(line, field / 2, c.height / 2, field - 8);
    g.textAlign = 'left';
    const lw = field + c.height * 0.1;
    g.font = `${Math.round(fs * 0.85)}px system-ui, sans-serif`;
    let text = head;
    while (text.length > 3 && g.measureText(text).width > c.width - lw - 8) text = text.slice(0, -2) + '…';
    g.fillText(text, lw, c.height / 2);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

/** How far a bus lets its right side down at a stop (radians). */
const KNEEL = 0.035;

let fleetOf: Fleet | null = null;
/** the fleet's models, in this order (Fleet.push takes the index) */
const KINDS = ['town', 'regional', 'skane'] as const;
const busFleet = () => fleetOf ??= new Fleet('bus', KINDS.map((k) => busModels()[k].body), vehicleMaterial, { near: 8, far: 16 });
const WHITE = new Color(1, 1, 1);
/** Headlights light the road within this distance of the player (m). */
const BEAM = 250;

export class BusView {
    group = new Group();
    /** what moves with the body */
    private sprung = new Group();
    readonly ride = newRide();
    private kneel = 0;
    private springs: Springs;
    /** are its doors open (the sounds they make), and how far, 0..1 */
    doors = { visible: false };
    open = 0;
    private tex: CanvasTexture;
    private mat: MeshBasicMaterial;
    was = 0;                 // speed the frame before (brake lights)
    shown = 0;               // display delay (s), eased towards the live one
    seen = 0;                // frame stamp
    back = 0;                // m behind its place by the timetable (queueing), eased
    side = 0;                // m left of its path (pulling out), eased
    /** its inside, while it is one of the nearest (interior.ts) */
    inside: Interior | null = null;
    dist = Infinity;         // m from the player this frame
    /** its run and how it is eased: where it is at any moment (frame.ts) */
    readonly run: BusRun = { trip: 0, base: 0, shown: 0, back: 0, side: 0, len: 12, waits: [] };
    /** where it is drawn this frame */
    readonly frame = newFrame();
    /** somebody inside pressed stop (riding.ts): the display says STANNAR */
    asked = false;
    /** the bus will stop at its next stop: the player pressed stop, or (it stops at every stop) somebody did, 150 m before it */
    stopping = false;
    /** the kerb beside it while it stands (glow.ts) */
    readonly beside = nowhere();
    /** what its display says (while it has an inside) */
    next = '';

    constructor(public model: BusModel, line: string, head: string, /** who sits in it */ readonly seed: number, readonly key: string) {
        this.springs = { ...BUS, base: model.axles[1] - model.axles[0], r: model.wheelR };
        this.tex = signTexture(line, head, model.sign.w, model.sign.h);
        this.mat = new MeshBasicMaterial({ map: this.tex, toneMapped: false });
        const signs = new Mesh(model.signs, this.mat);
        this.sprung.add(signs);
        this.group.add(this.sprung);
    }

    /** Where it is now (time `t`, ms): its wheels turn and its body follows; `stands`: at a stop, let down towards the kerb. */
    move(t: number, yaw: number, slope: number, v: number, stands: boolean) {
        const g = this.group, r = this.ride;
        const dt = Math.max(0, Math.min(0.1, (t - r.t) / 1000));
        this.kneel += ((stands ? KNEEL : 0) - this.kneel) * (1 - Math.exp(-2.5 * dt));
        this.doors.visible = stands;
        // the doors by the time gone, however few the frames (a short stop between the towns: DWELL_OUT)
        const dtDoors = Math.max(0, Math.min(1, (t - r.t) / 1000));
        this.open = Math.max(0, Math.min(1, this.open + (stands ? dtDoors : -dtDoors) / 1.6));
        g.rotation.set(slope, yaw, 0, 'YXZ');
        g.updateMatrix();
        ride(r, this.springs, t, g.position.x, g.position.z, yaw, v, g.position.y, slope, -this.kneel);
        // (as the shader does with the body: vehicles/material.ts)
        this.sprung.position.set(r.roll * SPRUNG_AT, r.up, -r.pitch * SPRUNG_AT);
        this.sprung.rotation.set(r.pitch, 0, r.roll);
    }

    /** Its inside drawn, or not. */
    showInside(on: boolean) {
        if (on && !this.inside) { this.inside = new Interior(this.model.spec, this.seed); this.sprung.add(this.inside.group); }
        else if (!on && this.inside) { this.sprung.remove(this.inside.group); this.inside.dispose(); this.inside = null; }
    }

    dispose() {
        this.showInside(false);
        this.tex.dispose();
        this.mat.dispose();
    }
}

/** HH:MM in Swedish time, for the displays. */
function swedishClock(t: number): string {
    const d = new Date(toSwedish(t));
    return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/** The nearest buses get their insides (the next frame draws them hollow); the others lose them. */
function pickInsides(views: Map<string, BusView>, frame: number) {
    const near = [...views.values()].filter((v) => v.seen === frame && v.dist < (v.inside ? INSIDE_NEAR + INSIDE_KEEP : INSIDE_NEAR));
    near.sort((a, b) => (a.inside ? a.dist - INSIDE_KEEP : a.dist) - (b.inside ? b.dist - INSIDE_KEEP : b.dist));
    const keep = new Set(near.slice(0, INSIDES));
    for (const v of views.values()) v.showInside(keep.has(v));
}

/** Who sits in a bus with an inside now: they get on and off at its stops. The player's seat is theirs. */
function passengers(p: Prepared, v: BusView, t: number) {
    const sc = schedOf(p, v.run.trip), s = v.frame.s, n = sc.s.length;
    let k = 0;
    // (as soon as it sets off the stop is behind it)
    while (k < n && (v.frame.standing ? sc.s[k]! < s - 0.5 : sc.s[k]! <= s)) k++;
    const from = k === 0 ? sc.from : sc.arr[k]!;
    const stay = v.frame.standing && k < n && v.open > OPEN ? Math.max(0, Math.min(1, (tauOf(v.run, t) - from) / ((k === n - 1 ? sc.to : sc.dep[k]!) - from))) : -1;
    const own = myRide.key === v.key ? myRide.seat : -1;
    v.inside!.seat(sitting(p, v.run.trip, v.key, k, stay).filter(([i]) => i !== own), Math.max(0, v.dist - v.model.spec.len / 2));
}

/** The buses being drawn, by run (the sounds they make: ambience/townSounds.ts). */
export const liveBuses = new Map<string, BusView>();

export const Buses = component((ctx) => {
    startBuses();
    const root = new Group();
    root.name = 'buses';
    const fleet = busFleet();
    const glow = new BusGlow(), beams = new RoadBeams(16);
    root.add(fleet.root, glow.mesh, beams.mesh);
    const views = liveBuses;
    const fr = newFrame();
    let frame = 0, lastT = 0, drawnPlan: unknown = null;

    let pictures = 0;
    useTimedFrame('bussar', ({ camera }) => {
        // the second frame: the first picture is drawn (the lines between the towns come after it: store.ts)
        if (pictures < 2 && ++pictures === 2) busesDrawn();
        followBuses(me.position.x, me.position.z, myRide.key !== '');
        const p = busPlan();
        if (p !== drawnPlan) {
            // another town's buses (or none while its timetable is on its way): their runs are
            // counted anew, so none of the ones before is kept
            for (const v of views.values()) { root.remove(v.group); v.dispose(); }
            views.clear();
            drawnPlan = p;
        }
        if (!p || BUSES_OFF) return;
        frame++;
        // the time the frame shows (between the last two physics ticks: the bus's colliders and
        // whoever rides it are at the same place), on the buses' clock
        const t = (renderTime() ?? serverNow()) + busOffset();
        const dt = lastT ? Math.min(1, Math.max(0, (t - lastT) / 1000)) : 0;
        lastT = t;
        const mx = me.position.x, mz = me.position.z;
        const live = busDelays();
        const dark = lightsOn(light.night, light.grey, Math.max(environment.rain, environment.snowfall, environment.fog));
        cabinLight.value = dark ? 1 : 0.15;
        const clock = swedishClock(t);
        for (const now of seenAt(p, t, live)) {
            const run = now.run;
            const trip = p.tt.trips[run.trip];
            const route = p.tt.routes[trip.r];
            let v = views.get(run.key);
            // ease the shown delay towards the live one, so a new fix doesn't make the bus jump
            const target = run.delay;
            const shown = v ? (Math.abs(target - v.shown) > JUMP ? target : v.shown + Math.max(-CATCH_UP * dt, Math.min(CATCH_UP * dt, target - v.shown))) : target;
            const kind = liveryOf(p.tt.op, route.short, route.town), m = busModels()[kind];
            const back = now.pose.s - now.s, ease = (from: number, to: number) => (v ? from + Math.max(-SHUFFLE * dt, Math.min(SHUFFLE * dt, to - from)) : to);
            const b = ease(v?.back ?? 0, back), side = ease(v?.side ?? 0, now.side);
            const want: BusRun = { trip: run.trip, base: run.base, shown, back: b, side, len: m.len, waits: run.waits };
            if (v) { fr.yaw = v.frame.yaw; fr.slope = v.frame.slope; }
            if (!frameAt(p, want, t, fr)) continue;
            if (Math.hypot(fr.x - mx, fr.z - mz) > VIEW) continue;
            if (!v) {
                // the sign shows where it goes from its next stop on
                let k = 0;
                const sc0 = schedOf(p, run.trip);
                while (k < sc0.s.length - 1 && sc0.s[k] < fr.s - 1) k++;
                v = new BusView(m, route.short, headAt(p, trip, k), seedOf(run.key), run.key);
                v.shown = target;
                views.set(run.key, v);
                root.add(v.group);
            }
            v.shown = shown;
            v.back = b; v.side = side;
            Object.assign(v.run, want);
            Object.assign(v.frame, fr);
            v.seen = frame;
            v.dist = Math.hypot(fr.x - mx, fr.z - mz);
            if (v.inside) {
                const k = nextCall(p, run.trip, fr.s, false);
                v.stopping = v.asked || (!fr.standing && k >= 0 && trip.c[4 * k + 3]! - fr.s < 150);
                v.next = displayText(p, run.trip, fr.s, fr.standing);
                passengers(p, v, t);
                v.inside.show({ line: route.short, next: v.next, stopping: v.stopping, clock });
            }
            v.group.position.set(fr.x, fr.y, fr.z);
            v.move(t, fr.yaw, fr.slope, fr.v, fr.standing);
            if (v.inside) v.inside.open = v.open;
            if (light.night > 0.05 && v.dist < BEAM) beams.push(v.group.matrix, m.len / 2, fr.y, fr.slope, (d) => busGroundAhead(fr.x, fr.z, fr.yaw, d));
            if (light.night > 0.05 && v.dist < GLOW) glow.bus(v.group.matrix, m.len, m.width, fr.standing, v.beside, v.dist, dt);
            fleet.under(v.group.matrix, busModels()[kind], v.dist);
            const r = v.ride, brakes = fr.standing || fr.v < 0.05 || fr.v < v.was - 0.004;
            v.was = fr.v;
            if (dark) {
                const y = m.spec.floor + 0.43, eye = camera.position;
                mirrored(streaks(), v.group.matrix, 0.77, y, -m.len / 2, eye, WHITE_LAMP);
                mirrored(streaks(), v.group.matrix, 1.03, y + 0.1, m.len / 2, eye, brakes ? BRAKE_LAMP : RED_LAMP);
            }
            fleet.push(KINDS.indexOf(kind), v.dist < NEAR * 1.5, v.group.matrix, WHITE, r.spin, r.steer, DRIVING + (dark ? NIGHT : 0) + (brakes ? BRAKING : 0) + (v.inside ? HOLLOW : 0), 0, r.up, r.pitch, r.roll, v.seed, v.open);
        }
        fleet.flush();
        glow.flush();
        beams.flush();
        pickInsides(views, frame);
        for (const [k, v] of views) {
            if (v.seen === frame) continue;
            root.remove(v.group);
            v.dispose();
            views.delete(k);
        }
    });

    // for scripted checks: where each drawn bus is and which way it faces
    (window as unknown as { __busViews: unknown }).__busViews = () => [...views].map(([key, v]) => {
        const g = v.group;
        return { key, x: g.position.x, y: g.position.y, z: g.position.z, fx: -Math.sin(g.rotation.y), fz: -Math.cos(g.rotation.y), doors: v.doors.visible, inside: !!v.inside };
    });
    ctx.onUnmounted(() => {
        for (const v of views.values()) v.dispose();
        views.clear();
        root.remove(fleet.root);
        glow.dispose();
        beams.dispose();
    });
    return () => <primitive object={root} />;
});
