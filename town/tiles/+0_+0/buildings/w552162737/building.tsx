// Coop, Norra Esplanaden 7 (OSM w552162737): a one-storey supermarket block filling the space
// between Norra Esplanaden and Hantverksgatan.
//   - Walls on the shop fronts' side: white render, with a tall ribbed white metal parapet above and a green stripe at its foot.
//   - The Norra Esplanaden front, south to north:
//       - Coop: dark poster windows, the opening hours and the entrance;
//       - Formhult: a big glazed shop with its black square sign;
//       - Longview: a restaurant with a black-fenced terrace.
//   - Green "coop" letters on the parapet at both ends of the front.
//   - The back towards Hantverksgatan (back.ts): brick and ribbed metal, the loading door, the staff's door.
//   - The side towards the car park (carpark.ts): the lean-to, the entrance under its canopy, two flagpoles.
//   - A flat roof inside the parapet.
// See refs.md. Its collider is the generated massing with the lean-to and the flagpoles.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { addBuilding, CladWall, LocalFrame, MeshBuilder, Signs, type GenBuilding, type TileWall, type Wall, createBuildingMaterial, flatRoof, footprintUV, frameBox, mansardFace, ringWalls, shopfront } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { environment } from '../../../../../apps/client/src/sky/environment.ts';
import { drawBack } from './back.ts';
import { carParkSolid, drawCarPark } from './carpark.ts';

const C = {
    render: new Color('#eceae4'),
    rib: new Color('#e4e3df'),
    ribLine: new Color('#cfcfcc'),
    plinth: new Color('#8b8b88'),
    green: new Color('#139447'),
    frame: new Color('#2a2c2e'),
    black: new Color('#1b1c1d'),
    band: new Color('#f0efeb'),
    roof: new Color('#56595c'),
};

const GLASS = 3.0, BAND = 3.6, PAR = 5.7;          // glazing top, the fascia band's top, the parapet's top

/** The walls towards the street behind and the car park: clad, and straight up. */
const clad = (w: TileWall) => w.nv > 0.9 || w.nu > 0.3;
/** Of those, the one behind the lean-to. */
const isWest = (w: TileWall) => w.nu > 0.9 && w.ov > 10;

