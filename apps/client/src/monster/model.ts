// A monster truck's shape: a pick-up's body with real wheel arches, high on a tube frame with coil springs, dampers and
// axles one sees, a blower through the bonnet, exhaust stacks, a roll cage with lamps, and four big tyres with a
// tread. Built from three.js' shapes when the truck is made; all but the wheels is one draw (finish.ts), painted
// as livery.ts says. It faces -z, the wheels' bottoms at y 0; its sizes are those `truck.ts` drives by.
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry, Mesh, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { LITE } from '../device.ts';
import { placed, rod } from '../world/painted.ts';
import { finished, finishMaterial, together, type Finish, type FinishMaterial } from './finish.ts';
import { livery, paintedAt, type Motif } from './livery.ts';

/** The wheels: radius, width, where they stand from the middle (m). */
export const WHEEL = { r: 0.9, w: 0.75, along: 1.75, side: 1.15 };
/** The two trucks: names, what is painted on them, their paint where no picture is, their frames' and arches' colours. */
export const LOOKS: readonly { name: string; motif: Motif; paint: string; trim: string; frame: string }[] = [
    { name: 'ÄLGEN', motif: 'moose', paint: '#1c8c42', trim: '#f2b01e', frame: '#d99a10' },
    { name: 'MÖCKELMONSTRET', motif: 'serpent', paint: '#f2560a', trim: '#0f3a6e', frame: '#1c6fb8' },
];

type V = readonly [number, number, number];
const v = (p: V) => new Vector3(...p);
const BLACK: Finish = { c: '#16181b', rough: 0.55, metal: 0.4 }, CHROME: Finish = { c: '#aab1ba', rough: 0.2, metal: 1 }, GLASS: Finish = { c: '#10181f', rough: 0.06, metal: 0.35, crease: 0.1 };
/** Mud low on the body, most behind the wheels. */
const splashed = (_x: number, y: number, z: number) => Math.max(0, Math.min(0.95, (2.35 - y) / 0.9 + 0.18 * Math.cos((z - 0.9) * 1.8)));
/** What hangs between the axles and the body follows it the more the higher up it is. */
const sprung = (y: number) => Math.min(1, Math.max(0, (y - 0.98) / 0.62));

/** A side view (z, y) as thick as the truck is wide, its edges rounded. */
function slab(s: Shape, wide: number, round: number, narrow?: (y: number) => number): BufferGeometry {
    const g = new ExtrudeGeometry(s, { depth: wide - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: LITE ? 2 : 3, curveSegments: LITE ? 7 : 12 });
    // (drawn with x forward and out along z: turned so that forward is -z)
    g.translate(0, 0, -(wide / 2 - round)).rotateY(Math.PI / 2);
    if (narrow) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * narrow(p.getY(i))); }
    return g;
}
const shapeOf = (p: readonly (readonly [number, number])[]) => new Shape(p.map(([a, b]) => new Vector2(a, b)));
/** A flat pane from its corners, counter-clockwise from outside. */
function pane(...c: V[]): BufferGeometry {
    const g = new BufferGeometry(), out: number[] = [];
    for (let i = 1; i + 1 < c.length; i++) out.push(...c[0]!, ...c[i]!, ...c[i + 1]!);
    g.setAttribute('position', new Float32BufferAttribute(out, 3));
    return g;
}
const tube = (p: readonly V[], r: number, round = 0.12) => new TubeGeometry(new CatmullRomCurve3(p.map(v), false, 'catmullrom', round), p.length * (LITE ? 3 : 5), r, LITE ? 5 : 7);
const spring = (x: number, z: number, y0: number, y1: number, r: number) => {
    const n = LITE ? 40 : 64, turns = 6, at = Array.from({ length: n + 1 }, (_, i) => new Vector3(x + Math.cos(i / n * turns * Math.PI * 2) * r, y0 + (y1 - y0) * i / n, z + Math.sin(i / n * turns * Math.PI * 2) * r));
    return new TubeGeometry(new CatmullRomCurve3(at), n, 0.024, 5);
};

