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

/** Is a street on built-up land, by the middle and the first point of its line? For the whole street: a piece of it cut at a tile's edge may say other
 *  than the rest (`built` below). */
export const onBuiltUp = (pts: readonly (readonly [number, number])[], land: (p: [number, number]) => boolean): boolean => [pts[pts.length >> 1]!, pts[0]!].some(([x, z]) => land([x, z]));

export type PaveSides = 'both' | 'left' | 'right' | null;

/** What is left of a guessed pavement on both sides, by the sides a house stands in it on. */
const LEFT: Record<string, PaveSides> = { '': 'both', left: 'right', right: 'left', both: null };

/** A drivable road piece: kerbed or not, and which sides have a raised pavement. */
export function streetEdges(r: { kind: string; surface?: string; sidewalk?: string; /** the asphalt just ends (pavements.ts) */ kerb?: false; /** where a house stands in the pavement we would guess (guessed-pavements.ts) */ noPave?: string; /** on built-up land or not, by the whole street, where its piece in a tile says other (tools/scripts/wholeStreets.ts) */ built?: boolean }, land: boolean): { kerb: boolean; pave: PaveSides } {
    const sw = r.sidewalk, builtUp = r.built ?? land;
    const tagged = sw === 'both' || sw === 'left' || sw === 'right';
    const town = KERBED_ROADS.has(r.kind) && !GRAVEL_SURFACES.has(r.surface ?? '') && (tagged || builtUp), kerb = town && r.kerb !== false;
    let pave: PaveSides = null;
    // (a pavement that was seen has its own kerb, also where the asphalt just ends on the other side)
    if (town && (kerb || tagged)) pave = tagged ? (sw as PaveSides) : sw === undefined && builtUp && r.kind !== 'unclassified' ? LEFT[r.noPave ?? ''] ?? null : null;
    return { kerb, pave };
}

export const FRONTAGE = {
    /** Sample spacing along the street, metres. */
    step: 1.0,
    /** A town building is paved up to its door when its facade is no further than this beyond the
     *  drawn pavement; further back keeps its ground (a yard). Front gardens OSM does not map are
     *  listed per building in tools/pipeline/src/frontage-fixes.ts. */
    maxGap: 10,
    /** Strips narrower than this are not worth drawing. */
    minGap: 0.3,
    /** How far the strip runs on under the wall, so no seam shows at its foot. */
    tuck: 0.3,
    /** Detached houses keep their front gardens: only town buildings get paving to the door. */
    gardenKinds: new Set(['house', 'detached', 'semidetached_house', 'bungalow', 'cabin', 'farm', 'farm_auxiliary', 'shed', 'garage', 'garages', 'hut', 'greenhouse', 'roof', 'carport', 'static_caravan']),
};
