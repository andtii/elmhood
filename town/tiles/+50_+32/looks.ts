import type { HouseLooks } from '@elmhood/town-kit';

// One line a house. All guessed for now: the colours and walls its id gave it, written down to be
// corrected from Street View (refs.md says which lines are seen). No type: that would change a
// height the data doesn't give.
export const looks: HouseLooks = {
    'lm126131_-81180': { wall: '#efede5', roof: '#3b3e40', walls: 'render', plain: true },   // seen (photo): the way down to a cellar by the church's sacristy, a white gable under dark sheet metal
    'lm126929_-81291': { wall: '#dcbf77', roof: '#8c5a46', walls: 'wood' },   // guessed: detached, 111 m²; not yet seen
    'lm126968_-82061': { wall: '#84291c', roof: '#3c3d3f', walls: 'wood' },   // guessed: detached, 144 m²; not yet seen
    'lm127077_-80055': { wall: '#84291c', roof: '#3c3d3f', walls: 'wood' },   // guessed: detached, 124 m²; not yet seen
    'lm127109_-80288': { wall: '#f1eee4', roof: '#8c5a46', walls: 'wood' },   // guessed: detached, 292 m²; not yet seen
    'lm127174_-81909': { wall: '#f1eee4', roof: '#8c5a46', walls: 'wood' },   // guessed: detached, 131 m²; not yet seen
    'lm127315_-81318': { wall: '#e9e6dc', roof: '#774838', walls: 'wood' },   // guessed: detached, 137 m²; not yet seen
    'lm127366_-81789': { wall: '#84291c', roof: '#774838', walls: 'wood' },   // guessed: detached, 122 m²; not yet seen
    'lm127473_-80640': { wall: '#84291c', roof: '#774838', walls: 'wood' },   // guessed: detached, 158 m²; not yet seen
    'lm127474_-80335': { wall: '#f1eee4', roof: '#8c5a46', walls: 'wood' },   // guessed: semidetached_house, 89 m²; not yet seen
    'w376894924': { wall: '#e6d296', roof: '#8c5a46', walls: 'wood' },   // guessed: a building, 154 m²; not yet seen
    'w376909020': { wall: '#84291c', roof: '#774838', walls: 'wood' },   // guessed: a building, 135 m²; not yet seen
};
