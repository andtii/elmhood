// The yellow-brick blocks of flats on the east side of Hantverksgatan: Handverksgatan 20 and 22A/B.
// They share one design but have different footprints, so the walls follow each building's own
// footprint and each building.tsx lists where its bays, balconies and entrances are.
//   - Yellow brick with white two-light windows, white downpipes, three storeys.
//   - Sage-green board-clad bays, standing a little proud of the brick, with wide window bands.
//   - Balconies with white solid parapets, the top one glazed, next to the bays.
//   - A flat roof with a wide eave and a white fascia.
// See each building's refs.md.
import { component } from 'sigx';
import { Color, Group, Mesh, ShapeUtils, Vector2 } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../apps/client/src/world/detail.ts';
import { TileWall } from './wall.ts';
import { Signs } from './signs.ts';

const C = {
    brick: new Color('#d89c56'),
    boards: new Color('#7f9073'),
    boardLine: new Color('#6c7c61'),
    frame: new Color('#efe9d8'),
    plinth: new Color('#8f8d88'),
    white: new Color('#f1f1ec'),
    glass: new Color('#59656d'),
    roof: new Color('#55585b'),
    door: new Color('#6e5b47'),
};
const F = 2.8, PL = 0.35, D = 0.45;

/** a side of the block: its outward direction in the building frame (u south, v west) */
export type Side = 'w' | 'e' | 'n' | 's';
export interface Feature {
    kind: 'bay' | 'balcony' | 'entrance';
    side: Side;
    /** along the side: u for w/e, v for n/s; entrance: from is the door centre */
    from: number;
    to?: number;
    label?: string;
}

const NORMAL: Record<Side, [number, number]> = { w: [0, 1], e: [0, -1], n: [-1, 0], s: [1, 0] };

