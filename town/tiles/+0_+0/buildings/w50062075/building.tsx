// Älmhults station, as it looks today (2026): red render with cream trim and quoins, a long
// dark standing-seam metal roof, two cross gables on the town side (south: three tall
// segment-headed windows, "Jacobs"; north: three round-arched windows), a dormer row on the
// south wing, many chimneys, and a raised stone terrace with steps and black railings along the
// town facade. See refs.md. The south end is the waiting hall (vänthallen), open to walk into
// through a sliding glass door from the square (hall.ts, ../../halls.ts): this file draws its
// room and exports the station's collider with the hall hollowed out.
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { component } from 'sigx';
import {
    Color, DoubleSide, Group, Float32BufferAttribute, Mesh, MeshStandardMaterial, type BufferGeometry, type CanvasTexture,
} from 'three';
import { lowestRound, footprintUV, MeshBuilder, canvasPicture, type GenBuilding, type V3 } from '@elmhood/town-kit';
import { GABLE_N, GABLE_S, GABLE_W, hallLayout, stationFrame, TERRACE_D, TERRACE_H, townBays, WALL_H, WALL_T } from './hall.ts';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    render: new Color('#a9503c'),
    cream: new Color('#eadcb8'),
    plinth: new Color('#8d8a83'),
    terrace: new Color('#a3a09a'),
    roof: new Color('#3d4246'),
    seam: new Color('#33383c'),
    frame: new Color('#3b3a33'),
    door: new Color('#4a2c1e'),
    chimney: new Color('#2f2d2c'),
    soffit: new Color('#c9b993'),
    iron: new Color('#1c1d1e'),
};

const ROOF_H = 4.3;
const OVER = 0.5;

// u positions (metres along the ridge, + = south) read off the photos and the OSM steps
const STEPS = [11.7, -5.7, -21];
const PILASTERS = [-17.5, -6.5, 4.5, 17.5];

