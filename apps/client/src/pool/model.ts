// What a pool table looks like (section 49): a pub's 7 ft bar table, a boxy cabinet with wooden
// rails, cloth-covered cushions, six pockets and sights, three green enamel lamps in a row over it;
// the sixteen balls in one mesh (one draw call) with their colours, stripes and numbers on one
// small texture; the cue; the aim line. All in the table's own frame: x across, y up from the
// floor, z along the bed (the head at -z), so a group turned by the table's yaw puts it in town.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SRGBColorSpace, SphereGeometry, Vector3 } from 'three';
import { MeshBuilder, openBox, plainBox, type V3 } from '@elmhood/town-kit';
import { poolRails, POOL_CORNER, POOL_HL, POOL_HW, POOL_POCKETS, POOL_R, POOL_SIDE } from '@elmhood/protocol';
import { BED_Y } from './frame.ts';

/** The cushion's nose height over the bed, the rail's top over it, the rail's width. */
const NOSE = 0.036, TOP = 0.042, CUSH = 0.048;

/** A ring of quads between two circles (a lamp's shade, its cap): radius r0 at y0 to r1 at y1. */
function ring(m: MeshBuilder, cx: number, cz: number, r0: number, y0: number, r1: number, y1: number, col: Color, inward: boolean, n = 14) {
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const mid = (a + b) / 2, o: V3 = [Math.cos(mid) * (inward ? -1 : 1), 0, Math.sin(mid) * (inward ? -1 : 1)];
        m.quad([cx + ca * r0, y0, cz + sa * r0], [cx + cb * r0, y0, cz + sb * r0], [cx + cb * r1, y1, cz + sb * r1], [cx + ca * r1, y1, cz + sa * r1], col, o);
    }
}

export type TableLook = { length: number; width: number; cloth: string };

/** Where the lamps hang (z along the table) and how high their shades' rims are. */
export const LAMP_Z = [-0.62, 0, 0.62], LAMP_Y = BED_Y + 0.88;

