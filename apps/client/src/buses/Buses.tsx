// Buses driving through Älmhult on the real timetable, late or early as the live feed says (see
// plan.ts and store.ts). Every client computes the same bus at the same place from the timetable,
// the live delays and the shared server clock; nothing is streamed per frame.
//
// A handful of buses are on the road at once, so each visible bus has a small group of its own: the
// door openings (shown while it stands at a stop) and two destination signs with a canvas texture of its own ("1 Handelsområdet"),
// on its body, which moves on its springs (vehicles/ride.ts). The buses themselves are drawn
// together (vehicles/fleet.ts).
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { environment } from '../sky/environment.ts';
import { beamMaterial, lightsOn } from '../sky/headlights.ts';
import { light } from '../sky/materials.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { ROAD_LIFT } from '../world/ground/roads.ts';
import { figureMaterial } from '../kuller/material.ts';
import { Fleet, NEAR } from '../vehicles/fleet.ts';
import { BRAKING, DRIVING, NIGHT, SPRUNG_AT, vehicleMaterial } from '../vehicles/material.ts';
import { BUS, newRide, ride, type Springs } from '../vehicles/ride.ts';
import { busModels, type BusModel } from './models.ts';
import { busNow, busPlan, busDelays, startBuses, BUSES_OFF } from './store.ts';
import { headAt, poseOf, pointAt, runsAt, schedOf, type BusPose, type Prepared, type Run } from './plan.ts';
import { bayIndex, bayWeight, intoBay, type Bay } from './bays.ts';

/** Draw buses within this distance of the player (m). */
const VIEW = 650;
/** How fast a bus catches up with a changed delay (s of delay per s). */
const CATCH_UP = 2;
/** A delay change larger than this (s) jumps instead. */
const JUMP = 150;
/** The front door is this far behind the bus's nose (m): that is where it stops. */
const DOOR = 1.8;
/** Gap between buses queueing at one stop (m). */
const GAP = 2;
/** Buses drive this far right of the shape (the road's centre line), m. */
const KEEP_RIGHT = 1.7;

const plane = new PlaneGeometry(1, 1);

let baysFor: Prepared | null = null, bayList: (Bay | undefined)[] = [];
const baysOf = (p: Prepared) => { if (baysFor !== p) { baysFor = p; bayList = bayIndex(p); } return bayList; };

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
    g.fillText(line, c.height * 0.25, c.height / 2);
    const lw = g.measureText(line).width + c.height * 0.6;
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
const busFleet = () => fleetOf ??= new Fleet('bus', [busModels().town.body, busModels().regional.body], vehicleMaterial, { near: 8, far: 16 });
const WHITE = new Color(1, 1, 1);

class BusView {
    group = new Group();
    /** what moves with the body */
    private sprung = new Group();
    readonly ride = newRide();
    private kneel = 0;
    private springs: Springs;
    doors: Mesh;
    private beam: Mesh;
    private tex: CanvasTexture;
    private mat: MeshBasicMaterial;
    was = 0;                 // speed the frame before (brake lights)
    shown = 0;               // display delay (s), eased towards the live one
    seen = 0;                // frame stamp

    constructor(public model: BusModel, line: string, head: string) {
        this.springs = { ...BUS, base: model.axles[1] - model.axles[0], r: model.wheelR };
        this.doors = new Mesh(model.doors, figureMaterial);
        this.doors.visible = false;
        this.tex = signTexture(line, head, model.signFront.w, model.signFront.h);
        this.mat = new MeshBasicMaterial({ map: this.tex, toneMapped: false });
        const front = new Mesh(plane, this.mat);
        front.scale.set(model.signFront.w, model.signFront.h, 1);
        front.position.set(0, model.signFront.y, model.signFront.z);
        front.rotation.y = Math.PI;           // faces -z (forward)
        const sideSign = new Mesh(plane, this.mat);
        sideSign.scale.set(model.signSide.w, model.signSide.h, 1);
        sideSign.position.set(model.width / 2 + 0.02, model.signSide.y, model.signSide.z);
        sideSign.rotation.y = Math.PI / 2;    // faces +x (the door side)
        this.beam = new Mesh(model.beam, beamMaterial());
        this.beam.visible = false;
        this.sprung.add(this.doors, front, sideSign);
        this.group.add(this.sprung, this.beam);
    }

    night(beam: boolean) { this.beam.visible = beam; }

    /** Where it is now (time `t`, ms): its wheels turn and its body follows; `stands`: at a stop, let down towards the kerb. */
    move(t: number, yaw: number, slope: number, v: number, stands: boolean) {
        const g = this.group, r = this.ride;
        const dt = Math.max(0, Math.min(0.1, (t - r.t) / 1000));
        this.kneel += ((stands ? KNEEL : 0) - this.kneel) * (1 - Math.exp(-2.5 * dt));
        g.rotation.set(slope, yaw, 0, 'YXZ');
        g.updateMatrix();
        ride(r, this.springs, t, g.position.x, g.position.z, yaw, v, g.position.y, slope, -this.kneel);
        // (as the shader does with the body: vehicles/material.ts)
        this.sprung.position.set(r.roll * SPRUNG_AT, r.up, -r.pitch * SPRUNG_AT);
        this.sprung.rotation.set(r.pitch, 0, r.roll);
    }

    dispose() {
        this.tex.dispose();
        this.mat.dispose();
    }
}

/** The buses being drawn, by run (the sounds they make: ambience/townSounds.ts). */
export const liveBuses = new Map<string, BusView>();