const ARCH = 1.12, FLOOR = 1.56, TAIL_UP = 1.78, BELT = 2.62;
/** The lower body from the side: bumper to bumper, with the wheels' arches cut in it. */
function side(): Shape {
    const s = new Shape(), A = WHEEL.along, up = WHEEL.r, at = (y: number) => Math.sqrt(ARCH * ARCH - (y - up) ** 2), turn = (x: number, y: number) => Math.atan2(y - up, x);
    s.moveTo(-2.66, 1.95); s.lineTo(-A - at(TAIL_UP), TAIL_UP);
    s.absarc(-A, up, ARCH, turn(-at(TAIL_UP), TAIL_UP), turn(at(FLOOR), FLOOR), true);
    s.lineTo(A - at(FLOOR), FLOOR);
    s.absarc(A, up, ARCH, turn(-at(FLOOR), FLOOR), turn(at(TAIL_UP), TAIL_UP), true);
    s.lineTo(2.6, 1.86); s.lineTo(2.68, 2.1); s.lineTo(2.6, 2.4); s.quadraticCurveTo(2.5, 2.52, 2.3, 2.54);
    s.lineTo(1.1, BELT); s.lineTo(-0.8, BELT); s.lineTo(-2.6, BELT - 0.03); s.closePath();
    return s;
}
/** The cab over the belt line, and how much narrower it is higher up. */
const CAB = [[1.18, BELT - 0.08], [0.42, 3.27], [-0.5, 3.32], [-0.82, 3.24], [-0.94, BELT - 0.08]] as const, CAB_WIDE = 1.98;
const lean = (y: number) => 1 - 0.17 * Math.max(0, (y - BELT) / 0.7);

