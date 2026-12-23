// The 18 holes of the bangolf course in Haganässkolan's basement, each in its own frame (course.ts):
// x from −2.3 to 2.3 m, y from 0 (the tee end) to 7.6 m. Those made anew are files of their own (holes/);
// here is the first course's last one, under the town sign. sim.test.ts plays every one of them through.
import type { Hole } from './course.ts';
import { rect } from './holes/shapes.ts';

const FIRST: Hole[] = [
    {
        n: 18, name: 'Hem till Älmhult!', theme: 'finale', par: 3,
        rings: [rect(-1.0, 0, 1.0, 7.4)],
        // under the town sign, up onto the green and into the bowl
        zones: [{ k: 'ramp', box: [-1.0, 3.0, 1.0, 4.2], along: 'y', rise: 0.28 }, { k: 'hill', c: [0, 6.4, 0.9], h: -0.1 }],
        posts: [[-0.55, 5.0, 0.1], [0.55, 5.0, 0.1]],
        tee: [0, 0.6], cup: [0, 6.4], line: [[0, 0.6], [0, 6.4]],
    },
];

// A hole made anew is a file of its own, holes/hNN.ts, and takes its number's place; what only the old one used goes with it.
const files = import.meta.glob<Hole>('./holes/h[0-9][0-9].ts', { eager: true, import: 'default' });
export const HOLES: Hole[] = [...new Map([...FIRST, ...Object.values(files)].map((h) => [h.n, h])).values()].sort((a, b) => a.n - b.n);
