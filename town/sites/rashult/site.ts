// Linnés Råshult: the cottage at Carl Linnaeus's birthplace (OSM w397110423) and the monument of 1866 behind
// it, the heritage house beside it, the yard and its well and a fence, between Älmhult and Diö, on the light
// ground. The farm's other buildings stand as the light ground's houses. See refs.md.
import type { Site } from '../../../apps/client/src/world/light/sites.ts';
import { COTTAGE, COTTAGE_RING, HOUSE_RING, MONUMENT_RING } from './place.ts';

export const site: Site = {
    where: [COTTAGE.x, COTTAGE.z],
    // the cottage and the monument each on level ground (the land's mean there), easing back over 2 m
    pads: [{ ring: COTTAGE_RING, ease: 2 }, { ring: MONUMENT_RING, ease: 2 }],
    // the heritage house stands on the land (a road is 6 m from it: no pad); clear, so the light ground's house there gives way
    clear: [HOUSE_RING],
};