export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(g);
    addBuilding(m, g);
    carParkSolid(m, f, ringWalls(new MeshBuilder(), f, footprintUV(g as never)).find(isWest)!);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, -24) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    // those with cladding go straight up; the others have the ribbed parapet
    const walls = ringWalls(body, f, ring).map((w) => (clad(w) ? new CladWall(body, f, w.ou, w.ov, w.tu, w.tv, w.nu, w.nv, w.len) : w));

    // the wall under a point (u, v) of the outline, and how far along it the point is
    const on = (u: number, v: number): [TileWall, number] => {
        let best: [TileWall, number] = [walls[0], 0], bd = Infinity;
        for (const w of walls) {
            const a = (u - w.ou) * w.tu + (v - w.ov) * w.tv, o = (u - w.ou) * w.nu + (v - w.ov) * w.nv;
            const d = Math.abs(o) + Math.max(0, -a, a - w.len);
            if (d < bd) { bd = d; best = [w, a]; }
        }
        return best;
    };
    // a run of the outline between two points on the same wall: [wall, a0, a1] with a0 < a1
    const run = (u0: number, v0: number, u1: number, v1: number): [TileWall, number, number] => {
        const [w, a0] = on(u0, v0), [, a1] = on(u1, v1);
        return [w, Math.min(a0, a1), Math.max(a0, a1)];
    };

    // ---- walls, the band and the ribbed parapet all round ----
    for (const w of walls) {
        if (clad(w)) continue;
        w.plain(0, w.len, y(0.25), y(BAND), C.render);
        w.plain(0, w.len, low, y(0.25), C.plinth);
    }
    const inset = 0.18;
    const par = ring.map((p, i) => {
        const prev = ring[(i + ring.length - 1) % ring.length], next = ring[(i + 1) % ring.length];
        const n = (a: number[], b: number[]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
        const n0 = n(prev, p), n1 = n(p, next), c = n0[0] * n1[0] + n0[1] * n1[1];
        const i0 = clad(walls[(i + ring.length - 1) % ring.length]!) ? 0 : inset, i1 = clad(walls[i]!) ? 0 : inset;
        const k0 = (i0 - i1 * c) / (1 - c * c), k1 = (i1 - i0 * c) / (1 - c * c);
        return [p[0] - n0[0] * k0 - n1[0] * k1, p[1] - n0[1] * k0 - n1[1] * k1] as [number, number];
    });
    for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        if (clad(walls[i]!)) continue;
        mansardFace(body, f, ring[i], ring[j], par[i], par[j], y(BAND + 0.3), y(PAR), C.rib, C.ribLine);
        const w = walls[i];
        w.block(0, w.len, y(BAND), y(BAND + 0.3), 0, 0.04, C.render);
        w.block(0, w.len, y(BAND + 0.32), y(BAND + 0.42), 0, 0.03, C.green);
    }
    flatRoof(body, f, par, y(PAR), 0.06, 0.08, C.rib, C.rib, C.rib);
    flatRoof(body, f, par, y(PAR - 0.6), -0.1, 0.05, C.roof, C.roof, C.roof);
    for (const [u, v] of [[-10, 0], [5, 8], [12, -10]]) frameBox(body, f, u, u + 2.2, v, v + 1.4, y(PAR - 0.55), y(PAR + 0.5), C.ribLine);

    const shop = { y0: y(0.05), glassTop: y(GLASS), band0: y(GLASS + 0.05), band1: y(BAND - 0.02), frame: C.frame, band: C.band, panel: C.black, pilaster: { width: 0.16, colour: C.frame }, bandOut: 0.55 };

    // ---- the Norra Esplanaden front ----
    // Coop: poster windows from the step to Formhult, and the main entrance in the south part
    {
        const [w, a0, a1] = run(25.6, -23.3, 11.6, -23.3);
        shopfront(body, w, a0 + 0.4, a1, { ...shop, bay: 3.2, doors: [a0 + 3.2] });
        signs.add([w.at(a0 + 5.6, y(1.4), 0.03), w.at(a0 + 8.6, y(1.4), 0.03)], 1.0, { bg: '#1b1c1d', fg: '#ffffff', weight: '700', lines: [{ text: 'Öppet' }, { text: '7–22' }] });
        const [s, b0, b1] = run(11.4, -21.42, -4.0, -21.42);
        shopfront(body, s, b0, b1, { ...shop, bay: 3.1 });
        const posters = ['#c96a3c', '#8e6a4a', '#1b1c1d', '#b5463a', '#6d8f3a'];
        for (let i = 0; i < 4; i++) {
            const a = b0 + 0.3 + i * ((b1 - b0) / 4), wd = (b1 - b0) / 4 - 0.6;
            s.block(a, a + wd, y(0.5), y(GLASS - 0.15), 0, 0.02, C.black);
            if (i !== 1) s.block(a + 0.4, a + wd - 0.4, y(0.9), y(GLASS - 0.6), 0.02, 0.03, new Color(posters[i]));
        }
        signs.add([s.at(b0 + 0.3 + (b1 - b0) / 4 + 0.2, y(1.9), 0.04), s.at(b0 + 0.3 + (b1 - b0) / 2 - 0.8, y(1.9), 0.04)], 0.75, { bg: null, fg: '#ffffff', weight: '700', lines: [{ text: 'Här finns nygräddat' }, { text: 'bröd varje dag.' }] });
        signs.add([s.at(b0 + 0.3 + (b1 - b0) / 4 + 0.6, y(0.95), 0.04), s.at(b0 + 0.3 + (b1 - b0) / 4 + 2.0, y(0.95), 0.04)], 0.4, { bg: null, fg: '#18a24c', font: '"Arial Rounded MT Bold", "Helvetica Rounded", Arial, sans-serif', weight: '800', lines: [{ text: 'coop' }] });
    }
    // Formhult
    {
        const [w, a0, a1] = run(-4.0, -21.42, -18.0, -21.42);
        shopfront(body, w, a0, a1, { ...shop, bay: 3.4, doors: [a1 - 1.2] });
        const a = a0 + 2.0;
        w.block(a - 0.75, a + 0.75, y(1.4), y(2.6), 0, 0.03, C.black);
        signs.add([w.at(a - 0.65, y(1.55), 0.04), w.at(a + 0.65, y(1.55), 0.04)], 0.9, { bg: null, fg: '#ffffff', weight: '500', lines: [{ text: 'form' }, { text: 'hult' }] });
    }
    // Longview: the restaurant at the north end, its terrace behind a black fence
    {
        const [w, a0, a1] = run(-18.0, -21.45, -31.9, -21.47);
        shopfront(body, w, a0, a1, { ...shop, bay: 2.8, doors: [a0 + 1.4] });
        signs.add([w.at(a0 + 3.0, y(GLASS + 0.12), 0.56), w.at(a1 - 1.0, y(GLASS + 0.12), 0.56)], 0.38, { bg: null, fg: '#1b1c1d', weight: '600', spacing: 0.08, lines: [{ text: 'restaurant · bar · take away' }] });
        w.block(a0 + 3.0, a0 + 6.6, y(1.0), y(2.6), 0, 0.03, C.black);
        signs.add([w.at(a0 + 3.2, y(1.5), 0.04), w.at(a0 + 6.4, y(1.5), 0.04)], 0.6, { bg: null, fg: '#f2f2ee', font: 'Georgia, serif', weight: '600', spacing: 0.1, lines: [{ text: 'LONGVIEW' }] });
        const D = 3.6, gAt = (a: number) => { const [u, v] = w.uv(a, D); return ground(u, v) - z0; };
        const gy = Math.max(gAt(a0 + 2.2), gAt(a1 - 0.3)), gb = Math.min(gAt(a0 + 2.2), gAt(a1 - 0.3), 0) - 0.1;
        w.block(a0 + 2.2, a1 - 0.3, y(gb), y(gy + 1.1), D, D + 0.06, C.black);
        for (const e of [a0 + 2.2, a1 - 0.36]) w.block(e, e + 0.06, y(gb), y(gy + 1.1), 0.6, D, C.black);
        for (let a = a0 + 3.2; a < a1 - 1; a += 2.6) {
            w.block(a - 0.03, a + 0.03, y(gy), y(gy + 2.3), D - 0.5, D - 0.44, C.frame);              // parasol pole
            const [pu, pv] = w.uv(a, D - 0.47);
            frameBox(body, f, pu - 0.9, pu + 0.9, pv - 0.9, pv + 0.9, y(gy + 2.3), y(gy + 2.35), new Color('#d9d4c8'));
        }
    }
    // the coop letters: on the parapet, and on the back
    const coop = (w: Wall, a: number, yy = y(BAND + 0.75), size = 1.4, out = 0.06) =>
        signs.add([w.at(a - size * 1.5, yy, out), w.at(a + size * 1.5, yy, out)], size, { bg: null, fg: '#139447', font: '"Arial Rounded MT Bold", "Helvetica Rounded", Arial, sans-serif', weight: '800', lines: [{ text: 'coop' }] });
    { const [w, a0] = run(22, -23.3, 22, -23.3); coop(w, a0); }
    { const [w, a0] = run(-27, -21.47, -27, -21.47); coop(w, a0); }

    // ---- the back, towards Hantverksgatan ----
    {
        const w = on(0, 23.38)[0] as CladWall;
        drawBack(body, w, signs, low, y(PAR), (a) => ground(...w.uv(a, 0.6)), coop);
    }
    // ---- the side towards the car park ----
    {
        const [west, door, ...rest] = walls.filter((w): w is CladWall => clad(w) && w !== on(0, 23.38)[0]);
        drawCarPark({ m: body, signs, low, top: y(PAR), ground, coop, yard: { m: body, solid: new MeshBuilder(), y: ctx.props.heightAt, month: Number(environment.date.slice(5, 7)) } }, f, west!, door!, rest);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Coop Norra Esplanaden';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
