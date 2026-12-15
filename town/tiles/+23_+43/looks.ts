import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    // Gästgivarevägen: low terraced houses under red tile roofs
    w1448247825: { wall: '#e6d28a', roof: '#b0503a', trim: '#f2f2ee', type: 'low', walls: 'wood', roofShape: 'gabled', chimney: false, porch: 'hung' },   // seen: yellow boards, white trim, red tile roof, a small roof hung over each door (OSM had it flat)
    w1448247838: { wall: '#e4e4e0', roof: '#b0503a', type: 'low', walls: 'wood', roofShape: 'gabled' },   // seen behind it: light grey boards, red tile roof (OSM had it flat)
    w1448247822: { wall: '#d4d6d4', roof: '#b0503a', type: 'low', walls: 'wood', roofShape: 'gabled' },   // seen from Gamlegårdsvägen: light grey boards, red tile roof, white garage doors
    w1448247832: { wall: '#e4e4e0', roof: '#b0503a', type: 'low', walls: 'wood' },   // guessed: the light grey terraces by it
    w1448247901: { wall: '#eeeeea', roof: '#b0503a', plain: true },   // seen: a white row of garages under a red roof
    w1448247802: { wall: '#e2c46a', roof: '#a8442e' },   // seen far off: yellow boards, red roof
    w1448247829: { wall: '#eeeeea', roof: '#3a3b3d' },   // guessed: behind hedges, a white wall glimpsed
    w1448247842: { wall: '#e2cf8e', roof: '#b0503a', type: 'low', walls: 'wood', roofShape: 'gabled', chimney: false },   // seen: yellow boards, red tile roof, low
    // Hasselvägen
    w1448247821: { wall: '#cfd3d4', roof: '#b0503a', trim: '#f2f2ee', type: 'low', walls: 'wood', roofShape: 'gabled', chimney: false },   // seen: light grey boards, red tile roof, garage doors in the gable
    w1448247870: { wall: '#cfd3d4', roof: '#b0503a', trim: '#f2f2ee', type: 'low', walls: 'wood', roofShape: 'gabled', chimney: false },   // seen: light grey boards, red tile roof, white doors in the gable
    w1448247853: { wall: '#cfd3d4', roof: '#b0503a', type: 'low', walls: 'wood' },   // guessed: the light grey terraces by it
    w1448247836: { wall: '#e2cf8e', roof: '#b0503a', type: 'low', walls: 'wood', roofShape: 'gabled' },   // seen: yellow boards, red tile roof (OSM had it flat)
    w1448247885: { wall: '#cfd0cc', roof: '#3a3b3d', type: 'attic', walls: 'wood', roofShape: 'gabled' },   // seen: grey-white boards, a dark roof, a gable to the drive
    w1448247796: { wall: '#e2cf8e', roof: '#b0503a' },   // guessed: the yellow house by it
    w1448247795: { wall: '#cfd3d4', roof: '#b0503a', plain: true },   // guessed: the light grey terraces' colours
    w402644491: { wall: '#e2cf8e', roof: '#4a4a48' },   // seen far off: yellow boards, a dark roof
};
