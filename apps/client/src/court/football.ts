// A football match as it is drawn (Court.tsx has what every court game shares): its own pitch in place of the town's
// while it is played, and what the players, the ball, the crowd and the camera do. The parts: footGrass, footLeather,
// footGoals, footCrowd, footRound, footSound, footPose (.ts).
import { CircleGeometry, Group, Mesh, MeshBasicMaterial, type Bone, type Scene, type WebGLRenderer } from 'three';
import { joined, painted } from '../world/painted.ts';
import { FOTBOLL, SHIRTS, goalX, type TeamEvent, type TeamRules } from '@elmhood/sports';
import { LITE, LITEST } from '../device.ts';
import { heightAt } from '../world/terrain.ts';
import { action } from './action.ts';
import { courtPoint } from './build.ts';
import { crowd } from './footCrowd.ts';
import { football } from './footLeather.ts';
import { goals } from './footGoals.ts';
import { turf } from './footGrass.ts';
import { diving, Moves, poseKeeper, posePlayer, stirring } from './footPose.ts';
import { boards, dressing, floodlights, tufts } from './footRound.ts';
import { FootSound } from './footSound.ts';
import type { Frame } from './frame.ts';
import { figureMaterial, floodlitMaterial } from '../kuller/material.ts';
import { hooks } from '../physics/props/registry.ts';
import { KITS } from './kits.ts';
import type { Pitch } from './pitch.ts';
import './football.css';

/** Our pitch stands this much over the floor the town has there (m): the school's own painted lines are drawn a little nearer than they lie. */
const RAISED = 0.1;

export type Body = { group: Group; bones: readonly Bone[] };