/** The table and its lamps as one geometry (vertex colours), and its solid as a trimesh. */
export function buildTable(look: TableLook): { geo: BufferGeometry; lamps: BufferGeometry; solid: { vertices: Float32Array; indices: Uint32Array } } {
    const m = new MeshBuilder(), s = new MeshBuilder(), lm = new MeshBuilder();
    const cloth = new Color(look.cloth), cush = cloth.clone().multiplyScalar(0.82), wood = new Color('#3a2418'), dark = new Color('#24160f');
    const black = new Color('#08080a'), sight = new Color('#e8e0c8'), brass = new Color('#b8913f'), green = new Color('#1f5a3a'), white = new Color('#f4f1e6');
    const ow = Math.max(look.width, 2 * POOL_HW + 0.2) / 2, ol = Math.max(look.length, 2 * POOL_HL + 0.2) / 2;
    const bed = BED_Y, top = bed + TOP;
    // the bed
    m.quad([-POOL_HW, bed, -POOL_HL], [POOL_HW, bed, -POOL_HL], [POOL_HW, bed, POOL_HL], [-POOL_HW, bed, POOL_HL], cloth, [0, 1, 0]);
    // cushions along each rail, between the pockets' jaws
    for (const r of poolRails()) {
        const x0 = Math.min(r[0], r[2]), x1 = Math.max(r[0], r[2]), y0 = Math.min(r[1], r[3]), y1 = Math.max(r[1], r[3]);
        if (x0 === x1) { const o = x0 < 0 ? -CUSH : CUSH; openBox(m, Math.min(x0, x0 + o), Math.max(x0, x0 + o), bed - 0.01, bed + NOSE, y0, y1, cush); }
        else { const o = y0 < 0 ? -CUSH : CUSH; openBox(m, x0, x1, bed - 0.01, bed + NOSE, Math.min(y0, y0 + o), Math.max(y0, y0 + o), cush); }
    }
    // the wooden rails round it, cut back at the pockets
    const iw = POOL_HW + CUSH, il = POOL_HL + CUSH;
    const c = POOL_CORNER + 0.03, sd = POOL_SIDE + 0.02;
    openBox(m, -ow, -iw, bed - 0.12, top, -il + c, -sd, wood); openBox(m, -ow, -iw, bed - 0.12, top, sd, il - c, wood);
    openBox(m, iw, ow, bed - 0.12, top, -il + c, -sd, wood); openBox(m, iw, ow, bed - 0.12, top, sd, il - c, wood);
    openBox(m, -iw + c, iw - c, bed - 0.12, top, -ol, -il, wood); openBox(m, -iw + c, iw - c, bed - 0.12, top, il, ol, wood);
    // the pockets' blocks: wood round a black mouth
    for (let i = 0; i < 6; i++) {
        const [px, py] = POOL_POCKETS[i]!;
        const side = i >= 4, hx = side ? 0.075 : 0.1, hz = side ? 0.07 : 0.1;
        const x0 = px < 0 ? -ow : px - hx, x1 = px < 0 ? px + hx : ow;
        const z0 = side ? -hz : py < 0 ? -ol : py - hz, z1 = side ? hz : py < 0 ? py + hz : ol;
        openBox(m, x0, x1, bed - 0.12, top - 0.004, z0, z1, wood);
        const r = side ? 0.06 : 0.064;
        m.quad([px - r, top - 0.003, py - r], [px + r, top - 0.003, py - r], [px + r, top - 0.003, py + r], [px - r, top - 0.003, py + r], black, [0, 1, 0]);
        openBox(m, px - r * 0.8, px + r * 0.8, bed - 0.2, top - 0.0035, py - r * 0.8, py + r * 0.8, black);
    }
    // sights on the rails' tops
    const dot = (x: number, z: number) => m.quad([x - 0.008, top + 0.001, z - 0.008], [x + 0.008, top + 0.001, z - 0.008], [x + 0.008, top + 0.001, z + 0.008], [x - 0.008, top + 0.001, z + 0.008], sight, [0, 1, 0]);
    for (const k of [1, 2, 3, 5, 6, 7]) for (const sx of [-1, 1]) dot(sx * (iw + ow) / 2, -POOL_HL + (k * 2 * POOL_HL) / 8);
    for (const k of [1, 2, 3]) for (const sz of [-1, 1]) dot(-POOL_HW + (k * 2 * POOL_HW) / 4, sz * (il + ol) / 2);
    // the cabinet under it and its plinth
    openBox(m, -ow + 0.05, ow - 0.05, 0.12, bed - 0.12, -ol + 0.05, ol - 0.05, dark);
    openBox(m, -ow + 0.12, ow - 0.12, 0, 0.12, -ol + 0.12, ol - 0.12, wood);
    // the coin slot's plate at the foot
    openBox(m, -0.12, 0.12, bed - 0.42, bed - 0.26, ol - 0.051, ol - 0.04, brass);
    // three lamps on a bar: green enamel outside, white inside, brass caps (a mesh of their own: the
    // top view looks down past them)
    const bar = LAMP_Y + 0.42;
    plainBox(lm, -0.012, 0.012, bar, bar + 0.02, LAMP_Z[0]! - 0.1, LAMP_Z[2]! + 0.1, brass);
    for (const z of [-0.95, 0.95]) openBox(lm, -0.006, 0.006, bar + 0.02, bar + 0.9, z * 0.7 - 0.006, z * 0.7 + 0.006, brass);
    for (const z of LAMP_Z) {
        ring(lm, 0, z, 0.2, LAMP_Y, 0.07, LAMP_Y + 0.2, green, false);
        ring(lm, 0, z, 0.195, LAMP_Y + 0.002, 0.065, LAMP_Y + 0.198, white, true);
        ring(lm, 0, z, 0.07, LAMP_Y + 0.2, 0.03, LAMP_Y + 0.26, brass, false);
        openBox(lm, -0.006, 0.006, LAMP_Y + 0.26, bar, z - 0.006, z + 0.006, brass);
    }
    // what is solid: the table as a block up to the rails' top
    plainBox(s, -ow, ow, 0, top, -ol, ol, wood);
    const solid = s.trimesh();
    s.geometry().dispose();
    return { geo: m.geometry(), lamps: lm.geometry(), solid };
}

