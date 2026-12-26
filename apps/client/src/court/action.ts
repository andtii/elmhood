import { BoxGeometry, ConeGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { footAim, goalX, passTarget, shotAngle, type TeamRules, type TeamEvent } from '@elmhood/sports';
import { painted, joined } from '../world/painted.ts';
import type { Frame } from './frame.ts';

/** Local pitch coordinates. One receiver marker and one wake, regardless of seats. */
export function action(parent: Group, hall = false, ice = false) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const marker = ice ? '#006acc' : hall ? '#69ffda' : '#ffdf55';
    const ink = new MeshBasicMaterial({ vertexColors: true });
    const target = new Mesh(joined([
        painted(new RingGeometry(.54, .62, 28).rotateX(-Math.PI / 2), marker),
        painted(new ConeGeometry(.18, .24, 4).rotateX(Math.PI).translate(0, 2.12, 0), marker),
    ]), ink);
    const streak = new Mesh(joined(Array.from({ length: 6 }, (_, i) =>
        painted(new BoxGeometry(.22, .02, .13 - i * .019).translate(-.3 - i * .26, 0, 0), ice ? (i < 2 ? '#121d38' : '#4385c1') : i < 2 ? '#fffcec' : '#ffe08b'))), ink);
    const pulse = new Mesh(new RingGeometry(.85, 1, 24).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ transparent: true, depthWrite: false }));
    const guide = new Mesh(joined([0, 1, 2, 3].map(i =>
        painted(new ConeGeometry(.12, .23, 4).rotateZ(-Math.PI / 2).translate(1 + .38 * i, 0, 0), ice ? '#cc294b' : '#fff9c9'))), ink);
    parent.add(target, streak, pulse, guide);
    let striker = -1, kick = 0;
    let flash = 0, dive = -1, reach = 0, sign = 1;
    return {
        events(events: TeamEvent[], f: Frame) {
            for (const e of events) {
                if (e.k === 'pass' || e.k === 'shot') {
                    striker = e.who ?? -1;
                    kick = .28;
                }
                if (e.k === 'save') {
                    dive = e.team ?? -1;
                    reach = .55;
                    sign = Math.sign(f.ball.y - (f.keepers[dive] ?? 0)) || 1;
                }
                if (e.k === 'save' || e.k === 'post' || (hall && e.k === 'board') || e.k === 'tackle' || e.k === 'shot') {
                    flash = .32;
                    pulse.material.color.set(e.k === 'post' ? '#ff8040' : ice ? '#2376df' : hall ? '#48ffef' : '#fff3a3');
                    pulse.position.set(f.ball.x, .03, f.ball.y);
                }
            }
        },
        get reduced() { return reduced.matches; },
        swing(i: number) {
            return i === striker ? Math.sin(kick * Math.PI / .28) : 0;
        },
        keeper(t: number, group: Group) {
            const leap = dive === t && !reduced.matches ? Math.sin(Math.PI * reach / .55) : 0;
            group.rotation.x = (hall ? .28 : 1) * sign * leap * 1.18;
            group.position.y = hall ? -.36 : leap * .48;
        },
        update(f: Frame, rules: TeamRules, mine: number, direction: number, dt: number) {
            const b = f.ball;
            const q = mine >= 0 && b.owner === mine ? f.p[passTarget(f.p, mine, direction)] : undefined;
            const player = f.p[mine];
            guide.visible = !!player && player.charge >= 0 && b.owner === mine;
            if (player && guide.visible) {
                const gx = goalX(rules, mine < rules.team ? 0 : 1);
                guide.position.set(player.x, .14, player.y);
                guide.rotation.y = -(rules.football ? footAim(player.x, player.y, player.face, gx, rules.goalW / 2, f.keepers[mine < rules.team ? 1 : 0]) : shotAngle(player.x, player.y, player.face, gx, rules.goalW / 2));
                guide.scale.x = 1 + player.charge;
            }
            target.visible = !!q;
            if (q) target.position.set(q.x, .025, q.y);
            const speed = Math.hypot(b.vx, b.vy);
            streak.visible = !reduced.matches && b.owner < 0 && speed > 10;
            streak.position.set(b.x, .17 + b.h, b.y);
            streak.rotation.y = -Math.atan2(b.vy, b.vx);
            streak.scale.x = Math.min(1.6, speed / 17);
            kick = Math.max(0, kick - dt);
            flash = Math.max(0, flash - dt);
            reach = Math.max(0, reach - dt);
            pulse.visible = flash > 0 && !reduced.matches;
            pulse.scale.setScalar(1.4 - flash * 3);
            pulse.material.opacity = flash * 2;
            return !reduced.matches && b.owner < 0 && speed > 9 ? .14 : 0;
        },
        dispose() {
            parent.remove(target, streak, pulse, guide);
            guide.geometry.dispose();
            target.geometry.dispose(); streak.geometry.dispose(); pulse.geometry.dispose();
            pulse.material.dispose(); ink.dispose();
        },
    };
}
