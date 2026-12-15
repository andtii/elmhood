import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    // Skogslyckevägen
    w1448065158: { wall: '#c9c8c2', roof: '#2a2b2d', type: 'low', walls: 'brick', roofShape: 'hipped', chimney: true },   // seen: light grey brick, black tile roof hipped over the garage end, brown garage door
    w1448065182: { wall: '#7d8a80', roof: '#3a3b3d', trim: '#f2f2ee', type: 'low', walls: 'wood', roofShape: 'gabled', chimney: true, porch: 'flat' },   // seen: grey-green boards, white trim, dark roof, chimney, a carport under a flat roof (OSM had a hip)
    w1448065196: { wall: '#6e4a3c', roof: '#2e2f31', type: 'low', walls: 'brick' },   // seen: brown brick and dark boards, a low black roof
    w1448065187: { wall: '#7a5a44', roof: '#3a3b3d', type: 'low', walls: 'wood', roofShape: 'gabled', porch: 'steps' },   // seen: brown-stained boards on a yellow brick base, dark roof
    w1448065160: { wall: '#8e4a38', roof: '#5a4038', type: 'low', walls: 'brick', roofShape: 'hipped' },   // seen: red brick, white base, low brown tile roof hipped at both ends, white garage door (OSM had it flat)
    w1448065156: { wall: '#ecece8', roof: '#5a4038', plain: true },   // seen: white garage wall
    w1448065190: { wall: '#8a4c3c', roof: '#4a4c4e', type: 'low', walls: 'brick', roofShape: 'gabled', chimney: true },   // seen: red-brown brick, dark brown boards in the gable, dark grey roof, chimney (OSM had it flat)
    w1448065181: { wall: '#2f3236', roof: '#2e2f31', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, dormers: 1 },   // seen: black boards, white trim, a gable in the roof to the street, brick chimney, white garage under the same roof (OSM had a hip)
    w1448065173: { wall: '#9a3a2e', roof: '#5a4038', trim: '#f2f2ee', type: 'low', walls: 'wood', roofShape: 'gabled', chimney: true },   // seen: falu red boards, yellow brick base, brown tile roof, chimney, carport (OSM had a hip)
    // Sockertoppsvägen and Gränsvägen
    w1448065186: { wall: '#e6e6e2', roof: '#2e2f31', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, porch: 'steps' },   // seen: light grey boards, black roof, chimney, steps with a railing (OSM had a hip)
    w1448065180: { wall: '#2f3133', roof: '#2e2f31', plain: true },   // seen: black carport and store
    w1448065155: { wall: '#2f3133', roof: '#2e2f31', type: 'low', walls: 'wood', roofShape: 'gabled' },   // seen: black boards, black roof, behind its carport
    w1448065184: { wall: '#d6be82', roof: '#2e2f31', type: 'low', walls: 'brick', roofShape: 'gabled', chimney: true },   // seen: yellow brick, dark brown boards in the gable, black roof, two chimneys
    w1448065170: { wall: '#4a3a32', roof: '#2e2f31', plain: true },   // seen: dark brown garage on yellow brick
    w1448065191: { wall: '#4a3a32', roof: '#2e2f31', plain: true },   // seen far off: dark brown garage
    w1448065178: { wall: '#d6be82', roof: '#2e2f31', type: 'low', walls: 'brick', roofShape: 'gabled', chimney: true },   // seen: yellow brick, dark brown boards, black roof, chimney (OSM had it flat)
    w1448065167: { wall: '#e4e4e0', roof: '#2e2f31', type: 'attic', walls: 'brick', roofShape: 'gabled', chimney: true, dormers: 1 },   // seen: white brick, black tile roof, two chimneys, a dormer to the street (OSM had it flat)
    w1448065171: { wall: '#eeeeea', roof: '#2e2f31', type: 'attic', walls: 'render', roofShape: 'gabled' },   // seen: white, black boards in the gable, black roof (OSM had a hip)
    w1448065192: { wall: '#8e4a38', roof: '#2e2f31', type: 'low', walls: 'brick', roofShape: 'hipped', chimney: true },   // seen: red brick, black hipped roof, brick chimney
    w1448065199: { wall: '#e4e4e0', roof: '#2e2f31' },   // guessed: not seen from the street; the white houses by it
    w1448065195: { wall: '#e4e4e0', roof: '#2e2f31' },   // guessed: too far off; the white houses by it
    w1448065161: { wall: '#8e4a38', roof: '#2e2f31' },   // guessed: not seen; the red brick houses by it
};