/** The bulbs under the shades: bright discs, lit day and night. */
export function bulbs(): Mesh {
    const g = new BufferGeometry(), pos: number[] = [], n = 12;
    for (const z of LAMP_Z) {
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, y = LAMP_Y + 0.12;
            pos.push(0, y, z, Math.cos(b) * 0.06, y, z + Math.sin(b) * 0.06, Math.cos(a) * 0.06, y, z + Math.sin(a) * 0.06);
        }
    }
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    return new Mesh(g, new MeshBasicMaterial({ color: '#fff4d6' }));
}

/** Each ball's colour (by number; 9-15 as 1-7 on white). */
const COLOURS = ['#f8f6ee', '#f2c418', '#1a4fb4', '#d4231f', '#5a2a86', '#f07a1a', '#1d7a3a', '#7a1f22', '#111111'];

/** The balls' texture: a 4 x 4 grid of cells, ball n in cell n; across a cell is round the ball. */
function atlas(): CanvasTexture {
    const S = 128, cv = document.createElement('canvas');
    cv.width = cv.height = S * 4;
    const g = cv.getContext('2d')!;
    for (let n = 0; n < 16; n++) {
        const x = (n % 4) * S, y = Math.floor(n / 4) * S, col = COLOURS[n > 8 ? n - 8 : n]!;
        g.fillStyle = n > 8 || n === 0 ? COLOURS[0]! : col;
        g.fillRect(x, y, S, S);
        if (n > 8) { g.fillStyle = col; g.fillRect(x, y + S * 0.28, S, S * 0.44); }
        if (n === 0) { g.fillStyle = '#c23a3a'; for (const u of [0.25, 0.75]) { g.beginPath(); g.arc(x + u * S, y + S / 2, S * 0.025, 0, Math.PI * 2); g.fill(); } continue; }
        for (const u of [0.25, 0.75]) {
            g.fillStyle = '#fbfaf4';
            g.beginPath(); g.ellipse(x + u * S, y + S / 2, S * 0.09, S * 0.17, 0, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#111';
            g.font = `bold ${Math.round(S * 0.2)}px system-ui, sans-serif`;
            g.textAlign = 'center'; g.textBaseline = 'middle';
            g.save(); g.translate(x + u * S, y + S / 2); g.scale(0.55, 1); g.fillText(String(n), 0, 1); g.restore();
        }
    }
    const t = new CanvasTexture(cv);
    t.colorSpace = SRGBColorSpace;
    return t;
}

/** The sixteen balls as one mesh: `set` puts ball n at (x, y) on the bed turned by its own roll;
 *  balls not set this frame are hidden (in a pocket). */
export class BallSet {
    readonly mesh: Mesh;
    private base: SphereGeometry;
    private pos: Float32Array;
    private nor: Float32Array;
    private bp: ArrayLike<number>;
    private bn: ArrayLike<number>;
    private per: number;
    private rot: Quaternion[] = [];
    private at: { x: number; y: number; on: boolean }[] = [];
    private shown = 0;
    private changed = 0;
    private tex: CanvasTexture;
    private q = new Quaternion();
    private v = new Vector3();
    private axis = new Vector3();

    constructor(lit?: (m: MeshStandardMaterial, k: number) => void) {
        this.base = new SphereGeometry(POOL_R, 18, 12);
        const bp = this.base.getAttribute('position'), bn = this.base.getAttribute('normal'), bu = this.base.getAttribute('uv');
        const idx = this.base.getIndex()!;
        this.per = bp.count;
        this.bp = bp.array; this.bn = bn.array;
        const g = new BufferGeometry();
        this.pos = new Float32Array(this.per * 16 * 3);
        this.nor = new Float32Array(this.per * 16 * 3);
        const uv = new Float32Array(this.per * 16 * 2), index: number[] = [];
        for (let n = 0; n < 16; n++) {
            const cx = (n % 4) / 4, cy = 1 - (Math.floor(n / 4) + 1) / 4;
            for (let i = 0; i < this.per; i++) {
                uv[(n * this.per + i) * 2] = cx + (0.004 + bu.getX(i) * 0.992) / 4;
                uv[(n * this.per + i) * 2 + 1] = cy + (0.004 + bu.getY(i) * 0.992) / 4;
            }
            for (let i = 0; i < idx.count; i++) index.push(idx.getX(i) + n * this.per);
            // a ball starts with its number up and a little turned, so they don't all look alike
            this.rot.push(new Quaternion().setFromAxisAngle(new Vector3(1, 0.3 * (n % 3), 0.2).normalize(), -Math.PI / 2 + n * 0.37));
            this.at.push({ x: 0, y: 0, on: false });
        }
        g.setAttribute('position', new BufferAttribute(this.pos, 3));
        g.setAttribute('normal', new BufferAttribute(this.nor, 3));
        g.setAttribute('uv', new BufferAttribute(uv, 2));
        g.setIndex(index);
        this.tex = atlas();
        const mat = new MeshStandardMaterial({ map: this.tex, roughness: 0.22, metalness: 0 });
        lit?.(mat, 0.3);
        this.mesh = new Mesh(g, mat);
        this.mesh.frustumCulled = false;
    }

    /** Ball n at (x, y) on the table: rolled from where it was by the way it went. */
    set(n: number, x: number, y: number) {
        const a = this.at[n]!;
        this.shown |= 1 << n;
        if (a.on && a.x === x && a.y === y) return;
        this.changed |= 1 << n;
        if (a.on) {
            const dx = x - a.x, dz = y - a.y, d = Math.hypot(dx, dz);
            if (d > 1e-6 && d < 0.5) {
                this.axis.set(dz, 0, -dx).normalize();
                this.q.setFromAxisAngle(this.axis, d / POOL_R);
                this.rot[n]!.premultiply(this.q);
            }
        }
        a.x = x; a.y = y; a.on = true;
    }

    /** Writes this frame's balls into the mesh (call after the `set`s). */
    commit() {
        const p = this.pos, nr = this.nor, per = this.per, v = this.v;
        for (let n = 0; n < 16; n++) {
            const o = n * per * 3, a = this.at[n]!;
            const bit = 1 << n;
            if (!(this.shown & bit)) {
                if (!a.on) continue;
                this.changed |= bit;
                a.on = false;
                for (let i = 0; i < per * 3; i++) { p[o + i] = 0; nr[o + i] = 0; }
                continue;
            }
            if (!(this.changed & bit)) continue;
            const q = this.rot[n]!;
            for (let i = 0; i < per; i++) {
                v.set(this.bp[i * 3]!, this.bp[i * 3 + 1]!, this.bp[i * 3 + 2]!).applyQuaternion(q);
                p[o + i * 3] = v.x + a.x; p[o + i * 3 + 1] = v.y + BED_Y + POOL_R; p[o + i * 3 + 2] = v.z + a.y;
                v.set(this.bn[i * 3]!, this.bn[i * 3 + 1]!, this.bn[i * 3 + 2]!).applyQuaternion(q);
                nr[o + i * 3] = v.x; nr[o + i * 3 + 1] = v.y; nr[o + i * 3 + 2] = v.z;
            }
        }
        this.shown = 0;
        if (!this.changed) return false;
        this.changed = 0;
        const g = this.mesh.geometry;
        g.getAttribute('position').needsUpdate = true;
        g.getAttribute('normal').needsUpdate = true;
        return true;
    }

    dispose() { this.base.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardMaterial).dispose(); this.tex.dispose(); }
}