export function room(_gl: WebGLRenderer, town: Scene, pitch: Pitch) {
    const { court, field, mesh: old, nets } = pitch, r: TeamRules = { ...FOTBOLL, len: court.len, wid: court.wid };
    old.geometry.computeBoundingBox();
    const floor = pitch.floor + RAISED, down = Math.min(-0.2, old.geometry.boundingBox!.min.y - floor), ground = (x: number, y: number) => { const p = courtPoint(court, x, y); return (heightAt(p.x, p.z) ?? floor + down) - floor; };
    old.visible = nets.visible = false;
    // the town's own loose balls and cones would lie about in the match
    const c = Math.cos(court.yaw), s = Math.sin(court.yaw);
    hooks.away = (x, z) => { const dx = x - court.x, dz = z - court.z; return Math.abs(dx * c - dz * s) < r.len / 2 + 0.5 && Math.abs(dx * s + dz * c) < r.wid / 2 + 0.5; };
    field.position.y += RAISED;

    const fx = action(field), root = new Group(), grass = turf(r, down), ball = football(r.ball * 1.55), nets2 = goals(r, () => fx.reduced);
    const wall = boards(r, 0.45, down), lights = floodlights(r, court, floor, town), dress = dressing(KITS), bits = tufts(LITE ? 24 : 40);
    const people = crowd(r, LITEST ? 28 : LITE ? 44 : 64, ground, KITS.map((k) => k.shirt)), sound = new FootSound();
    // (an arrow head pointing down, dark round its edge, turned to where the camera is)
    const tip = (size: number, z: number, c: string) => painted(new CircleGeometry(size, 3).rotateZ(-Math.PI / 2).scale(1, 0.8, 1).translate(0, 0, z), c);
    const arrowInk = new MeshBasicMaterial({ vertexColors: true }), arrow = new Mesh(joined([tip(0.33, 0, '#14332c'), tip(0.22, 0.01, '#ffffff')]), arrowInk);
    arrow.rotation.x = -0.7;
    root.add(grass, ball.mesh, nets2.root, wall.mesh, lights.root, people.mesh, bits.mesh, arrow);
    field.add(root);

    const moves = new Moves(), keep = [0, 0];
    let last: Frame | null = null, side = 0, caught = false, air = 0, fall = 0, scorer = -1, clock = 0, dressed: unknown = null;
    return {
        fx,
        /** (the goals' own) */
        ripple(_dt: number) { /* in draw */ },
        boot: (e: TeamEvent) => sound.event(e, last ? Math.hypot(last.ball.vx, last.ball.vy) : 0, side),
        events(events: TeamEvent[], f: Frame) {
            last = f;
            fx.events(events, f);
            const b = f.ball;
            for (const e of events) {
                if (e.k === 'goal') { scorer = e.who ?? -1; people.joy.setComponent(e.team === 1 ? 1 : 0, 1); }
                else if (e.k === 'save') people.joy.setComponent(e.team === 1 ? 1 : 0, 0.45);
                else if (e.k === 'post') nets2.shiver(b.x > 0 ? 0 : 1);
                if (fx.reduced) continue;
                if (e.k === 'shot') bits.throw(b.x, b.y, b.vx, b.vy, 7);
                else if (e.k === 'tackle') bits.throw(b.x, b.y, b.vx * 0.5, b.vy * 0.5, 9);
            }
        },
        /** Everything football's own, once the players stand where they are. `mine`: the player we steer; `ours`: our side. */
        draw(f: Frame, mine: number, ours: number, figs: readonly Body[], keepers: readonly Body[], dt: number) {
            const b = f.ball, calm = fx.reduced;
            last = f; side = ours; clock += dt;
            if (dressed !== figs) {
                dressed = figs;
                for (const q of [...figs, ...keepers]) q.group.traverse((o) => { if (o instanceof Mesh && o.material === figureMaterial) o.material = floodlitMaterial(); });
                figs.forEach((q, i) => dress.number(q.bones, i < r.team ? 0 : 1, SHIRTS[i % r.team]!));
                keepers.forEach((q, t) => { dress.number(q.bones, t, 1); dress.gloves(q.bones, t); });
            }
            const scored = f.phase === 'goal' ? (b.x > 0 ? 0 : 1) : -1;
            f.p.forEach((p, i) => {
                const q = figs[i];
                if (!q) return;
                if (moves.slides(i, p, f.phase === 'play', dt)) { sound.slide(); if (!calm) bits.throw(p.x, p.y, p.vx, p.vy, 6); }
                posePlayer(q, p, { kick: fx.swing(i), slide: moves.slide(i), joy: scored < 0 ? 0 : scored === (i < r.team ? 0 : 1) ? 1 : -1, clock: clock + i * 0.37, calm });
            });
            keepers.forEach((q, t) => {
                const vy = dt > 0 ? (f.keepers[t]! - keep[t]!) / dt : 0;
                keep[t] = f.keepers[t]!;
                poseKeeper(q, moves.dive(t, diving(b, vy, goalX(r, t)), Math.sign(vy) || 1, dt), t, calm);
            });

            ball.mesh.position.set(b.x, r.ball * 1.55 + b.h, b.y);
            ball.roll(b.vx, b.vy, dt);
            // down on the grass again
            if (b.h > 0.03) { fall = Math.max(fall, dt > 0 ? (air - b.h) / dt : 0); } else { if (air > 0.03 && b.owner < 0) sound.bounce(fall); fall = 0; }
            air = b.h;
            // in the net, once a goal
            const t = b.x > 0 ? 0 : 1;
            if (scored >= 0 && !caught && Math.abs(b.x) > Math.abs(goalX(r, t)) + r.goalD * 0.4) { caught = true; nets2.catch(t, b.y, b.h, Math.max(9, Math.hypot(b.vx, b.vy))); }
            if (scored < 0) { caught = false; if (f.phase !== 'goal') scorer = -1; }

            const me = f.p[mine];
            arrow.visible = !!me && scored < 0;
            if (me) { arrow.position.set(me.x, 2.28 + (calm ? 0 : 0.07 * Math.sin(clock * 5)), me.y); }
            nets2.update(dt); bits.update(dt); lights.update(); people.update(dt, calm);
            sound.update(f.phase === 'over' ? 0.2 : stirring(b, r), dt);
        },
        /** Where the camera looks (`x`, `y`), from how far back and how high. */
        camera(f: Frame, mine: number, ours: number, narrow: number, tall: boolean) {
            const b = f.ball, me = f.p[mine], calm = fx.reduced, star = f.phase === 'goal' && !calm ? f.p[scorer] : undefined;
            const far = tall ? 7.5 * narrow : 4 * narrow;
            if (star) return { x: star.x, y: star.y, back: 7.6 + far * 0.7, up: 6 + far * 0.8, fov: 50 };
            // with the ball one sees more of where one is going
            const on = b.owner === mine && me ? (ours === 0 ? 2.2 : -2.2) : 0, k = me ? 0.3 : 0, lead = calm ? 0 : 0.12;
            const x = b.x * (1 - k) + (me?.x ?? 0) * k + on + b.vx * lead, y = b.y * (1 - k) + (me?.y ?? 0) * k + b.vy * lead * 0.5;
            const mx = r.len * 0.36, my = r.wid * 0.3;
            return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y * 0.8)), back: 9.8 + far * 0.75, up: 9.6 + far, fov: 52 };
        },
        dispose() {
            old.visible = nets.visible = true;
            hooks.away = null;
            field.position.y -= RAISED;
            for (const p of [fx, ball, nets2, wall, lights, people, bits, dress, sound]) p.dispose();
            root.removeFromParent(); grass.geometry.dispose(); grass.material.dispose(); arrow.geometry.dispose(); arrowInk.dispose();
        },
    };
}