function bodyParts(look: (typeof LOOKS)[number]): BufferGeometry[] {
    const paint: Finish = { c: '#ffffff', rough: 0.24, metal: 0.12, follow: 1, mud: splashed, uv: paintedAt, crease: 0.5 }, plain: Finish = { ...paint, c: look.paint, uv: undefined };
    const trim: Finish = { c: look.trim, rough: 0.4, metal: 0.1, follow: 1, mud: splashed }, on = (f: Finish): Finish => ({ ...f, follow: 1 }), black = on(BLACK), chrome = on(CHROME);
    const out: BufferGeometry[] = [], add = (g: BufferGeometry, f: Finish) => { out.push(finished(g, f)); };
    add(slab(side(), 2.2, 0.09), paint);
    add(slab(shapeOf(CAB), CAB_WIDE, 0.08, lean), paint);
    // the noses' and the tail's ends have the plain paint: a panel over each
    add(placed(new BoxGeometry(1.9, 0.42, 0.05), [0, 2.17, 2.655]), plain);
    for (const s of [-1, 1]) {
        const x = (y: number, more = 0.012) => s * (CAB_WIDE / 2 * lean(y) + more), glass = (p: readonly (readonly [number, number])[]) => { const c = p.map(([z, y]) => [x(y), y, z] as V); add(pane(...(s > 0 ? c.reverse() : c)), on(GLASS)); };
        glass([[-0.86, 2.68], [-0.3, 3.16], [0.06, 3.18], [0.06, 2.68]].map(([z, y]) => [z!, y!] as const).reverse());
        glass([[0.13, 2.68], [0.13, 3.18], [0.46, 3.18], [0.74, 3.08], [0.8, 2.68]].map(([z, y]) => [z!, y!] as const).reverse());
        // the doors' seams and handles, the flares round the arches, the sills' steps
        for (const z of [-0.88, 0.1, 0.84]) add(placed(new BoxGeometry(0.012, 0.84, 0.018), [s * 1.1, 2.18, z]), black);
        add(placed(new BoxGeometry(0.03, 0.035, 0.17), [s * 1.11, 2.44, -0.02]), chrome); add(placed(new BoxGeometry(0.03, 0.035, 0.17), [s * 1.11, 2.44, 0.72]), chrome);
        for (const z of [-WHEEL.along, WHEEL.along]) {
            const g = new TorusGeometry(ARCH + 0.03, 0.075, LITE ? 5 : 7, LITE ? 10 : 18, Math.PI * 0.72).rotateZ(Math.PI * 0.14).rotateY(Math.PI / 2);
            add(placed(g, [s * 1.12, WHEEL.r, z], [1.5, 1, 1]), trim);
        }
        add(tube([[s * 1.16, 1.62, -0.72], [s * 1.24, 1.5, -0.6], [s * 1.24, 1.5, 0.6], [s * 1.16, 1.62, 0.72]], 0.045), black);
        // mirrors, lamps in their rings, tail lamps
        add(placed(new BoxGeometry(0.2, 0.2, 0.1), [s * 1.2, 2.82, -0.86]), plain); add(rod(v([s * 0.98, 2.74, -0.86]), v([s * 1.15, 2.8, -0.86]), 0.02), black);
        add(placed(new CylinderGeometry(0.17, 0.17, 0.08, 16), [s * 0.8, 2.22, -2.68], [1, 1, 1], [Math.PI / 2, 0, 0]), chrome);
        add(placed(new SphereGeometry(0.14, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [s * 0.8, 2.22, -2.71], [1, 0.45, 1], [-Math.PI / 2, 0, 0]), on({ c: '#fbf6e4', lamp: 1, metal: 0.1 }));
        add(placed(new BoxGeometry(0.16, 0.34, 0.05), [s * 0.95, 2.2, 2.69]), on({ c: '#a80f0c', lamp: 2 }));
        // the bed's sides
        add(placed(new BoxGeometry(0.1, 0.17, 1.72), [s * 0.99, BELT + 0.05, 1.72]), plain);
        // an exhaust stack behind the cab
        add(tube([[s * 0.72, 2.5, 1.02], [s * 0.72, 3.0, 1.02], [s * 0.72, 3.5, 1.06], [s * 0.74, 3.62, 1.2]], 0.075), chrome);
        add(placed(new CylinderGeometry(0.095, 0.095, 0.5, 12), [s * 0.72, 2.92, 1.02]), black);
        // the cage: hoop, stays, and rails along the bed
        add(rod(v([s * 0.92, 3.42, 1.32]), v([s * 0.92, 2.66, 2.5]), 0.045, 7), trim); add(rod(v([s * 0.92, 2.6, 1.32]), v([s * 0.92, 3.42, 1.32]), 0.05, 7), trim);
    }
    // windscreen and rear window
    const w0 = CAB_WIDE / 2 * lean(2.72) - 0.1, w1 = CAB_WIDE / 2 * lean(3.2) - 0.1;
    add(pane([w0, 2.7, -1.098], [-w0, 2.7, -1.098], [-w1, 3.2, -0.512], [w1, 3.2, -0.512]), on(GLASS));
    add(pane([-w0, 2.72, 0.945], [w0, 2.72, 0.945], [w1, 3.17, 0.862], [-w1, 3.17, 0.862]), on(GLASS));
    // the grille with its bars, the name plate's place, bumpers of tube with a skid plate
    add(placed(new BoxGeometry(1.24, 0.34, 0.05), [0, 2.22, -2.675]), on({ c: '#08090a', rough: 0.9 }));
    for (let i = 0; i < 9; i++) add(placed(new BoxGeometry(0.035, 0.32, 0.05), [-0.52 + i * 0.13, 2.22, -2.7]), chrome);
    add(tube([[-1.12, 1.98, -2.45], [-0.95, 1.86, -2.82], [0.95, 1.86, -2.82], [1.12, 1.98, -2.45]], 0.075), chrome);
    add(tube([[-0.62, 1.86, -2.82], [-0.5, 2.12, -2.86], [0.5, 2.12, -2.86], [0.62, 1.86, -2.82]], 0.045), chrome);
    add(placed(new BoxGeometry(1.3, 0.03, 0.55), [0, 1.7, -2.6], [1, 1, 1], [0.5, 0, 0]), on({ c: '#9aa0a8', rough: 0.4, metal: 0.8, mud: 0.7 }));
    add(tube([[-1.1, 1.98, 2.5], [-0.95, 1.84, 2.78], [0.95, 1.84, 2.78], [1.1, 1.98, 2.5]], 0.075), chrome);
    // the bed: a dark floor with ribs, and the tailgate's top
    add(placed(new BoxGeometry(1.86, 0.03, 1.62), [0, BELT + 0.0, 1.72]), black);
    for (let i = 0; i < 6; i++) add(placed(new BoxGeometry(0.06, 0.03, 1.56), [-0.75 + i * 0.3, BELT + 0.025, 1.72]), black);
    add(placed(new BoxGeometry(2.08, 0.17, 0.1), [0, BELT + 0.05, 2.54]), plain);
    // the blower through the bonnet: its case, belts' cover, the scoop with three flaps
    add(placed(new BoxGeometry(0.52, 0.22, 0.78), [0, 2.68, -1.85]), chrome);
    for (let i = 0; i < 5; i++) add(placed(new BoxGeometry(0.56, 0.02, 0.04), [0, 2.72, -2.12 + i * 0.13]), black);
    add(placed(new CylinderGeometry(0.1, 0.1, 0.08, 14), [0, 2.62, -2.27], [1, 1, 1], [Math.PI / 2, 0, 0]), black);
    add(slab(shapeOf([[2.2, 2.8], [2.24, 3.06], [1.95, 3.1], [1.55, 2.92], [1.5, 2.8]]), 0.5, 0.04), chrome);
    for (let i = -1; i <= 1; i++) add(placed(new CylinderGeometry(0.066, 0.066, 0.03, 12), [i * 0.15, 2.94, -2.235], [1, 1, 1], [Math.PI / 2, 0, 0]), on({ c: '#b3261e', rough: 0.4 }));
    // the hoop's top with four lamps, a cross behind
    add(rod(v([-0.92, 3.42, 1.32]), v([0.92, 3.42, 1.32]), 0.05, 7), trim);
    add(rod(v([-0.92, 2.7, 1.33]), v([0.92, 3.38, 1.33]), 0.035, 6), trim); add(rod(v([0.92, 2.7, 1.33]), v([-0.92, 3.38, 1.33]), 0.035, 6), trim);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) {
        add(placed(new CylinderGeometry(0.13, 0.09, 0.13, 14), [x, 3.56, 1.28], [1, 1, 1], [-Math.PI / 2, 0, 0]), black);
        add(placed(new CylinderGeometry(0.112, 0.112, 0.02, 14), [x, 3.56, 1.21], [1, 1, 1], [Math.PI / 2, 0, 0]), on({ c: '#fbf6e4', lamp: 1 }));
    }
    return out;
}

