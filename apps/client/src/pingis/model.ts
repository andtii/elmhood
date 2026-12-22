// What an outdoor pingis table looks like (AGENTS.md section 56): our own drawing of the kind that
// stands in parks, a thick grey-blue top on two concrete feet, white lines round it and down the
// middle, and a steel net plate with holes in it; and a racket, red on one side, black on the other,
// on a light wooden handle. In the table's own frame: x along it (the ends at ±HALF_L), z across,
// y up from the ground, as pingis.ts has x, y and h.
import { CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type BufferGeometry } from 'three';
import { MeshBuilder, plainBox } from '@elmhood/town-kit';
import { HALF_L, HALF_W, NET, TOP } from '@elmhood/sports';

const LINE = 0.02;

/** The table (vertex colours), its net (a mesh of its own, see-through) and its solid. */
export function buildTable(): { geo: BufferGeometry; net: Mesh; solid: { vertices: Float32Array; indices: Uint32Array } } {
    const m = new MeshBuilder(), s = new MeshBuilder();
    const blue = new Color('#2d5f86'), white = new Color('#f1f1ea'), edge = new Color('#234a69');
    const concrete = new Color('#8d8b84'), dark = new Color('#6f6d67'), steel = new Color('#3b3f44');
    const t = TOP, th = 0.05;
    // the top: a slab, its playing face a shade lighter, the lines a hair above it
    plainBox(m, -HALF_L, HALF_L, t - th, t - 0.001, -HALF_W, HALF_W, edge, { top: blue });
    const y = t + 0.0015;
    const flat = (x0: number, x1: number, z0: number, z1: number) => m.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], white, [0, 1, 0]);
    flat(-HALF_L, HALF_L, -HALF_W, -HALF_W + LINE);
    flat(-HALF_L, HALF_L, HALF_W - LINE, HALF_W);
    flat(-HALF_L, -HALF_L + LINE, -HALF_W, HALF_W);
    flat(HALF_L - LINE, HALF_L, -HALF_W, HALF_W);
    flat(-HALF_L, HALF_L, -0.0015, 0.0015);
    // a white rim round the edge, as the painted ones have
    for (const sx of [-1, 1]) plainBox(m, sx * HALF_L - 0.004, sx * HALF_L + 0.004, t - th, t, -HALF_W, HALF_W, white);
    // two concrete feet, a slab across each, and a low beam between them
    for (const sx of [-1, 1]) {
        const x = sx * (HALF_L - 0.55);
        plainBox(m, x - 0.09, x + 0.09, 0, t - th, -HALF_W + 0.2, HALF_W - 0.2, concrete, { top: dark });
        plainBox(m, x - 0.2, x + 0.2, 0, 0.06, -HALF_W + 0.12, HALF_W - 0.12, dark);
    }
    plainBox(m, -HALF_L + 0.55, HALF_L - 0.55, 0.12, 0.24, -0.06, 0.06, dark);
    // the net's posts, steel, outside the table
    for (const sz of [-1, 1]) plainBox(m, -0.02, 0.02, t - 0.06, t + NET + 0.01, sz * (HALF_W + 0.03) - 0.02, sz * (HALF_W + 0.03) + 0.02, steel);
    // its top bar
    plainBox(m, -0.012, 0.012, t + NET - 0.012, t + NET + 0.008, -HALF_W - 0.03, HALF_W + 0.03, steel);
    // the solid: the top and the feet as one block, the net as a thin wall
    plainBox(s, -HALF_L, HALF_L, 0, t, -HALF_W, HALF_W, blue);
    plainBox(s, -0.02, 0.02, t, t + NET, -HALF_W - 0.05, HALF_W + 0.05, blue);
    const solid = s.trimesh();
    s.geometry().dispose();
    // the net: a perforated steel plate, holes on a small texture
    const W = 256, H = 32, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#2e3236'; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'destination-out';
    for (let yy = 4; yy < H - 2; yy += 6) for (let xx = (yy / 6) % 2 ? 5 : 2; xx < W; xx += 6) { c.beginPath(); c.arc(xx, yy, 1.9, 0, Math.PI * 2); c.fill(); }
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    const net = new Mesh(new PlaneGeometry(HALF_W * 2 + 0.04, NET - 0.012), new MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: DoubleSide, roughness: 0.5, metalness: 0.4 }));
    net.rotation.y = Math.PI / 2;
    net.position.set(0, t + (NET - 0.012) / 2, 0);
    return { geo: m.geometry(), net, solid };
}

/** A racket: the blade (red one side, black the other) with its handle down along -y, the blade's
 *  face across x. About life size; `scale` to show it larger. */
export function makeRacket(): { group: Group; dispose: () => void } {
    const g = new Group();
    const red = new MeshStandardMaterial({ color: '#c8262b', roughness: 0.7 });
    const black = new MeshStandardMaterial({ color: '#172038', roughness: 0.52 });
    const wood = new MeshStandardMaterial({ color: '#d9b77e', roughness: 0.6 });
    const bladeGeo = new CylinderGeometry(0.075, 0.075, 0.004, 28);
    const a = new Mesh(bladeGeo, red), b = new Mesh(bladeGeo, black), core = new Mesh(new CylinderGeometry(0.078, 0.078, 0.005, 28), wood);
    // the blade stands up, its face towards ±x, a little oval
    for (const [mesh, x] of [[a, 0.004], [core, 0], [b, -0.004]] as const) {
        mesh.rotation.z = Math.PI / 2;
        mesh.scale.set(1, 1, 1.08);
        mesh.position.set(x, 0.09, 0);
        g.add(mesh);
    }
    const handle = new Mesh(new CylinderGeometry(0.014, 0.016, 0.1, 10), wood);
    handle.position.set(0, -0.02, 0);
    handle.scale.set(0.75, 1, 1);
    g.add(handle);
    const stripe = new Mesh(new CylinderGeometry(.016, .017, .014, 12), red);
    stripe.position.y = -.046;
    g.add(stripe);
    return {
        group: g,
        dispose: () => { bladeGeo.dispose(); core.geometry.dispose(); stripe.geometry.dispose(); handle.geometry.dispose(); red.dispose(); black.dispose(); wood.dispose(); },
    };
}
