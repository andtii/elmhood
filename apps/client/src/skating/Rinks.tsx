// The rinks in the world (rink.ts): a level pad with its edge banked down to the ground, white
// boards round it with a gate in each long side, four lamp posts that light it at night, and on
// top either the ice (a cold winter) or an asphalt court. Made once a rink's ground has loaded and
// the player is near, let go when far; the pad, its bank and the boards are solid (one trimesh
// each rink). The lamps are in the lamp map (sky/lamps.ts). Mounted inside <Physics>.
import { component } from 'sigx';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { useRapier } from '@sigx/three-rapier';
import { useTimedFrame } from '../meter/timing.ts';
import { addLamps, removeLamps, type Lamp } from '../sky/lamps.ts';
import { addFloor, heightAt, removeFloor } from '../world/terrain.ts';
import { me } from '../state.ts';
import { BOARD_H, edgeDistance, inGate, local, outline, padHeight, world, type Rink } from './rink.ts';
import { RINKS, skating } from './state.ts';
import { skateSounds } from './sound.ts';

/** A rink is made within this (m) of the player, let go beyond DROP. */
const NEAR = 350, DROP = 450;
/** The bank round the pad: this much wider than it is high, and the ground it ends in. */
const BANK = 2, POST = 7;

const ICE = new Color('#dbeaf3'), ICE_LINE = new Color('#c5413a'), COURT = new Color('#56595d'), COURT_LINE = new Color('#d8d6cf');
const BANK_C = new Color('#6c7344'), BOARD = new Color('#f2f1ec'), RAIL = new Color('#f2c230'), KICK = new Color('#2f5fb0');
const WOOD = new Color('#5d4a36'), HEAD = new Color('#2b2b30'), LIGHT = new Color('#fff4d6');

function box(m: MeshBuilder, x: number, z: number, y0: number, y1: number, hx: number, hz: number, ux: number, uz: number, c: Color) {
    // a box standing at (x, z), its x half-width along (ux, uz), its z half-width across
    const P = (a: number, b: number, y: number): V3 => [x + ux * a - uz * b, y, z + uz * a + ux * b];
    const q = (a: V3, b: V3, cc: V3, d: V3, n: V3) => m.quad(a, b, cc, d, c, n);
    q(P(-hx, -hz, y1), P(-hx, hz, y1), P(hx, hz, y1), P(hx, -hz, y1), [0, 1, 0]);
    q(P(-hx, -hz, y0), P(hx, -hz, y0), P(hx, -hz, y1), P(-hx, -hz, y1), [uz, 0, -ux]);
    q(P(hx, hz, y0), P(-hx, hz, y0), P(-hx, hz, y1), P(hx, hz, y1), [-uz, 0, ux]);
    q(P(hx, -hz, y0), P(hx, hz, y0), P(hx, hz, y1), P(hx, -hz, y1), [ux, 0, uz]);
    q(P(-hx, hz, y0), P(-hx, -hz, y0), P(-hx, -hz, y1), P(-hx, hz, y1), [-ux, 0, -uz]);
}

/** The surface: the rounded rectangle as a fan from the middle, and its markings a hair above. */
function surface(r: Rink, y: number, base: Color, line: Color): MeshBuilder {
    const m = new MeshBuilder(), o = outline(r, 1), up: V3 = [0, 1, 0];
    for (let i = 0; i < o.length; i++) {
        const a = o[i], b = o[(i + 1) % o.length];
        m.tri([r.x, y, r.z], [a.x, y, a.z], [b.x, y, b.z], base, up);
    }
    // the centre line and the circle in the middle
    const flat = (a0: number, b0: number, a1: number, b1: number, w: number) => {
        const [x0, z0] = world(r, a0, b0), [x1, z1] = world(r, a1, b1), l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l * w, nz = (x1 - x0) / l * w;
        m.quad([x0 - nx, y + 0.005, z0 - nz], [x1 - nx, y + 0.005, z1 - nz], [x1 + nx, y + 0.005, z1 + nz], [x0 + nx, y + 0.005, z0 + nz], line, up);
    };
    flat(0, -r.wid / 2 + 0.3, 0, r.wid / 2 - 0.3, 0.15);
    const R = Math.min(4.5, r.wid / 4);
    for (let i = 0; i < 32; i++) { const t0 = (i / 32) * Math.PI * 2, t1 = ((i + 1) / 32) * Math.PI * 2; flat(R * Math.cos(t0), R * Math.sin(t0), R * Math.cos(t1), R * Math.sin(t1), 0.06); }
    return m;
}

