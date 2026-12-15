import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    // Växjövägen
    w1448247813: { wall: '#e8d48a', roof: '#a8442e', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', dormers: 1, porch: 'flat' },   // seen: yellow boards, white trim, red tile roof broken at the eaves, a dormer to the street, a balcony on posts over the door
    w1448247882: { wall: '#e8d48a', roof: '#a8442e', plain: true },   // guessed: behind its yellow house
    w1448247844: { wall: '#eeeeea', roof: '#a8442e', type: 'two', walls: 'render', roofShape: 'hipped', chimney: true, porch: 'flat' },   // seen: white render, two storeys, red hipped tile roof, chimney, a flat-roofed entrance (OSM had it gabled)
    w1448247835: { wall: '#eeeeea', roof: '#a8442e', plain: true },   // guessed: behind the white house, its roof
    w1448247900: { wall: '#ecebe6', roof: '#3a3b3d', type: 'attic', walls: 'wood', roofShape: 'gabled' },   // seen through trees: white boards, a dark roof broken at the eaves
    w1448247863: { wall: '#ecebe6', roof: '#3a3b3d', plain: true },   // guessed: behind it, its colours
    w1448247851: { wall: '#5d6268', roof: '#3a3b3d', walls: 'wood' },   // seen far off: dark grey boards, a balcony
    w1448247880: { wall: '#4a3a32', roof: '#4a3a32', plain: true },   // seen: dark brown carport by the road
    w1448247903: { wall: '#ecebe6', roof: '#a8442e', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, dormers: 1, porch: 'gabled' },   // seen: white boards, red tile roof, two chimneys, a gable to the street, a green gabled porch
    w1448247847: { wall: '#ecebe6', roof: '#a8442e', plain: true },   // guessed: behind the white house, its colours
    w1448247831: { wall: '#ecebe6', roof: '#3a3b3d' },   // guessed: behind a hedge; the white houses by it
    w1448247898: { wall: '#ecebe6', roof: '#3a3b3d', plain: true },   // guessed: behind a tall hedge
    w1448247874: { wall: '#9a3a2e', roof: '#3a3b3d', plain: true },   // guessed: a red shed, as most here
    // Gränsvägen
    w1448065179: { wall: '#9a3a2e', roof: '#7a3a2e', plain: true },   // seen far off: a small falu red building with a red roof
    // Norra Bergönsvägen
    w1448247806: { wall: '#e4dcc4', roof: '#5e5a52', type: 'low', walls: 'wood', roofShape: 'gabled', chimney: true, porch: 'steps' },   // seen: beige boards and yellow brick, grey-brown roof, chimney, steps with a railing (OSM had a hip)
    w1448247834: { wall: '#8a9298', roof: '#3a3b3d', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', dormers: 1, porch: 'flat' },   // seen: grey-blue boards, white trim, dark roof, a gabled dormer, a veranda under a flat roof
    w1448247830: { wall: '#eeeeea', roof: '#2e2f31', type: 'two', roofShape: 'gabled' },   // seen further on: white, two storeys, black roof
    w1448247867: { wall: '#8a9298', roof: '#3a3b3d', plain: true },   // guessed: its grey-blue house's colours
    w1448247862: { wall: '#e4dcc4', roof: '#5e5a52' },   // guessed: behind a tall hedge; the beige house by it
    w1448247899: { wall: '#e4dcc4', roof: '#5e5a52' },   // guessed: behind a tall hedge; the beige house by it
};