function chassisParts(look: (typeof LOOKS)[number]): BufferGeometry[] {
    const out: BufferGeometry[] = [], add = (g: BufferGeometry, f: Finish) => { out.push(finished(g, f)); };
    const frame: Finish = { c: look.frame, rough: 0.35, metal: 0.35, follow: 1, mud: 0.45 }, axle: Finish = { ...BLACK, mud: 0.6 }, steel: Finish = { ...CHROME, rough: 0.3, mud: 0.25 };
    // the frame: two rails up and two down, and the lattice between them
    for (const s of [-1, 1]) {
        add(rod(v([s * 0.52, 1.6, -2.35]), v([s * 0.52, 1.6, 2.35]), 0.055, 7), frame); add(rod(v([s * 0.46, 1.22, -0.95]), v([s * 0.46, 1.22, 0.95]), 0.05, 7), frame);
        const up = [-1.55, -0.62, 0, 0.62, 1.55], down = [-0.95, -0.31, 0.31, 0.95];
        down.forEach((z, i) => { for (const u of [up[i]!, up[i + 1]!]) add(rod(v([s * 0.46, 1.22, z]), v([s * 0.52, 1.6, u]), 0.032, 6), frame); });
    }
    for (const z of [-2.3, -0.95, 0.95, 2.3]) add(rod(v([-0.52, Math.abs(z) > 2 ? 1.6 : 1.22, z]), v([0.52, Math.abs(z) > 2 ? 1.6 : 1.22, z]), 0.045, 6), frame);
    // engine's sump and gearbox under the floor
    add(placed(new BoxGeometry(0.5, 0.34, 0.8), [0, 1.44, -1.1]), { ...BLACK, follow: 1 }); add(placed(new CylinderGeometry(0.17, 0.13, 0.7, 10), [0, 1.4, -0.3], [1, 1, 1], [Math.PI / 2, 0, 0]), { ...steel, follow: 1 });
    for (const w of [-1, 1]) {
        const z = w * WHEEL.along;
        // the axle: its tube, the round housing in its middle with a ribbed lid, and the hubs
        add(placed(new CylinderGeometry(0.105, 0.105, 1.7, 10), [0, WHEEL.r, z], [1, 1, 1], [0, 0, Math.PI / 2]), axle);
        add(placed(new SphereGeometry(0.27, LITE ? 10 : 14, 9), [0, WHEEL.r, z], [0.85, 1, 1]), axle);
        add(placed(new CylinderGeometry(0.2, 0.2, 0.06, 12), [0, WHEEL.r, z + w * 0.25], [1, 1, 1], [Math.PI / 2, 0, 0]), { ...steel, c: '#5b6068', rough: 0.45, mud: 0.6 });
        add(rod(v([0, 1.0, z - w * 0.25]), v([0, 1.36, w * 0.55]), 0.05, 8), { ...steel, follow: sprung });
        for (const s of [-1, 1]) {
            add(placed(new BoxGeometry(0.12, 0.3, 0.3), [s * 0.74, WHEEL.r, z]), axle);
            // a coil spring round a damper on either side of the axle, leaning in, and the rods that hold the axle
            add(spring(s * 0.62, z, 1.0, 1.62, 0.115), { c: look.trim, rough: 0.35, metal: 0.3, follow: sprung, mud: 0.15 });
            add(rod(v([s * 0.62, 0.98, z]), v([s * 0.62, 1.66, z]), 0.045, 8), { ...steel, follow: sprung });
            for (const k of [-0.27, 0.27]) {
                add(rod(v([s * 0.66, 0.96, z + k]), v([s * 0.5, 1.4, z + k * 1.7]), 0.05, 8), { c: '#f2b01e', rough: 0.35, metal: 0.2, follow: sprung, mud: 0.2 });
                add(rod(v([s * 0.5, 1.4, z + k * 1.7]), v([s * 0.44, 1.6, z + k * 2.05]), 0.024, 6), { ...steel, follow: sprung });
            }
            add(rod(v([s * 0.6, 0.84, z]), v([s * 0.42, 1.24, w * 0.4]), 0.035, 7), { ...frame, follow: sprung });
        }
        // the steering's ram
        add(rod(v([-0.62, 0.95, z - w * 0.3]), v([0.62, 0.95, z - w * 0.3]), 0.03, 7), steel);
    }
    return out;
}

