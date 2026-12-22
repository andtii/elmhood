import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, MeshStandardMaterial, TorusGeometry } from 'three';
import { Model } from '../world/model.ts';
import { joined } from '../world/painted.ts';
import { artwork } from './prints.ts';
import { PRINTS } from './finishes.ts';

let finish: MeshStandardMaterial | undefined;
export const deckMaterial = () => finish ??= new MeshStandardMaterial({ map: artwork(), vertexColors: true, roughness: 0.62, metalness: 0.08 });

/** Width stations along the deck. Bow each one into a shallow U and lift the ends. */
export function laminate(long: boolean, half: number, height: number, design: number) {
    const m = new Model(), halfWidth = long ? 0.125 : 0.109;
    const profile = long ? [[0, 1], [.38, .98], [.61, .91], [.79, .67], [.91, .54], [.95, .47], [.973, .39], [.988, .29], [.997, .18], [1, .07]]
        : [[0, 1], [.52, .99], [.7, 1], [.82, .98], [.86, .96], [.895, .91], [.924, .83], [.95, .72], [.97, .59], [.985, .45], [.995, .30], [1, .12]];
    const rows = [...profile.slice(1).toReversed().map(([z, w]) => [-z, w]), ...profile];
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const plywood = ['#ffc377', '#743b29', '#ffdb91'];
    const point = (r: number, a: number, layer: number): [number, number, number] => {
        const [u, w] = rows[r], kick = Math.max(0, Math.abs(u) - .68);
        return [a * w * halfWidth, height + a * a * .012 * w + kick * kick * (long ? .18 : .58) - .005 * layer, u * half];
    };
    const edge = (r: number, a: number, s: number, b: number) => {
        for (let k = 0; k < 3; k++) {
            const vertices = [point(r, a, k), point(s, b, k), point(s, b, k + 1), point(r, a, k + 1)];
            const g = new BufferGeometry();
            g.setAttribute('position', new Float32BufferAttribute(vertices.flat(), 3));
            g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
            m.add(g, plywood[k], [0, 0, 0]);
        }
    };
    for (const bottom of [true, false]) {
        for (let r = 0; r < rows.length; r++) {
            for (let j = 0; j < 5; j++) {
                const [x, y, z] = point(r, j / 2 - 1, bottom ? 3 : 0);
                const n = pos.length / 3;
                pos.push(x, y, z);
                uv.push(((bottom ? design : 3) + .5 + (bottom ? -1 : 1) * .48 * x / halfWidth) / 4, 1 - (.5 + .496 * z / half) * 960 / 1024);
                if (r && j) idx.push(...(bottom ? [n - 6, n - 5, n, n - 6, n, n - 1] : [n - 6, n, n - 5, n - 6, n - 1, n]));
            }
            if (bottom && r) { edge(r - 1, 1, r, 1); edge(r, -1, r - 1, -1); }
        }
    }
    const last = rows.length - 1;
    for (let i = -1; i < 1; i += .5) { edge(0, i, 0, i + .5); edge(last, i + .5, last, i); }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute('color', new Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
    const axle = long ? .36 : .265, radius = long ? .038 : .03;
    const steel = '#b2bdc7', graphite = '#3e4655', { paint } = PRINTS[design];
    for (const s of [-1, 1]) {
        const z = s * axle;
        m.block(graphite, [0, height - .02, z], [.055, .012, .073]);
        m.stick(steel, [0, height - .026, z + s * .03], [0, radius, z], .014);
        m.stick(graphite, [0, height - .02, z - s * .024], [0, radius - .002, z - s * .01], .009);
        m.add(new CylinderGeometry(.016, .014, .014, 8), paint, [0, radius + .015, z - s * .017]);
        m.add(new CylinderGeometry(.009, .009, .01, 6), steel, [0, radius, z - s * .012]);
        m.add(new CylinderGeometry(.009, .009, .16, 8), steel, [0, radius, z], undefined, [0, 0, Math.PI / 2]);
        for (const t of [-1, 1]) {
            m.stick(steel, [0, height - .03, z], [t * .047, radius, z], .009);
            for (const dz of [-.023, .023]) m.add(new CylinderGeometry(.004, .004, .003, 6), steel, [t * .02, height + .001 + .012 * (.02 / halfWidth) ** 2 + Math.max(0, Math.abs(z + dz) / half - .68) ** 2 * (long ? .18 : .58), z + dz]);
        }
    }
    const deck = joined([g, ...m.parts]);
    const coords: number[] = [];
    for (const n of idx) coords.push(uv[n * 2], uv[n * 2 + 1]);
    while (coords.length < deck.attributes.position.count * 2) coords.push(.5, .03);
    deck.setAttribute('uv', new Float32BufferAttribute(coords, 2));
    return { deck, radius, axle };
}

/** A complete rolling axle. The two hubs and their marks turn together. */
export function wheels(long: boolean, radius: number, design: number) {
    const m = new Model(), { ink, paint, light } = PRINTS[design];
    for (const side of [-1, 1]) {
        const x = (long ? .099 : .089) * side;
        const ring = (r: number, width: number, c: string) => m.add(new CylinderGeometry(r, r, width, r === radius ? 16 : 9), c, [x, 0, 0], undefined, [0, 0, Math.PI / 2]);
        ring(radius, .029, long ? light : '#fff1cc');
        ring(radius * .7, .031, ink);
        ring(radius * .53, .033, paint);
        ring(.007, .036, '#c6d0dc');
        m.add(new TorusGeometry(radius - .004, .004, 4, 16), long ? light : '#fff1cc', [x + side * .012, 0, 0], undefined, [0, Math.PI / 2, 0]);
        m.block('#fff4cf', [x + side * .017, radius * .44, 0], [.002, .008, .006]);
    }
    return joined(m.parts);
}
