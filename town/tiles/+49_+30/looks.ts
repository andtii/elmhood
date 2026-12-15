import type { HouseLooks } from '@elmhood/town-kit';

// One line a house. All guessed for now: the colours and walls its id gave it, written down to be
// corrected from Street View (refs.md says which lines are seen). No type: that would change a
// height the data doesn't give.
export const looks: HouseLooks = {
    'lm123331_-76474': { wall: '#f1eee4', roof: '#774838', walls: 'wood' },   // guessed: detached, 115 m²; not yet seen
    'lm123603_-76758': { wall: '#8d4a35', roof: '#774838', walls: 'brick' },   // guessed: detached, 210 m²; not yet seen
    'lm123851_-77076': { wall: '#d8d3c6', roof: '#8c5a46', walls: 'brick' },   // guessed: detached, 111 m²; not yet seen
    'lm124050_-77430': { wall: '#7a241a', roof: '#5a5c5e', walls: 'wood' },   // guessed: detached, 185 m²; not yet seen
    'w376909016': { wall: '#4e4a45', roof: '#5a5c5e', walls: 'wood' },   // guessed: a building, 77 m²; not yet seen
    'w376909019': { wall: '#e3d3a6', roof: '#3c3d3f', walls: 'render' },   // guessed: a building, 47 m²; not yet seen
};
