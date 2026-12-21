// The camera follows my disc: while it flies (and a moment after it comes to rest) the view turns
// to it from where the player stands, a little higher, so you see where it goes, day or night;
// then it eases back to where you were looking. Called after the player's camera is placed.
import { Vector3, type PerspectiveCamera } from 'three';
import { local } from './throw.ts';

/** How fast the view turns to the disc and back (1/s), how long it stays on it after it lands (s),
 *  and how much higher the camera goes while following (m). */
const IN = 4, OUT = 1.8, HOLD = 1.4, RISE = 1.2;

const ahead = new Vector3(), last = new Vector3();
let w = 0, hold = 0, seen = false;

/** Turn `cam` towards my disc in the air, by how far along the follow is. */
export function followDisc(cam: PerspectiveCamera, dt: number, aiming: boolean) {
    // A short putt can leave us ready again before the previous follow has eased out.
    if (aiming) { w = hold = 0; seen = false; return; }
    const d = local.disc;
    const flying = !!d && (d.phase === 'air' || d.phase === 'drop' || d.phase === 'chains' || d.phase === 'skid');
    if (d && d.phase !== 'lost' && d.phase !== 'water') { last.set(d.x, d.y + 0.1, d.z); seen = true; }
    hold = flying ? HOLD : Math.max(0, hold - dt);
    const want = seen && (flying || hold > 0) ? 1 : 0;
    w += (want - w) * Math.min(1, dt * (want ? IN : OUT));
    if (w < 0.005) { w = 0; if (!d) seen = false; return; }
    cam.position.y += RISE * w;
    cam.getWorldDirection(ahead).multiplyScalar(12).add(cam.position);
    cam.lookAt(ahead.lerp(last, w));
    if (want) return last;
}
