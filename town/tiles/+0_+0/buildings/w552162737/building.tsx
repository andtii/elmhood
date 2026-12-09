// Coop, Norra Esplanaden 7 (OSM w552162737): a one-storey supermarket block filling the space
// between Norra Esplanaden and Hantverksgatan.
//   - Walls: white render, with a tall ribbed white metal parapet above and a green stripe at its foot.
//   - The Norra Esplanaden front, south to north:
//       - Coop: dark poster windows, the opening hours and the entrance;
//       - Formhult: a big glazed shop with its black square sign;
//       - Longview: a restaurant with a black-fenced terrace.
//   - Green "coop" letters on the parapet at both ends of the front and on the Hantverksgatan side.
//   - A flat roof inside the parapet.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, TileWall, flatRoof, footprintUV, mansardFace, ringWalls, shopfront } from '../../kit.ts';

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

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, -24) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);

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
        w.plain(0, w.len, y(0.25), y(BAND), C.render);
        w.plain(0, w.len, low, y(0.25), C.plinth);
    }
    const inset = 0.18;
    const par = ring.map((p, i) => {
        const prev = ring[(i + ring.length - 1) % ring.length], next = ring[(i + 1) % ring.length];
        const n = (a: number[], b: number[]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
        const n0 = n(prev, p), n1 = n(p, next), k = 1 + n0[0] * n1[0] + n0[1] * n1[1];
        return [p[0] - (n0[0] + n1[0]) * inset / k, p[1] - (n0[1] + n1[1]) * inset / k] as [number, number];
    });
    for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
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
    // the parapet's coop letters, and the green stripe over the whole front
    const coop = (w: TileWall, a: number, size = 1.4) =>
        signs.add([w.at(a - size * 1.5, y(BAND + 0.75), 0.06), w.at(a + size * 1.5, y(BAND + 0.75), 0.06)], size, { bg: null, fg: '#139447', font: '"Arial Rounded MT Bold", "Helvetica Rounded", Arial, sans-serif', weight: '800', lines: [{ text: 'coop' }] });
    { const [w, a0] = run(22, -23.3, 22, -23.3); coop(w, a0); }
    { const [w, a0] = run(-27, -21.47, -27, -21.47); coop(w, a0); }

    // ---- the Hantverksgatan side: a white wall with two poster frames and the letters ----
    {
        const [w, a] = on(18, 23.38);
        coop(w, a, 1.2);
        for (const d of [-5, -1.6]) {
            w.block(a + d, a + d + 2.4, y(0.9), y(2.6), 0, 0.06, C.frame);
            w.block(a + d + 0.08, a + d + 2.32, y(0.98), y(2.52), 0.06, 0.07, new Color(d < -2 ? '#d9b44a' : '#c8553d'));
        }
        w.door(a - 9, y(0.05), 1.8, 2.6, { colour: new Color('#7d8084'), casing: C.frame, glazed: 0, crown: false });
    }
    // ---- the south side: the goods entrance and a few windows ----
    {
        const [w, a] = on(25.8, -10);
        w.door(a, y(0.05), 3.2, 3.0, { colour: new Color('#a7a9ab'), casing: C.frame, glazed: 0, crown: false });
        for (let k = 0; k < 6; k++) w.block(a - 1.6, a + 1.6, y(0.05 + k * 0.5), y(0.07 + k * 0.5), 0.02, 0.03, C.ribLine);
        const [w2, b] = on(25.8, -18);
        w2.door(b, y(0.05), 1.0, 2.2, { colour: new Color('#7d8084'), casing: C.frame, glazed: 0, crown: false });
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
