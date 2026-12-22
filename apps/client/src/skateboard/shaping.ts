import { Color, Vector3 } from 'three';
import { standingBox, type MeshBuilder, type V3 } from '@elmhood/town-kit';
import { rod } from '../world/painted.ts';
import { bendPoint, INNER, OUTER, PAD, TURNS } from './circuit.ts';

/** Round steel with dark sides, a worn crown and a narrow reflected edge. */
export function coping(m: MeshBuilder, a: V3, b: V3, r: number) {
    const g = rod(new Vector3(...a), new Vector3(...b), r, 12);
    const p = g.attributes.position, n = g.attributes.normal;
    const point = (i: number): V3 => [p.getX(i), p.getY(i), p.getZ(i)];
    const shine = ['#313f48', '#697982', '#b4c3c4', '#f7fbef'].map(s => new Color(s));
    for (let t = 0; t < g.index!.count; t += 3) {
        const [i, j, k] = [0, 1, 2].map(d => g.index!.getX(t + d));
        const y = (n.getY(i) + n.getY(j) + n.getY(k)) / 3;
        m.tri(point(i), point(j), point(k), shine[y > .87 ? 3 : y > .48 ? 1 : y > .05 ? 2 : 0]);
    }
    g.dispose();
}

export function banks(m: MeshBuilder, plane: (x: number, z: number) => number, concrete: Color, side: Color) {
    const up: V3 = [0, 1, 0], paint = new Color('#146159'), lip = new Color('#e6ad40');
    for (const b of TURNS) {
        const N = 32;
        const at = (i: number, t: number, base = false): V3 => {
            const { x, z, h } = bendPoint(b, Math.PI * i / N, INNER + t * (OUTER - INNER));
            return [x, plane(x, z) + (base ? -.04 : h - .009), z];
        };
        const steps = [0, .22, .45, .68, .84, .93, 1];
        for (let i = 0; i < N; i++) {
            const outer = at(i, 1), next = at(i + 1, 1);
            if (Math.max(outer[1] - at(i, 1, true)[1], next[1] - at(i + 1, 1, true)[1]) < .04) continue;
            for (let k = 1; k < steps.length; k++) {
                const a = steps[k - 1], z = steps[k];
                m.quad(at(i, a), at(i, z), at(i + 1, z), at(i + 1, a), k === 6 ? lip : k === 5 ? paint : concrete, up);
            }
            m.quad(outer, next, at(i + 1, 1, true), at(i, 1, true), side, [outer[0] - b.x, 0, outer[2] - b.z]);
        }
    }
    const p = PAD, y = plane(p.x, p.top);
    for (let i = 0; i < p.steps; i++) {
        const a = i ? p.end + (i - 1) * p.tread : p.top;
        const b = p.end + i * p.tread, top = y + p.height * (1 - i / p.steps);
        standingBox(m, p.x, (a + b) / 2, y - .35, top, p.w / 2, (b - a) / 2, 1, 0, concrete);
        standingBox(m, p.x, b, top - .052, top + .002, p.w / 2 + .003, .026, 1, 0, paint);
    }
}
export { poured } from './concrete.ts';
