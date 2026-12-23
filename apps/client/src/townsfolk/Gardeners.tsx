// Draws those who work in their gardens near the player (yardwork.ts): the townsfolk's own figures with a tool (tools.ts), the three
// nearest. They stop and wave to a player who comes close: each page's own, as the townsfolk's waves are.
import { component } from 'sigx';
import { Group, type SkinnedMesh } from 'three';
import { toSwedish, wrapAngle } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { nearPush, says } from '../folksound/near.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { HEIGHT, RADIUS } from '../physics/playerBody.ts';
import { me } from '../state.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { heightAt } from '../world/terrain.ts';
import { dayOf } from './clock.ts';
import { figureOf } from './company.ts';
import { lookOf, LOOKS } from './looks.ts';
import { dressed, wearAt } from './mood.ts';
import { state, townMoment, weatherAt } from './state.ts';
import { gardenersHere, tileYards } from './tileYards.ts';
import { Held } from './tools.ts';
import { gardenerAt, outingAt, TURN, type At, type Outing, type Work, type Yard } from './yardwork.ts';

/** For looking at them: `?gardeners=all`, at every house where there is room to; `?gardeners=mower` (or `rake`, `can`, `broom`, `shovel`), all with that. */
const ONLY = new URLSearchParams(location.search).get('gardeners') as Work | 'all' | null;
/** At most so many, no farther off than this (m); within this one throws a shadow. */
const MOST = 3, VIEW = TOUCH ? 60 : 80, SHADOW = TOUCH ? 22 : 40;
/** They see a player who comes so near (m), wave for so long, and not again for so long (ms). */
const SEES = 7, WAVES = 1900, AGAIN = 45_000;

type One = {
    o: Outing; a: ReturnType<typeof makeKullerAvatar>; mesh: SkinnedMesh | null; tool: Held;
    /** how far behind the others' they are, held up by a wave (ms); 0..1: come in sight; their turn to the player */
    lag: number; seen: number; turn: number; wave: number; used: number; d: number;
};

export const Gardeners = component((ctx) => {
    const root = new Group();
    root.name = 'gardeners';
    const here = new Map<string, One>(), solid = feed('gardeners'), at: At = { x: 0, z: 0, yaw: 0, speed: 0, works: false, out: 0 };
    /** what this turn has for each yard looked at: worked out once */
    let turn = NaN, outings = new Map<Yard, Outing | null>(), near: { o: Outing; d: number }[] = [], since = 1, frame = 0;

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
            if (o && gardenerAt(o, t - o.start, at)) near.push({ o, d: d - (here.has(o.key) ? 8 : 0) });
        }
        near.sort((a, b) => a.d - b.d);
        near.length = Math.min(near.length, MOST);
    }
    function drop(k: string, one: One) { root.remove(one.a.group); one.a.dispose(); here.delete(k); gardenersHere.delete(k); }
    function make(o: Outing): One {
        // (nobody has their bag along in the garden)
        const l = lookOf(o.seed % LOOKS), look = { ...l, accessories: l.accessories.filter((x) => x !== 'bag') };
        const a = makeKullerAvatar(dressed(look, wearAt(weatherAt(o.start).airTemperature), o.key), undefined, (o.seed % 97) / 97), tool = new Held(o.work);
        a.group.add(tool.group);
        root.add(a.group);
        return { o, a, mesh: figureOf(a), tool, lag: 0, seen: 0, turn: 0, wave: -Infinity, used: 0, d: 0 };
    }

    useTimedFrame('bybor', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1), t = townMoment(serverNow()), ms = performance.now(), px = me.position.x, pz = me.position.z;
        solid.n = 0; solid.t = ms;
        if (state.off) return;
        if ((since += dt) > 0.5) { since = 0; look(t); }
        frame++;
        let made = false;
        for (const { o } of near) {
            let one = here.get(o.key);
            if (!one) { if (made) continue; made = true; here.set(o.key, one = make(o)); }
            one.used = frame;
            const hello = ms < one.wave + WAVES;
            // held up by a wave, and a little quicker after it
            one.lag = hello ? one.lag + dt * 1000 : Math.max(0, one.lag - dt * 120);
            if (!gardenerAt(o, t - o.start - one.lag, at)) { drop(o.key, one); continue; }
            const { x, z, yaw } = at, y = heightAt(x, z), { a } = one, d = one.d = Math.hypot(x - px, z - pz);
            if (y === null) continue;
            const sees = d < SEES && Math.abs(me.position.y - y) < 3 && me.anim !== RIDE_ANIM, to = wrapAngle(Math.atan2(x - px, z - pz) - yaw);
            if (sees && ms > one.wave + AGAIN && at.out === 1) one.wave = ms;
            one.turn += ((ms < one.wave + WAVES ? to : sees ? Math.max(-0.5, Math.min(0.5, to)) : 0) - one.turn) * Math.min(1, dt * 5);
            one.seen = Math.min(1, one.seen + dt * 1.5);
            const size = Math.max(0.02, Math.min(at.out, one.seen)), speed = hello ? 0 : at.speed;
            a.group.position.set(x, y, z);
            a.group.rotation.set(0, yaw + one.turn, 0);
            a.group.scale.setScalar(size);
            if (one.mesh) one.mesh.castShadow = d < SHADOW;
            one.tool.shadow = d < SHADOW;
            a.talk(says(o.key, ms));
            a.update(dt, speed, hello ? 'wave' : speed > 0 ? 'walk' : 'still', 0);
            one.tool.update(dt, (t / 1000 + (o.seed % 100)) % 10_000, at.works && !hello, a.bones, hello);
            if (d < FEED_RANGE && size > 0.9) feedPush(solid, o.key, x, y, z, RADIUS, HEIGHT);
            // (they say a word to who comes by, as everybody does: folksound/)
            if (d < 45) nearPush(o.key, o.seed % 5000, x, y, z, d, yaw, speed, false, null, false, false, one.wave > 0 ? one.wave : 0, 50, 100);
            let g = gardenersHere.get(o.key);
            if (!g) gardenersHere.set(o.key, g = { o, x, z, yaw, works: false });
            g.x = x; g.z = z; g.yaw = yaw; g.works = at.works;
        }
        for (const [k, one] of here) if (one.used !== frame) drop(k, one);
    });
    ctx.onUnmounted(() => { solid.n = 0; for (const [k, one] of here) drop(k, one); });
    return () => <primitive object={root} />;
});
