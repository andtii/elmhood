// How a lift looks: the car (brushed steel or glass sides, a dark rubber floor, a lit ceiling,
// handrails, the button panel, the sling over its roof) as one mesh moved by its transform, a glass
// mesh and a light panel; and two-speed centre-opening doors of brushed steel: four leaves for the
// car's doorway on each side it has doors, and four for each landing, with a frame round the
// landing's doorway and a sill. Drawn in the car's frame: x across the door wall (`right`), z
// along `front`, y up from the car's floor.
import { BoxGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type BufferGeometry } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { doorPlane, liftYaw, toWorld, WALL } from './geom.ts';
import { doorSides } from './bodies.ts';
import type { Lift } from './types.ts';

const STEEL = new Color('#b4b8bb'), STEEL_DARK = new Color('#8d9296'), RUBBER = new Color('#2a2b2d'), CEILING = new Color('#d8d8d4');
const FRAME = new Color('#33373a'), ALU = new Color('#c8cbcd'), BUTTON = new Color('#3d4144'), LIT = new Color('#e9eef2');

function weatherless<T extends MeshStandardMaterial | MeshBasicMaterial>(m: T): T {
    m.defines = { ...m.defines, NO_WEATHER: '' };   // a lift is under a roof: no snow, no puddles
    return m;
}
const steelMat = weatherless(new MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.35 }));
const leafMat = weatherless(new MeshStandardMaterial({ color: '#b9bec2', metalness: 0.65, roughness: 0.3 }));
const glassMat = weatherless(new MeshStandardMaterial({ color: '#cfe6ee', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.25, depthWrite: false, side: DoubleSide }));
const lightMat = new MeshBasicMaterial({ color: '#fff3da' });

/** An axis-aligned box in the builder: every face outward. */
function box(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) {
    const p = (x: number, y: number, z: number): V3 => [x, y, z];
    m.quad(p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), c, [0, 1, 0]);
    m.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), c, [0, -1, 0]);
    m.quad(p(x0, y0, z0), p(x0, y1, z0), p(x0, y1, z1), p(x0, y0, z1), c, [-1, 0, 0]);
    m.quad(p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1), c, [1, 0, 0]);
    m.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), c, [0, 0, -1]);
    m.quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), c, [0, 0, 1]);
}

/** The four leaves of a two-speed centre-opening door, `dw` wide and `dh` high; `out`: which way is the landing (+1/-1 along z). */
function leaves(dw: number, dh: number): Mesh[] {
    const out: Mesh[] = [];
    for (let i = 0; i < 4; i++) {
        const leaf = new Mesh(new BoxGeometry(dw / 4 + 0.02, dh, 0.025), leafMat);
        leaf.castShadow = true;
        out.push(leaf);
    }
    return out;
}

/** Leaves to `open` (0..1) in a door's frame: x across, z its plane; `out` is the side away from the shaft's middle. */
function placeLeaves(ls: Mesh[], dw: number, dh: number, open: number, z: number, out: number) {
    // inner leaves (1, 2) slide twice as far as the outer ones (0, 3) and end up stacked with them
    const xs = [-3 / 8 - open / 4, -1 / 8 - open / 2, 1 / 8 + open / 2, 3 / 8 + open / 4];
    ls.forEach((leaf, i) => leaf.position.set(xs[i]! * dw, dh / 2, z + (i === 0 || i === 3 ? out * 0.03 : 0)));
}

export type LiftView = {
    root: Group;
    /** the car: placed at the car's floor */
    car: Group;
    carDoors: { side: 1 | -1; group: Group; leaves: Mesh[] }[];
    landings: { stop: number; leaves: Mesh[]; group: Group }[];
    dispose(): void;
};

