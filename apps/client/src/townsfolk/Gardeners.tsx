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
import { lookOf, LOOKS } from './looks.ts';
import { dressed, wearAt } from './mood.ts';
import { state, townMoment, weatherAt } from './state.ts';
import { gardenersHere, tileYards } from './tileYards.ts';
import { Held } from './tools.ts';
import { gardenerAt, outingAt, TURN, type At, type Outing, type Work, type Yard } from './yardwork.ts';

/** For looking at them: `?gardeners=all`, at every house where there is room to; `?gardeners=mower` (or `rake`, `can`, `broom`, `shovel`), all with that. */
const ONLY = new URLSearchParams(location.search).get('gardeners') as Work | 'all' | null;
/** At most so many, no farther off than this (m). */
const MOST = 3, VIEW = LITE ? 60 : 80;

export const Gardeners = component((ctx) => {
    const root = new Group();
    root.name = 'gardeners';
    /** with what each works, and how far behind the others' they are, held up by a wave (ms) */
    const tools = new Map<string, { tool: Held; lag: number }>(), cast = new Cast(root, 'gardeners', (k) => { tools.delete(k); gardenersHere.delete(k); }), at: At = { x: 0, z: 0, yaw: 0, speed: 0, works: false, out: 0 };
    /** what this turn has for each yard looked at: worked out once */
    let turn = NaN, outings = new Map<Yard, Outing | null>(), near: { o: Outing; d: number }[] = [], since = 1;

    function look(t: number) {
        const n = Math.floor(t / TURN), px = me.position.x, pz = me.position.z;
        if (n !== turn) { turn = n; outings = new Map(); }
        near = [];
        let when: { day: number; month: number; hour: number } | null = null, air: ReturnType<typeof weatherAt>;
        for (const yards of tileYards.values()) for (const y of yards) {
            const d = Math.hypot(y.door[0] - px, y.door[1] - pz);
            if (d > VIEW) continue;
            let o = outings.get(y);
            if (o === undefined) {
                if (!when) { const at = new Date(toSwedish(n * TURN)); when = { day: dayOf(n * TURN), month: at.getUTCMonth() + 1, hour: at.getUTCHours() }; air = weatherAt(n * TURN); }
                outings.set(y, o = outingAt(y, t, when, air!, ONLY));
            }
            if (o && gardenerAt(o, t - o.start, at)) near.push({ o, d: d - (cast.here.has(o.key) ? 8 : 0) });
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
            const one = cast.get(o.key, () => make(o)), has = tools.get(o.key);
            if (!one || !has) continue;
            // held up by a wave, and a little quicker after it
            has.lag = one.hello ? has.lag + dt * 1000 : Math.max(0, has.lag - dt * 120);
            if (!gardenerAt(o, t - o.start - has.lag, at)) { cast.drop(one); continue; }
            const { x, z, yaw } = at, y = heightAt(x, z), speed = one.hello ? 0 : at.speed;
            if (y === null) continue;
            cast.stand(one, x, y, z, yaw, at.out, dt, { greets: true, speed, id: o.seed });
            has.tool.shadow = one.d < SHADOW;
            one.a.update(dt, speed, one.hello ? 'wave' : speed > 0 ? 'walk' : 'still', 0);
            const clock = (t / 1000 + (o.seed % 100)) % 10_000;
            has.tool.update(dt, clock, at.works && !one.hello, one.a.bones, one.hello);
            let g = gardenersHere.get(o.key);
            if (!g) gardenersHere.set(o.key, g = { o, x, z, yaw, works: false, t: 0 });
            g.x = x; g.z = z; g.yaw = yaw; g.works = at.works && !one.hello; g.t = clock;
        }
        cast.end();
    });
    ctx.onUnmounted(() => cast.dispose());
    return () => <primitive object={root} />;
});
