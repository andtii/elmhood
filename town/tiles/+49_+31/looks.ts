import type { HouseLooks } from '@elmhood/town-kit';

// One line a house. All guessed for now: the colours and walls its id gave it, written down to be
// corrected from Street View (refs.md says which lines are seen). No type: that would change a
// height the data doesn't give.
export const looks: HouseLooks = {
    'lm124350_-78000': { wall: '#84291c', roof: '#774838', walls: 'wood' },   // guessed: detached, 99 m²; not yet seen
    'lm124634_-79190': { wall: '#a9b8a2', roof: '#3c3d3f', walls: 'wood' },   // guessed: detached, 230 m²; not yet seen
    'lm124713_-79639': { wall: '#7a241a', roof: '#8c5a46', walls: 'wood' },   // guessed: detached, 114 m²; not yet seen
    'lm124823_-79933': { wall: '#ece7da', roof: '#8c5a46', walls: 'render' },   // guessed: detached, 145 m²; not yet seen
    'w376902026': { wall: '#efe2b8', roof: '#3c3d3f', walls: 'wood' },   // guessed: a building, 146 m²; not yet seen
    'w376902027': { wall: '#f1eee4', roof: '#3c3d3f', walls: 'wood' },   // guessed: a building, 87 m²; not yet seen
    'w376902029': { wall: '#7a241a', roof: '#3c3d3f', walls: 'wood' },   // guessed: a building, 146 m²; not yet seen
    'w376902031': { wall: '#84291c', roof: '#8c5a46', walls: 'wood' },   // guessed: a building, 146 m²; not yet seen
    'w376902033': { wall: '#e3d3a6', roof: '#5a5c5e', walls: 'render' },   // guessed: a building, 146 m²; not yet seen
};
