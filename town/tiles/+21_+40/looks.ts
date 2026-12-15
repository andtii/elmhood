import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    w375807426: { wall: '#ecece6', roof: '#3c3d3f', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, dormers: 1, porch: 'flat' },   // seen: white boards, a wall gable over the door, black tile roof, chimney, porch with a railing
    w375807416: { wall: '#9a3b2e', roof: '#3a3b3d', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, dormers: 1, porch: 'flat' },   // seen: falu red boards, white trim, a wall gable, chimney, long glazed veranda
    w375807485: { wall: '#d9cc95', roof: '#4a3c36', type: 'low', walls: 'brick', roofShape: 'gabled', chimney: true },   // seen: pale yellow brick, its gable to the street (OSM had a hip), brown tile roof, chimney
    w375807417: { wall: '#ecebe5', roof: '#8a4a36', type: 'attic', roofShape: 'gabled', chimney: true },   // seen: white, red-brown tile roof, chimney
    w1457567604: { wall: '#ecebe5', roof: '#3a3b3d', plain: true },   // seen: small white shed, dark roof
    w375807443: { wall: '#ecece8', roof: '#9a9c9a', plain: true },   // seen: white garage, grey corrugated roof
    w375807412: { wall: '#d6b872', roof: '#3a3b3d', type: 'attic', walls: 'brick', roofShape: 'gabled' },   // seen: yellow brick below, dark boards in the gable, dark roof, its gable to the street
    w375807465: { wall: '#e9e8e2', roof: '#3a3b3d' },   // far off: white, dark roof, behind trees
    w375807430: { wall: '#ecebe6', roof: '#3a3b3d', type: 'attic', walls: 'render', roofShape: 'gabled', chimney: true, porch: 'steps' },   // seen: white render, storey and a half, dark tile roof, chimney, steps to the door
    w375807473: { wall: '#ecece8', roof: '#3a3b3d', type: 'attic', walls: 'wood', roofShape: 'gabled' },   // seen: white boards, its gable to the street, dark roof
    w375807475: { wall: '#e8e9e6', roof: '#4e4642', type: 'low', walls: 'wood', roofShape: 'gabled', chimney: true, dormers: 0, porch: 'steps' },   // seen: white boards, low house on a high base, dark brown tile roof, chimney, steps with a railing
    w375807469: { wall: '#e6e6e2', roof: '#3a3b3d', type: 'attic', walls: 'render', roofShape: 'gabled', dormers: 1, porch: 'steps' },   // seen: white render, dark roof with a dormer, steps with a railing
    w375807447: { wall: '#e6e6e2', roof: '#3a3b3d' },   // guessed: behind trees by the white houses: their white and dark roof
    w375807453: { wall: '#e8e9e6', roof: '#4e4642', plain: true },   // guessed: garage by the low white house: its colours
    w375807402: { wall: '#4a3a32', roof: '#3a3b3d', plain: true },   // far off: dark boarded outbuilding, dark roof
    w1457567596: { wall: '#ecebe5', roof: '#3a3b3d', plain: true },   // guessed: shed by the white shed: its colours
    w375807404: { wall: '#9a3b2e', roof: '#3a3b3d', plain: true },   // guessed: shed by the falu red house: its colours
    w375807432: { wall: '#9a3b2e', roof: '#3a3b3d', plain: true },   // guessed: shed by the falu red house: its colours
    w375807422: { wall: '#ecebe6', roof: '#3a3b3d', plain: true },   // guessed: garage by the white rendered house: its colours
    w375807477: { wall: '#e9e8e2', roof: '#3a3b3d', plain: true },   // guessed: outbuilding by the white house behind trees: its colours
};
