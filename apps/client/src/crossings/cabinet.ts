// The grey cabinet with the works of a level crossing or of the railway's signals.
import { Geo, hex } from '../world/nature/geo.ts';
import { DARK, GREY, YELLOW } from './post.ts';

export const CONCRETE = hex('#8d8b85'), PANEL = hex('#a9afb1');

/** The grey cabinet in its own frame, its foot at y = 0, doors with a yellow mark on +z. */
export function cabinet(): Geo {
    const g = new Geo();
    g.box([-0.85, -0.4, -0.42], [0.85, 0.12, 0.42], CONCRETE);
    g.box([-0.8, 0.12, -0.36], [0.8, 1.6, 0.36], PANEL);
    g.box([-0.86, 1.6, -0.42], [0.86, 1.67, 0.42], DARK);
    for (const x of [-0.78, 0.02]) g.box([x, 0.2, 0.36], [x + 0.76, 1.54, 0.375], GREY);
    g.box([-0.07, 0.8, 0.375], [-0.04, 1.0, 0.4], DARK);
    g.fan([[-0.55, 1.12, 0.38], [-0.27, 1.12, 0.38], [-0.41, 1.36, 0.38]], [0, 0, 1], YELLOW);
    for (let i = 0; i < 4; i++) g.box([0.2, 1.28 + i * 0.05, 0.375], [0.6, 1.3 + i * 0.05, 0.382], DARK);
    return g;
}
