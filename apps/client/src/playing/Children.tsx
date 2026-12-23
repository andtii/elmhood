// Draws who is at the playground near the player (visit.ts): a grown-up and some children, the townsfolk's own figures, on the swings, seesaws,
// spring horses and slides that are there, which go under them as under a player (swings/). Where a player sits they stand beside.
import { component } from 'sigx';
import { Group, Mesh, SphereGeometry, Vector3 } from 'three';
import { toSwedish } from '@elmhood/protocol';
import { LITE } from '../device.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { FB } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { otherOn } from '../seats/others.ts';
import { mySeatKey } from '../seats/sitting.ts';
import { me } from '../state.ts';
import { onToy } from '../swings/figure.ts';
import { hung, placeOf } from '../swings/places.ts';
import { along, FEET } from '../swings/swing.ts';
import { played } from '../swings/toys.ts';
import { Cast, SHADOW } from '../townsfolk/cast.ts';
import { dayOf } from '../townsfolk/clock.ts';
import { childLook, lookOf, LOOKS } from '../townsfolk/looks.ts';
import { dressed, wearAt } from '../townsfolk/mood.ts';
import { state, townMoment, weatherAt } from '../townsfolk/state.ts';
import { heightAt } from '../world/terrain.ts';
import { painted } from '../world/painted.ts';
import type { Ground } from './ground.ts';
import { playingHere, tileGrounds } from './tileGrounds.ts';
import { ballAt, newNow, TURN, visitAt, visitorAt, type Ball, type Visit, type Visitor } from './visit.ts';

/** The nearest ground's, no farther off than this (m). */
const VIEW = LITE ? 60 : 85;
/** `?children=all`: always somebody, for looking at them (at any hour); `off`: nobody. */
const ASKED = new URLSearchParams(location.search).get('children');
/** A child sits so much higher than a grown-up whose feet are at the same height (m): its legs are shorter. */
const SHORT = 0.084;
/** How high the middle of the ball is held, and how large it is (m). */
const BALL = 0.11;

export const Children = component((ctx) => {
    const root = new Group();
    root.name = 'children';
    const cast = new Cast(root, 'children', (k) => { playingHere.delete(k); });
    const ball = new Mesh(painted(new SphereGeometry(BALL, 12, 9), '#d8563f'), figureMaterial), seen: Ball = { x: 0, z: 0, up: 0, by: -1 };
    ball.visible = false;
    root.add(ball);
    const o = newNow(), from = new Vector3(), visits = new Map<Ground, { n: number; v: Visit | null }>();
    let since = 1, now: Visit | null = null;

    /** Who is at the nearest playground at `t` (the townsfolk's clock, ms). */
    function look(t: number): Visit | null {
        let near: Ground | null = null, d = VIEW;
        for (const l of tileGrounds.values()) for (const g of l) { const e = Math.hypot(g.x - me.position.x, g.z - me.position.z); if (e < d) { d = e; near = g; } }
        if (!near || ASKED === 'off') return null;
        const n = Math.floor(t / TURN), had = visits.get(near);
        if (had?.n === n) return had.v;
        const at = new Date(toSwedish(n * TURN)), v = visitAt(near, t, { day: dayOf(n * TURN), month: at.getUTCMonth() + 1, hour: at.getUTCHours() + at.getUTCMinutes() / 60 }, weatherAt(n * TURN), ASKED === 'all');
        visits.set(near, { n, v });
        return v;
    }
    const make = (w: Visitor, v: Visit) => {
        const i = w.seed % LOOKS, l = w.child ? childLook(i) : lookOf(i), look = { ...l, accessories: l.accessories.filter((x) => x !== 'bag') };
        return makeKullerAvatar(dressed(look, wearAt(weatherAt(v.start).airTemperature), w.key), undefined, (w.seed % 97) / 97, w.child);
    };

    useTimedFrame('bybor', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1), t = townMoment(serverNow());
        cast.begin(performance.now());
        played.clear();
        if ((since += dt) > 0.5) { since = 0; now = state.off ? null : look(t); }
        const v = now, s = v ? (t - v.start) / 1000 : 0, thrown = !!v && ballAt(v, s, seen);
        ball.visible = false;
        if (v) for (const w of v.who) {
            if (!visitorAt(v, w, s, o)) continue;
            const m = cast.get(w.key, () => make(w, v));
            if (!m) continue;
            // (a player has the seat: they stand by it)
            if (o.on && (o.on === mySeatKey() || otherOn(o.on))) { [o.x, o.z] = o.spot!.by; o.on = ''; o.anim = 'idle'; o.up = 0; o.hop = 0; }
            const y = heightAt(o.x, o.z);
            if (y === null) continue;
            const g = m.a.group, stands = o.anim === 'idle' && !o.spot, speed = m.hello && stands ? 0 : o.speed;
            cast.stand(m, o.x, y + o.up, o.z, o.yaw, o.out, dt, { greets: stands, speed, id: w.seed, child: w.child });
            m.a.update(dt, speed, m.hello && stands ? 'wave' : o.anim, 0);
            if (o.anim === 'sit') {
                if (o.on) {
                    played.add(o.on);
                    const p = placeOf(o.on), foot = p ? heightAt(p.fx, p.fz) : null;
                    if (p && foot !== null) { const at = along(hung(p, foot, o.yaw), o.swing, FEET); g.position.set(at.x, at.y, at.z); }
                    onToy(g, o.on, o.yaw, 'sit');
                } else g.position.y -= 0.36;   // (their seat, not their feet, is on the board)
                g.translateY(SHORT);
                // up on it from beside it, and off again
                if (o.hop < 1 && o.spot) {
                    const [bx, bz] = o.spot.at, by = heightAt(bx, bz) ?? y;
                    if (o.spot.does !== 'slide') g.position.lerp(from.set(bx, by, bz), 1 - o.hop);
                }
            }
            if (thrown && o.spot?.does === 'ball' && o.spot.end === seen.by) {
                m.a.bones[FB.handR]!.position.set(0.12, seen.up - 0.02, -0.3);
                m.a.bones[FB.handL]!.position.set(-0.12, seen.up - 0.02, -0.3);
            }
            let q = playingHere.get(w.key);
            if (!q) playingHere.set(w.key, q = { x: 0, z: 0, yaw: 0, anim: 'idle', on: '', does: '' });
            q.x = g.position.x; q.z = g.position.z; q.yaw = o.yaw; q.anim = o.anim; q.on = o.on; q.does = o.spot?.does ?? '';
        }
        if (thrown) { const y = heightAt(seen.x, seen.z); if (y !== null) { ball.position.set(seen.x, y + seen.up, seen.z); ball.visible = true; ball.castShadow = Math.hypot(seen.x - me.position.x, seen.z - me.position.z) < SHADOW; } }
        cast.end();
    });
    ctx.onUnmounted(() => { cast.dispose(); played.clear(); ball.geometry.dispose(); });
    return () => <primitive object={root} />;
});
