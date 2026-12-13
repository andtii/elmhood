// What a shuffleboard table looks like (section 50): Two Guys' kind, a long dark brown wooden
// cabinet on slanted legs with a lighter panel, black gutters round a pale, speckled bed with sand
// on it, the lines and numbers at the far end; and its pucks, steel with a chrome rim, black for
// one side and red for the other, all eight in one instanced mesh. In the table's own frame: x
// across, y up from the floor, z along the bed (the thrower's end at -z), as pool's (pool/model.ts).
import { CanvasTexture, Color, CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type BufferGeometry } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { shufLines, SHUF_HW, SHUF_R } from '@elmhood/protocol';

/** The bed's top above the floor. */
export const SHUF_BED_Y = 0.8;
const GUTTER = 0.07;

function box(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: Color) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    const q = (a: V3, b: V3, c: V3, d: V3) => m.quad(a, b, c, d, col, [(a[0] + c[0]) / 2 - cx, (a[1] + c[1]) / 2 - cy, (a[2] + c[2]) / 2 - cz]);
    q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
    q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]);
}

/** The cabinet, gutters and legs (vertex colours), its solid, and the bed as a mesh of its own with
 *  its painted lines and speckles on a small texture. `len` the bed's length. */
export function buildShuffle(len: number, outerLen: number): { geo: BufferGeometry; bed: Mesh; solid: { vertices: Float32Array; indices: Uint32Array } } {
    const m = new MeshBuilder(), s = new MeshBuilder();
    const wood = new Color('#3b2416'), panel = new Color('#7a5232'), black = new Color('#0d0d0f'), chrome = new Color('#9a9a9a');
    const hl = Math.max(outerLen, len + 0.3) / 2, hw = SHUF_HW + GUTTER + 0.05, bed = SHUF_BED_Y, end = len / 2;
    // the gutters: black troughs along the sides and round the ends
    box(m, -SHUF_HW - GUTTER, -SHUF_HW, bed - 0.06, bed - 0.05, -hl + 0.03, hl - 0.03, black);
    box(m, SHUF_HW, SHUF_HW + GUTTER, bed - 0.06, bed - 0.05, -hl + 0.03, hl - 0.03, black);
    box(m, -hw, hw, bed - 0.06, bed - 0.05, end, hl - 0.03, black);
    box(m, -hw, hw, bed - 0.06, bed - 0.05, -hl + 0.03, -end, black);
    // the rails round them, the cabinet under it, the lighter panel along its sides
    box(m, -hw, -SHUF_HW - GUTTER, bed - 0.12, bed + 0.03, -hl, hl, wood);
    box(m, SHUF_HW + GUTTER, hw, bed - 0.12, bed + 0.03, -hl, hl, wood);
    box(m, -hw, hw, bed - 0.12, bed + 0.03, hl - 0.03, hl, wood);
    box(m, -hw, hw, bed - 0.12, bed + 0.03, -hl, -hl + 0.03, wood);
    box(m, -SHUF_HW, SHUF_HW, bed - 0.12, bed - 0.002, -end, end, wood);
    box(m, -hw + 0.02, hw - 0.02, bed - 0.3, bed - 0.12, -hl + 0.02, hl - 0.02, wood);
    for (const sx of [-1, 1]) box(m, sx * (hw - 0.02) - 0.004, sx * (hw - 0.02) + 0.004, bed - 0.27, bed - 0.15, -hl + 0.3, hl - 0.3, panel);
    // slanted legs, pairs every 1.4 m or so
    const pairs = Math.max(2, Math.round(len / 1.4));
    for (let i = 0; i < pairs; i++) {
        const z = -hl + 0.35 + ((2 * hl - 0.7) * i) / (pairs - 1);
        for (const sx of [-1, 1]) {
            const x0 = sx * (hw - 0.06), x1 = sx * (hw + 0.04);
            m.quad([x0 - 0.03, bed - 0.3, z - 0.03], [x0 + 0.03, bed - 0.3, z - 0.03], [x1 + 0.03, 0, z - 0.03], [x1 - 0.03, 0, z - 0.03], wood, [0, 0, -1]);
            m.quad([x0 - 0.03, bed - 0.3, z + 0.03], [x0 + 0.03, bed - 0.3, z + 0.03], [x1 + 0.03, 0, z + 0.03], [x1 - 0.03, 0, z + 0.03], wood, [0, 0, 1]);
            m.quad([x0 + 0.03, bed - 0.3, z - 0.03], [x0 + 0.03, bed - 0.3, z + 0.03], [x1 + 0.03, 0, z + 0.03], [x1 + 0.03, 0, z - 0.03], wood, [sx, 0, 0]);
        }
    }
    // the scoreboard's beads at the head end
    box(m, -0.12, 0.12, bed + 0.03, bed + 0.05, -hl + 0.005, -hl + 0.02, chrome);
    box(s, -hw, hw, 0, bed + 0.03, -hl, hl, wood);
    const solid = s.trimesh();
    s.geometry().dispose();
    // the bed: speckled, pale, the lines and numbers at the far end
    const W = 64, H = 1024, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#e3d7bd'; g.fillRect(0, 0, W, H);
    let r = 12345;
    for (let i = 0; i < 2500; i++) {
        r = (r * 48271) % 2147483647; const x = r % W;
        r = (r * 48271) % 2147483647; const y = r % H;
        g.fillStyle = i % 3 ? '#b9a98a' : '#8c7d62'; g.fillRect(x, y, 1, 1);
    }
    const yAt = (e: number) => (e / len) * H;   // e metres from the far end, from the top
    const [l3, l2, foul] = shufLines(len) as [number, number, number];
    g.fillStyle = '#7a1c1c';
    for (const e of [l3, l2, foul]) g.fillRect(0, yAt(e) - 1.5, W, 3);
    g.fillRect(0, H - yAt(foul) - 1.5, W, 3);
    g.font = 'bold 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('3', W / 2, yAt(l3 / 2));
    g.fillText('2', W / 2, yAt((l3 + l2) / 2));
    g.fillText('1', W / 2, yAt(l2 + 0.12));
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    const pg = new PlaneGeometry(2 * SHUF_HW, len);
    pg.rotateX(-Math.PI / 2);
    pg.rotateY(Math.PI);
    pg.translate(0, bed, 0);
    const bedMesh = new Mesh(pg, new MeshStandardMaterial({ map: tex, roughness: 0.55 }));
    return { geo: m.geometry(), bed: bedMesh, solid };
}