export default component<BuildingDetailProps>((ctx) => {
    const shown = new Group();
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); });
    // built a part a frame (world/steps.ts): it is a lot for one
    void inParts(ctx, shown, (function* () {
        const g = ctx.props.gen;
        const { cx, cz, angle, len, wid } = g.obb;
        const L = len / 2, W = wid / 2, y0 = g.base;
        const c = Math.cos(angle), s = Math.sin(angle);
        // local frame: u along the ridge (+ = south), v across (+ = west / track side), y up
        const P = (u: number, v: number, y: number): V3 => [cx + u * c - v * s, y0 + y, cz + u * s + v * c];
        const N = (u: number, v: number, y: number): V3 => [u * c - v * s, y, u * s + v * c];
        const hall = hallLayout(g);
        const HD0 = hall.door - hall.doorW / 2, HD1 = hall.door + hall.doorW / 2, HDT = hall.floor + hall.doorH;
        const stairs = [...STEPS, hall.door]; // steps up to the terrace (and breaks in its railing)

        const body = new MeshBuilder();
        const glass = new MeshBuilder();
        const signs: { geo: BufferGeometry; tex: CanvasTexture }[] = [];

        const box = (m: MeshBuilder, u0: number, u1: number, v0: number, v1: number, a: number, b: number, col: Color) => {
            const p = P;
            m.quad(p(u0, v0, b), p(u1, v0, b), p(u1, v1, b), p(u0, v1, b), col, N(0, 0, 1));
            m.quad(p(u0, v0, a), p(u1, v0, a), p(u1, v1, a), p(u0, v1, a), col, N(0, 0, -1));
            m.quad(p(u0, v0, a), p(u1, v0, a), p(u1, v0, b), p(u0, v0, b), col, N(0, -1, 0));
            m.quad(p(u0, v1, a), p(u1, v1, a), p(u1, v1, b), p(u0, v1, b), col, N(0, 1, 0));
            m.quad(p(u0, v0, a), p(u0, v1, a), p(u0, v1, b), p(u0, v0, b), col, N(-1, 0, 0));
            m.quad(p(u1, v0, a), p(u1, v1, a), p(u1, v1, b), p(u1, v0, b), col, N(1, 0, 0));
        };

        /** A wall plane through (ou, ov), running along (tu, tv), facing (nu, nv). */
        const facade = (ou: number, ov: number, tu: number, tv: number, nu: number, nv: number) => {
            const at = (a: number, y: number, out: number) => P(ou + tu * a + nu * out, ov + tv * a + nv * out, y);
            const n = N(nu, nv, 0);
            const rect = (m: MeshBuilder, a0: number, a1: number, ya: number, yb: number, out: number, col: Color) =>
                m.quad(at(a0, ya, out), at(a1, ya, out), at(a1, yb, out), at(a0, yb, out), col, n);
            const block = (a0: number, a1: number, ya: number, yb: number, depth: number, col: Color) => {
                rect(body, a0, a1, ya, yb, depth, col);
                body.quad(at(a0, yb, 0), at(a1, yb, 0), at(a1, yb, depth), at(a0, yb, depth), col, N(0, 0, 1));
                body.quad(at(a0, ya, 0), at(a1, ya, 0), at(a1, ya, depth), at(a0, ya, depth), col, N(0, 0, -1));
                body.quad(at(a0, ya, 0), at(a0, yb, 0), at(a0, yb, depth), at(a0, ya, depth), col, N(-tu, -tv, 0));
                body.quad(at(a1, ya, 0), at(a1, yb, 0), at(a1, yb, depth), at(a1, ya, depth), col, N(tu, tv, 0));
            };
            /** Arc band (for arched heads): from radius r0 to r1 around (a, y), angles t0..t1. */
            const arc = (m: MeshBuilder, a: number, y: number, r0: number, r1: number, t0: number, t1: number, out: number, col: Color, segs = 12) => {
                for (let i = 0; i < segs; i++) {
                    const p0 = t0 + ((t1 - t0) * i) / segs, p1 = t0 + ((t1 - t0) * (i + 1)) / segs;
                    const q = (r: number, t: number) => at(a + r * Math.cos(t), y + r * Math.sin(t), out);
                    if (r0 === 0) m.tri(at(a, y, out), q(r1, p0), q(r1, p1), col, n);
                    else m.quad(q(r0, p0), q(r0, p1), q(r1, p1), q(r1, p0), col, n);
                }
            };
            type Head = 'flat' | 'segment' | 'round';
            /**
             * Window: dark frame + glass, cream render surround (the station's typical detail), sill.
             * `head` shapes the top: flat, a shallow segment, or a full semicircle.
             */
            const window = (a: number, sill: number, w: number, h: number, head: Head = 'flat', bars = 2) => {
                const a0 = a - w / 2, a1 = a + w / 2, top = sill + h;
                const sw = 0.16; // surround width
                rect(glass, a0, a1, sill, top, -0.08, C.frame);
                // reveal (window set into the wall)
                body.quad(at(a0, sill, 0), at(a0, top, 0), at(a0, top, -0.08), at(a0, sill, -0.08), C.cream, N(tu, tv, 0));
                body.quad(at(a1, sill, 0), at(a1, top, 0), at(a1, top, -0.08), at(a1, sill, -0.08), C.cream, N(-tu, -tv, 0));
                body.quad(at(a0, sill, 0), at(a1, sill, 0), at(a1, sill, -0.08), at(a0, sill, -0.08), C.cream, N(0, 0, 1));
                // surround
                block(a0 - sw, a0, sill, top, 0.05, C.cream);
                block(a1, a1 + sw, sill, top, 0.05, C.cream);
                block(a0 - sw - 0.06, a1 + sw + 0.06, sill - 0.14, sill, 0.12, C.cream);
                if (head === 'flat') block(a0 - sw, a1 + sw, top, top + sw * 1.4, 0.05, C.cream);
                else {
                    const r = w / 2;
                    const rise = head === 'round' ? r : r * 0.35;
                    const R = head === 'round' ? r : (r * r + rise * rise) / (2 * rise); // circle through the corners + apex
                    const yc = top + rise - R, half = Math.asin(Math.min(1, r / R));
                    const t0 = Math.PI / 2 - half, t1 = Math.PI / 2 + half;
                    arc(glass, a, yc, 0, R, t0, t1, -0.08, C.frame);
                    if (head !== 'round') glass.quad(at(a0, top, -0.08), at(a1, top, -0.08), at(a1, yc + R * Math.sin(t0), -0.08), at(a0, yc + R * Math.sin(t1), -0.08), C.frame, n);
                    arc(body, a, yc, R, R + sw, t0 - 0.12, t1 + 0.12, 0.05, C.cream);
                }
                // glazing bars (dark), drawn just in front of the glass
                for (let i = 1; i < bars; i++) { const x = a0 + (w * i) / bars; rect(body, x - 0.025, x + 0.025, sill, top, -0.06, C.frame); }
                rect(body, a0, a1, sill + h * 0.66, sill + h * 0.66 + 0.05, -0.06, C.frame);
            };
            const door = (a: number, base: number, w: number, h: number, arched = false) => {
                rect(body, a - w / 2, a + w / 2, base, base + h, -0.1, C.door);
                rect(glass, a - w / 2 + 0.12, a + w / 2 - 0.12, base + h * 0.45, base + h - 0.15, -0.09, C.frame);
                rect(body, a - 0.025, a + 0.025, base, base + h, -0.08, C.frame);
                block(a - w / 2 - 0.18, a - w / 2, base, base + h, 0.06, C.cream);
                block(a + w / 2, a + w / 2 + 0.18, base, base + h, 0.06, C.cream);
                if (arched) {
                    arc(body, a, base + h, 0, w / 2, 0, Math.PI, -0.1, C.door);
                    arc(body, a, base + h, w / 2, w / 2 + 0.2, -0.1, Math.PI + 0.1, 0.06, C.cream);
                } else block(a - w / 2 - 0.18, a + w / 2 + 0.18, base + h, base + h + 0.22, 0.06, C.cream);
            };
            /** A painted sign board with text (canvas texture). */
            const sign = (a: number, y: number, w: number, h: number, text: string, fg: string, bg: string, font = 'bold') => {
                const tex = canvasPicture(Math.round(256 * (w / h)), 256, (g2, W, H) => {
                    g2.fillStyle = bg; g2.fillRect(0, 0, W, H);
                    g2.strokeStyle = fg; g2.lineWidth = 8; g2.strokeRect(12, 12, W - 24, H - 24);
                    g2.fillStyle = fg; g2.textAlign = 'center'; g2.textBaseline = 'middle';
                    g2.font = `${font} 150px Georgia, 'Times New Roman', serif`;
                    g2.fillText(text, W / 2, H / 2 + 8, W - 60);
                }, 1)!;
                const m = new MeshBuilder();
                rect(m, a - w / 2, a + w / 2, y, y + h, 0.09, C.cream);
                const geo = m.geometry();
                // uv: the two triangles of the quad, (a0,y0) (a1,y0) (a1,y1) | (a0,y0) (a1,y1) (a0,y1) unless winding flipped
                const pos = geo.getAttribute('position');
                const uv = new Float32Array(pos.count * 2);
                const along = (i: number) => (pos.getX(i) - at(a - w / 2, y, 0.09)[0]) * (tu * c - tv * s) + (pos.getZ(i) - at(a - w / 2, y, 0.09)[2]) * (tu * s + tv * c);
                // 'along' runs right to left as seen from outside, so u is mirrored to read the right way
                for (let i = 0; i < pos.count; i++) { uv[i * 2] = 1 - along(i) / w; uv[i * 2 + 1] = (pos.getY(i) - (y0 + y)) / h; }
                geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
                signs.push({ geo, tex });
            };
            return { at, rect, block, window, door, sign, arc };
        };

        yield;
        // ---- walls, plinth, cornice ---------------------------------------------------------
        /** A box whose town-side face (v = v0) has the hall's doorway cut out of it. */
        const boxDoor = (u0: number, u1: number, v0: number, v1: number, a: number, b: number, col: Color) => {
            const p = P;
            m4(body, u0, u1, v0, v1, a, b, col);
            const y0 = Math.max(a, hall.floor), y1 = Math.min(b, HDT);
            const face = (fu0: number, fu1: number, fa: number, fb: number) => { if (fu1 > fu0 && fb > fa) body.quad(p(fu0, v0, fa), p(fu1, v0, fa), p(fu1, v0, fb), p(fu0, v0, fb), col, N(0, -1, 0)); };
            if (y1 <= y0) { face(u0, u1, a, b); return; }
            face(u0, HD0, a, b); face(HD1, u1, a, b); face(HD0, HD1, a, y0); face(HD0, HD1, y1, b);
        };
        /** A box's faces except the town-side one (v = v0). */
        const m4 = (m: MeshBuilder, u0: number, u1: number, v0: number, v1: number, a: number, b: number, col: Color) => {
            const p = P;
            m.quad(p(u0, v0, b), p(u1, v0, b), p(u1, v1, b), p(u0, v1, b), col, N(0, 0, 1));
            m.quad(p(u0, v0, a), p(u1, v0, a), p(u1, v1, a), p(u0, v1, a), col, N(0, 0, -1));
            m.quad(p(u0, v1, a), p(u1, v1, a), p(u1, v1, b), p(u0, v1, b), col, N(0, 1, 0));
            m.quad(p(u0, v0, a), p(u0, v1, a), p(u0, v1, b), p(u0, v0, b), col, N(-1, 0, 0));
            m.quad(p(u1, v0, a), p(u1, v1, a), p(u1, v1, b), p(u1, v0, b), col, N(1, 0, 0));
        };
        /**
         * A band round the building (plinth, sill band, cornice): four strips set into the walls, not a
         * solid block, so nothing shows inside the hall; broken at the hall's door where it crosses it.
         */
        const band = (grow: number, a: number, b: number, col: Color) => {
            const inW = 0.2; // how far the strips reach into the wall (inside the 0.3 m the hall's walls are)
            box(body, -L - grow, L + grow, W - inW, W + grow, a, b, col);
            box(body, -L - grow, -L + inW, -W + inW, W - inW, a, b, col);
            box(body, L - inW, L + grow, -W + inW, W - inW, a, b, col);
            if (b <= hall.floor || a >= HDT) { box(body, -L - grow, L + grow, -W - grow, -W + inW, a, b, col); return; }
            box(body, -L - grow, HD0 - 0.18, -W - grow, -W + inW, a, b, col);
            box(body, HD1 + 0.18, L + grow, -W - grow, -W + inW, a, b, col);
            if (a < hall.floor) box(body, HD0 - 0.18, HD1 + 0.18, -W - grow, -W + inW, a, hall.floor, col);
        };
        // the walls go down into the ground all round, which lies some 1.2 m under the floor at the lowest
        const foot = lowestRound(footprintUV(g), (u, v) => { const [x, , z] = P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; }) - 0.4;
        boxDoor(-L, L, -W, W, foot, WALL_H, C.render);
        band(0.055, foot, TERRACE_H + 0.35, C.plinth);
        band(0.12, WALL_H - 0.4, WALL_H - 0.1, C.cream);    // cornice
        band(0.06, TERRACE_H + 1.05, TERRACE_H + 1.15, C.cream); // sill band

        // quoins at every corner and pilasters between bays
        // (laid 7 cm out from the walls: in their plane they flicker)
        const quoin = (su: number, sv: number) => {
            const out = 0.07, span = (a: number, b: number) => [Math.min(a, b), Math.max(a, b)] as const;
            for (let y = TERRACE_H + 0.35; y < WALL_H - 0.45; y += 0.5) {
                const wide = Math.round((y - TERRACE_H) / 0.5) % 2 === 0 ? 0.55 : 0.38;
                box(body, ...span(su * (L - wide), su * (L + out)), ...span(sv * W, sv * (W + out)), y, y + 0.44, C.cream);
                box(body, ...span(su * L, su * (L + out)), ...span(sv * (W - wide), sv * W), y, y + 0.44, C.cream);
            }
        };
        for (const su of [-1, 1]) for (const sv of [-1, 1]) quoin(su, sv);
        for (const u of PILASTERS) for (const sv of [-1, 1])
            box(body, u - 0.28, u + 0.28, Math.min(sv * W, sv * (W + 0.1)), Math.max(sv * W, sv * (W + 0.1)), TERRACE_H + 0.35, WALL_H - 0.4, C.cream);

        yield;
        // ---- main roof -----------------------------------------------------------------------
        const ye = WALL_H - (OVER * ROOF_H) / W;
        const ridgeY = WALL_H + ROOF_H, RL = L + OVER;
        for (const side of [-1, 1]) {
            const e0 = P(-RL, side * (W + OVER), ye), e1 = P(RL, side * (W + OVER), ye);
            body.quad(e0, e1, P(RL, 0, ridgeY), P(-RL, 0, ridgeY), C.roof, N(0, side, 1.2));
            for (let u = -RL + 0.55; u < RL; u += 0.55)
                body.quad(P(u, side * (W + OVER), ye + 0.03), P(u + 0.04, side * (W + OVER), ye + 0.03), P(u + 0.04, 0, ridgeY + 0.03), P(u, 0, ridgeY + 0.03), C.seam, N(0, side, 1.2));
            body.quad(e0, e1, P(RL, side * W, WALL_H - 0.1), P(-RL, side * W, WALL_H - 0.1), C.soffit, N(0, 0, -1));
            // gutter
            box(body, -RL, RL, Math.min(side * (W + OVER), side * (W + OVER + 0.14)), Math.max(side * (W + OVER), side * (W + OVER + 0.14)), ye - 0.12, ye + 0.02, C.seam);
        }
        box(body, -RL, RL, -0.08, 0.08, ridgeY - 0.02, ridgeY + 0.1, C.seam);
        for (const end of [-1, 1]) {
            body.tri(P(end * L, -W, WALL_H - 0.1), P(end * L, W, WALL_H - 0.1), P(end * L, 0, ridgeY), C.render, N(end, 0, 0));
            // cream barge boards along the verge
            for (const sv of [-1, 1]) {
                const a = P(end * (RL + 0.02), sv * (W + OVER), ye), b = P(end * (RL + 0.02), 0, ridgeY);
                const a2 = P(end * (RL + 0.02), sv * (W + OVER), ye - 0.28), b2 = P(end * (RL + 0.02), 0, ridgeY - 0.28);
                body.quad(a, b, b2, a2, C.cream, N(end, 0, 0));
            }
            const f = facade(end * L, 0, 0, -end, end, 0);
            for (const a of [-3.2, 3.2]) f.window(a, TERRACE_H + 1.15, 1.1, 2.1, 'segment');
            f.window(0, WALL_H + 0.6, 0.8, 1.5, 'round');
            for (const a of [-1.4, 1.4]) f.window(a, WALL_H + 0.4, 0.55, 1.0, 'round', 1);
        }

        yield;
        // ---- cross gables (town side, v < 0) -------------------------------------------------
        const crossGable = (u: number, side: number, kind: 'segment' | 'round') => {
            const gw = GABLE_W / 2, v0 = side * W, v1 = side * (W + 0.45), apex = WALL_H + 4.3;
            box(body, u - gw, u + gw, Math.min(v0, v1), Math.max(v0, v1), foot, WALL_H, C.render);
            body.tri(P(u - gw, v1, WALL_H - 0.1), P(u + gw, v1, WALL_H - 0.1), P(u, v1, apex), C.render, N(0, side, 0));
            const back = side * W * 0.15;
            for (const k of [-1, 1]) {
                const e = P(u + k * (gw + 0.45), v1 + side * 0.4, WALL_H - 0.35), ea = P(u, v1 + side * 0.4, apex + 0.12);
                const b = P(u + k * (gw + 0.45), back, WALL_H - 0.35 + 3.6), ba = P(u, back, apex + 0.12);
                body.quad(e, b, ba, ea, C.roof, N(k, 0, 1));
                // barge board
                body.quad(P(u + k * (gw + 0.45), v1 + side * 0.42, WALL_H - 0.35), P(u, v1 + side * 0.42, apex + 0.12), P(u, v1 + side * 0.42, apex - 0.18), P(u + k * (gw + 0.45), v1 + side * 0.42, WALL_H - 0.65), C.cream, N(0, side, 0));
            }
            // cream corner pilasters + cornice on the gable front
            for (const k of [-1, 1]) box(body, u + k * gw - 0.3, u + k * gw + 0.3, Math.min(v1, v1 + side * 0.1), Math.max(v1, v1 + side * 0.1), TERRACE_H + 0.35, WALL_H - 0.4, C.cream);
            box(body, u - gw - 0.15, u + gw + 0.15, Math.min(v1, v1 + side * 0.16), Math.max(v1, v1 + side * 0.16), WALL_H - 0.4, WALL_H - 0.1, C.cream);
            const f = facade(u, v1, side < 0 ? 1 : -1, 0, 0, side);
            if (kind === 'segment') for (const a of [-1.35, 0, 1.35]) f.window(a, WALL_H + 0.25, 0.85, 1.6, 'segment');
            else { f.window(-1.3, WALL_H + 0.25, 0.7, 1.35, 'round', 1); f.window(0, WALL_H + 0.25, 0.8, 1.75, 'round', 1); f.window(1.3, WALL_H + 0.25, 0.7, 1.35, 'round', 1); }
            return f;
        };
        const gS = crossGable(GABLE_S, -1, 'segment');
        const gN = crossGable(GABLE_N, -1, 'round');
        crossGable(GABLE_N, 1, 'round'); // track side

        yield;
        // ---- dormer row on the south wing (town side) -----------------------------------------
        {
            const u0 = GABLE_S + GABLE_W / 2 + 1.2, u1 = L - 1.6, dv = -W + 1.2, top = WALL_H + 2.3;
            box(body, u0, u1, -W + 1.1, -W * 0.25, WALL_H, top, C.render);
            box(body, u0 - 0.3, u1 + 0.3, -W + 0.8, -W * 0.2, top, top + 0.18, C.roof);
            const f = facade(0, dv - 0.1, 1, 0, 0, -1);
            for (let a = u0 + 0.9; a < u1 - 0.5; a += 1.6) f.window(a, WALL_H + 0.55, 0.9, 1.15, 'flat');
            void f;
        }

        yield;
        // ---- long facades: ground floor ------------------------------------------------------
        const town = facade(0, -W, 1, 0, 0, -1);
        const track = facade(0, W, -1, 0, 0, 1);
        const fl = TERRACE_H; // floor level on the terrace
        for (const a of townBays(L)) {
            const near = (u: number, d: number) => Math.abs(a - u) < d;
            if (PILASTERS.some((p) => near(p, 0.9))) continue;
            if (stairs.some((p) => near(p, 1.3))) continue; // doors there
            town.window(a, fl + 1.15, 1.15, 2.15, near(GABLE_S, 3.5) || near(GABLE_N, 3.5) ? 'round' : 'segment');
        }
        for (const u of STEPS) town.door(u, fl, 1.7, 2.5, u === STEPS[0]);
        // the hall's doorway: cream surround and reveals, a stone threshold, the name over it (the glass
        // leaves are the client's sliding door, apps/client/src/hall/)
        {
            const w = hall.doorW, top = HDT;
            town.block(HD0 - 0.2, HD0, fl, top, 0.07, C.cream);
            town.block(HD1, HD1 + 0.2, fl, top, 0.07, C.cream);
            town.block(HD0 - 0.26, HD1 + 0.26, top, top + 0.24, 0.08, C.cream);
            // reveals through the wall, a little inside those the hall's own wall draws (from the street they are all there is)
            const r = 0.005;
            body.quad(P(HD0 + r, -W, fl), P(HD0 + r, -W + WALL_T, fl), P(HD0 + r, -W + WALL_T, top), P(HD0 + r, -W, top), C.cream, N(1, 0, 0));
            body.quad(P(HD1 - r, -W + WALL_T, fl), P(HD1 - r, -W, fl), P(HD1 - r, -W, top), P(HD1 - r, -W + WALL_T, top), C.cream, N(-1, 0, 0));
            body.quad(P(HD0, -W, top - r), P(HD0, -W + WALL_T, top - r), P(HD1, -W + WALL_T, top - r), P(HD1, -W, top - r), C.cream, N(0, 0, -1));
            body.quad(P(HD0, -W - 0.05, fl + 0.01), P(HD1, -W - 0.05, fl + 0.01), P(HD1, -W + WALL_T, fl + 0.01), P(HD0, -W + WALL_T, fl + 0.01), C.plinth, N(0, 0, 1));
            town.sign(hall.door, top + 0.32, w + 0.5, 0.42, 'VÄNTHALL', '#2a2a2a', '#f3f0e6');
        }
        for (let a = -L + 2.2; a <= L - 2.2; a += 3.0) {
            if (Math.abs(a - GABLE_N) < 1.6) { track.door(-a, 0.35, 1.8, 2.6); continue; }
            track.window(-a, 1.1, 1.15, 2.1, 'segment');
        }
        // the north gable keeps its clock face
        {
            const cy = WALL_H + 3.25;
            gN.arc(body, 0, cy, 0, 0.4, 0, Math.PI * 2, 0.05, C.cream, 20);
            gN.arc(body, 0, cy, 0.4, 0.46, 0, Math.PI * 2, 0.05, C.frame, 20);
            gN.rect(body, -0.02, 0.02, cy, cy + 0.3, 0.07, C.iron);
            gN.rect(body, -0.02, 0.2, cy - 0.02, cy + 0.02, 0.07, C.iron);
        }

        yield;
        // ---- signs ---------------------------------------------------------------------------
        gS.sign(0, WALL_H - 1.15, 2.6, 0.62, 'Jacobs', '#2a2a2a', '#f3f0e6');
        town.sign(-3.0, fl + 3.55, 2.8, 0.55, 'Jacobs Krog', '#2a2a2a', '#f3f0e6');
        town.sign(-19.5, fl + 3.55, 2.9, 0.55, 'SYDRESOR', '#1d3b8c', '#f3f0e6');

        yield;
        // ---- chimneys ------------------------------------------------------------------------
        for (const [u, v] of [[-24, -1.2], [-17, 1.2], [-8.5, -1.4], [-2, 1.0], [3.5, -1.3], [8, 1.2], [16, -1.0], [22, 1.1]] as const) {
            box(body, u - 0.38, u + 0.38, v - 0.38, v + 0.38, WALL_H + 2.2, ridgeY + 0.9, C.chimney);
            box(body, u - 0.46, u + 0.46, v - 0.46, v + 0.46, ridgeY + 0.9, ridgeY + 1.0, C.seam);
        }

        yield;
        // ---- terrace along the town facade, steps, railings -----------------------------------
        const tv0 = -W, tv1 = -W - TERRACE_D;
        box(body, -L + 0.5, L - 0.5, tv1, tv0, foot, TERRACE_H, C.terrace);
        box(body, -L + 0.45, L - 0.45, tv1 - 0.05, tv1 + 0.2, TERRACE_H - 0.06, TERRACE_H + 0.02, C.plinth); // edge stones
        for (const u of stairs) for (let i = 0; i < 4; i++) {
            const d = 0.36 * (i + 1);
            box(body, u - 1.6, u + 1.6, tv1 - d, tv1 - d + 0.36, foot, TERRACE_H - (i + 1) * (TERRACE_H / 4.2), C.terrace);
        }
        // railing: posts + top rail + mid rail, broken at the steps
        const railY = TERRACE_H + 1.0;
        let start = -L + 0.6;
        const spans: [number, number][] = [];
        for (const u of [...stairs].sort((a, b) => a - b)) { spans.push([start, u - 1.7]); start = u + 1.7; }
        spans.push([start, L - 0.6]);
        for (const [u0, u1] of spans) {
            if (u1 - u0 < 0.5) continue;
            const rv = tv1 + 0.12;
            box(body, u0, u1, rv - 0.03, rv + 0.03, railY - 0.05, railY, C.iron);
            box(body, u0, u1, rv - 0.015, rv + 0.015, TERRACE_H + 0.45, TERRACE_H + 0.48, C.iron);
            for (let u = u0; u <= u1 + 0.01; u += 1.2) box(body, u - 0.03, u + 0.03, rv - 0.03, rv + 0.03, TERRACE_H, railY, C.iron);
            for (let u = u0 + 0.12; u < u1; u += 0.12) box(body, u - 0.008, u + 0.008, rv - 0.008, rv + 0.008, TERRACE_H + 0.08, railY - 0.05, C.iron);
        }

        yield;
        // ---- the waiting hall inside ----------------------------------------------------------
        // Drawn in its own mesh that takes no shadows (the roof would leave it in the dark): a stone
        // chequer floor, green panelling under cream plaster with the windows open through the wall,
        // a white ceiling with pendant lamps, and old wooden benches. On the north wall, where the
        // idea wall was, hang the monitors with trains and buses.
        const inside = new MeshBuilder(), lamps = new MeshBuilder();
        {
            const I = {
                floorA: new Color('#c9c4b8'), floorB: new Color('#8f8a80'), panel: new Color('#3f5a49'), plaster: new Color('#efe6cf'),
                rail: new Color('#5b3b24'), ceiling: new Color('#f6f2e8'), wood: new Color('#8a5a32'), iron: C.iron, lamp: new Color('#fff1c4'),
            };
            const { u0, u1, v0, v1, floor: fy, ceiling: cy } = hall;
            // floor tiles, 0.6 m chequer
            const T = 0.6;
            for (let u = u0, i = 0; u < u1 - 1e-6; u += T, i++) for (let v = v0, j = 0; v < v1 - 1e-6; v += T, j++) {
                const ua = Math.min(u + T, u1), va = Math.min(v + T, v1);
                inside.quad(P(u, v, fy + 0.012), P(ua, v, fy + 0.012), P(ua, va, fy + 0.012), P(u, va, fy + 0.012), (i + j) % 2 ? I.floorA : I.floorB, N(0, 0, 1));
            }
            inside.quad(P(u0, v0, cy), P(u1, v0, cy), P(u1, v1, cy), P(u0, v1, cy), I.ceiling, N(0, 0, -1));
            type Hole = { a0: number; a1: number; y0: number; y1: number };
            /**
             * An inside wall from (ua, va) to (ub, vb) facing (nu, nv), with holes (a along the wall from
             * its start): panelling to 1.05 m over the floor, plaster above; the holes get reveals back to
             * the outside face, `depth` metres behind.
             */
            const wall = (ua: number, va: number, ub: number, vb: number, nu: number, nv: number, holes: Hole[], depth: number) => {
                const len = Math.hypot(ub - ua, vb - va), tu = (ub - ua) / len, tv = (vb - va) / len;
                const at = (a: number, y: number, back = 0): V3 => P(ua + tu * a - nu * back, va + tv * a - nv * back, y);
                const n = N(nu, nv, 0);
                const cuts = [...new Set([0, len, ...holes.flatMap((h) => [h.a0, h.a1])])].filter((a) => a >= 0 && a <= len).sort((a, b) => a - b);
                const band = (y0: number, y1: number, col: Color) => {
                    for (let k = 0; k + 1 < cuts.length; k++) {
                        const a0 = cuts[k]!, a1 = cuts[k + 1]!, mid = (a0 + a1) / 2;
                        let spans: [number, number][] = [[y0, y1]];
                        for (const h of holes) if (mid > h.a0 && mid < h.a1)
                            spans = spans.flatMap(([p, q]) => [[p, Math.min(q, h.y0)], [Math.max(p, h.y1), q]] as [number, number][]).filter(([p, q]) => q > p + 1e-4);
                        for (const [p, q] of spans) inside.quad(at(a0, p), at(a1, p), at(a1, q), at(a0, q), col, n);
                    }
                };
                band(fy, fy + 1.05, I.panel);
                band(fy + 1.05, cy, I.plaster);
                // a dark rail along the top of the panelling, broken at the holes
                for (let k = 0; k + 1 < cuts.length; k++) {
                    const a0 = cuts[k]!, a1 = cuts[k + 1]!, mid = (a0 + a1) / 2;
                    if (holes.some((h) => mid > h.a0 && mid < h.a1 && h.y0 < fy + 1.1)) continue;
                    inside.quad(at(a0, fy + 1.02, -0.03), at(a1, fy + 1.02, -0.03), at(a1, fy + 1.1, -0.03), at(a0, fy + 1.1, -0.03), I.rail, n);
                }
                for (const h of holes) {
                    const y0 = Math.max(h.y0, fy), y1 = Math.min(h.y1, cy);
                    inside.quad(at(h.a0, y0), at(h.a0, y0, depth), at(h.a0, y1, depth), at(h.a0, y1), I.plaster, N(tu, tv, 0));
                    inside.quad(at(h.a1, y0), at(h.a1, y0, depth), at(h.a1, y1, depth), at(h.a1, y1), I.plaster, N(-tu, -tv, 0));
                    inside.quad(at(h.a0, y1), at(h.a1, y1), at(h.a1, y1, depth), at(h.a0, y1, depth), I.plaster, N(0, 0, -1));
                    if (y0 > fy + 0.05) inside.quad(at(h.a0, y0), at(h.a1, y0), at(h.a1, y0 - 0.03, depth), at(h.a0, y0 - 0.03, depth), I.plaster, N(0, 0, 1));   // falling out under the outer sill
                }
            };
            // town wall (v0, facing +v), running +u: the door and the windows south of it
            const townHoles: Hole[] = [{ a0: HD0 - u0, a1: HD1 - u0, y0: fy, y1: HDT }];
            for (const a of townBays(L)) if (a > u0 + 0.7 && a < u1 - 0.7 && Math.abs(a - hall.door) > 1.3 && !PILASTERS.some((p) => Math.abs(a - p) < 0.9))
                townHoles.push({ a0: a - 0.575 - u0, a1: a + 0.575 - u0, y0: fl + 1.15, y1: fl + 3.3 });
            wall(u0, v0, u1, v0, 0, 1, townHoles, WALL_T);
            // track wall (v1, facing -v), running -u: its windows are at u = -a (see the track facade above)
            const trackHoles: Hole[] = [];
            for (let a = -L + 2.2; a <= L - 2.2; a += 3.0) {
                const u = -a;
                if (u > u0 + 0.7 && u < u1 - 0.7 && Math.abs(a - GABLE_N) >= 1.6) trackHoles.push({ a0: u1 - u - 0.575, a1: u1 - u + 0.575, y0: 1.1, y1: 3.2 });
            }
            wall(u1, v1, u0, v1, 0, -1, trackHoles, WALL_T);
            // south end wall (u1, facing -u), running -v: the two tall windows at v = ±3.2
            wall(u1, v0, u1, v1, -1, 0, [-3.2, 3.2].map((v) => ({ a0: v - v0 - 0.55, a1: v - v0 + 0.55, y0: fl + 1.15, y1: fl + 3.25 })), WALL_T);
            // north wall (u0, facing +u)
            wall(u0, v1, u0, v0, 1, 0, [], 0);

            const ibox = (m: MeshBuilder, ua: number, ub: number, va: number, vb: number, ya: number, yb: number, col: Color) => {
                const p = P;
                m.quad(p(ua, va, yb), p(ub, va, yb), p(ub, vb, yb), p(ua, vb, yb), col, N(0, 0, 1));
                m.quad(p(ua, va, ya), p(ub, va, ya), p(ub, vb, ya), p(ua, vb, ya), col, N(0, 0, -1));
                m.quad(p(ua, va, ya), p(ub, va, ya), p(ub, va, yb), p(ua, va, yb), col, N(0, -1, 0));
                m.quad(p(ua, vb, ya), p(ub, vb, ya), p(ub, vb, yb), p(ua, vb, yb), col, N(0, 1, 0));
                m.quad(p(ua, va, ya), p(ua, vb, ya), p(ua, vb, yb), p(ua, va, yb), col, N(-1, 0, 0));
                m.quad(p(ub, va, ya), p(ub, vb, ya), p(ub, vb, yb), p(ub, va, yb), col, N(1, 0, 0));
            };
            /** An old waiting-room bench along u: slatted seat, high back on the `back` side (±1 in v), iron ends. */
            const bench = (uc: number, vc: number, len: number, back: number) => {
                const ua = uc - len / 2, ub = uc + len / 2, d = 0.42;
                for (let k = 0; k < 4; k++) {
                    const va = vc - d / 2 + (k * d) / 4 + 0.01;
                    ibox(inside, ua, ub, Math.min(va, va + d / 4 - 0.02), Math.max(va, va + d / 4 - 0.02), fy + 0.44, fy + 0.48, I.wood);
                }
                const vb = vc + back * (d / 2);
                for (let k = 0; k < 3; k++) ibox(inside, ua, ub, Math.min(vb, vb + back * 0.04), Math.max(vb, vb + back * 0.04), fy + 0.6 + k * 0.17, fy + 0.72 + k * 0.17, I.wood);
                for (const ue of [ua + 0.08, uc, ub - 0.08]) {
                    ibox(inside, ue - 0.03, ue + 0.03, vc - d / 2, vc + d / 2, fy, fy + 0.46, I.iron);
                    ibox(inside, ue - 0.03, ue + 0.03, Math.min(vb + back * 0.01, vb + back * 0.05), Math.max(vb + back * 0.01, vb + back * 0.05), fy, fy + 1.1, I.iron);
                }
            };
            const mid = (u0 + u1) / 2 + 0.8;
            // two back-to-back benches down the middle, two along the track wall, one under the south windows
            for (const du of [-2.2, 2.2]) { bench(mid + du, -0.3, 3.4, 1); bench(mid + du, 0.3, 3.4, -1); }
            for (const du of [-2.6, 2.6]) bench(mid + du, v1 - 0.35, 3.0, 1);
            // pendant lamps: a rod and a warm glowing bowl, in two rows
            for (const lu of [u0 + 3, mid + 1.6, u1 - 2]) for (const lv of [-2.6, 2.6]) {
                ibox(inside, lu - 0.012, lu + 0.012, lv - 0.012, lv + 0.012, cy - 1.1, cy, I.iron);
                ibox(lamps, lu - 0.22, lu + 0.22, lv - 0.22, lv + 0.22, cy - 1.32, cy - 1.1, I.lamp);
            }
            // where the idea wall was: the monitors (halls.ts; the client draws them), and under them where it is now
            const north = facade(u0, 0, 0, 1, 1, 0);
            north.sign(0, fy + 1.15, 5.58, 0.26, 'Idéväggen har flyttat till kommunhuset, Stortorget 1. Alla lappar är med!', '#2e3a5c', '#f2c14e');
        }

        yield;
        // ---- assemble ------------------------------------------------------------------------
        const bodyGeo = body.geometry(), glassGeo = glass.geometry(), insideGeo = inside.geometry(), lampGeo = lamps.geometry();
        const bodyMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
        const glassMat = new MeshStandardMaterial({ color: '#2b3740', roughness: 0.06, metalness: 0.85, envMapIntensity: 1.4 });
        const root = new Mesh(bodyGeo, bodyMat);
        root.castShadow = root.receiveShadow = true;
        root.name = 'Älmhults station';
        root.add(new Mesh(glassGeo, glassMat));
        const insideMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#1c1a16' });
        const lampMat = new MeshStandardMaterial({ vertexColors: true, emissive: '#ffd890', emissiveIntensity: 0.9 });
        const insideMesh = new Mesh(insideGeo, insideMat), lampMesh = new Mesh(lampGeo, lampMat);
        insideMesh.receiveShadow = false; insideMesh.castShadow = false;
        root.add(insideMesh, lampMesh);
        const signMats: MeshStandardMaterial[] = [];
        for (const sg of signs) {
            const m = new MeshStandardMaterial({ map: sg.tex, roughness: 0.7, side: DoubleSide });
            signMats.push(m);
            root.add(new Mesh(sg.geo, m));
        }

        made.push({ dispose: () => {
            for (const d of [bodyGeo, glassGeo, bodyMat, glassMat, insideGeo, lampGeo, insideMat, lampMat, ...signMats, ...signs.flatMap((x) => [x.geo, x.tex])]) d.dispose();
        } });

        shown.add(root);
    })(), 'w50062075').catch((e: unknown) => console.warn('w50062075: not built', e));
    return () => <primitive object={shown} />;
});

