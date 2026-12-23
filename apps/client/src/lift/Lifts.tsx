// Lifts people can ride (town/tiles/<id>/lifts.ts): each one's car and doors are drawn here and
// run by its state machine (machine.ts) every physics tick, for the local player. Near the player the
// car is solid and carries whoever stands in it (bodies.ts). Our state says our place in the car we
// stand in, as on the boat (vehicles/along.ts): the others' cars follow ours, and draw us in them. In a car the
// view goes first-person (the third-person camera would be outside its walls), as in a hall.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Group } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { aboard, hud, me } from '../state.ts';
import { remotes } from '../net/net.ts';
import { placeAboard, ridesAlong } from '../vehicles/along.ts';
import { toLocal, type Cabin, type CabinFrame } from '../vehicles/cabin.ts';
import { tileData } from '../world/tileIndex.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { alpha, onTick } from '../physics/loop.ts';
import { liftsByTile, liftsOf } from './found.ts';
import { newLift, stepLift, type LiftState } from './machine.ts';
import { LiftBodies } from './bodies.ts';
import { buildLift, placeLift, type LiftView } from './model.ts';
import { inCar, liftYaw } from './geom.ts';
import { othersIn } from './others.ts';
import { chime } from './chime.ts';
import type { Lift } from './types.ts';

/** Within this of the player a lift is solid (m), and it stops being so beyond `SOLID + 10`. */
export const SOLID = 60;
/** Drawn within this (m). */
const SHOW = 160;

export type LiftEntry = { lift: Lift; state: LiftState; view: LiftView; bodies: LiftBodies | null; prevY: number; room: Cabin; frame: CabinFrame };
/** Every lift found so far (tiles load as you move). */
export const knownLifts: LiftEntry[] = [];

/** How far apart (m) two pages may have a car and still draw each other's riders in their own. */
const APART = 3;
/** Where its car is drawn now. */
const drawnY = (e: LiftEntry) => e.prevY + (e.state.y - e.prevY) * alpha();
const NONE: LiftEntry[] = [];
ridesAlong<LiftEntry>({
    all: () => (knownLifts.some((e) => e.view.root.visible) ? knownLifts : NONE), key: (e) => e.lift.id, apart: APART,
    cabin: (e) => e.room, frame: (e) => { e.frame.y = drawnY(e); return e.frame; },
});

/** For the probe: each lift's id, its car's floor, what it does, how open its doors are and at which stop. */
export function liftProbe() {
    return knownLifts.map((e) => ({ id: e.lift.id, y: +e.state.y.toFixed(3), phase: e.state.phase, doors: +e.state.doors.toFixed(2), stop: e.state.stop, solid: !!e.bodies }));
}

export const Lifts = component((ctx) => {
    const rapier = useRapier();
    const R = rapier.rapier!;
    const root = new Group();
    root.name = 'lifts';
    const seenTiles = new Set<string>();
    const feet = { x: 0, y: 0, z: 0 }, place = { x: 0, y: 0, z: 0 };
    /** the lift our state says we are in */
    let said = '';
    const tell = (e: LiftEntry | undefined) => {
        if (e) { aboard.at = placeAboard(e.lift.id, toLocal(e.frame, me.position.x, me.position.y, me.position.z, place), me.yaw - e.frame.yaw, -1); said = e.lift.id; }
        else if (said) { if (aboard.at?.t === said) aboard.at = undefined; said = ''; }
    };
    let forced = false, before: 'first' | 'third' = 'third';

    if (import.meta.env.DEV) (window as unknown as { __lifts: unknown }).__lifts = { knownLifts, liftProbe };

    const find = () => {
        for (const id of liftsByTile.keys()) {
            if (seenTiles.has(id) || !tileData.has(id)) continue;
            seenTiles.add(id);
            for (const lift of liftsOf(tileData.get(id) as GenTile)) {
                const state = newLift(lift), view = buildLift(lift);
                root.add(view.root);
                knownLifts.push({ lift, state, view, bodies: null, prevY: state.y,
                    room: { floor: 0, ceil: lift.height, wall: lift.width / 2, front: -lift.depth / 2, rear: lift.depth / 2 },
                    frame: { x: lift.x, y: state.y, z: lift.z, yaw: liftYaw(lift), slope: 0 } });
            }
        }
    };

    const off = onTick('pre', (dt, world) => {
        find();
        const now = performance.now();
        for (const e of knownLifts) {
            const l = e.lift, dist = Math.hypot(l.x - me.position.x, l.z - me.position.z);
            const o = othersIn(l, e.state, dist < SHOW ? remotes.values() : [], now);
            feet.x = me.position.x; feet.y = me.position.y; feet.z = me.position.z;
            e.prevY = e.state.y;
            stepLift(l, e.state, { player: dist < 30 ? feet : null, remote: o.y, rides: o.rides, held: o.held }, dt);
            if (e.state.arrived) chime(Math.hypot(dist, me.position.y - e.state.y));
            if (!e.bodies && dist < SOLID) e.bodies = new LiftBodies(R, world, l, e.state.y);
            else if (e.bodies && dist > SOLID + 10) { e.bodies.dispose(); e.bodies = null; }
            e.bodies?.update(e.state, dt);
        }
    });

    useTimedFrame('hissar', () => {
        const mine = knownLifts.find((e) => inCar(e.lift, e.state.y, me.position.x, me.position.y, me.position.z)), riding = !!mine;
        if (mine) mine.frame.y = drawnY(mine);
        tell(mine);
        if (riding && !forced) { forced = true; before = hud.view; hud.view = 'first'; }
        if (!riding && forced) { forced = false; if (hud.view === 'first') hud.view = before; }
        for (const e of knownLifts) {
            const l = e.lift, s = e.state;
            const show = Math.hypot(l.x - me.position.x, l.z - me.position.z) < SHOW;
            e.view.root.visible = show;
            if (!show) continue;
            placeLift(e.view, l, drawnY(e), s.stop, l.stops[s.stop]!.side, s.phase === 'moving' ? 0 : s.doors);
        }
    });

    ctx.onUnmounted(() => {
        off(); tell(undefined);
        if (forced && hud.view === 'first') hud.view = before;
        for (const e of knownLifts) { if (rapier.world) e.bodies?.dispose(); e.bodies = null; e.view.dispose(); }
        knownLifts.length = 0;
    });
    return () => <primitive object={root} />;
});