/** The eight pucks: one instanced mesh; `set` places puck i, `hide` the rest. */
export class Pucks {
    readonly mesh: InstancedMesh;
    private mat = new Matrix4();
    private n = 0;
    constructor() {
        const g = new CylinderGeometry(SHUF_R, SHUF_R, 0.026, 20, 1);
        g.translate(0, SHUF_BED_Y + 0.013, 0);
        this.mesh = new InstancedMesh(g, new MeshStandardMaterial({ roughness: 0.3, metalness: 0.6 }), 12);
        this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        this.mesh.frustumCulled = false;
        this.mesh.count = 0;
    }
    begin() { this.n = 0; }
    /** A puck of `side` at (x, y) on the table. */
    put(side: number, x: number, y: number) {
        if (this.n >= 12) return;
        this.mat.makeTranslation(x, 0, y);
        this.mesh.setMatrixAt(this.n, this.mat);
        this.mesh.setColorAt(this.n, side === 0 ? BLACK : RED);
        this.n++;
    }
    end() {
        this.mesh.count = this.n;
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
    dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardMaterial).dispose(); }
}
const BLACK = new Color('#1b1b1e'), RED = new Color('#b3202a');
/** A side's colour on the HUD. */
export const SIDE_COLOUR = ['#1b1b1e', '#b3202a'];
