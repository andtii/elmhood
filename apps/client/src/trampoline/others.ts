// Who else is on a trampoline: the other players whose state says they bounce, by where they are.
import { othersIn } from '../net/others.ts';
import { MAT_R, type Mat } from './mats.ts';
import { isBounce } from './tricks.ts';

/** Those on `m`, from its middle. */
export const othersOn = (m: Mat) => othersIn((e) => (isBounce(e.anim) && Math.hypot(e.x - m.x, e.z - m.z) < MAT_R && Math.abs(e.y - m.y) < 5 ? { x: e.x - m.x, z: e.z - m.z } : null));
