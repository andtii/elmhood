// A monster truck's shape: a pick-up body high on a frame, a roll bar, and four big wheels on their own
// (they turn). Made once per truck from boxes and cylinders, vertex-coloured; the paint is the truck's.
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The wheels: radius, width, where they stand from the middle (m). */
export const WHEEL = { r: 0.9, w: 0.75, along: 1.75, side: 1.15 };
/** The two trucks' paints and names on their sides. */
export const LOOKS = [
    { name: 'Älgen', paint: '#2f9e44', trim: '#f2c14e' },
    { name: 'Möckelmonstret', paint: '#e8590c', trim: '#1c2b4a' },
] as const;

/** One colour all over a part, for merging. */
function paint(g: BufferGeometry, c: string): BufferGeometry {
    const col = new Color(c), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new Float32BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    return g;
}
const box = (w: number, h: number, l: number, x: number, y: number, z: number, c: string) => paint(new BoxGeometry(w, h, l).translate(x, y, z).toNonIndexed(), c);

export type TruckMesh = { group: Group; body: Group; wheels: Mesh[]; dispose: () => void };

/** A truck facing -z (yaw 0), its wheels' bottoms at y 0. */
export function makeTruck(look: (typeof LOOKS)[number], wheelGeo: BufferGeometry, wheelMat: Material): TruckMesh {
    const up = WHEEL.r * 2 - 0.15, dark = '#22252b', glass = '#9ec5e0';
    const parts = [
        // the frame and the axles' housings
        box(1.2, 0.35, 4.6, 0, WHEEL.r + 0.1, 0, dark),
        box(2.2, 0.22, 0.3, 0, WHEEL.r, -WHEEL.along, dark), box(2.2, 0.22, 0.3, 0, WHEEL.r, WHEEL.along, dark),
        // the body: the bonnet, the cab, the bed, the bumpers
        box(2.3, 0.75, 1.6, 0, up + 0.38, -1.55, look.paint),
        box(2.3, 1.25, 1.5, 0, up + 0.62, 0, look.paint),
        box(2.1, 0.6, 1.2, 0, up + 0.9, -0.05, glass),
        box(2.3, 0.6, 1.9, 0, up + 0.3, 1.65, look.paint),
        box(2.5, 0.25, 0.25, 0, up + 0.1, -2.45, look.trim), box(2.5, 0.25, 0.25, 0, up + 0.1, 2.65, look.trim),
        // a stripe along each side, the roll bar and its lamps
        box(2.34, 0.18, 4.9, 0, up + 0.55, 0.05, look.trim),
        box(0.12, 0.9, 0.12, -1.0, up + 1.65, 1.0, dark), box(0.12, 0.9, 0.12, 1.0, up + 1.65, 1.0, dark), box(2.12, 0.12, 0.12, 0, up + 2.1, 1.0, dark),
        box(0.3, 0.22, 0.12, -0.6, up + 2.2, 0.93, '#fff3bf'), box(0.3, 0.22, 0.12, 0.6, up + 2.2, 0.93, '#fff3bf'),
        // the headlamps
        box(0.4, 0.2, 0.06, -0.8, up + 0.5, -2.36, '#fff9db'), box(0.4, 0.2, 0.06, 0.8, up + 0.5, -2.36, '#fff9db'),
    ];
    const geo = mergeGeometries(parts)!;
    for (const p of parts) p.dispose();
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
    const shell = new Mesh(geo, mat);
    shell.castShadow = true;
    const body = new Group();
    body.add(shell);
    const group = new Group();
    group.add(body);
    const wheels: Mesh[] = [];
    for (const along of [-WHEEL.along, WHEEL.along]) for (const side of [-WHEEL.side, WHEEL.side]) {
        const w = new Mesh(wheelGeo, wheelMat);
        w.position.set(side, WHEEL.r, along);
        w.castShadow = true;
        group.add(w);
        wheels.push(w);
    }
    return { group, body, wheels, dispose: () => { geo.dispose(); mat.dispose(); } };
}

/** The wheel shared by all: a tyre with a tread of blocks round it and a rim, turned to roll along z. */
export function makeWheel(): { geo: BufferGeometry; mat: Material } {
    const tyre = new CylinderGeometry(WHEEL.r, WHEEL.r, WHEEL.w, 18, 1).rotateZ(Math.PI / 2).toNonIndexed();
    const rim = new CylinderGeometry(WHEEL.r * 0.45, WHEEL.r * 0.45, WHEEL.w + 0.04, 10, 1).rotateZ(Math.PI / 2).toNonIndexed();
    const parts = [paint(tyre, '#1b1b1d'), paint(rim, '#b8bcc4')];
    // the tread: blocks round the tyre, so one sees it turn
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        parts.push(box(WHEEL.w * 0.92, 0.14, 0.3, 0, 0, 0, '#2b2b2e').rotateX(a).translate(0, Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r));
    }
    const geo = mergeGeometries(parts)!;
    for (const p of parts) p.dispose();
    return { geo, mat: new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }) };
}
