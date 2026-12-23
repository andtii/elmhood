// The 18 holes of the bangolf course in Haganässkolan's basement, each in its own frame (course.ts):
// x from −2.3 to 2.3 m, y from 0 (the tee end) to 7.6 m. Each is a file of its own, holes/hNN.ts;
// sim.test.ts plays every one of them through.
import type { Hole } from './course.ts';

const files = import.meta.glob<Hole>('./holes/h[0-9][0-9].ts', { eager: true, import: 'default' });
export const HOLES: Hole[] = Object.values(files).sort((a, b) => a.n - b.n);
