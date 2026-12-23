// What stands round each hole by its theme (drawn once, into the course's mesh), and the things
// that move: their models and how each is posed from the clock (sim.ts's moverAt, so what is
// drawn is what the ball meets).
import { BufferGeometry, Color, Group, Mesh, type Material } from 'three';
import { bar, frameBox, lathe, MeshBuilder } from '@elmhood/town-kit';
import type { Hole, Mover } from './course.ts';
import { heightOf, moverAt } from './sim.ts';
import type { HoleFrame } from './build.ts';
import { board, type Labels } from './labels.ts';

const c = (s: string) => new Color(s);
const WHITE = c('#f4f2ec'), RED = c('#c8352c'), GREY = c('#8d9196'), STEEL = c('#b9bec3'), YELLOW = c('#f2c230'), BLUE = c('#1d4f9e'), PINK = c('#e85a9a');

// ---- small shapes in a hole's frame (x right, y ahead, h up from the felt's floor)

const box = (m: MeshBuilder, f: HoleFrame, x0: number, x1: number, y0: number, y1: number, h0: number, h1: number, col: Color) => frameBox(m, f.kit(), x0, x1, -y1, -y0, h0, h1, col);
const ball = (m: MeshBuilder, f: HoleFrame, x: number, y: number, r: number, hc: number, col: Color, n = 10) => {
    const prof: [number, number][] = [];
    for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 6; prof.push([Math.max(0, Math.cos(a) * r), hc + Math.sin(a) * r]); }
    prof[0]![0] = 0;
    lathe(m, f.kit(x, y), 0, 0, prof, col, n);
};
const sign = (f: HoleFrame, labels: Labels, x: number, y: number, h: number, w: number, hh: number, bg: string, fg: string, text: string, small: string[] = [], back = false) => {
    const a = back ? f.P(x + w / 2, y, h) : f.P(x - w / 2, y, h), b = back ? f.P(x - w / 2, y, h) : f.P(x + w / 2, y, h);
    labels.add(a, b, hh, board(bg, fg, text, small), w / hh > 3 ? 2 : 1);
};

type Deco = (m: MeshBuilder, f: HoleFrame, h: Hole, labels: Labels) => void;

const DECO: Record<string, Deco> = {
    bun(m, f, h) {
        // pearl sugar along the bun's spiral wall, a swirl of cinnamon on the plate's rim
        const sp = h.walls![0]!;
        for (let i = 0; i < sp.length; i += 3) { const [x, y] = sp[i]!; box(m, f, x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0.11, 0.14, WHITE); }
        const r = h.rings![0]!;
        for (let i = 2; i < r.length; i += 2) { const [x, y] = r[i]!; ball(m, f, x * 1.06, 4.6 + (y - 4.6) * 1.06, 0.07, 0.04, c('#a5652c'), 6); }
        lathe(m, f.kit(1.9, 0.6), 0, 0, [[0.25, -0.1], [0.3, 0.12], [0.22, 0.2], [0, 0.22]], c('#c88a4a'), 14);
        for (let k = 0; k < 7; k++) ball(m, f, 1.9 + Math.cos(k) * 0.14, 0.6 + Math.sin(k) * 0.14, 0.02, 0.21, WHITE, 4);
    },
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