export const Buses = component((ctx) => {
    startBuses();
    const root = new Group();
    root.name = 'buses';
    const fleet = busFleet();
    root.add(fleet.root);
    const views = liveBuses;
    const runs: Run[] = [];
    const pose: BusPose = { s: 0, v: 0, stop: -1, standing: false };
    const A = { x: 0, z: 0, dx: 0, dz: 0 }, B = { ...A };
    let frame = 0, lastT = 0;
    const queue = new Map<number, number>();      // stop index -> metres taken by buses standing there

    useTimedFrame('bussar', () => {
        const p = busPlan();
        if (!p || BUSES_OFF) return;
        frame++;
        const t = busNow();
        const dt = lastT ? Math.min(1, Math.max(0, (t - lastT) / 1000)) : 0;
        lastT = t;
        const mx = me.position.x, mz = me.position.z;
        const live = busDelays();
        const dark = lightsOn(light.night, light.grey, Math.max(environment.rain, environment.snowfall, environment.fog));
        queue.clear();
        for (const run of runsAt(p, t, live, runs)) {
            const trip = p.tt.trips[run.trip];
            const route = p.tt.routes[trip.r];
            let v = views.get(run.key);
            // ease the shown delay towards the live one, so a new fix doesn't make the bus jump
            const target = run.delay;
            const shown = v ? (Math.abs(target - v.shown) > JUMP ? target : v.shown + Math.max(-CATCH_UP * dt, Math.min(CATCH_UP * dt, target - v.shown))) : target;
            if (!poseOf(schedOf(p, run.trip), (t - run.base) / 1000 - shown, pose)) continue;
            const line = p.lines[trip.sh];
            const m = route.town ? busModels().town : busModels().regional;
            // the front door stops at the stop; a second bus at the same stop queues behind
            // (runs come in timetable order, so every client queues them the same way)
            let sc = pose.s - (m.len / 2 - DOOR), behind = 0;
            if (pose.standing && pose.stop >= 0) {
                behind = queue.get(pose.stop) ?? 0;
                // behind the first bus, or in front of it where the route starts at this stop
                sc += sc - behind - m.len / 2 >= 0 ? -behind : behind;
                queue.set(pose.stop, behind + m.len + GAP);
            }
            // front and rear axle on the shape: the bus follows the road through curves
            const half = m.len * 0.38;
            pointAt(line, sc + half, A);
            pointAt(line, sc - half, B);
            // GTFS shapes follow the road's centre line: keep to the right half (right of
            // heading (dx, dz) is (-dz, dx) with x east and z south)
            const hx = A.x - B.x, hz = A.z - B.z, hl = Math.hypot(hx, hz) || 1;
            const ox = (-hz / hl) * KEEP_RIGHT, oz = (hx / hl) * KEEP_RIGHT;
            A.x += ox; A.z += oz; B.x += ox; B.z += oz;
            // a stop with a mapped bay (bays.ts): ease off the shape into the bay and out again
            {
                const sched = schedOf(p, run.trip), bays = baysOf(p);
                let bay: Bay | undefined, d = Infinity;
                for (let k = 0; k < sched.stop.length; k++) {
                    const b = sched.stop[k] >= 0 ? bays[sched.stop[k]] : undefined;
                    if (b && Math.abs(pose.s - sched.s[k]) < Math.abs(d)) { d = pose.s - sched.s[k]; bay = b; }
                }
                // in a bay the next bus always queues behind, along the kerb
                if (bay) intoBay(bay, pose.standing && pose.stop >= 0 && bays[pose.stop] === bay ? 1 : bayWeight(d), m.len / 2 - DOOR + behind, half, A, B);
            }
            const cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2;
            if (Math.hypot(cx - mx, cz - mz) > VIEW) continue;
            const ya = heightAt(A.x, A.z), yb = heightAt(B.x, B.z);
            if (ya == null || yb == null) continue;
            if (!v) {
                // the sign shows where it goes from its next stop on
                let k = 0;
                const sc0 = schedOf(p, run.trip);
                while (k < sc0.s.length - 1 && sc0.s[k] < pose.s - 1) k++;
                v = new BusView(m, route.short, headAt(p, trip, k));
                v.shown = target;
                views.set(run.key, v);
                root.add(v.group);
            }
            v.shown = shown;
            v.seen = frame;
            const dx = A.x - B.x, dz = A.z - B.z, len = Math.hypot(dx, dz);
            const g = v.group;
            g.position.set(cx, (ya + yb) / 2 + ROAD_LIFT, cz);
            // model front is -z: yaw so that -z points from rear to front axle
            const yaw = len > 0.01 ? Math.atan2(-dx, -dz) : g.rotation.y, slope = len > 0.01 ? Math.atan2(ya - yb, len) : g.rotation.x;
            v.move(t, yaw, slope, pose.v, pose.standing && pose.stop >= 0);
            v.night(light.night > 0.05);
            const r = v.ride, brakes = pose.standing || pose.v < v.was - 0.004;
            v.was = pose.v;
            fleet.push(m === busModels().town ? 0 : 1, Math.hypot(cx - mx, cz - mz) < NEAR * 1.5, g.matrix, WHITE, r.spin, r.steer, DRIVING + (dark ? NIGHT : 0) + (brakes ? BRAKING : 0), 0, r.up, r.pitch, r.roll, 0);
            v.doors.visible = pose.standing && pose.stop >= 0;
        }
        fleet.flush();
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
        return { key, x: g.position.x, y: g.position.y, z: g.position.z, fx: -Math.sin(g.rotation.y), fz: -Math.cos(g.rotation.y), doors: v.doors.visible };
    });
    ctx.onUnmounted(() => {
        for (const v of views.values()) v.dispose();
        views.clear();
        root.remove(fleet.root);
    });
    return () => <primitive object={root} />;
});
