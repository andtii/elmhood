import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney and dormers only where they were seen.
export const looks: HouseLooks = {
    w1450111533: { wall: '#e4cd7a', roof: '#3f4247', type: 'attic', walls: 'wood' },   // seen: storey and a half; yellow boards, white trim and balcony, dark roof
    w1450111537: { wall: '#e8e6df', roof: '#2e2e30', plain: true },   // seen: garages; white boards, red doors, black roof
    w1450111540: { wall: '#efeee9', roof: '#a9533a' },   // guessed: house; hidden by a hedge, a red roof just shows over it
    w1450111547: { wall: '#efeee9', roof: '#7c4335', type: 'attic', dormers: 1 },   // seen: storey and a half; white, brown-red roof with a dormer
    w1450111553: { wall: '#e2c86f', roof: '#5a5b5d' },   // guessed: house; no Street View on Föreningsgatan: like its neighbours
    w1450111555: { wall: '#ece3c4', roof: '#4a4846', type: 'attic', walls: 'wood' },   // seen: storey and a half; cream boards, dark roof, glazed porch
    w1450111560: { wall: '#e9dfb5', roof: '#5a5b5d', type: 'attic' },   // seen: storey and a half; pale yellow, grey roof
    w1450111572: { wall: '#ecebe2', roof: '#b75a3a', type: 'two', walls: 'render' },   // seen: two storeys; white render, orange-red tile roof
    w1450111575: { wall: '#ecebe6', roof: '#45464a', type: 'attic' },   // far: storey and a half; white, dark roof; seen far off from Skyttegatan (Street View, far off)
    w1450111577: { wall: '#d8c79b', roof: '#47484b', walls: 'brick' },   // seen: workshop, Diö Elinstallationer AB; pale yellow brick gable towards the road; roof colour guessed
    w1450111582: { wall: '#f0efea', roof: '#c0603a', type: 'attic' },   // seen: storey and a half; white, orange tile roof, white picket fence
    w1450111587: { wall: '#eeeeea', roof: '#2f3034', type: 'attic', dormers: 1 },   // seen: storey and a half; white, black roof with a dormer, red door
    w1450111588: { wall: '#e9dfb5', roof: '#5a5b5d', plain: true },   // guessed: shed; beside its house: like it
    w1450111592: { wall: '#efeee9', roof: '#3e3f42' },   // guessed: house; hidden by a tall hedge: like its neighbours
    w1450111594: { wall: '#e2c86f', roof: '#7a3b2c', type: 'attic', walls: 'wood' },   // seen: storey and a half; yellow boards, white trim, brown-red roof
    w1450111595: { wall: '#e9e9e6', roof: '#4f5357', type: 'two', walls: 'render' },   // seen: hall, two storeys; white render, grey standing-seam roof
    w1450111600: { wall: '#ecebe4', roof: '#9a4a33', type: 'attic', walls: 'brick', chimney: true },   // seen: storey and a half; white render, red tile roof, two brick chimneys
    w1450111602: { wall: '#ecebe6', roof: '#45464a' },   // far: house; white, dark roof; seen far off from Skyttegatan (Street View, far off)
    w1450111604: { wall: '#e2c86f', roof: '#5a5b5d' },   // far: house; yellow; seen far off from Skyttegatan (Street View, far off)
    w1450111606: { wall: '#e9e8e2', roof: '#2f3033', plain: true },   // seen: long outbuilding by the road; white boards, black roof
    w1450111608: { wall: '#f0efea', roof: '#9c4b35' },   // seen: chapel-like hall; white, steep gable with an arched window, red tile roof
    w1450111610: { wall: '#ece6cc', roof: '#3a3b3e', plain: true },   // seen: shed; cream boards, green door
    w1450111611: { wall: '#efefeb', roof: '#3e3f42', type: 'attic', dormers: 1 },   // seen: storey and a half; white, dark roof with a dormer
    w1450111614: { wall: '#ece7da', roof: '#3d3e41', type: 'attic', dormers: 1 },   // seen: storey and a half; white, dark roof with a dormer, behind a tree
    w1450111617: { wall: '#efeee9', roof: '#3e3f42', type: 'attic' },   // seen: storey and a half; white with a dark roof, behind a hedge
    w1450111619: { wall: '#8e2b20', roof: '#2f2f31', plain: true },   // far: outbuilding; falu red, at the end of the drive (Street View, far off)
    w1450111623: { wall: '#e6dbb0', roof: '#4a4b4d', plain: true },   // seen: outbuilding; cream, grey plinth
    w368690240: { wall: '#e9e8e2', roof: '#45464a' },   // guessed: house; behind 306: like it
    w368690245: { wall: '#e9e8e2', roof: '#45464a', type: 'two', walls: 'render' },   // seen: two storeys; white render, dark roof, two bay windows, red door
    w368690267: { wall: '#e4e3dd', roof: '#4a4b4d', type: 'two', walls: 'render' },   // seen: two storeys; white render, dark low roof
    w368690268: { wall: '#d9c27e', roof: '#3f3f41', type: 'two', walls: 'render', roofShape: 'hipped' },   // seen: flats, two storeys; yellow render, dark hipped roof
    w368690269: { wall: '#ece9e0', roof: '#b8503a', type: 'attic', dormers: 1 },   // seen: shop, storey and a half; white, red tile gambrel roof with dormers, shop front
    w375764547: { wall: '#eeede8', roof: '#3a3b3e', type: 'attic' },   // seen: storey and a half; white, dark roof, balcony over the porch
    w377047841: { wall: '#e8dca6', roof: '#5c5d60', type: 'two', walls: 'render' },   // seen: flats, two storeys; pale yellow render, white balconies
};
