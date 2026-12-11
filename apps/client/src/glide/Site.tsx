// What the game puts on Vattentornet's roof (the tower itself is tile +2_-1's landmark): the lift's
// cabin with its door and sign, the rack with two parachute packs and a pair of wings, a windsock
// on the rim, a lamp over the cabin's door, and what is solid of them.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, bar, frameBox } from '@elmhood/town-kit';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { CABIN, RACK, ROOF_R, ROOF_Y, round } from './site.ts';

const WHITE = new Color('#eceee6'), TRIM = new Color('#a9adad'), ROOFING = new Color('#5d6062'), DOOR = new Color('#6f777c');
const GLASS = new Color('#3b4650'), GALV = new Color('#9ea4a7'), PACK = new Color('#3a7bd5'), STRAP = new Color('#2e3a5c');
const WING = new Color('#d8402f'), WING_TIP = new Color('#f6efe4'), SOCK = new Color('#f07a2a');
const LAMP = 'vattentornet-tak';
/** The visible roofing lies a little under the collider's top. */
const SKIN = -0.2;

function build(m: MeshBuilder, solid: MeshBuilder, signs: SignSheet) {
    {   // the cabin: the lift's machine room and its door, facing out (u)
        const c = round(CABIN.r, CABIN.at), f = new LocalFrame(c.x, c.z, CABIN.at, ROOF_Y);
        const d = CABIN.d / 2, w = CABIN.w / 2, h = CABIN.h;
        frameBox(m, f, -d, d, -w, w, SKIN, h, WHITE);
        frameBox(m, f, -d - 0.1, d + 0.16, -w - 0.1, w + 0.1, h, h + 0.12, ROOFING);
        frameBox(m, f, d, d + 0.03, -0.5, 0.5, 0, 2.08, TRIM);
        frameBox(m, f, d + 0.03, d + 0.05, -0.44, 0.44, 0.02, 2.02, DOOR);
        frameBox(m, f, d + 0.05, d + 0.06, -0.24, 0.24, 1.2, 1.85, GLASS);
        frameBox(m, f, d + 0.05, d + 0.11, 0.3, 0.36, 0.95, 1.1, GALV);   // the handle
        // a little window on each side
        for (const s of [-1, 1]) frameBox(m, f, -0.3, 0.3, s * w - 0.01, s * w + 0.01, 1.3, 1.8, GLASS);
        signs.add(f.P(d + 0.07, 0.42, 2.12), f.P(d + 0.07, -0.42, 2.12), 0.22, { text: 'HISS', fg: '#f6efe4', bg: '#2e3a5c', weight: '700' });
        frameBox(solid, f, -d, d + 0.05, -w, w, -0.2, h + 0.12, WHITE);
        addLamps(LAMP, [{ ...(([x, , z]) => ({ x, z }))(f.P(d + 0.5, 0, 0)), y: ROOF_Y + 2.4, r: 9, k: 0.7 }]);
    }
    {   // the rack: two posts and a bar, two packs and a pair of wings on hooks, facing out (u)
        const c = round(RACK.r, RACK.at), f = new LocalFrame(c.x, c.z, RACK.at, ROOF_Y);
        const w = RACK.w / 2;
        for (const v of [-w, w]) { frameBox(m, f, -0.04, 0.04, v - 0.04, v + 0.04, SKIN, 1.9, GALV); frameBox(m, f, -0.25, 0.25, v - 0.05, v + 0.05, SKIN, SKIN + 0.05, GALV); }
        frameBox(m, f, -0.04, 0.04, -w, w, 1.82, 1.9, GALV);
        for (const v of [-0.5, -0.05]) {   // the packs
            frameBox(m, f, 0.06, 0.24, v - 0.17, v + 0.17, 1.0, 1.55, PACK);
            frameBox(m, f, 0.05, 0.25, v - 0.18, v + 0.18, 1.45, 1.58, STRAP);
            for (const s of [-0.12, 0.12]) frameBox(m, f, 0.24, 0.27, v + s - 0.025, v + s + 0.025, 0.95, 1.6, STRAP);
        }
        {   // the wings, folded, hanging on the right
            const v = 0.45;
            frameBox(m, f, 0.05, 0.1, v - 0.13, v + 0.13, 0.9, 1.8, STRAP);
            for (const s of [-1, 1]) {
                const p = (a: number, y: number) => f.P(0.12, v + s * a, y);
                m.quad(p(0.05, 1.75), p(0.42, 1.15), p(0.42, 0.95), p(0.05, 1.05), WING, f.N(1, 0, 0));
                m.quad(p(0.05, 1.75), p(0.05, 1.05), p(0.42, 0.95), p(0.42, 1.15), WING, f.N(-1, 0, 0));
                m.quad(p(0.42, 1.15), p(0.5, 1.0), p(0.5, 0.9), p(0.42, 0.95), WING_TIP, f.N(1, 0, 0));
                m.quad(p(0.42, 1.15), p(0.42, 0.95), p(0.5, 0.9), p(0.5, 1.0), WING_TIP, f.N(-1, 0, 0));
            }
        }
        signs.add(f.P(0.06, w - 0.05, 2.12), f.P(0.06, -w + 0.05, 2.12), 0.2, { text: 'FALLSKÄRM · VINGAR', fg: '#2e3a5c', bg: '#f2c14e', weight: '700' });
        for (const v of [-w, w]) frameBox(m, f, 0.04, 0.06, v - 0.03, v + 0.03, 1.9, 2.24, GALV);
        for (const v of [-w, w]) frameBox(solid, f, -0.08, 0.08, v - 0.08, v + 0.08, -0.2, 1.9, GALV);
    }
    {   // the windsock on the rim, blowing towards the south-east
        const at = 95 * Math.PI / 180, c = round(ROOF_R - 0.25, at), f = new LocalFrame(c.x, c.z, 0, ROOF_Y);
        bar(m, f.P(0, 0, SKIN), f.P(0, 0, 2.4), 0.03, GALV, 5);
        const dir = -2.4, ring = 0.2, len = 1.3;
        for (let i = 0; i < 4; i++) {
            const a0 = (i / 4) * len, a1 = ((i + 1) / 4) * len, r0 = ring * (1 - 0.45 * (i / 4)), r1 = ring * (1 - 0.45 * ((i + 1) / 4));
            const col = i % 2 ? WING_TIP : SOCK, droop = (a: number) => -0.12 * (a / len) ** 2;
            for (let k = 0; k < 8; k++) {
                const t0 = (k / 8) * Math.PI * 2, t1 = ((k + 1) / 8) * Math.PI * 2;
                const P = (a: number, r: number, t: number) => f.P(Math.cos(dir) * a - Math.sin(dir) * r * Math.cos(t), Math.sin(dir) * a + Math.cos(dir) * r * Math.cos(t), 2.25 + droop(a) + r * Math.sin(t));
                const n = f.N(-Math.sin(dir) * Math.cos((t0 + t1) / 2), Math.cos(dir) * Math.cos((t0 + t1) / 2), Math.sin((t0 + t1) / 2));
                m.quad(P(a0, r0, t0), P(a1, r1, t0), P(a1, r1, t1), P(a0, r0, t1), col, n);
            }
        }
    }
}

export const GlideSite = component((ctx) => {
    const m = new MeshBuilder(), solid = new MeshBuilder(), signs = new SignSheet();
    build(m, solid, signs);
    const col = solid.trimesh();
    const geo = m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const mesh = new Mesh(geo, mat), sheet = signs.build();
    mesh.castShadow = mesh.receiveShadow = true;
    const root = new Group();
    root.name = 'vattentornet-tak';
    root.add(mesh, ...(sheet ? [sheet] : []));
    ctx.onUnmounted(() => { removeLamps(LAMP); signs.dispose(); geo.dispose(); mat.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
