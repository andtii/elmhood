// Which drivable roads get a kerb and a raised pavement, shared by the client (which draws them)
// and the pipeline (which paves the strip between that pavement and the facades in town).
//
// In a Swedish town centre the paving runs from the kerb right up to the house fronts; the
// generator draws a pavement STREET.pavement wide, so without the frontage strips the rest of
// the street space came out as lawn (with scattered garden trees on it).

export const MAJOR_ROADS = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
export const KERBED_ROADS = new Set([...MAJOR_ROADS, 'residential', 'unclassified', 'road']);
export const GRAVEL_SURFACES = new Set(['gravel', 'fine_gravel', 'dirt', 'compacted', 'unpaved', 'ground', 'grass', 'earth', 'sand']);
export const BUILT_UP_LAND = new Set(['residential', 'commercial', 'industrial', 'retail']);

export type PaveSides = 'both' | 'left' | 'right' | null;

/** A drivable road piece: kerbed or not, and which sides have a raised pavement. */
export function streetEdges(r: { kind: string; surface?: string; sidewalk?: string }, builtUp: boolean): { kerb: boolean; pave: PaveSides } {
    const sw = r.sidewalk;
    const tagged = sw === 'both' || sw === 'left' || sw === 'right';
    const kerb = KERBED_ROADS.has(r.kind) && !GRAVEL_SURFACES.has(r.surface ?? '') && (tagged || builtUp);
    let pave: PaveSides = null;
    if (kerb) pave = tagged ? (sw as PaveSides) : sw === undefined && builtUp && r.kind !== 'unclassified' ? 'both' : null;
    return { kerb, pave };
}

export const FRONTAGE = {
    /** Sample spacing along the street, metres. */
    step: 1.0,
    /** A shopfront (shops, cafés, offices, public buildings) is paved up to the door when its facade is
     *  no further than this beyond the drawn pavement; further back keeps its ground (a yard). */
    maxGap: 10,
    /** Other buildings (blocks of flats, ...) often have front lawns behind a hedge: only a narrow strip
     *  this wide is paved (Street View, Handverksgatan 20 vs Södra Torggatan). */
    plainGap: 3,
    /** Strips narrower than this are not worth drawing. */
    minGap: 0.3,
    /** How far the strip runs on under the wall, so no seam shows at its foot. */
    tuck: 0.3,
    /** Detached houses keep their front gardens: only town buildings get paving to the door. */
    gardenKinds: new Set(['house', 'detached', 'semidetached_house', 'bungalow', 'cabin', 'farm', 'farm_auxiliary', 'shed', 'garage', 'garages', 'hut', 'greenhouse', 'roof', 'carport', 'static_caravan']),
};