/** The pad's bank down to the ground, the boards and the lamp posts; null while the ground isn't there. */
function solid(r: Rink, y: number): { m: MeshBuilder; lamps: Lamp[] } | null {
    const m = new MeshBuilder(), o = outline(r, 1.5);
    // the bank: from the pad's edge out and down to the ground, as wide as twice its height
    const foot = o.map((p) => {
        let d = 0.5, g = heightAt(p.x, p.z);
        if (g == null) return null;
        for (let k = 0; k < 3; k++) {
            d = Math.max(0.5, (y - g) * BANK);
            const gg = heightAt(p.x + p.nx * d, p.z + p.nz * d);
            if (gg == null) return null;
            g = gg;
        }
        return { x: p.x + p.nx * d, z: p.z + p.nz * d, y: g - 0.15 };
    });
    if (foot.some((f) => !f)) return null;
    for (let i = 0; i < o.length; i++) {
        const j = (i + 1) % o.length, a = o[i], b = o[j], fa = foot[i]!, fb = foot[j]!;
        m.quad([a.x, y, a.z], [b.x, y, b.z], [fb.x, fb.y, fb.z], [fa.x, fa.y, fa.z], BANK_C, [a.nx, 1, a.nz]);
        // the boards, but not in the gates
        const mid = local(r, (a.x + b.x) / 2, (a.z + b.z) / 2);
        if (inGate(r, mid.a, mid.b)) continue;
        const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
        const ix = cx - a.nx * 0.03, iz = cz - a.nz * 0.03;
        box(m, ix, iz, y, y + 0.2, l / 2 + 0.01, 0.035, ux, uz, KICK);
        box(m, ix, iz, y + 0.2, y + BOARD_H - 0.06, l / 2 + 0.01, 0.03, ux, uz, BOARD);
        box(m, ix, iz, y + BOARD_H - 0.06, y + BOARD_H, l / 2 + 0.01, 0.05, ux, uz, RAIL);
    }
    // a lamp post off each corner, its arm out over the ice
    const lamps: Lamp[] = [];
    for (const [sa, sb] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        const [x, z] = world(r, sa * (r.len / 2 - r.corner * 0.3), sb * (r.wid / 2 + 1.2));
        const [hx, hz] = world(r, sa * (r.len / 2 - r.corner * 0.3), sb * (r.wid / 2 - 0.6));
        const ux = Math.cos(r.yaw), uz = Math.sin(r.yaw);
        box(m, x, z, y - 0.3, y + POST, 0.09, 0.09, ux, uz, WOOD);
        const ax = (x + hx) / 2, az = (z + hz) / 2;
        box(m, ax, az, y + POST - 0.12, y + POST - 0.04, 0.04, 0.95, ux, uz, WOOD);
        box(m, hx, hz, y + POST - 0.26, y + POST - 0.08, 0.2, 0.14, ux, uz, HEAD);
        box(m, hx, hz, y + POST - 0.29, y + POST - 0.26, 0.17, 0.11, ux, uz, LIGHT);
        lamps.push({ x: hx, y: y + POST - 0.3, z: hz, r: 26, k: 0.9 });
    }
    return { m, lamps };
}

type Made = { rink: Rink; group: Group; collider: number; ice: Mesh; court: Mesh };

export const Rinks = component((ctx) => {
    const root = new Group();
    root.name = 'rinks';
    const solidMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const iceMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.05 });
    iceMat.defines = { NO_WEATHER: '' };     // the ice is kept clear of snow
    const courtMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const rapier = useRapier();
    const made = new Map<string, Made>();

    const drop = (d: Made) => {
        const world = rapier.world;
        if (d.collider >= 0 && world) { const c = world.getCollider(d.collider); if (c) world.removeCollider(c, false); }
        d.group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
        d.group.removeFromParent();
        removeLamps(`rink-${d.rink.id}`);
        removeFloor(`rink-${d.rink.id}`);
        made.delete(d.rink.id);
    };

    let lookIn = 0;
    useTimedFrame('rinks', (_s, dt) => {
        skateSounds(dt);
        lookIn -= dt;
        if (lookIn > 0) return;
        lookIn = 0.5;
        const px = me.position.x, pz = me.position.z, R = rapier.rapier, world = rapier.world;
        for (const r of RINKS) {
            const d = Math.hypot(r.x - px, r.z - pz), have = made.get(r.id);
            if (have) {
                if (d > DROP) { drop(have); continue; }
                have.ice.visible = skating.ice; have.court.visible = !skating.ice;
                continue;
            }
            if (d > NEAR || !R || !world) continue;
            const y = padHeight(r, heightAt);
            if (y == null) continue;
            const s = solid(r, y);
            if (!s) continue;
            // the pad's top is solid too (the surface lies on it), then the bank and the boards
            const top = surface(r, y, COURT, COURT_LINE), col = new MeshBuilder();
            for (const b of [top, s.m]) for (const [to, from] of [[col.pos, b.pos], [col.col, b.col], [col.fa, b.fa], [col.fb, b.fb]] as const) for (const v of from) to.push(v);
            const tm = col.trimesh();
            const collider = world.createCollider(R.ColliderDesc.trimesh(tm.vertices, tm.indices)).handle;
            const group = new Group();
            const ice = new Mesh(surface(r, y + 0.01, ICE, ICE_LINE).geometry(), iceMat), court = new Mesh(top.geometry(), courtMat), rest = new Mesh(s.m.geometry(), solidMat);
            ice.receiveShadow = court.receiveShadow = rest.receiveShadow = true;
            rest.castShadow = true;
            ice.visible = skating.ice; court.visible = !skating.ice;
            group.add(ice, court, rest);
            root.add(group);
            addLamps(`rink-${r.id}`, s.lamps);
            // whoever lands on the rink (a jump, the map) stands on its pad, not in the ground under it
            addFloor(`rink-${r.id}`, (x, z) => (edgeDistance(r, x, z) <= 0.3 ? y : null));
            made.set(r.id, { rink: r, group, collider, ice, court });
        }
    });

    ctx.onUnmounted(() => {
        for (const d of [...made.values()]) drop(d);
        solidMat.dispose(); iceMat.dispose(); courtMat.dispose();
    });
    return () => <primitive object={root} />;
});
