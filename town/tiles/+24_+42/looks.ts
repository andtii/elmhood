import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    // Askvägen
    w1448247876: { wall: '#d9a440', roof: '#4a3a32', trim: '#f2f2ee', type: 'low', walls: 'wood', roofShape: 'gabled', chimney: true, porch: 'gabled' },   // seen: ochre yellow boards, white trim, brown tile roof, two chimneys, a white gabled porch (OSM had a hip)
    w1448247852: { wall: '#8e2f26', roof: '#4a4b4d', trim: '#f2f2ee', type: 'low', walls: 'wood', roofShape: 'gabled' },   // seen: falu red boards, white trim, a grey roof with solar panels
    w1448247858: { wall: '#5f7fa6', roof: '#4a3a32', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled' },   // seen: blue boards, white trim, brown tile roof, its gable to the street behind a carport
    w1448247888: { wall: '#c8c8c4', roof: '#4a3a32', plain: true },   // seen: a long carport and store, grey boards under a brown tile roof
    w1448247854: { wall: '#b8bcc0', roof: '#a8442e' },   // seen far off: grey, a red tile roof
    w1448247868: { wall: '#b8bcc0', roof: '#6a3a2e' },   // seen far off: grey boards, a brown roof, a carport
    w1448247893: { wall: '#5f7fa6', roof: '#4a3a32' },   // guessed: the blue house by it
    w1448247877: { wall: '#c8c8c4', roof: '#4a3a32', plain: true },   // guessed: the carports' colours
    w1448247839: { wall: '#b8bcc0', roof: '#6a3a2e', plain: true },   // guessed: the grey houses' colours
    w1448247833: { wall: '#b8bcc0', roof: '#6a3a2e', plain: true },   // guessed: the grey houses' colours
    w1448247811: { wall: '#d9a440', roof: '#4a3a32' },   // guessed: behind the yellow house, its colours
};