/** The wheel: a tyre with round shoulders and bars of tread set like arrowheads, a deep rim with spokes and bolts. Turned to roll along z. */
export function makeWheel(trim: string): BufferGeometry {
    const h = WHEEL.w / 2, R = WHEEL.r - 0.07, n = LITE ? 22 : 34, parts: BufferGeometry[] = [];
    const rubber: Finish = { c: '#1a1a1b', rough: 0.88, mud: (_x, y, z) => 0.35 + 0.35 * Math.min(1, Math.hypot(y, z) / WHEEL.r), crease: 0.9 }, lug: Finish = { c: '#222224', rough: 0.85, mud: (x, y, z) => (Math.hypot(y, z) > WHEEL.r - 0.03 ? 0.22 : 0.85), crease: 0.5 };
    // (from the rim's edge out over the shoulder, over the tread and back)
    const half: [number, number][] = [[0.47, h - 0.09], [0.5, h - 0.02], [0.6, h + 0.015], [0.7, h + 0.005], [0.78, h - 0.05], [R - 0.005, h - 0.12], [R, h - 0.2]];
    const outline = [...half, ...half.map(([r, x]) => [r, -x] as [number, number]).reverse()].map(([r, x]) => new Vector2(r, -x));
    parts.push(finished(new LatheGeometry(outline, n).rotateZ(-Math.PI / 2), rubber));
    const bars = 17;
    for (let i = 0; i < bars; i++) for (const s of [-1, 1]) {
        const a = ((i + (s > 0 ? 0.5 : 0)) / bars) * Math.PI * 2;
        // a bar from the middle out, turned back, and its block down over the shoulder
        parts.push(finished(new BoxGeometry(h * 0.92, 0.15, 0.105).translate(0, WHEEL.r - 0.075, 0).rotateY(s * 0.42).translate(s * h * 0.5, 0, 0).rotateX(a), lug));
        parts.push(finished(new BoxGeometry(0.09, 0.17, 0.12).rotateZ(s * -0.45).translate(s * (h - 0.035), WHEEL.r - 0.145, 0.13).rotateX(a), lug));
    }
    for (const s of [-1, 1]) {
        const x = s * (h - 0.09), rim: Finish = { ...CHROME, rough: 0.2, mud: 0.28 };
        parts.push(finished(new TorusGeometry(0.465, 0.035, 6, LITE ? 18 : 28).rotateY(Math.PI / 2).translate(x + s * 0.03, 0, 0), { c: trim, rough: 0.35, metal: 0.4, mud: 0.2 }));
        // the dish, seen from its open side
        const dish = new LatheGeometry((s > 0 ? [[0.02, 0.16], [0.2, 0.16], [0.43, 0.13], [0.46, 0]] : [[0.46, 0], [0.43, -0.13], [0.2, -0.16], [0.02, -0.16]]).map(([r, d]) => new Vector2(r!, -d!)), LITE ? 14 : 22).rotateZ(-Math.PI / 2).translate(x, 0, 0);
        parts.push(finished(dish, { c: '#7d838c', rough: 0.3, metal: 0.9, mud: 0.35 }));
        if (s < 0 && LITE) continue;
        for (let i = 0; i < 8; i++) {
            const a = i / 8 * Math.PI * 2;
            parts.push(finished(new BoxGeometry(0.07, 0.31, 0.085).translate(x - s * 0.085, 0.285, 0).rotateX(a), rim));
            parts.push(finished(new CylinderGeometry(0.02, 0.02, 0.04, 6).rotateZ(Math.PI / 2).translate(x - s * 0.03, 0.115, 0).rotateX(a + 0.39), rim));
        }
        parts.push(finished(new CylinderGeometry(0.15, 0.16, 0.1, 16).rotateZ(Math.PI / 2).translate(x - s * 0.08, 0, 0), rim));
        parts.push(finished(new CylinderGeometry(0.075, 0.085, 0.1, 12).rotateZ(Math.PI / 2).translate(x, 0, 0), { c: trim, rough: 0.3, metal: 0.5 }));
    }
    return together(parts);
}

export type TruckMesh = { group: Group; material: FinishMaterial; wheels: InstancedMesh; dispose: () => void };

export function makeTruck(look: (typeof LOOKS)[number]): TruckMesh {
    const picture = livery(look.motif, look.name, look.paint), material = finishMaterial(picture), shell = new Mesh(together([...bodyParts(look), ...chassisParts(look)]), material);
    const rubber = finishMaterial(), wheels = new InstancedMesh(makeWheel(look.trim), rubber, 4), group = new Group();
    shell.name = look.name;
    shell.castShadow = shell.receiveShadow = wheels.castShadow = wheels.receiveShadow = true;
    wheels.frustumCulled = false;   // (its sphere is one wheel's)
    group.add(shell, wheels);
    return { group, material, wheels, dispose: () => { shell.geometry.dispose(); material.dispose(); picture.dispose(); wheels.geometry.dispose(); rubber.dispose(); wheels.dispose(); } };
}
