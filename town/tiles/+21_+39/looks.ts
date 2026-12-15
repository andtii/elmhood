import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    w368690228: { wall: '#e8e9e4', roof: '#6f7d5c', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true },   // seen: white boards, green sheet-metal gambrel roof, chimney
    w368690241: { wall: '#d8b878', roof: '#3a3634', type: 'attic', walls: 'brick', roofShape: 'gabled', chimney: true, dormers: 1, porch: 'steps' },   // seen: yellow brick, storey and a half, one wide dormer, dark tile roof, balcony on the side, steps to the door
    w368690239: { wall: '#d6d9d8', roof: '#3a3d40', type: 'two', walls: 'render', roofShape: 'gabled', chimney: true, dormers: 0, porch: 'hung' },   // seen: light grey render, two storeys, dark roof with solar panels, flat roof hung over the door, deck
    w368690237: { wall: '#5d6268', roof: '#3a3b3d', plain: true },   // seen: grey boards, garage with a loft, gable to the street
    w368690254: { wall: '#e4b9b6', roof: '#3f3c3c', type: 'two', walls: 'wood', roofShape: 'gabled', porch: 'gabled' },   // seen: pink boards, two storeys, dark tile roof, veranda with a gabled roof on posts
    w375775796: { wall: '#eeede8', roof: '#3f3c3c' },   // guessed: hidden by trees behind the pink house: white, its dark roof
    w375764554: { wall: '#4f5b54', roof: '#b0503a', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, dormers: 2, porch: 'gabled' },   // seen: dark green-grey boards, storey and a half, red tile roof, two gabled dormers, gabled porch and a veranda
    w375764555: { wall: '#8a8478', roof: '#4a4a44', plain: true },   // seen: old grey boarded barn, dark roof
    w368690260: { wall: '#b8684a', roof: '#9a4f3a', roofShape: 'gabled' },   // far off: red tile roof behind trees, the flats by Åbogatan's colours
    w375775766: { wall: '#9a3b2e', roof: '#3a3b3d', plain: true },   // guessed: outbuilding behind the yellow brick house: red, dark roof
    w375775767: { wall: '#9a3b2e', roof: '#3a3b3d', plain: true },   // guessed: outbuilding behind the yellow brick house: red, dark roof
    w375775786: { wall: '#9a3b2e', roof: '#3a3b3d', plain: true },   // guessed: outbuilding behind the yellow brick house: red, dark roof
};
