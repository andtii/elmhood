// What stands round each hole by its theme (drawn once, into the course's mesh), and the things
// that move: their models and how each is posed from the clock (sim.ts's moverAt, so what is
// drawn is what the ball meets).
import { BufferGeometry, Color, Group, Mesh, type Material } from 'three';
import { bar, MeshBuilder } from '@elmhood/town-kit';
import type { Hole, Mover } from './course.ts';
import { heightOf, moverAt } from './sim.ts';
import type { HoleFrame } from './build.ts';
import { board, type Labels } from './labels.ts';

const c = (s: string) => new Color(s);
const WHITE = c('#f4f2ec'), RED = c('#c8352c'), GREY = c('#8d9196'), STEEL = c('#b9bec3'), YELLOW = c('#f2c230'), BLUE = c('#1d4f9e'), PINK = c('#e85a9a');

// ---- small shapes in a hole's frame (x right, y ahead, h up from the felt's floor)

const sign = (f: HoleFrame, labels: Labels, x: number, y: number, h: number, w: number, hh: number, bg: string, fg: string, text: string, small: string[] = [], back = false) => {
    const a = back ? f.P(x + w / 2, y, h) : f.P(x - w / 2, y, h), b = back ? f.P(x - w / 2, y, h) : f.P(x + w / 2, y, h);
    labels.add(a, b, hh, board(bg, fg, text, small), w / hh > 3 ? 2 : 1);
};

type Deco = (m: MeshBuilder, f: HoleFrame, h: Hole, labels: Labels) => void;

const DECO: Record<string, Deco> = {
    finale(m, f, _h, L) {
        // the town sign over the lane, flags along it
        for (const s of [-1, 1]) bar(m, f.P(s * 1.15, 2.4, -0.1), f.P(s * 1.15, 2.4, 1.15), 0.035, STEEL, 6);
        sign(f, L, 0, 2.38, 0.85, 2.3, 0.32, '#1d4f9e', '#fff', 'Välkommen till Älmhult', [], false);
        const flags = [BLUE, YELLOW, RED, c('#36d6b8'), PINK];
        for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
            const y = 3.0 + i * 0.75;
            bar(m, f.P(s * 1.3, y, -0.1), f.P(s * 1.3, y, 0.85), 0.01, WHITE, 3);
            m.tri(f.P(s * 1.3, y, 0.85), f.P(s * 1.3, y, 0.68), f.P(s * 1.3, y + 0.22, 0.77), flags[(i + (s > 0 ? 2 : 0)) % flags.length]!, f.N(s, 0, 0));
            m.tri(f.P(s * 1.3, y, 0.85), f.P(s * 1.3, y + 0.22, 0.77), f.P(s * 1.3, y, 0.68), flags[(i + (s > 0 ? 2 : 0)) % flags.length]!, f.N(-s, 0, 0));
        }
    },
};

/** What stands round a hole. */
export function decorate(m: MeshBuilder, f: HoleFrame, h: Hole, labels: Labels) {
    DECO[h.theme]?.(m, f, h, labels);
}

// ---- the things that move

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

