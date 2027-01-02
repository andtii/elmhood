// Where things are at Paradisbacken's foot, for the entrances (games/spots.ts: a lit badge over each,
// as every game's place has, and its mark on the map) and for the BMX rack (skate.ts): the bicycles
// and the BMXes, the pulkor and the lift, all at the lift's foot; and the portal to Paradisfjället. Pure.
import { FRONT } from './portal.ts';
import { LIFT, LIFTS, onLine } from './lift.ts';

export { BMX_RACK } from './lift.ts';

/** A place with a badge: as games/spots.ts takes it. `season`: shown only in the snow, or only without. */
export type FootPlace = { id: string; name: string; icon: string; note: string; x: number; z: number; yaw: number; season?: 'snow' | 'bare' };

export const PARADIS_PLACES: FootPlace[] = (() => {
    const out: FootPlace[] = [];
    for (const l of LIFTS) {
        // the bicycles and the BMXes on either side of the way in to the lift: before them, facing up the line
        const b = onLine(l, -18, LIFT.gauge / 2);
        out.push({ id: 'paradis-cyklar', name: 'Cyklar & BMX', icon: '🚲', note: 'Låna en cykel eller BMX', x: b.x, z: b.z, yaw: l.yaw });
        // the lift: where one gets on (lift.ts, `atBoarding`), so that whoever stands in the ring can ride; facing up the line
        const p = onLine(l, -2.2, LIFT.gauge / 2);
        out.push({ id: 'paradis-pulkor', name: 'Pulkor & linbana', icon: '🛷', note: 'Åk upp och susa ner', x: p.x, z: p.z, yaw: l.yaw, season: 'snow' });
        out.push({ id: 'paradis-linbana', name: 'Linbanan', icon: '🚡', note: 'Upp till toppen med cykeln', x: p.x, z: p.z, yaw: l.yaw, season: 'bare' });
    }
    out.push({ id: 'paradis-fjallet', name: 'Paradisfjället', icon: '🏂', note: 'Snowboard och skidor', ...FRONT });
    return out;
})();
