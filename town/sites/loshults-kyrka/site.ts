// Loshults kyrka (OSM w1091653494), by the road between Älmhult and Killeberg: a white church of 1825-27, its
// tower and spire of 1861-63 at the west end, standing on the light ground between the towns. See refs.md.
import type { Site } from '../../../apps/client/src/world/light/sites.ts';
import { RING, YARD_RING } from './church.ts';

export const site: Site = {
    where: [-1430, 5404],
    // the church and a walk round it, levelled to the land's mean there, easing back over 1 m (a road is near)
    pads: [{ ring: RING, ease: 1 }],
    // the churchyard inside its wall: no trees
    clear: [YARD_RING],
};