/**
 * The station's collider (see apps/client/src/world/detail.ts): solid, except the waiting hall,
 * which is hollow with 0.3 m walls, a floor at terrace height and a doorway from the terrace; the
 * terrace with its steps and railing, and the cross gables on the town side.
 */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const { L, W, P } = stationFrame(g);
    const h = hallLayout(g);
    const m = new MeshBuilder(), k = new Color();
    const solid = (u0: number, u1: number, v0: number, v1: number, a: number, b: number) => {
        if (u1 <= u0 || v1 <= v0 || b <= a) return;
        const p = [P(u0, v0, a), P(u1, v0, a), P(u1, v1, a), P(u0, v1, a), P(u0, v0, b), P(u1, v0, b), P(u1, v1, b), P(u0, v1, b)];
        for (const [i, j, q, r] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) m.quad(p[i]!, p[j]!, p[q]!, p[r]!, k);
    };
    const B = Math.min(-0.6, (g.ground ?? g.base) - g.base - 0.3), top = WALL_H, d0 = h.door - h.doorW / 2, d1 = h.door + h.doorW / 2, dt = h.floor + h.doorH;
    // everything north of the hall, solid
    solid(-L, h.u0, -W, W, B, top);
    // the hall: walls, floor, ceiling
    solid(h.u0, L, -W, -W + WALL_T, B, h.floor);
    solid(h.u0, d0, -W, -W + WALL_T, h.floor, top);
    solid(d1, L, -W, -W + WALL_T, h.floor, top);
    solid(d0, d1, -W, -W + WALL_T, dt, top);
    solid(h.u0, L, W - WALL_T, W, B, top);
    solid(L - WALL_T, L, -W + WALL_T, W - WALL_T, B, top);
    solid(h.u0, L - WALL_T, -W + WALL_T, W - WALL_T, B, h.floor);
    solid(h.u0, L - WALL_T, -W + WALL_T, W - WALL_T, h.ceiling, top);
    // cross gables
    for (const [u, side] of [[GABLE_S, -1], [GABLE_N, -1], [GABLE_N, 1]] as const) {
        const v0 = side * W, v1 = side * (W + 0.45);
        solid(u - GABLE_W / 2, u + GABLE_W / 2, Math.min(v0, v1), Math.max(v0, v1), B, top);
    }
    // the terrace, its steps and the railing between them
    const tv1 = -W - TERRACE_D, stairs = [...STEPS, h.door].sort((a, b) => a - b);
    solid(-L + 0.5, L - 0.5, tv1, -W, B, TERRACE_H);
    for (const u of stairs) for (let i = 0; i < 4; i++) {
        const d = 0.36 * (i + 1);
        solid(u - 1.6, u + 1.6, tv1 - d, tv1 - d + 0.36, B, TERRACE_H - (i + 1) * (TERRACE_H / 4.2));
    }
    let start = -L + 0.6;
    for (const u of stairs) { solid(start, u - 1.7, tv1 + 0.06, tv1 + 0.18, TERRACE_H, TERRACE_H + 1.0); start = u + 1.7; }
    solid(start, L - 0.6, tv1 + 0.06, tv1 + 0.18, TERRACE_H, TERRACE_H + 1.0);
    return m.trimesh();
}