export function brickFlats(features: Feature[]) {
    return component<BuildingDetailProps>((ctx) => {
        const g = ctx.props.gen;
        const f = LocalFrame.of(g);
        const { cx, cz, angle } = g.obb;
        const c = Math.cos(angle), sn = Math.sin(angle);
        const toUV = ([x, z]: [number, number]): [number, number] => [(x - cx) * c + (z - cz) * sn, -(x - cx) * sn + (z - cz) * c];
        const body = new MeshBuilder();
        const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };

        // the footprint ring in (u, v), wound so that the left normal of each edge points outward
        let ring = (g.footprint as [number, number][]).map(toUV);
        if (ring.length > 2 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) ring = ring.slice(0, -1);
        let area = 0;
        for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }
        if (area > 0) ring.reverse();

        const gs = Math.min(...ring.map(([u, v]) => ground(u, v)));
        const z0 = gs + PL, low = gs - 0.3;
        const y = (h: number) => z0 + h;
        const top = y(3 * F + 0.25);

        const signs = new Signs();
        const win: WindowOptions = { casing: C.frame, sash: C.frame, casingW: 0.07, transom: null, sashes: 2, crown: false, recess: 0.14 };
        const window = (w: TileWall, a: number, lv: number, wd = 1.2, h = 1.3, o: WindowOptions = win) => {
            const yy = y(lv * F + 0.8);
            w.window(a, yy, wd, h, o);
            w.block(a - wd / 2 - 0.04, a + wd / 2 + 0.04, yy - 0.05, yy, -0.02, 0.07, C.white);
        };

        interface Edge { w: TileWall; p: [number, number]; t: [number, number]; n: [number, number]; len: number }
        const edges: Edge[] = [];
        const allWalls: TileWall[] = [];
        for (let i = 0; i < ring.length; i++) {
            const p = ring[i], q = ring[(i + 1) % ring.length];
            const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
            if (len < 0.05) continue;
            const t: [number, number] = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
            const n: [number, number] = [-t[1], t[0]];
            const w = new TileWall(body, f, p[0], p[1], t[0], t[1], n[0], n[1], len);
            w.plain(0, len, y(0), top, C.brick);
            w.plain(0, len, low, y(0), C.plinth);
            edges.push({ w, p, t, n, len });
            allWalls.push(w);
        }
        /** the edge facing `side` that covers the coordinate x along it, and the a of x on it */
        const locate = (side: Side, x: number) => {
            const [nu, nv] = NORMAL[side];
            const along = side === 'w' || side === 'e' ? 0 : 1;
            let best: { e: Edge; a: number } | null = null, bestOut = -Infinity;
            for (const e of edges) {
                if (e.n[0] * nu + e.n[1] * nv < 0.95) continue;
                const s0 = e.p[along], s1 = e.p[along] + e.t[along] * e.len;
                if (x < Math.min(s0, s1) - 0.05 || x > Math.max(s0, s1) + 0.05) continue;
                const out = e.p[0] * nu + e.p[1] * nv;
                if (out > bestOut) { bestOut = out; best = { e, a: (x - e.p[along]) / e.t[along] }; }
            }
            return best;
        };

        const entrance = (w: TileWall, a: number, label?: string) => {
            w.door(a, y(0.02), 1.1, 2.2, { colour: C.door, casing: C.frame, glazed: 0.6, sash: C.frame, crown: false });
            w.window(a + 1.15, y(0.3), 0.7, 1.9, { ...win, sashes: 1 });
            w.block(a - 0.9, a + 1.6, y(2.45), y(2.6), 0, 1.1, C.white);
            if (label) signs.add([w.at(a + 0.9, y(2.95), 0.02), w.at(a + 1.5, y(2.95), 0.02)], 0.28, { bg: null, fg: '#3a3a3a', weight: '600', lines: [{ text: label }] });
        };
        const inBay = (ft: Feature) => features.find((x) => x.kind === 'bay' && x.side === ft.side && ft.from > Math.min(x.from, x.to ?? x.from) && ft.from < Math.max(x.from, x.to ?? x.from));

        // ---- the features: where they are on which wall ----
        const busy = new Map<TileWall, [number, number][]>();
        const mark = (w: TileWall, a0: number, a1: number) => { if (!busy.has(w)) busy.set(w, []); busy.get(w)!.push([Math.min(a0, a1), Math.max(a0, a1)]); };
        for (const ft of features) {
            const A = locate(ft.side, ft.from), B = ft.to !== undefined ? locate(ft.side, ft.to) : A;
            if (!A || !B || A.e !== B.e) continue;
            const e = A.e, w = e.w;
            const a0 = Math.min(A.a, B.a), a1 = Math.max(A.a, B.a);
            if (ft.kind === 'bay') {
                mark(w, a0 - 0.3, a1 + 0.3);
                // the bay's face: its own wall, D proud of the brick
                const o: [number, number] = [e.p[0] + e.t[0] * a0 + e.n[0] * D, e.p[1] + e.t[1] * a0 + e.n[1] * D];
                const bw = new TileWall(body, f, o[0], o[1], e.t[0], e.t[1], e.n[0], e.n[1], a1 - a0);
                allWalls.push(bw);
                bw.plain(0, a1 - a0, y(0), top, C.boards);
                bw.plain(0, a1 - a0, low, y(0), C.plinth);
                w.block(a0, a0 + 0.12, low, top, 0, D, C.boards);
                w.block(a1 - 0.12, a1, low, top, 0, D, C.boards);
                const bandW = Math.max(1.2, a1 - a0 - 0.9);
                const ent = features.find((x) => x.kind === 'entrance' && inBay(x) === ft);
                if (ent) entrance(bw, locate(ft.side, ent.from)!.a - a0 - 0.4, ent.label);
                for (let lv = 0; lv < 3; lv++) {
                    if (lv === 0 && ent) continue;
                    window(bw, (a1 - a0) / 2, lv, bandW, 1.45, { ...win, sashes: 3, casingW: 0.08 });
                }
                // the boards: a line every 0.2 m, split round the window bands
                for (let yy = y(0) + 0.2; yy < top - 0.05; yy += 0.2) {
                    const inBand = [0, 1, 2].some((lv) => yy > y(lv * F + 0.72) && yy < y(lv * F + 0.8 + 1.45 + 0.1));
                    if (inBand) {
                        const m0 = (a1 - a0 - bandW) / 2 - 0.05;
                        bw.block(0, m0, yy, yy + 0.02, 0, 0.012, C.boardLine);
                        bw.block(a1 - a0 - m0, a1 - a0, yy, yy + 0.02, 0, 0.012, C.boardLine);
                    } else bw.block(0, a1 - a0, yy, yy + 0.02, 0, 0.012, C.boardLine);
                }
                // white downpipes at the bay's corners
                for (const a of [a0 - 0.15, a1 + 0.15]) if (a > 0.1 && a < e.len - 0.1) w.block(a - 0.05, a + 0.05, low + 0.2, top, 0.04, 0.14, C.white);
            } else if (ft.kind === 'balcony') {
                mark(w, a0, a1);
                const depth = 1.5;
                for (let lv = 0; lv < 3; lv++) {
                    w.door(a0 + 0.9, y(lv * F + 0.02), 0.9, 2.1, { colour: C.frame, casing: C.frame, glazed: 0.85, sash: C.frame, crown: false });
                    if (a1 - a0 > 2.6) window(w, a1 - 0.9, lv, 1.0, 1.3);
                    if (lv === 0) continue;
                    const yb = y(lv * F);
                    w.block(a0, a1, yb - 0.2, yb, 0, depth, C.white);
                    w.block(a0, a1, yb, yb + 0.95, depth - 0.06, depth, C.white);
                    w.block(a0, a0 + 0.06, yb, yb + 0.95, 0, depth, C.white);
                    w.block(a1 - 0.06, a1, yb, yb + 0.95, 0, depth, C.white);
                    if (lv === 2) {
                        // the top balcony is glazed above its parapet, under a roof of its own
                        const yg = yb + 0.95, yt = y(3 * F) + 0.05;
                        w.block(a0 + 0.02, a1 - 0.02, yg, yt, depth - 0.045, depth - 0.035, C.glass);
                        for (let a = a0; a <= a1 + 1e-6; a += (a1 - a0) / 3) w.block(a - 0.03, a + 0.03, yg, yt, depth - 0.06, depth, C.white);
                        w.block(a0, a1, yt, yt + 0.12, 0, depth + 0.05, C.white);
                    }
                }
                // a fenced patio on the ground
                const gd = ground(e.p[0] + e.t[0] * (a0 + a1) / 2 + e.n[0] * 1.5, e.p[1] + e.t[1] * (a0 + a1) / 2 + e.n[1] * 1.5);
                w.block(a0, a1, gd - 0.05, y(0) - 0.02, 0, depth, C.plinth);
            } else {
                // an entrance in plain brick (one in a bay is drawn with the bay)
                if (inBay(ft)) continue;
                entrance(w, A.a, ft.label);
                mark(w, A.a - 0.8, A.a + 1.6);
            }
        }

        // ---- plain brick windows on every edge, kept clear of the features ----
        for (const e of edges) {
            const taken = busy.get(e.w) ?? [];
            const n = Math.floor((e.len - 1.0) / 3.0);
            if (n < 1) continue;
            const step = e.len / (n + 1);
            for (let i = 1; i <= n; i++) {
                const a = i * step;
                if (taken.some(([t0, t1]) => a > t0 - 0.8 && a < t1 + 0.8)) continue;
                for (let lv = 0; lv < 3; lv++) window(e.w, a, lv);
            }
        }

        // ---- the flat roof with a wide eave ----
        {
            const OV = 0.6, TH = 0.28;
            const N = ring.length;
            const nrm = (i: number): [number, number] => { const p = ring[i], q = ring[(i + 1) % N]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
            const off = ring.map((p, i) => {
                const n0 = nrm((i + N - 1) % N), n1 = nrm(i);
                const k = 1 + n0[0] * n1[0] + n0[1] * n1[1];
                const d = k > 0.2 ? OV / k : OV;
                return [p[0] + (n0[0] + n1[0]) * d, p[1] + (n0[1] + n1[1]) * d] as [number, number];
            });
            const contour = off.map(([u, v]) => new Vector2(u, v));
            const P = (i: number, yy: number): V3 => f.P(off[i][0], off[i][1], yy);
            for (const [a, b, cc] of ShapeUtils.triangulateShape(contour, [])) {
                for (const [q, r] of [[b, cc], [cc, b]]) {
                    body.tri(P(a, top + TH), P(q, top + TH), P(r, top + TH), C.roof, [0, 1, 0]);
                    body.tri(P(a, top), P(q, top), P(r, top), C.white, [0, -1, 0]);
                }
            }
            for (let i = 0; i < N; i++) {
                const j = (i + 1) % N, n = nrm(i);
                body.quad(P(i, top - 0.04), P(j, top - 0.04), P(j, top + TH), P(i, top + TH), C.white, f.N(n[0], n[1], 0));
            }
        }

        // ---- assemble ----------------------------------------------------------------------------
        for (const w of allWalls) w.done();
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = g.address ?? 'brick flats';
        const group = new Group();
        group.add(mesh, ...signs.meshes);
        ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
        return () => <primitive object={group} />;
    });
}
