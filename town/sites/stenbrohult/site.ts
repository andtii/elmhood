// Stenbrohults kyrka (OSM w377042912), by the road between Älmhult and Diö: a white church of 1828-33 with
// its tower at the east end, standing on the light ground between the towns. See refs.md.
import type { Site } from '../../../apps/client/src/world/light/sites.ts';
import { BASE, RING } from './church.ts';

export const site: Site = {
    where: [2846, -7331],
    // the church and a walk round it, levelled; its own y, so the landmark (drawn before the cell) stands on it
    pads: [{ ring: RING, y: BASE }],
};
