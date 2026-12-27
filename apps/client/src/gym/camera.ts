// The camera while one trains: before the figure, which faces out from the house, a little aside, near enough to see
// what it does and far enough that it fits a phone held upright. It goes softly from station to station.
import { PerspectiveCamera, Vector3 } from 'three';
import { me } from '../state.ts';
import { STATIONS } from './game.ts';
import { facingOut, placeOf, VIEW } from './place.ts';
import { gym, now } from './state.ts';

/** So much height it must have in view (m), and how far under the middle of the picture the figure would else stand, of its height: the buttons are at the bottom. */
const TALL = 3.1, LOW = 0.1;
const pos = new Vector3(), look = new Vector3(), toPos = new Vector3(), toLook = new Vector3();
let was = false;

export function gymCamera(cam: PerspectiveCamera, dt: number): boolean {
    if (!gym.on || !now.run) { was = false; return false; }
    const id = STATIONS[now.run.station]!.id, v = VIEW[id], p = placeOf(now.lane, id), y = me.position.y, a = facingOut(), ox = -Math.sin(a), oz = -Math.cos(a);
    const half = Math.tan((cam.fov * Math.PI) / 360), dist = Math.max(v.out, v.wide / 2 / (half * cam.aspect), TALL / 2 / half);
    const side = (v.side * dist) / v.out;
    toPos.set(p.x + ox * dist - oz * -side, y + v.up, p.z + oz * dist + ox * -side);
    toLook.set(p.x, y + v.look - 2 * half * dist * LOW, p.z);
    if (!was) { pos.copy(cam.position); look.copy(toLook); was = true; }
    const k = 1 - Math.exp(-dt * 4.5);
    pos.lerp(toPos, k); look.lerp(toLook, k);
    cam.position.copy(pos);
    cam.lookAt(look);
    return true;
}
