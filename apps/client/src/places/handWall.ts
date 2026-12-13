// When to look (again) for a hand-made building's wall by a shop's door (Shops.tsx, pure, tested):
// its tile's hand-made content comes building by building, and a big one is built in parts
// (world/steps.ts), so a look that found nothing is made again whenever more has come.

/** What was there at the last look: the hand-made group's children (mounted), the stepped builds finished. */
export type Seen = { mounted: number; built: number };

/** Look again: something is mounted, and more has been mounted or built since the last look. */
export const lookAgain = (seen: Seen, mounted: number, built: number): boolean => mounted > 0 && (mounted !== seen.mounted || built !== seen.built);

/** Everything of the tile's own is there: every hand-made building mounted (`own` of them) and its
 *  tile.tsx layer if it has one (`layer`: each is one child of the hand-made group), and no stepped
 *  build still under way, so a look that finds no wall means there is none: the footprint will do. */
export const allThere = (mounted: number, own: number, layer: boolean, pending: number): boolean => mounted >= own + (layer ? 1 : 0) && pending === 0;
