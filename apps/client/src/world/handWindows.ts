// The light out of the hand-detailed buildings' lit windows on the ground (town-kit notes them as they are made: handWindows), told to the lamps'
// map. Those by a shop's door are lit as the shop has it, not by the hour, and it throws its own light (places/shopLamps.ts).
import { handWindows } from '@elmhood/town-kit';
import { places } from '../places/store.ts';
import { addLamps, removeLamps, windowLamps } from '../sky/lamps.ts';

/** So near a place's door a window is that place's (m). */
const ITS = 6;
/** It looks this often (frames): the houses come one by one, and the map is drawn anew for each lot. */
const EVERY = 30;
let frame = 0, known = 0, list: unknown = null, lots = 0;

/** Once a frame: tells of those made since, or of all anew when the places have come. */
export function tellHandWindows() {
    if (frame++ % EVERY || (handWindows.size === known && places.list === list)) return;
    if (places.list !== list) { while (lots) removeLamps(`hand windows ${--lots}`); known = 0; list = places.list; }
    const doors = places.list.flatMap((p) => (p.door ? [p.door] : [])), at: number[] = [];
    let i = 0;
    for (const w of handWindows.values()) if (i++ >= known && !doors.some((d) => Math.abs(d.x - w[0]) < ITS && Math.abs(d.z - w[2]) < ITS)) at.push(...w);
    known = handWindows.size;
    if (at.length) addLamps(`hand windows ${lots++}`, windowLamps(at));
}
