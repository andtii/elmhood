// The things that move: their models and how each is posed from the clock (sim.ts's moverAt, so
// what is drawn is what the ball meets).
import { BufferGeometry, Color, Group, Mesh, type Material } from 'three';
import { bar, MeshBuilder } from '@elmhood/town-kit';
import type { Hole, Mover } from './course.ts';
import { heightOf, moverAt } from './sim.ts';
import type { HoleFrame } from './build.ts';

const c = (s: string) => new Color(s);
const GREY = c('#8d9196');

export type MoverView = { object: Group; update: (t: number) => void; dispose: () => void };

/** A moving thing, a plain bar, posed from the clock like the ball sees it. */
export function moverView(mv: Mover, h: Hole, f: HoleFrame, mat: Material): MoverView {
    const object = new Group(), geos: BufferGeometry[] = [];
    const m = new MeshBuilder();
    bar(m, [-mv.len, 0.06, 0], [mv.len, 0.06, 0], mv.r, GREY, 6);
    const g = m.geometry(); geos.push(g);
    const mesh = new Mesh(g, mat);
    mesh.castShadow = true;
    object.add(mesh);
    const end = [0, 0, 0, 0];
    return {
        object,
        update: (t) => {
            const cap = moverAt(mv, t, end);
            const cx = mv.p0[0], cy = mv.p0[1];
            const mx = cap ? (cap[0]! + cap[2]!) / 2 : cx, my = cap ? (cap[1]! + cap[3]!) / 2 : cy;
            const ang = cap ? Math.atan2(cap[3]! - cap[1]!, cap[2]! - cap[0]!) : mv.ang ?? 0;
            object.visible = cap !== null;
            const [x, y, z] = f.P(mx, my, heightOf(h, mx, my));
            object.position.set(x, y, z);
            object.rotation.set(0, f.p.yaw + ang, 0);
        },
        dispose: () => geos.forEach((g2) => g2.dispose()),
    };
}

