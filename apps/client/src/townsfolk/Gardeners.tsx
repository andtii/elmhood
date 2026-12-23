// Draws those who work in their gardens near the player (yardwork.ts): the townsfolk's own figures with a tool (tools.ts), the three
// nearest. They stop and wave to a player who comes close: each page's own, as the townsfolk's waves are.
import { component } from 'sigx';
import { Group } from 'three';
import { toSwedish } from '@elmhood/protocol';
import { LITE } from '../device.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { dayOf } from './clock.ts';
import { Cast, SHADOW } from './cast.ts';
import { doorOf, doorways, inside, WAITS, waitsAt } from './homeDoors.ts';
import { lookOf, LOOKS } from './looks.ts';
import { dressed, wearAt } from './mood.ts';
import { SIT_TOP } from '../seats/types.ts';
import { state, townMoment, weatherAt } from './state.ts';
import { gardenersHere, tileYards } from './tileYards.ts';
import { Held } from './tools.ts';
import { environment } from '../sky/environment.ts';
import { Laundry } from './laundry.ts';
import { company, gardenerAt, hanging, outingAt, TURN, washOut, type At, type Outing, type Work, type Yard } from './yardwork.ts';

/** For looking at them: `?gardeners=all`, at every house where there is room to; `?gardeners=mower` (or `rake`, `can`, `broom`, `shovel`), all with that. */
const ONLY = new URLSearchParams(location.search).get('gardeners') as Work | 'all' | null;
/** At most so many, no farther off than this (m). */
const MOST = 3, VIEW = LITE ? 60 : 80;

/** Their door begins to open so long before they are in it (ms). */
const AHEAD = 1000;
/** The mower stands by the steps: from so far along their way they have it (m). */
const wheeled = (o: Outing, home: number) => (o.work !== 'mower' || !o.yard.out ? 1 : Math.max(0, Math.min(1, (home - stepsOf(o.yard)) / 0.5)));
const stepsOf = (y: Yard) => y.out!.reduce((n, p, i, l) => (i ? n + Math.hypot(p[0] - l[i - 1]![0], p[1] - l[i - 1]![1]) : 0), 0);

/** The seat of a garden chair over the ground its deck lies on (gardens/models.ts). */
const SEAT = 0.5;

