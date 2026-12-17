// Where things are at Paradisbacken's foot, for the entrances (games/spots.ts: a lit badge over each,
// as every game's place has, and its mark on the map) and for the BMX rack (skate.ts): the bicycles
// and the BMXes by the red trail's foot, the pulkor and the lift at the lift's foot. Pure.
import { besideFoot, MTB_TRAILS } from '../mtb/trails.ts';
import { LIFT, LIFTS, onLine } from './lift.ts';

const red = MTB_TRAILS.find((t) => t.id === 'rod')!;
const ahead = (ux: number, uz: number) => Math.atan2(-ux, -uz);

/** The BMX rack: beside the bicycle hoops at the red trail's foot (they stand 4.5 m to its right),
 *  facing the trail. */
export const BMX_RACK = (() => {
    const p = besideFoot(red, 4, 10.5);
    // the rack's boards stand along its local x: along the trail; its front faces the trail (its left)
    return { x: p.x, z: p.z, yaw: ahead(p.uz, -p.ux) };
})();

/** A place with a badge: as games/spots.ts takes it. `season`: shown only in the snow, or only without. */
export type FootPlace = { id: string; name: string; icon: string; note: string; x: number; z: number; yaw: number; season?: 'snow' | 'bare' };

export const PARADIS_PLACES: FootPlace[] = (() => {
    const out: FootPlace[] = [];
    // the bicycles: before the hoops and the rack, facing them
    const b = besideFoot(red, 9, 7.5);
    out.push({ id: 'paradis-cyklar', name: 'Cyklar & BMX', icon: '🚲', note: 'Låna en cykel eller BMX', x: b.x, z: b.z, yaw: ahead(-b.uz, b.ux) });
    // the lift: before where one gets on, facing up the line
    for (const l of LIFTS) {
        const p = onLine(l, -5, LIFT.gauge / 2);
        out.push({ id: 'paradis-pulkor', name: 'Pulkor & linbana', icon: '🛷', note: 'Åk upp och susa ner', x: p.x, z: p.z, yaw: l.yaw, season: 'snow' });
        out.push({ id: 'paradis-linbana', name: 'Linbanan', icon: '🚡', note: 'Upp till toppen med cykeln', x: p.x, z: p.z, yaw: l.yaw, season: 'bare' });
    }
    return out;
})();