export function buildLift(l: Lift): LiftView {
    const W = l.width / 2, D = l.depth / 2, H = l.height, dw = l.doorWidth, dh = l.doorHeight;
    const yaw = liftYaw(l), sides = doorSides(l), plane = doorPlane(l);
    const m = new MeshBuilder(), g = new MeshBuilder(), lit = new MeshBuilder();
    const geos: BufferGeometry[] = [];

    // floor: the slab, rubber inside, aluminium sills out to the landing doors on the door sides
    box(m, -W - WALL, W + WALL, -0.3, -0.005, -D - WALL, D + WALL, FRAME);
    m.quad([-W, 0, -D], [W, 0, -D], [W, 0, D], [-W, 0, D], RUBBER, [0, 1, 0]);
    for (const side of sides) {
        const z0 = side * D, z1 = side * (plane - 0.02);
        box(m, -dw / 2 - 0.05, dw / 2 + 0.05, -0.04, 0, Math.min(z0, z1), Math.max(z0, z1), ALU);
    }
    // roof and ceiling, with the light in it
    box(m, -W - WALL, W + WALL, H, H + 0.08, -D - WALL, D + WALL, FRAME);
    m.quad([-W, H - 0.001, -D], [W, H - 0.001, -D], [W, H - 0.001, D], [-W, H - 0.001, D], CEILING, [0, -1, 0]);
    lit.quad([-W * 0.6, H - 0.01, -D * 0.6], [W * 0.6, H - 0.01, -D * 0.6], [W * 0.6, H - 0.01, D * 0.6], [-W * 0.6, H - 0.01, D * 0.6], LIT, [0, -1, 0]);
    // the sling over the roof: a crosshead and its uprights down the side walls (seen in a glass shaft)
    box(m, -W - WALL - 0.08, W + WALL + 0.08, H + 0.08, H + 0.26, -0.09, 0.09, FRAME);
    for (const s of [-1, 1]) box(m, s * (W + WALL), s * (W + WALL) + s * 0.08, -0.3, H + 0.26, -0.07, 0.07, FRAME);
    // the side walls: brushed steel with a darker kick plate, or glass between steel posts
    for (const s of [-1, 1]) {
        const x0 = s * W, x1 = s * (W + WALL), lo = Math.min(x0, x1), hi = Math.max(x0, x1);
        if (l.glass) {
            g.quad([s * (W + WALL / 2), 0.1, -D], [s * (W + WALL / 2), 0.1, D], [s * (W + WALL / 2), H, D], [s * (W + WALL / 2), H, -D], STEEL, [s, 0, 0]);
            box(m, lo, hi, 0, 0.1, -D - WALL, D + WALL, STEEL_DARK);
            for (const z of [-D - WALL, D]) box(m, lo, hi, 0, H, z, z + WALL, STEEL);
        } else {
            box(m, lo, hi, 0.12, H, -D - WALL, D + WALL, STEEL);
            box(m, lo - (s < 0 ? 0 : 0.004), hi + (s < 0 ? 0.004 : 0), 0, 0.12, -D - WALL, D + WALL, STEEL_DARK);
        }
        // the handrail and its brackets
        const rx = s * (W - 0.06);
        box(m, rx - 0.02, rx + 0.02, 0.88, 0.92, -D + 0.15, D - 0.15, ALU);
        for (const z of [-D + 0.25, D - 0.25]) box(m, Math.min(rx, s * W), Math.max(rx, s * W), 0.885, 0.915, z - 0.015, z + 0.015, ALU);
    }
    // the door walls: jambs and the header round each doorway, or a whole wall
    for (const side of [1, -1] as const) {
        const z0 = side * D, z1 = side * (D + WALL), lo = Math.min(z0, z1), hi = Math.max(z0, z1);
        if (!sides.includes(side)) { box(m, -W - WALL, W + WALL, 0, H, lo, hi, STEEL); continue; }
        for (const s of [-1, 1]) box(m, Math.min(s * dw / 2, s * (W + WALL)), Math.max(s * dw / 2, s * (W + WALL)), 0, H, lo, hi, STEEL);
        box(m, -dw / 2, dw / 2, dh, H, lo, hi, STEEL);
    }
    // the button panel: on the jamb right of the first doorway, inside, a button per stop
    {
        const side = sides[0]!, z = side * (D - 0.006), x = (dw / 2 + Math.min(W, dw / 2 + 0.25)) / 2;
        const zIn = side * (D - 0.012);
        box(m, x - 0.07, x + 0.07, 0.85, 1.45, Math.min(z, zIn), Math.max(z, zIn), STEEL_DARK);
        l.stops.forEach((_, i) => {
            const y = 0.95 + i * 0.09, zb = side * (D - 0.022);
            box(m, x - 0.025, x + 0.025, y, y + 0.05, Math.min(zIn, zb), Math.max(zIn, zb), BUTTON);
        });
    }

    const root = new Group();
    root.name = `lift:${l.id}`;
    const car = new Group();
    car.rotation.y = yaw;
    const add = (b: MeshBuilder, mat: MeshStandardMaterial | MeshBasicMaterial, shadow: boolean) => {
        if (!b.triangles) return;
        const geo = b.geometry();
        geos.push(geo);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = shadow; mesh.receiveShadow = shadow;
        car.add(mesh);
    };
    add(m, steelMat, true);
    add(g, glassMat, false);
    add(lit, lightMat, false);
    root.add(car);

    // the car's doors: in the door wall's plane, inside the car
    const carDoors = sides.map((side) => {
        const group = new Group(), ls = leaves(dw, dh);
        for (const leaf of ls) group.add(leaf);
        group.userData.z = side * (D + WALL + 0.02);
        group.userData.out = side;
        car.add(group);
        return { side, group, leaves: ls };
    });

    // each landing: its doors in the shaft wall's plane, a frame round the doorway outside, the sill
    const landings = l.stops.map((st, k) => {
        const group = new Group();
        const [x, z] = toWorld(l, 0, 0);
        group.position.set(x, st.y, z);
        group.rotation.y = yaw + (st.side < 0 ? Math.PI : 0);   // its own frame: +z out of the shaft
        const f = new MeshBuilder(), o = plane + 0.1, t = 0.08;
        for (const s of [-1, 1]) box(f, Math.min(s * dw / 2, s * (dw / 2 + t)), Math.max(s * dw / 2, s * (dw / 2 + t)), 0, dh + t, plane, o, ALU);
        box(f, -dw / 2, dw / 2, dh, dh + t, plane, o, ALU);
        box(f, -dw / 2 - 0.05, dw / 2 + 0.05, -0.03, 0.002, plane - 0.04, plane + 0.14, ALU);
        const fg = f.geometry();
        geos.push(fg);
        const frame = new Mesh(fg, steelMat);
        frame.receiveShadow = true;
        group.add(frame);
        const ls = leaves(dw, dh);
        for (const leaf of ls) group.add(leaf);
        group.userData.z = plane + 0.03;
        root.add(group);
        return { stop: k, leaves: ls, group };
    });

    const view: LiftView = {
        root, car, carDoors, landings,
        dispose() {
            for (const geo of geos) geo.dispose();
            for (const d of [...carDoors, ...landings]) for (const leaf of d.leaves) leaf.geometry.dispose();
        },
    };
    return view;
}

/** Puts the car at floor height `y` and every door as open as it is: the car's on `side` and the
 *  landing of `stop` by `open`, the rest shut. */
export function placeLift(v: LiftView, l: Lift, y: number, stop: number, side: 1 | -1, open: number) {
    v.car.position.set(l.x, y, l.z);
    for (const d of v.carDoors) placeLeaves(d.leaves, l.doorWidth, l.doorHeight, d.side === side ? open : 0, d.group.userData.z as number, d.side);
    for (const d of v.landings) placeLeaves(d.leaves, l.doorWidth, l.doorHeight, d.stop === stop ? open : 0, d.group.userData.z as number, 1);
}
