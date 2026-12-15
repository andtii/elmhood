import type { HouseLooks } from '@elmhood/town-kit';

// One line a house, as Google Street View shows it (refs.md has the table: seen, far off or guessed).
// Roof shape, chimney, dormers and porch only where they were seen.
export const looks: HouseLooks = {
    // Kantarellvägen
    w375807474: { wall: '#4b3b33', roof: '#3e3433', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', dormers: 0, porch: 'steps' },   // seen: dark brown boards, white brick gable, roof windows, dark brown tile roof, steps with a railing
    w375807464: { wall: '#4b3b33', roof: '#3e3433', plain: true },   // guessed: its house's dark brown and roof
    w375807470: { wall: '#4f5a5a', roof: '#3a3b3d', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true },   // seen: dark grey-green boards, white brick below, dark tile roof, chimney
    w375807449: { wall: '#4f5a5a', roof: '#3a3b3d', plain: true },   // seen: garage in dark grey-green boards
    w375807483: { wall: '#3f4b5c', roof: '#3a3b3d', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', porch: 'steps' },   // seen: dark blue-grey boards, white trim, gabled wings (OSM had a hip), garage under the same roof
    w375807461: { wall: '#8f5444', roof: '#3a3b3d', type: 'attic', walls: 'brick', roofShape: 'gabled', chimney: true, dormers: 0, porch: 'steps' },   // seen: red-brown brick, black boards above, roof windows, chimney, steps with a railing
    w375807448: { wall: '#2f3133', roof: '#3a3b3d', plain: true },   // seen: black garage
    w375807451: { wall: '#c9ccc8', roof: '#3a3b3d', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, porch: 'gabled' },   // seen: light grey boards, a balcony in the gable, chimney, gabled porch with a white railing
    w375807472: { wall: '#c9ccc8', roof: '#3a3b3d', plain: true },   // guessed: its house's light grey
    w375807479: { wall: '#2f3236', roof: '#3a3b3d', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, dormers: 0 },   // seen: black boards, white brick below, roof windows, chimney
    w375807455: { wall: '#2f3236', roof: '#3a3b3d', plain: true },   // guessed: its house's black
    w375807478: { wall: '#eeeeea', roof: '#3a3b3d', type: 'low', roofShape: 'gabled' },   // seen: white, dark roof
    w375807436: { wall: '#2f3133', roof: '#3a3b3d', plain: true },   // seen: black carport
    w375807466: { wall: '#2f3236', roof: '#2e2f31', type: 'attic', walls: 'wood', roofShape: 'gabled', porch: 'steps' },   // seen: black boards on a white brick base, black tile roof, steps
    w375807458: { wall: '#2f3236', roof: '#2e2f31', plain: true },   // guessed: its house's black
    w375807481: { wall: '#9a5a46', roof: '#5a4a40', type: 'attic', walls: 'brick', roofShape: 'gabled', dormers: 0, porch: 'steps' },   // seen: red-brown brick, roof windows, brown tile roof, white garage door in the wing
    w375807467: { wall: '#9a5a46', roof: '#5a4a40', plain: true },   // guessed: its house's brick
    w375807450: { wall: '#eeeeea', roof: '#3a3b3d', plain: true },   // guessed: white, as the houses by it
    // Champinjonvägen
    w375807407: { wall: '#e0ddd6', roof: '#3e3a38', type: 'low', walls: 'brick', roofShape: 'gabled', chimney: true, porch: 'gabled' },   // seen: light brick, dark boards in the gable, dark tile roof, chimney, a small gabled roof at the door
    w375807427: { wall: '#4a3a32', roof: '#3a3b3d', plain: true },   // seen: dark brown carport
    w375807445: { wall: '#2f3133', roof: '#3a3b3d', plain: true },   // seen: black shed
    w375807409: { wall: '#d4bd7a', roof: '#3a3b3d', type: 'attic', walls: 'brick', roofShape: 'gabled', chimney: true, porch: 'steps' },   // seen: yellow brick, grey boards in the gable, black roof, steel chimney
    w375807411: { wall: '#ecece8', roof: '#6a6c6e', plain: true },   // seen: white shed, grey roof
    w375807429: { wall: '#ecece8', roof: '#6a6c6e', plain: true },   // guessed: as the white shed by it
    w375807484: { wall: '#d6bd78', roof: '#2f3133', type: 'attic', walls: 'brick', roofShape: 'gabled', dormers: 0, porch: 'steps' },   // seen: yellow brick, a black board band, black tile roof, a roof window, black garage under the same roof (OSM had a hip)
    w375807476: { wall: '#eeeeea', roof: '#4a3e3a', type: 'attic', walls: 'render', roofShape: 'gabled', porch: 'flat' },   // seen: white, dark brown tile roof, white garage in the wing, a flat roof on posts at the door
    w375807460: { wall: '#e2e2de', roof: '#2e2f31', type: 'low', roofShape: 'gabled', chimney: true, porch: 'steps' },   // seen: light grey, low black tile roof, two chimneys
    w375807433: { wall: '#8a8c8a', roof: '#3a3b3d', plain: true },   // seen: grey boarded garage
    w375807440: { wall: '#e6e3da', roof: '#4a4c4e', type: 'low', roofShape: 'gabled', chimney: true },   // seen: off-white, pale yellow boards in the gable, dark grey roof, chimney
    // Riskullavägen
    w375807468: { wall: '#dcdad4', roof: '#4a3e38', type: 'low', walls: 'brick', roofShape: 'gabled', porch: 'steps' },   // seen: light grey brick, dark brown tile roof, steps with a railing
    w375807452: { wall: '#dcdad4', roof: '#4a3e38', plain: true },   // guessed: its house's brick
    w375807480: { wall: '#a43c30', roof: '#5a4840', trim: '#f2f2ee', type: 'attic', walls: 'wood', roofShape: 'gabled', chimney: true, dormers: 0, porch: 'steps' },   // seen: falu red boards, white trim, a roof window, brown tile roof, brick chimney, steps with a railing
    w375807456: { wall: '#a43c30', roof: '#5a4840', plain: true },   // seen: falu red garage
    w375807482: { wall: '#d8c070', roof: '#4a4c4e', type: 'low', roofShape: 'gabled' },   // seen: yellow, dark grey roof
    w375807459: { wall: '#d8c070', roof: '#4a4c4e', type: 'low', roofShape: 'gabled' },   // seen: yellow, dark grey roof
    w375807471: { wall: '#d8c070', roof: '#4a4c4e', plain: true },   // guessed: as the yellow houses by it
    w375807431: { wall: '#d8c070', roof: '#4a4c4e' },   // guessed: blurred in Street View; the yellow houses' colours
};