/** The cue: a tapered stick, its tip at the origin pointing along -z, maple with a dark butt. */
export function cueStick(): Mesh {
    // Place rings on either side of the tip, ferrule and wrap, so the vertex
    // colours do not interpolate all the way from blue to brown.
    const rings = [0, .011, .013, .029, .031, .898, .902, 1.45];
    const g = new CylinderGeometry(0.0065, 0.0145, 1.45, 10, rings.length - 1);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, 0.725);
    const col = new Float32Array(g.getAttribute('position').count * 3), pz = g.getAttribute('position');
    for (let i = 0; i < pz.count; i++) {
        const old = pz.getZ(i);
        const z = rings[Math.round(old * (rings.length - 1) / 1.45)]!;
        const scale = (.0065 + .008 * z / 1.45) / (.0065 + .008 * old / 1.45);
        pz.setXYZ(i, pz.getX(i) * scale, pz.getY(i) * scale, z);
        const c = z < 0.012 ? [0.25, 0.4, 0.75] : z < 0.03 ? [0.95, 0.95, 0.92] : z < 0.9 ? [0.86, 0.72, 0.5] : [0.16, 0.08, 0.05];
        col[i * 3] = c[0]!; col[i * 3 + 1] = c[1]!; col[i * 3 + 2] = c[2]!;
    }
    g.setAttribute('color', new BufferAttribute(col, 3));
    return new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
}

