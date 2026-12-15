import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    w1457567592: { wall: '#9a4a38', roof: '#2e2f31' },   // guessed: behind the red brick house: its red brick and black
    w1457567593: { wall: '#9a4a38', roof: '#2e2f31', type: 'attic', walls: 'brick' },   // seen: red brick, storey and a half, black tile roof
    w1457567595: { wall: '#d9dcdb', roof: '#4a4644', type: 'attic', walls: 'wood', porch: 'flat' },   // seen: light grey boards, storey and a half with a balcony over the porch, dark tile roof
    w1457567606: { wall: '#d8d2c4', roof: '#3a3b3d', type: 'two', walls: 'brick', roofShape: 'hipped' },   // seen: light beige brick, two storeys with a balcony, dark low hipped roof
    w368690233: { wall: '#dcc27a', roof: '#5d6064', type: 'low' },   // far: yellow, grey roof, behind trees
    w368690235: { wall: '#eeede8', roof: '#8a4a36', type: 'two', walls: 'render' },   // seen: white render, two storeys, red-brown tile roof
    w368690246: { wall: '#eeede8', roof: '#3a3533', type: 'low', walls: 'render' },   // seen: white render, dark brown tile roof
    w368690249: { wall: '#d6bd80', roof: '#6b4a3a', type: 'attic', walls: 'brick' },   // seen: yellow brick, storey and a half, brown tile roof
    w368690258: { wall: '#b8684a', roof: '#9a4f3a' },   // seen: orange-red brick flats, two storeys, red tile roof
    w368690264: { wall: '#eeede8', roof: '#5d6064', plain: true },   // far: white outbuilding, grey roof
};
