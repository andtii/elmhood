import type { HouseLooks } from '@elmhood/town-kit';

// One line a house. All guessed for now: the colours and walls its id gave it, written down to be
// corrected from Street View (refs.md says which lines are seen). No type: that would change a
// height the data doesn't give.
export const looks: HouseLooks = {
    'lm127493_-80186': { wall: '#dcbf77', roof: '#3c3d3f', walls: 'wood' },   // guessed: semidetached_house, 89 m²; not yet seen
    'lm127563_-81673': { wall: '#8d4a35', roof: '#5a5c5e', walls: 'brick' },   // guessed: detached, 122 m²; not yet seen
    'lm127733_-81078': { wall: '#7a241a', roof: '#3c3d3f', walls: 'wood' },   // guessed: detached, 107 m²; not yet seen
    'lm127887_-81492': { wall: '#f1eee4', roof: '#774838', walls: 'wood' },   // guessed: semidetached_house, 75 m²; not yet seen
    'lm128007_-81421': { wall: '#e6d296', roof: '#5c4436', walls: 'wood' },   // guessed: semidetached_house, 75 m²; not yet seen
    'lm128030_-80926': { wall: '#cdbb9a', roof: '#3c3d3f', walls: 'wood' },   // guessed: detached, 85 m²; not yet seen
    'lm128131_-81352': { wall: '#8d4a35', roof: '#3c3d3f', walls: 'brick' },   // guessed: semidetached_house, 74 m²; not yet seen
    'lm128171_-80522': { wall: '#b58a5a', roof: '#8c5a46', walls: 'brick' },   // guessed: detached, 142 m²; not yet seen
    'lm128246_-81273': { wall: '#7a241a', roof: '#3c3d3f', walls: 'wood' },   // guessed: semidetached_house, 75 m²; not yet seen
    'lm128358_-81177': { wall: '#f1eee4', roof: '#3c3d3f', walls: 'wood' },   // guessed: semidetached_house, 75 m²; not yet seen
    'lm128465_-81076': { wall: '#7a241a', roof: '#5c4436', walls: 'wood' },   // guessed: semidetached_house, 89 m²; not yet seen
    'w376894926': { wall: '#e9e6dc', roof: '#8c5a46', walls: 'wood' },   // guessed: a building, 58 m²; not yet seen
};