/** The aim line: ribbons just over the bed, white on a dark edge so they read on any cloth, and
 *  the ghost ball as a ring. One mesh for each colour; `aimLine` writes them every frame. */
export class AimLine {
    readonly group = new Group();
    private dark: Mesh;
    private light: Mesh;
    private static MAX = 48;
    /** `wide`: how many times pool's width the line is drawn (a bowling lane is seen from far off). */
    constructor(private readonly wide = 1) {
        const mk = (colour: string, opacity: number, y: number) => {
            const g = new BufferGeometry();
            g.setAttribute('position', new BufferAttribute(new Float32Array(AimLine.MAX * 6 * 3), 3));
            g.setDrawRange(0, 0);
            const m = new Mesh(g, new MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, side: DoubleSide }));
            m.frustumCulled = false;
            m.renderOrder = 2;
            m.position.y = y;
            return m;
        };
        this.dark = mk('#000000', 0.55, BED_Y + 0.003);
        this.light = mk('#ffffff', 0.95, BED_Y + 0.0045);
        this.group.add(this.dark, this.light);
    }
    /** Segments [x0, y0, x1, y1] on the table and the ghost ball's middle (or null). */
    set(segs: number[][], ghost: [number, number] | null) {
        const lines = [...segs];
        if (ghost) {
            const n = 20;
            for (let i = 0; i < n; i++) {
                const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
                lines.push([ghost[0] + Math.cos(a0) * POOL_R, ghost[1] + Math.sin(a0) * POOL_R, ghost[0] + Math.cos(a1) * POOL_R, ghost[1] + Math.sin(a1) * POOL_R]);
            }
        }
        this.write(this.dark, lines, 0.0055 * this.wide);
        this.write(this.light, lines, 0.0022 * this.wide);
    }
    hide() { this.dark.geometry.setDrawRange(0, 0); this.light.geometry.setDrawRange(0, 0); }
    private write(m: Mesh, lines: number[][], w: number) {
        const a = m.geometry.getAttribute('position') as BufferAttribute, arr = a.array as Float32Array;
        let k = 0;
        for (const l of lines) {
            if (k >= AimLine.MAX) break;
            const [x0, z0, x1, z1] = l as [number, number, number, number];
            let dx = x1 - x0, dz = z1 - z0;
            const len = Math.hypot(dx, dz) || 1;
            // a little longer at both ends, so the ring's pieces join
            dx /= len; dz /= len;
            const ax = x0 - dx * w * 0.5, az = z0 - dz * w * 0.5, bx = x1 + dx * w * 0.5, bz = z1 + dz * w * 0.5;
            const nx = -dz * w, nz = dx * w;
            arr.set([ax - nx, 0, az - nz, bx - nx, 0, bz - nz, bx + nx, 0, bz + nz, ax - nx, 0, az - nz, bx + nx, 0, bz + nz, ax + nx, 0, az + nz], k * 18);
            k++;
        }
        m.geometry.setDrawRange(0, k * 6);
        a.needsUpdate = true;
    }
    dispose() { for (const m of [this.dark, this.light]) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); } }
}

/** A group for one table, turned and placed in town. */
export function tableGroup(x: number, y: number, z: number, yaw: number): Group {
    const g = new Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    return g;
}
