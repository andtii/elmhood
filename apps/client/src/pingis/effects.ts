import * as T from 'three';
import { EV_EDGE, EV_TABLE, EV_SKAR, EV_SKRUV, EV_SMASH, HALF_W, MEET_X, P_RALLY, TOP, facing } from '@elmhood/sports';
import { lit, type Parts } from '../games/table/parts.ts';
import type { PingisFrame } from './frame.ts';

export function effects(p: Parts) {
    const markInk = lit('#ffe465');
    const mark = p.mesh(p.scene, new T.RingGeometry(.066, .08, 32), markInk, 0, 0, TOP + .006);
    mark.rotation.x = -Math.PI / 2;
    const ringInk = lit('#fffbea');
    const ring = p.ring(p.scene, ringInk, 0, 0, TOP + .005, .09, .006);
    const flash = p.flare(p.scene, '#ffb53d', 0, 0, 0, .65);
    const trailInk = new T.MeshBasicMaterial({ transparent: true, opacity: .73, depthWrite: false });
    const trail = p.mesh(p.scene, new T.ConeGeometry(.026, 1, 10), trailInk, 0, 0, 0);
    const up = new T.Vector3(0, 1, 0), direction = new T.Vector3();
    let bounce = 0, smash = 0;
    function event(k: number, f: PingisFrame | null) {
        if (!f) return;
        const b = f.ball;
        if (k === EV_TABLE || k === EV_EDGE) {
            ring.position.set(b.x, TOP + .006, b.y);
            ringInk.color.set(k === EV_EDGE ? '#ff7652' : '#fffbea');
            bounce = .21;
        }
        if (k === EV_SMASH) {
            flash.position.set(b.x, b.h, b.y);
            smash = .16;
        }
    }
    function update(frame: PingisFrame, seat: number, dt: number, still: boolean) {
        bounce -= dt; smash -= dt;
        ring.visible = !still && bounce > 0;
        ring.scale.setScalar(2 - bounce * 8);
        flash.visible = !still && smash > 0;
        flash.material.opacity = smash * 6;
        const b = frame.ball, f = facing(frame.p[seat]!.end);
        mark.visible = frame.phase === P_RALLY && frame.turn === seat && f * b.vx < -.2;
        if (mark.visible) {
            const y = b.y + (-f * MEET_X - b.x) * b.vy / b.vx;
            mark.position.set(-f * MEET_X, TOP + .006, T.MathUtils.clamp(y, -HALF_W, HALF_W));
            markInk.color.set(Math.abs(y - frame.p[seat]!.y) < .22 ? '#74ffcb' : '#ffe465');
        }
        trail.visible = !still && frame.phase === P_RALLY;
        if (!trail.visible) return;
        direction.set(-b.vx, -b.vh, -b.vy);
        const length = Math.min(.38, direction.length() * .04);
        direction.normalize();
        trail.scale.y = length;
        trail.position.set(b.x, b.h + .014, b.y).addScaledVector(direction, length / 2);
        trail.quaternion.setFromUnitVectors(up, direction);
        trailInk.color.set(frame.shot === EV_SKAR ? '#50faff' : frame.shot === EV_SKRUV ? '#ff7453' : frame.shot === EV_SMASH ? '#ffca28' : '#fff9df');
    }
    return { event, update };
}
