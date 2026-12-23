// The others in a vehicle that stands still, at their place in it: for whoever gets on (rider.ts).
import { othersIn } from '../net/others.ts';
import { inside, toLocal, type Cabin, type CabinFrame } from './cabin.ts';

export const othersAboard = (f: CabinFrame, room: Cabin) => othersIn((e) => {
    const l = toLocal(f, e.x, e.y, e.z, { x: 0, y: 0, z: 0 });
    return inside(room, l) ? l : null;
});
