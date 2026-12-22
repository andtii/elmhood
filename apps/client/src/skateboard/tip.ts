import { basePose } from './rotation.ts';
// How far up a board's front is where somebody else rides it: the ground under its two ends, as
// the physics has it (a ramp, a kerb, a hill). Their own client knows better (on a quarterpipe), but
// only their place and their anim come over the wire.
import { underOnPath } from '../bikes/wheelGround.ts';
import { HALF } from './model.ts';
import type { BoardKind } from './kinds.ts';

export function boardTip(p: { x: number; y: number; z: number; yaw: number; anim: string }, kind: BoardKind): number {
    const a = basePose(p.anim);
    if (a !== 'sb' && a !== 'sb-push' && a !== 'sb-crouch' && a !== 'sb-power') return 0;
    const h = HALF[kind] * 0.8, sn = -Math.sin(p.yaw), cs = -Math.cos(p.yaw);
    const f = underOnPath(p.x + sn * h, p.y, p.z + cs * h), r = underOnPath(p.x - sn * h, p.y, p.z - cs * h);
    if (f == null || r == null) return 0;
    const t = Math.atan2(f - r, 2 * h);
    return Math.max(-1.3, Math.min(1.3, t));
}
