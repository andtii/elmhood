// Hjältedagen (day.ts): the tyrant and the heroes of cast.ts drawn as Kuller figures in their
// costumes (kuller/costume.ts), walking their loops round the station and Stortorget and doing
// their tricks (effects.ts). Only while the day lasts and the player is near; nothing is sent.
import { component } from 'sigx';
import { Group, Vector3 } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { standOn } from '../world/ground/standOn.ts';
import { heightAt } from '../world/terrain.ts';
import { serverNow } from '../net/clock.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { COSTUMES } from '../kuller/costume.ts';
import { lookFromSeed } from '../kuller/look.ts';
import type { Avatar } from '../player/avatar.ts';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { RADIUS, HEIGHT } from '../physics/playerBody.ts';
import { CAST, castPose, TRICK_S, type CastPose, type Member } from './cast.ts';
import { Effects } from './effects.ts';
import { heroDayAt } from './day.ts';

/** Drawn while the player is this close to the middle of it all (Stortorget's west end). */
const NEAR = 260, MID: [number, number] = [100, -60];

type Live = { m: Member; a: Avatar; fx: Effects };

export const Heroes = component((ctx) => {
    const root = new Group();
    root.name = 'heroes';
    const live = new Map<string, Live>();
    const pose: CastPose = { x: 0, z: 0, yaw: 0, speed: 0, trick: '', trickT: 0, round: 0 };
    const target: CastPose = { ...pose };
    const from = new Vector3(), to = new Vector3();
    const solid = feed('heroes');
    let since = 1;

    const drop = (e: Live) => { root.remove(e.a.group); root.remove(e.fx.group); e.a.dispose(); e.fx.dispose(); };

    function refresh() {
        const on = heroDayAt(serverNow()) && Math.hypot(me.position.x - MID[0], me.position.z - MID[1]) < NEAR;
        if (!on) { for (const e of live.values()) drop(e); live.clear(); return; }
        // one new figure per refresh: building one costs a little
        const m = CAST.find((c) => !live.has(c.id));
        if (!m) return;
        const a = makeKullerAvatar({ ...lookFromSeed(`hjalte-${m.id}`), hair: '#1E1612' }, m.name, (m.id.length * 0.137) % 1, false, COSTUMES[m.costume]);
        a.group.scale.setScalar(m.scale);
        const fx = new Effects();
        live.set(m.id, { m, a, fx });
        root.add(a.group, fx.group);
    }

    useTimedFrame('hjältar', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        since += dt;
        if (since > 0.4) { since = 0; refresh(); }
        solid.n = 0; solid.t = performance.now();
        if (!live.size) return;
        const now = serverNow(), tyrant = live.get('tyrann');
        for (const e of live.values()) {
            const { m, a, fx } = e;
            castPose(m, now, pose);
            const ground = standOn(pose.x, pose.z)?.y ?? me.position.y;
            let y = ground, yaw = pose.yaw, anim = pose.speed > 0 ? 'walk' : 'idle';
            fx.hide();
            const t = pose.trickT, s = m.scale;
            if (pose.trick === 'fly') {
                // up four metres and down again, hands out
                y += 4 * Math.sin(Math.PI * Math.min(1, t / TRICK_S));
                anim = 'fly';
            } else if (pose.trick === 'spin') {
                yaw += Math.min(1, t / 1.6) * Math.PI * 6;
                y += Math.max(0, Math.sin(Math.PI * Math.min(1, t / 1.6))) * 0.9;
                anim = t < 1.6 ? 'idle' : 'dance';
            } else if (pose.trick === 'stomp') {
                // a jump, and the ring when it lands
                const up = t < 0.8 ? Math.sin(Math.PI * t / 0.8) * 1.4 : 0;
                y += up;
                if (t >= 0.8) fx.stomp(pose.x, ground, pose.z, t - 0.8);
                anim = t < 0.8 ? 'fly' : 'idle';
            } else if (pose.trick === 'shield') {
                fx.guard(pose.x, ground, pose.z, t, s);
                anim = 'wave';
            } else if (pose.trick === 'zap') {
                // turn to the tyrant if near (the tyrant to the nearest hero), else straight ahead; lightning from the right hand
                let tx = pose.x - Math.sin(yaw) * 7, tz = pose.z - Math.cos(yaw) * 7, ty = ground + 1.2;
                const foe = m.id === 'tyrann' ? nearestHero(now, pose) : tyrant ? castPose(tyrant.m, now, target) : null;
                if (foe && Math.hypot(foe.x - pose.x, foe.z - pose.z) < 25) { tx = foe.x; tz = foe.z; ty = (heightAt(foe.x, foe.z) ?? ground) + 1.1; }
                yaw = Math.atan2(-(tx - pose.x), -(tz - pose.z));
                if (t > 0.5 && t < TRICK_S - 0.4) {
                    const hx = 0.38 * s, hy = 1.25 * s, hz = -0.25 * s, c = Math.cos(yaw), sn = Math.sin(yaw);
                    from.set(pose.x + hx * c + hz * sn, ground + hy, pose.z - hx * sn + hz * c);
                    to.set(tx, ty, tz);
                    fx.zap(from, to, pose.round * 13 + m.id.length, t);
                }
                anim = 'wave';
            }
            a.group.position.set(pose.x, y, pose.z);
            a.group.rotation.y = yaw;
            a.update(dt, pose.speed, anim, 0);
            if (Math.hypot(pose.x - me.position.x, pose.z - me.position.z) < FEED_RANGE && y - ground < 0.5) feedPush(solid, m.id, pose.x, ground, pose.z, RADIUS * s, HEIGHT * s);
        }
    });

    /** The hero nearest to the tyrant now. */
    function nearestHero(now: number, p: CastPose): CastPose | null {
        let best: CastPose | null = null, bd = Infinity;
        for (const m of CAST) {
            if (m.id === 'tyrann') continue;
            const q = castPose(m, now), d = Math.hypot(q.x - p.x, q.z - p.z);
            if (d < bd) { bd = d; best = q; }
        }
        return best;
    }

    ctx.onUnmounted(() => { solid.n = 0; for (const e of live.values()) drop(e); live.clear(); });
    return () => <primitive object={root} />;
});
