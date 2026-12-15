import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    w1448250997: { wall: '#d9bd7a', roof: '#2e2f31', type: 'low', walls: 'brick' },   // seen: yellow brick, black tile roof
    w1448250999: { wall: '#e9e8e2', roof: '#2e2f31', type: 'low', walls: 'brick', roofShape: 'hipped', chimney: true },   // seen: white brick, black tile hipped roof, chimney
    w1448251000: { wall: '#d2d4d1', roof: '#2e2f31' },   // guessed: behind the orchard on Växjövägen: the neighbour's grey and black
    w1448251005: { wall: '#eeede8', roof: '#5d6064', type: 'two', walls: 'wood' },   // seen: white boards, two storeys, grey tile roof, glazed veranda
    w1448251007: { wall: '#8e2f26', roof: '#5d6064', type: 'low', walls: 'wood' },   // far: falu red boards, grey roof, long and low
    w1448251015: { wall: '#8e2f26', roof: '#2e2f31', type: 'low', walls: 'wood' },   // seen: falu red boards, white trim, black tile roof, garage
    w1448251018: { wall: '#9a4a38', roof: '#a4553e', type: 'low', walls: 'brick', roofShape: 'hipped' },   // seen: red brick, red tile hipped roof
    w1448251020: { wall: '#d6bd80', roof: '#8a4a36', type: 'low', walls: 'brick', roofShape: 'hipped' },   // seen: yellow brick, red-brown tile hipped roof
    w1448251024: { wall: '#9a4a38', roof: '#2e2f31', plain: true },   // far: red brick, black roof, behind
    w1448251026: { wall: '#9a4a38', roof: '#2e2f31', type: 'low', walls: 'brick' },   // seen: red brick, white trim, black tile roof
    w1448251027: { wall: '#d1b87c', roof: '#4a3a33', type: 'low', walls: 'brick' },   // far: yellow brick, dark brown hipped roof
    w1448251033: { wall: '#9a4a38', roof: '#2e2f31', plain: true },   // guessed: behind trees on Skyttegatan: the street's red brick and black
    w1448719589: { wall: '#eeede8', roof: '#6a6c6e', plain: true },   // seen: white garage, grey roof
    w1448719590: { wall: '#9a4a38', roof: '#8a4a36', type: 'low', walls: 'brick' },   // far: red brick, red tile roof
    w1448719592: { wall: '#e6e4de', roof: '#6f6e6b', type: 'low' },   // seen: white, grey concrete tile roof, glazed veranda
    w1448719594: { wall: '#9a4a38', roof: '#2e2f31', type: 'low', walls: 'brick' },   // seen: red brick, black roof with solar panels
    w1448719595: { wall: '#e2e3e0', roof: '#2e2f31', type: 'low', walls: 'wood', roofShape: 'gabled' },   // seen: light grey boards, dark grey gable, white garage, black tile roof
    w1448719596: { wall: '#d6bd80', roof: '#5d6064', type: 'low', walls: 'brick', roofShape: 'gabled' },   // seen: yellow brick, white gable boards, grey roof
    w1450111536: { wall: '#eeede8', roof: '#5d6064', plain: true },   // seen: white boards, gambrel roof, garage doors
    w1450111538: { wall: '#9a4a38', roof: '#3a3b3d', type: 'low', walls: 'brick' },   // seen: red brick, dark grey tile roof, bay window
    w1450111539: { wall: '#d2d4d1', roof: '#2e2f31', type: 'attic', walls: 'wood' },   // seen: light grey vertical boards, white trim and porch, storey and a half, black roof
    w1450111541: { wall: '#9a4a38', roof: '#2e2f31', type: 'attic', walls: 'brick' },   // seen: red brick, storey and a half, white trim, black tile roof
    w1450111542: { wall: '#d8dadb', roof: '#5b524b', type: 'low', walls: 'render', roofShape: 'hipped' },   // seen: light grey render, white garage, grey-brown hipped roof
    w1450111546: { wall: '#eeede8', roof: '#2e2f31', type: 'low', walls: 'wood', roofShape: 'hipped' },   // seen: white boards, black tile hipped roof, wooden deck
    w1450111548: { wall: '#9a4a38', roof: '#2e2f31', type: 'low', walls: 'brick', roofShape: 'gabled' },   // seen: red brick, blue-grey gable boards, black roof
    w1450111551: { wall: '#eeede8', roof: '#2e2f31', type: 'attic', walls: 'wood', dormers: 1 },   // seen: white boards, storey and a half with a dormer, black roof
    w1450111552: { wall: '#d6c08e', roof: '#6b4a3a', type: 'low', walls: 'wood' },   // seen: ochre boards, brown tile roof
    w1450111554: { wall: '#eeede8', roof: '#2e2f31', type: 'low', walls: 'wood' },   // seen: white boards over a dark plinth, black tile roof
    w1450111558: { wall: '#8e2f26', roof: '#2e2f31', type: 'low', walls: 'wood' },   // far: falu red boards, black roof (garage)
    w1450111561: { wall: '#7d8c99', roof: '#5d6064', type: 'low', walls: 'wood' },   // seen: grey-blue boards, white trim, grey roof
    w1450111563: { wall: '#9a4a38', roof: '#2e2f31', type: 'low', walls: 'brick' },   // seen: red brick, white trim, black tile roof
    w1450111566: { wall: '#8e2f26', roof: '#2e2f31', plain: true },   // guessed: a small shed behind Store Backegatan: falu red, black roof
    w1450111569: { wall: '#8d9396', roof: '#2e2f31', type: 'low', walls: 'brick' },   // seen: grey boards, red brick end, white windows, black tile roof
    w1450111571: { wall: '#dcc27a', roof: '#9a4f3a', type: 'low', walls: 'wood' },   // seen: yellow render, red-brown tile roof, wooden deck
    w1450111585: { wall: '#c7c9c4', roof: '#4a3a33', type: 'attic', walls: 'wood' },   // seen: light grey boards, storey and a half, dark brown roof
    w1450111589: { wall: '#e8e3d2', roof: '#5d6064', type: 'attic', walls: 'render', dormers: 1 },   // seen: cream render, storey and a half with a dormer, grey tile roof
    w1450111593: { wall: '#d9c38c', roof: '#6b5a4a', type: 'low', walls: 'brick' },   // far: yellow brick, brown roof
    w1450111596: { wall: '#c9cbc8', roof: '#5d6064', type: 'low' },   // far: light grey, grey roof
    w1450111597: { wall: '#2f3b35', roof: '#2e2f31', type: 'low', walls: 'wood' },   // seen: dark green boards, white windows and porch, black tile roof
    w1450111599: { wall: '#efefec', roof: '#2a2b2d', type: 'low', walls: 'wood' },   // seen: white render, black roof with solar panels
    w1450111607: { wall: '#e2dcc6', roof: '#6a6c6e' },   // guessed: behind the gambrel building: neighbours' cream and grey
    w1450111612: { wall: '#e6e4de', roof: '#3a3b3d' },   // guessed: blurred in Street View: the street's white and dark
    w1450111616: { wall: '#eeede8', roof: '#2e2f31', type: 'low', walls: 'wood', roofShape: 'gabled' },   // seen: white, dark blue-grey gable boards, black tile roof
    w1450111621: { wall: '#ece6d2', roof: '#2e2f31', type: 'attic', walls: 'render', roofShape: 'gabled' },   // seen: cream render, storey and a half with a gable bay, black tile roof
    w1450111624: { wall: '#cfd3d4', roof: '#5d6064', type: 'low' },   // far: light grey, grey roof, behind a stone wall
    w1450111627: { wall: '#eeede8', roof: '#2e2f31', type: 'low', walls: 'wood' },   // seen: white boards, black tile roof
    w1450111628: { wall: '#eeede8', roof: '#2e2f31' },   // guessed: behind the dark green house: the neighbours' white and black
};
