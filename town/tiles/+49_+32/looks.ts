import type { HouseLooks } from '@elmhood/town-kit';

// One line a house. All guessed for now: the colours and walls its id gave it, written down to be
// corrected from Street View (refs.md says which lines are seen). No type: that would change a
// height the data doesn't give.
export const looks: HouseLooks = {
    'lm124864_-80263': { wall: '#a9b8a2', roof: '#8c5a46', walls: 'wood' },   // guessed: detached, 243 m²; not yet seen
    'lm124962_-80589': { wall: '#f1eee4', roof: '#5a5c5e', walls: 'wood' },   // guessed: detached, 202 m²; not yet seen
    'w376909011': { wall: '#8d4a35', roof: '#3c3d3f', walls: 'brick' },   // guessed: a building, 177 m²; not yet seen
    'w376909017': { wall: '#b58a5a', roof: '#8c5a46', walls: 'brick' },   // guessed: a building, 186 m²; not yet seen
    'w376909022': { wall: '#efe2b8', roof: '#5a5c5e', walls: 'wood' },   // guessed: a building, 109 m²; not yet seen
    'w376909023': { wall: '#ece7da', roof: '#5c4436', walls: 'render' },   // guessed: a building, 298 m²; not yet seen
};
