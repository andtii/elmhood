// The disc golf courses that start in this tile, as they look (the holes are in games.json, the
// drawing is the client's: apps/client/src/discgolf/course/). Sources and guesses: refs.md.
import type { CourseFile } from '../../../apps/client/src/discgolf/course/courses.ts';

export const courses: CourseFile['courses'] = [
    {
        // the 9-hole course (2021); its board beside tee 1, west of the path (the club map's i)
        board: 'discgolf9', title: 'Älmhult Discgolfpark', sign: ['Älmhult Junior', 'DiscGolfPark'],
        at: [537.4, 687.1], map: { x0: 445, x1: 685, z0: 620, z1: 980 },
        parking: [524.7, 906.1],                          // "Parkering finns vid hål 5"
    },
    {
        // the 18-hole course (2007); its board beside the club's information board, by tee 1
        board: 'discgolf18', title: 'Älmhult Discgolfpark', sign: ['Älmhult', 'DiscGolfPark'],
        at: [549.55, 666.5], map: { x0: 440, x1: 950, z0: 94, z1: 849 },
        // what the signs ask for, in short
        notes: {
            1: 'Visa hänsyn till andra i parken', 2: 'Korsande fairway! Vänta tills den är fri',
            3: 'Var varsam med naturen', 7: 'Korgen står på en ö', 16: 'Var varsam med naturen', 18: 'Välkommen åter!',
        },
    },
];

/** Lamps along the paths of the park round the courses: the main dirt path both are laid along, the
 *  footway from the east, and the paths between them. */
export const lit = ['w299120688', 'w553030145', 'w395180058', 'w395180051', 'w395180042', 'w802866052'];
