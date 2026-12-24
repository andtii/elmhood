// The one fixed-step physics loop. @sigx's useFixedUpdate keeps an accumulator per subscriber,
// so with several substeps in a frame every world step would run before every player step. This
// loop owns the order instead (the <Physics> component is `paused` and never steps itself):
//
//   tick:  clock.tick  ->  pre callbacks (kinematic poses for the new sim time)
//          ->  world.step  ->  post callbacks (the player's controller, reading back bodies)
//
// Frames interpolate between the last two ticks with `alpha()`.
import { component } from 'sigx';
import { useFixedUpdate } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import type RAPIER from '@dimforge/rapier3d-compat';
import { SimClock } from './clock.ts';
import { debug } from './debug.ts';
import { serverNow } from '../trains/timetable.ts';
import { me } from '../state.ts';
import { add, timing } from '../meter/timing.ts';
import { physicsSteps } from '../start/warm.ts';
import { noSoftBodies } from './noSoftBodies.ts';

export const STEP = 1 / 60;
/** At most this many ticks per frame: a slow device slows the simulation instead of spiralling. */
export const MAX_SUBSTEPS = 4;

export type TickFn = (dt: number, world: RAPIER.World) => void;

const pre = new Set<TickFn>();
const post = new Set<TickFn>();

export const clock = new SimClock();
/** Cost of the physics ticks (ms, smoothed): the whole tick, and the world step alone. */
export const stats = { tickMs: 0, stepMs: 0, ticks: 0, bodies: 0, props: 0, awake: 0 };
/** The physics world while it runs, for questions to it (what is under a wheel). */
export const sim = { world: null as RAPIER.World | null };
let handle: { alpha(): number } | null = null;
export { debug, count } from './debug.ts';

/** Run `fn` every tick before (`pre`) or after (`post`) the world steps. Returns the unsubscribe. */
export function onTick(phase: 'pre' | 'post', fn: TickFn): () => void {
    const set = phase === 'pre' ? pre : post;
    set.add(fn);
    return () => set.delete(fn);
}

/** How far the current frame is between the last two ticks, 0..1. */
export function alpha(): number { return handle?.alpha() ?? 1; }

/** Sim time (server-clock ms) the current frame shows, or null before the first tick. */
export function renderTime(): number | null {
    return Number.isFinite(clock.t) ? clock.renderTime(alpha()) : null;
}

export const PhysicsLoop = component((ctx) => {
    const rapier = useRapier();
    const h = useFixedUpdate((dt) => {
        const world = rapier.world;
        if (!world) return;
        if (sim.world !== world) { sim.world = world; noSoftBodies(world); }
        const t0 = performance.now();
        clock.tick(dt * 1000, serverNow());
        for (const fn of pre) fn(dt, world);
        world.timestep = dt;
        const s0 = performance.now();
        world.step();
        const s1 = performance.now();
        if (!stats.ticks) physicsSteps();
        for (const fn of post) fn(dt, world);
        const t1 = performance.now();
        stats.tickMs += (t1 - t0 - stats.tickMs) * 0.05;
        stats.stepMs += (s1 - s0 - stats.stepMs) * 0.05;
        stats.ticks++;
        if (timing.on) add('fysik', t1 - t0);
        stats.bodies = world.bodies.len();
    }, { step: STEP, maxSubSteps: MAX_SUBSTEPS });
    handle = h;
    // dev builds: lets a headless browser check read the player and the loop (pnpm dev only)
    if (import.meta.env.DEV) {
        debug.world = () => rapier.world;
        debug.onTick = onTick;
        (window as unknown as { __physics: unknown }).__physics = { me, stats, clock, debug };
    }
    ctx.onUnmounted(() => { if (handle === h) handle = null; clock.t = NaN; sim.world = null; });
    return () => null;
});
