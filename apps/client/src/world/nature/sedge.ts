// A tuft of sedge, as it stands by a brook or a shore: narrow blades that rise and bow over, 0.45 m high in the middle and lower
// round it, some 0.55 m across. Plain triangles, nothing cut out of a picture.
import { Color, type BufferGeometry } from 'three';
import { Geo } from './geo.ts';
import { rng } from './rand.ts';
import { WHITE } from './species.ts';

/** `straw`: as it stands in winter. */
export function sedge(straw: boolean, blades = 13): BufferGeometry {
    const g = new Geo(), r = rng(71), foot = straw ? new Color(0.13, 0.1, 0.05) : new Color(0.035, 0.06, 0.02), tip = straw ? new Color(0.34, 0.27, 0.13) : new Color(0.13, 0.19, 0.055);
    for (let k = 0; k < blades; k++) {
        const f = k / (blades - 1), a = k * 2.4 + r() * 0.5, cs = Math.cos(a), sn = Math.sin(a), out = 0.15 + 0.14 * f, high = 0.45 - 0.13 * f, w = .01 * Math.sqrt(13 / blades), tone = 0.8 + r() * 0.4, first = g.count;
        // along the blade, 0..1: it is highest at three quarters and sinks to its tip
        const at = (l: number, s: number): [number, number, number] => { const d = 0.02 + out * l ** 1.7, y = high * (1 - (1 - l / 0.75) ** 2); return [cs * d - sn * s, y, sn * d + cs * s]; };
        const n: [number, number, number] = [cs * 0.3, 1, sn * 0.3], colour = (l: number) => foot.clone().lerp(tip, l).multiplyScalar(tone);
        for (const l of [0, 0.45, 0.8]) for (const s of [-w, w]) g.vert(at(l, s), n, ...WHITE, colour(l));
        g.vert(at(1, 0), n, ...WHITE, colour(1));
        for (const i of [0, 2]) g.idx.push(first + i, first + i + 1, first + i + 2, first + i + 1, first + i + 3, first + i + 2);
        g.idx.push(first + 4, first + 5, first + 6);
    }
    return g.geometry();
}
