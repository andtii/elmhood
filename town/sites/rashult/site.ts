// Linnés Råshult: the cottage at Carl Linnaeus's birthplace (OSM w397110423) and the monument of 1866 behind
// it, between Älmhult and Diö, on the light ground. The other buildings of the farm stand as the light
// ground's houses. See refs.md.
import type { Site } from '../../../apps/client/src/world/light/sites.ts';
import { COTTAGE, COTTAGE_RING, MONUMENT_RING } from './place.ts';

export const site: Site = {
    where: [COTTAGE.x, COTTAGE.z],
    // the cottage and the monument each on level ground (the land's mean there), easing back over 2 m
    pads: [{ ring: COTTAGE_RING, ease: 2 }, { ring: MONUMENT_RING, ease: 2 }],
};
