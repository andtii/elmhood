// Strandvägens hundbadplats, where dogs bathe (plain data): the bay on the headland's lee side, west of the railway. That it is there, its
// name, the blue sign and the bin for dogs' bags by the way down are a player's, who knows the place (2026-12-29). Just where on
// the shore, the path down and where the signs stand are guesses, laid between the map's track (w94999686) and its shore
// (© OpenStreetMap contributors, ODbL) and clear of the trees.
export type XZ = readonly [number, number];
export const DOG_BATH = {
    name: 'Strandvägens hundbadplats',
    /** the trodden path from the track down to the water */
    path: [[592, -2707.2], [606, -2703.6], [616.5, -2699.8], [620.5, -2698.6]] as readonly XZ[],
    /** the bin and its bags by the way down, and the way it faces (a yaw) */
    bin: { at: [594.6, -2704.4] as XZ, yaw: 0.9 },
    /** each points at the water, or the way down: askew to the way one comes, so it is read in passing */
    signs: [
        // where the track from Strandvägen meets the path to the little beach
        { at: [511.6, -2661.6], to: [624.5, -2697.4] },
        // where the path along the lake, past the fireplace, comes out on the track
        { at: [616.9, -2784.2], to: [624.5, -2697.4] },
        // the way down
        { at: [593.6, -2709.6], to: [616.5, -2699.8] },
    ] as readonly { at: XZ; to: XZ }[],
};
/** One lands by the water, facing it. */
export const dogBathLand = () => { const [x, z] = DOG_BATH.path.at(-2)!, [tx, tz] = DOG_BATH.path.at(-1)!; return { x, z, yaw: Math.atan2(-(tx - x), -(tz - z)) }; };
