import { marks } from './run.ts';
import type { Park } from './park.ts';
import { Color, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { standingBox, MeshBuilder, type V3 } from '@elmhood/town-kit';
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

export function banks(m: MeshBuilder, plane: (x: number, z: number) => number, concrete: Color) {
    const up: V3 = [0, 1, 0], paint = new Color('#146159'), lip = new Color('#e6ad40');
    for (const b of TURNS) {
        const N = 32;
        const at = (i: number, t: number, base = false): V3 => {
            const { x, z, h } = bendPoint(b, Math.PI * i / N, INNER + t * (OUTER - INNER));
            return [x, plane(x, z) + (base ? -.04 : h - .009), z];
        };
        const steps = [0, .22, .45, .68, .84, .93, 1, 1.14, 1.32, 1.47, 1.6];
        for (let i = 0; i < N; i++) {
            const outer = at(i, 1), next = at(i + 1, 1);
            if (Math.max(outer[1] - at(i, 1, true)[1], next[1] - at(i + 1, 1, true)[1]) < .04) continue;
            for (let k = 1; k < steps.length; k++) {
                const a = steps[k - 1], z = steps[k];
                m.quad(at(i, a), at(i, z), at(i + 1, z), at(i + 1, a), k === 6 ? lip : k === 5 ? paint : concrete, up);
            }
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
export { poured, surfaceFor } from './concrete.ts';

/** A pine cone with overlapping scales and a twig. One draw for all
 * remaining targets. The light tips read against the dark core at speed. */
export function cones(park: Park, plane: (x: number, z: number) => number) {
    const m = new MeshBuilder(), shell = new Color('#783925'), tip = new Color('#ffcb84');
    const side = new Color('#c06733'), core = new Color('#3c1f1b');
    const radii = [0, .13, .2, .245, .26, .245, .19, .09, 0];
    const point = (angle: number, r: number, y: number): V3 => [Math.cos(angle) * r, y, Math.sin(angle) * r];
    const step = Math.PI / 4;
    for (let j = 0; j < radii.length - 1; j++) {
        const y = -.4 + j * .09;
        for (let i = 0; i < 8; i++) {
            const a = step * (i + j * .5), r = radii[j], next = radii[j + 1];
            const left = point(a - step / 2, next, y + .09);
            const right = point(a + step / 2, next, y + .09);
            const bottom = point(a, r, y);
            const peak = point(a, r + .057, y + .036);
            m.tri(left, right, peak, side);
            m.tri(left, peak, bottom, tip);
            m.tri(bottom, peak, right, shell);
            m.tri(left, bottom, point(a - step, r, y), core);
        }
    }
    standingBox(m, 0, 0, .29, .45, .035, .035, 1, 0, core);
    const targets = marks(park);
    const mesh = new InstancedMesh(m.geometry(), new MeshStandardMaterial({ vertexColors: true, emissive: '#301509' }), targets.length);
    mesh.frustumCulled = false;
    const matrix = new Matrix4();
    return { mesh, update(mask: number) {
        mesh.count = 0;
        targets.forEach(({ x, z, h }, i) => {
            if (!(mask & (1 << i))) mesh.setMatrixAt(mesh.count++, matrix.makeRotationZ(-.32).setPosition(x, plane(x, z) + h, z));
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.visible = mesh.count > 0;
    } };
}
