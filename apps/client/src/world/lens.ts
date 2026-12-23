// A signal's lamp from close by: a lens with rings pressed in its glass, brightest in its middle when it is lit, dark with the sky in its upper edge when it
// isn't. For the railway's signals (trains/Signals.tsx) and the level crossings' (crossings/). It shines by itself: no light source. The shapes (workers too); its material: lensMaterial.ts.
import { Color } from 'three';
import type { Geo, V3 } from './nature/geo.ts';

const WHITE = new Color(1, 1, 1);
/** A lens at (x, y) in the plane z, facing +z: a square, which its material makes round. */
export function lens(g: Geo, x: number, y: number, z: number, r: number) {
    const at = ([u, v]: readonly [number, number]) => g.vert([x + u * r, y + v * r, z] as V3, [0, 0, 1], u, v, WHITE);
    const [a, b, c, d] = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(at);
    g.idx.push(a!, b!, c!, a!, c!, d!);
}


/** The hood over a lamp: the upper half of a pipe about (x, y), from z0 out to z1, seen from above and from under it. */
export function hood(g: Geo, x: number, y: number, z0: number, z1: number, r: number, c: Color, n = 6) {
    for (let i = 0; i < n; i++) {
        const [a, b] = [i, i + 1].map((k) => (k / n) * Math.PI), at = (t: number, z: number): V3 => [x + Math.cos(t) * r, y + Math.sin(t) * r, z], m = (a! + b!) / 2;
        g.fan([at(a!, z0), at(a!, z1), at(b!, z1), at(b!, z0)], [Math.cos(m), Math.sin(m), 0], c);
        g.fan([at(b!, z0), at(b!, z1), at(a!, z1), at(a!, z0)], [-Math.cos(m), -Math.sin(m), 0], c);
    }
}