export const Gardeners = component((ctx) => {
    const root = new Group();
    root.name = 'gardeners';
    /** with what each works, and how far behind the others' they are, held up by a wave (ms) */
    const tools = new Map<string, { tool: Held; lag: number }>(), cast = new Cast(root, 'gardeners', (k) => { tools.delete(k); gardenersHere.delete(k); }), at: At = { x: 0, z: 0, yaw: 0, speed: 0, works: false, out: 0, home: 0, back: false, lift: 0, sit: 0 }, laundry = new Laundry(root);
    /** what this turn has for each yard looked at: worked out once */
    let turn = NaN, outings = new Map<Yard, readonly Outing[]>(), washed = new Map<Yard, ReturnType<typeof washOut>>(), lines: Yard[] = [], near: { o: Outing; d: number }[] = [], since = 1;

    function look(t: number) {
        const n = Math.floor(t / TURN), px = me.position.x, pz = me.position.z;
        if (n !== turn) { turn = n; outings = new Map(); washed = new Map(); }
        near = []; lines = [];
        const whens = new Map<number, { day: number; month: number; hour: number; air: ReturnType<typeof weatherAt> }>();
        /** What turn `n` is like as it begins. */
        const of = (n: number) => { let w = whens.get(n); if (!w) { const at = new Date(toSwedish(n * TURN)); whens.set(n, w = { day: dayOf(n * TURN), month: at.getUTCMonth() + 1, hour: at.getUTCHours(), air: weatherAt(n * TURN) }); } return w; };
        for (const yards of tileYards.values()) for (const y of yards) {
            const d = Math.hypot(y.door[0] - px, y.door[1] - pz);
            if (d > VIEW) continue;
            let o = outings.get(y);
            if (o === undefined) {
                const w = ONLY && ONLY !== 'wash' ? null : washOut(y, t, of, ONLY === 'wash'), one = w?.out ?? outingAt(y, t, of(n), of(n).air, ONLY), two = one && company(one);
                washed.set(y, w);
                outings.set(y, o = two ? [one, two] : one ? [one] : []);
            }
            if (washed.get(y)) lines.push(y);
            for (const one of o) if (gardenerAt(one, t - one.start, at) || one.yard.out && t < one.start && t > one.start - AHEAD - 700) near.push({ o: one, d: d - (cast.here.has(one.key) ? 8 : 0) });
        }
        near.sort((a, b) => a.d - b.d);
        near.length = Math.min(near.length, MOST);
    }
    function make(o: Outing) {
        // (nobody has their bag along in the garden)
        const l = lookOf(o.seed % LOOKS), look = { ...l, accessories: l.accessories.filter((x) => x !== 'bag') };
        const a = makeKullerAvatar(dressed(look, wearAt(weatherAt(o.start).airTemperature), o.key), undefined, (o.seed % 97) / 97), tool = new Held(o.work);
        a.group.add(tool.group);
        tools.set(o.key, { tool, lag: 0 });
        return a;
    }

    useTimedFrame('bybor', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1), t = townMoment(serverNow());
        cast.begin(performance.now());
        if (!state.off && (since += dt) > 0.5) { since = 0; look(t); }
        if (!state.off) for (const { o } of near) {
            const front = o.yard.out?.[0], doorAt = () => (front ? doorOf(front[0], front[1]) : null);
            // (their door is on its way open as they come)
            if (t < o.start) { const d = t > o.start - AHEAD ? doorAt() : null; if (d) doorways.doors?.wants(d); continue; }
            const one = cast.get(o.key, () => make(o)), has = tools.get(o.key);
            if (!one || !has) continue;
            // held up by a wave, and a little quicker after it
            has.lag = one.hello ? has.lag + dt * 1000 : Math.max(0, has.lag - dt * 120);
            if (!gardenerAt(o, t - o.start - has.lag, at)) { cast.drop(one); continue; }
            // out of the hall behind their front door and in there again, one at a time, as the townsfolk
            const door = at.home < 3.2 ? doorAt() : null, ground = heightAt(at.x, at.z);
            let waits = false;
            if (door) {
                waits = at.home < WAITS && waitsAt(at.back ? Infinity : at.home, at.back ? at.home : Infinity, () => doorways.turns.may(door, o.key));
                if (waits) has.lag += dt * 1000;
                if (at.home < 2.2) doorways.doors?.wants(door);
                const into = inside(at.home);
                at.x -= door.nx * into; at.z -= door.nz * into;
            }
            const { x, z, yaw } = at, deck = at.sit > 0 ? heightAt(...o.yard.table!.at) : null, y = ground === null ? null : ground + at.lift + (deck === null ? 0 : (deck + SEAT - SIT_TOP - ground) * at.sit), speed = one.hello || waits ? 0 : at.speed;
            if (y === null) continue;
            cast.stand(one, x, y, z, yaw, door ? 1 : at.out, dt, { greets: at.sit === 0 && at.home > 3, speed, id: o.seed });
            has.tool.shadow = one.d < SHADOW;
            one.a.update(dt, speed, one.hello ? 'wave' : at.sit > 0.4 ? 'sit' : speed > 0 ? 'walk' : 'still', 0);
            const clock = (t / 1000 + (o.seed % 100)) % 10_000;
            const wheels = wheeled(o, at.home);
            has.tool.group.visible = wheels > 0; has.tool.group.scale.setScalar(Math.max(0.01, wheels));
            if (wheels > 0) has.tool.update(dt, clock, at.works && !one.hello, one.a.bones, one.hello);
            let g = gardenersHere.get(o.key);
            if (!g) gardenersHere.set(o.key, g = { o, x, z, yaw, works: false, t: 0 });
            g.x = x; g.z = z; g.yaw = yaw; g.works = at.works && !one.hello; g.t = clock;
        }
        cast.end();
        // (what hangs out in a shower has been taken in)
        if (!state.off && environment.rain < 0.1) for (const y of lines) {
            const w = washed.get(y), h = heightAt(...y.line!.at);
            if (w && h !== null) laundry.push(y.id, y.line!, h, hanging(y.line!, w, t), environment.wind, performance.now() / 1000);
        }
        laundry.flush();
    });
    ctx.onUnmounted(() => { cast.dispose(); laundry.dispose(); });
    return () => <primitive object={root} />;
});
