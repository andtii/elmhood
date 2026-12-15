import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney and dormers only where they were seen.
export const looks: HouseLooks = {
    w1448250993: { wall: '#8e2b20', roof: '#3a3433', type: 'attic', walls: 'wood' },   // seen: storey and a half; falu red boards, white trim, glazed porch, dark roof
    w1448250994: { wall: '#ddd5c2', roof: '#4a4b4e', type: 'attic', walls: 'render' },   // seen: storey and a half; cream render, glazed bay, dark roof
    w1448251001: { wall: '#ecebe6', roof: '#2f3034', type: 'attic', walls: 'wood', dormers: 1 },   // seen: storey and a half; white boards, black roof, grey dormer, porch
    w1448251010: { wall: '#d4d6d3', roof: '#a8493a', type: 'two', walls: 'wood' },   // seen: villa, two storeys; light grey boards, red sheet-metal roof with cross gables, white balcony
    w1448251012: { wall: '#ecebe6', roof: '#2f3034', plain: true },   // guessed: outbuilding; down the drive behind Linnévägen 2: like it
    w1448251013: { wall: '#eeede8', roof: '#3a3b3e', type: 'attic', walls: 'wood' },   // seen: storey and a half; white boards, dark tile roof with solar panels, behind a tall hedge
    w1448251014: { wall: '#eeede8', roof: '#3a3b3e' },   // guessed: house; behind Linnévägen 4: like it
    w1448251023: { wall: '#d9dad6', roof: '#8c4733', plain: true },   // seen: old outbuilding; grey-white boards, red tile roof, on the bank above the road
    w375764544: { wall: '#c8c3b4', roof: '#3b3a3a', type: 'attic', walls: 'wood' },   // seen: storey and a half; light grey-beige boards, white trim, dark tile roof
    w375764546: { wall: '#e8e8e4', roof: '#3f4042', plain: true },   // guessed: shed; no Street View on this end of Åviksgatan: like its neighbour
    w375764549: { wall: '#dedad0', roof: '#6b6b6b', plain: true },   // seen: garage; pale render, beside the villa
    w375764551: { wall: '#8e2b20', roof: '#2f2f31', plain: true },   // seen: outbuilding; falu red boards, black roof
    w375764556: { wall: '#eeede8', roof: '#a9533a', type: 'attic', walls: 'render' },   // seen: storey and a half; white render, red tile roof
    w375764557: { wall: '#8e2b20', roof: '#2f2f31', type: 'two', walls: 'wood' },   // seen: two storeys; falu red boards, white trim, black roof
    w375764558: { wall: '#e8e8e4', roof: '#3f4042', type: 'two', walls: 'render' },   // far: two storeys; white render, dark low roof; seen from Ågatan (Street View, far off)
    w375764560: { wall: '#8e2b20', roof: '#2f2f31', plain: true },   // guessed: shed; behind the houses: like the red shed beside it
    w375764563: { wall: '#e8e8e4', roof: '#3f4042' },   // guessed: house; no Street View on this end of Åviksgatan: like its neighbour
    w375764564: { wall: '#d9b24f', roof: '#4a4b4d', plain: true },   // far: outbuilding; small yellow building at the end of the drive (Street View, far off)
    w375764565: { wall: '#8e2b20', roof: '#2f2f31', plain: true },   // far: shed; falu red, behind the house (Street View, far off)
    w375764566: { wall: '#d9b24f', roof: '#4a4b4d', type: 'two', walls: 'wood' },   // seen: two storeys; yellow boards, white balcony over the porch, low dark roof
    w375764568: { wall: '#e3dccb', roof: '#5b3a2e', type: 'low', walls: 'render' },   // seen: one-storey villa; pale render, brown tile roof, deep porch with columns
    w375764570: { wall: '#7d2a1f', roof: '#5b5d5f', plain: true },   // seen: barn; falu red boards, grey corrugated roof, big wooden doors
    w375764571: { wall: '#9a4a35', roof: '#3b3b3d', type: 'attic', walls: 'brick' },   // seen: storey and a half; red brick, dark tile roof, porch with a balcony
};
