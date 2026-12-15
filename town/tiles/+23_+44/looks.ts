import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    // Gamlegårdsvägen, by the lake
    w402644503: { wall: '#efefeb', roof: '#b0503a', type: 'low', walls: 'render', roofShape: 'hipped', chimney: true },   // seen: white render, red hipped tile roof with solar panels, chimney
    w402644498: { wall: '#efefeb', roof: '#b0503a', plain: true },   // seen: a white carport under a red hipped roof
    w402644497: { wall: '#efefeb', roof: '#3a3b3d', type: 'low', roofShape: 'gabled' },   // seen: white, a dark grey roof with solar panels
    w402644478: { wall: '#ecebe6', roof: '#6a6c6e', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', dormers: 1 },   // seen: white boards, grey roof, a gabled dormer to the street
    w402644501: { wall: '#4a3a30', roof: '#a8442e', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, dormers: 1 },   // seen: dark brown boards, white windows, red tile roof, a big gable to the street, chimney
    w402644480: { wall: '#4a3a30', roof: '#3a3b3d', plain: true },   // seen: a dark brown shed with a dark roof
    w402644504: { wall: '#6e6f6c', roof: '#3a3b3d', trim: '#3a3b3d', type: 'two', walls: 'brick' },   // seen: grey brick over a garage dug into the slope, dark fascia
    w402644479: { wall: '#8f8f88', roof: '#4a4a48', type: 'low', walls: 'wood', roofShape: 'gabled' },   // seen: grey boards on a stone base, a low dark roof, a raised deck
    w402644484: { wall: '#e0e0da', roof: '#b0503a', type: 'attic', walls: 'wood', roofShape: 'gabled' },   // seen: light grey boards, a steep red tile roof
    w402644485: { wall: '#4a3a30', roof: '#3a3b3d', plain: true },   // guessed: a small shed, the brown outbuildings' colours
    w402644481: { wall: '#ecebe6', roof: '#3a3b3d' },   // guessed: behind trees; a dark roof glimpsed
    w402644500: { wall: '#efefeb', roof: '#3a3b3d' },   // guessed: behind a hedge; the white houses by it
};
