// The IKEA Museum's surroundings (placed by tile.tsx): the square at its north end under the canopy
// with the giant yellow clock, the concrete sofas, the red container that is the way in, the café's
// tables, flags and white domes; the street lamps along the west front with the museum's tenth
// birthday banners (2016–2026) and the flower tubs between them; at the south end the bike shelters
// and the yellow signs. What each is modelled on: refs.md.
import { Color } from 'three';
import { LocalFrame, cylinder, frameBox, type SignStyle, type Signs, type V3 } from '@elmhood/town-kit';
import type { Lamp } from '../../../apps/client/src/sky/lamps.ts';
import { bikeRack, concreteSofa, flowerTub, giantClock, spot, standSign, type Build } from './furniture.ts';

/** The museum's front runs along this direction (radians, from east towards south); outwards is +v. */
export const ALONG = 1.7809;
/** The museum's frame (its building.tsx): u south from the middle, v west. */
const MF = new LocalFrame(-155.15, -113.14, ALONG, 0);
const N = -43.1, W = 9.4;
/** World x, z of a point `a` metres south of the museum's north end along its west front, `out` in front of it. */
export function front(a: number, out: number): [number, number] {
    const [x, , z] = MF.P(N + a, W + out, 0);
    return [x, z];
}
/** World x, z of a point `a` metres east of the museum's south-west corner along its south end, `out` in front. */
function southEnd(a: number, out: number): [number, number] {
    return [-173.44 + a * 0.978 - out * 0.208, -72.56 + a * 0.208 + out * 0.978];
}

const STEEL = new Color('#a3a8ab'), DARK = new Color('#3a3d40'), WHITE = new Color('#ecebe6');
const RED = new Color('#c8211c'), RED_DARK = new Color('#a51a16'), DOME = new Color('#dcdad4');
const FLAG = new Color('#f2f2ee'), SILVER = new Color('#a3ad9c'), WOOD = new Color('#a77d4f'), SHADE = new Color('#cfcbc2'), BLACK = new Color('#1e1f21');

/** The tenth birthday banner: bands top and bottom, a big "10" on yellow, the years and the name. */
function banner(band: string, ten: string): SignStyle {
    return {
        bg: '#f4e01c',
        draw: (c, w, h) => {
            c.fillStyle = band;
            c.fillRect(0, 0, w, h * 0.2);
            c.fillRect(0, h * 0.74, w, h * 0.26);
            // the 1: a stem with its flag; the 0: a ring, its left half filled
            const y0 = h * 0.33, y1 = h * 0.63, r = (y1 - y0) / 2, cy = (y0 + y1) / 2;
            c.fillStyle = ten;
            c.fillRect(w * 0.27, y0, w * 0.12, y1 - y0);
            c.beginPath(); c.moveTo(w * 0.27, y0); c.lineTo(w * 0.1, cy - r * 0.1); c.lineTo(w * 0.27, cy - r * 0.1); c.fill();
            c.beginPath(); c.arc(w * 0.66, cy, r, 0, Math.PI * 2); c.fill();
            c.fillStyle = '#f4e01c';
            c.beginPath(); c.arc(w * 0.66, cy, r * 0.5, -Math.PI / 2, Math.PI / 2); c.fill();
            c.fillRect(w * 0.66, cy - r * 0.5, r * 0.02, r);
            c.fillStyle = '#26292c';
            c.textBaseline = 'middle';
            c.font = `600 ${h * 0.035}px Helvetica, Arial, sans-serif`;
            c.textAlign = 'left';
            c.fillText('2016–2026', w * 0.08, h * 0.9);
            c.textAlign = 'right';
            c.font = `900 ${h * 0.045}px "Arial Black", Helvetica, Arial, sans-serif`;
            c.fillText('IKEA', w * 0.92, h * 0.85);
            c.font = `500 ${h * 0.035}px Helvetica, Arial, sans-serif`;
            c.fillText('Museum', w * 0.92, h * 0.91);
        },
    };
}
const BANNERS = [banner('#e0368c', '#1d8a4a'), banner('#1d8a4a', '#e0368c')];

/**
 * A tall galvanised street lamp with its arm and flat head over the cycle path (along the frame's
 * u), and a banner on two short arms under it. Returns its light.
 */
function streetLamp(b: Build, signs: Signs, x: number, z: number, angle: number, style: SignStyle): Lamp {
    const f = spot(b, x, z, angle), m = b.m, H = 7.8;
    cylinder(m, f, 0, 0, 0.11, -0.1, 1.0, 0, Math.PI * 2, STEEL, 8);
    cylinder(m, f, 0, 0, 0.075, 1.0, H, 0, Math.PI * 2, STEEL, 8);
    frameBox(m, f, 0, 1.1, -0.03, 0.03, H - 0.06, H, STEEL);
    frameBox(m, f, 0.95, 1.55, -0.12, 0.12, H - 0.12, H - 0.02, DARK);
    frameBox(m, f, 1.0, 1.5, -0.1, 0.1, H - 0.13, H - 0.12, WHITE);
    frameBox(b.solid, f, -0.12, 0.12, -0.12, 0.12, -0.2, 3, STEEL);
    // the banner's arms, and the banner itself on both faces
    for (const y of [3.4, 5.35]) frameBox(m, f, 0.05, 0.85, -0.02, 0.02, y, y + 0.04, STEEL);
    for (const s of [1, -1]) signs.add([f.P(s > 0 ? 0.08 : 0.82, s * 0.012, 3.42), f.P(s > 0 ? 0.82 : 0.08, s * 0.012, 3.42)], 1.92, style);
    const [lx, ly, lz] = f.P(1.25, 0, H);
    return { x: lx, y: ly, z: lz, r: 22, k: 1 };
}

/** A white flagpole with a long white flag hung from a yard at its top, "welcome" down it. */
function flagpole(b: Build, signs: Signs, x: number, z: number, angle: number, word?: string) {
    const f = spot(b, x, z, angle), H = 10;
    cylinder(b.m, f, 0, 0, 0.07, -0.1, H, 0, Math.PI * 2, WHITE, 8);
    cylinder(b.m, f, 0, 0, 0.09, H, H + 0.15, 0, Math.PI * 2, STEEL, 8);
    frameBox(b.m, f, -0.02, 0.02, -0.05, 1.0, H - 0.35, H - 0.31, WHITE);
    frameBox(b.solid, f, -0.09, 0.09, -0.09, 0.09, -0.2, 3, WHITE);
    // a plain flag is geometry; only one carries words (each sign is a draw call)
    if (!word) { frameBox(b.m, f, -0.006, 0.006, 0.08, 0.98, H - 4.0, H - 0.35, FLAG); return; }
    const style: SignStyle = {
        bg: '#f6f6f2',
        draw: (c, w, h) => {
            c.save();
            c.translate(w * 0.5, h * 0.5);
            c.rotate(-Math.PI / 2);
            c.fillStyle = '#26292c';
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.font = `500 ${w * 0.42}px Helvetica, Arial, sans-serif`;
            c.fillText(word, 0, 0, h * 0.8);
            c.restore();
        },
    };
    for (const s of [1, -1]) signs.add([f.P(s * 0.01, s > 0 ? 0.98 : 0.08, H - 4.0), f.P(s * 0.01, s > 0 ? 0.08 : 0.98, H - 4.0)], 3.65, style);
}

/** The red shipping container at the museum's north-west corner that is its way in: "Entré". */
function container(b: Build, signs: Signs) {
    // u along the museum (south), v west; the container's west side 0.3 m behind the museum's front
    const f = new LocalFrame(...front(-1.9, -1.52), ALONG, b.heightAt(...front(-1.9, -1.52)));
    const L = 1.68, D = 1.22, H = 2.6;
    frameBox(b.m, f, -L, L, -D, D, 0, H, RED);
    // the corrugation, the corner posts and the rails
    for (let u = -L + 0.15; u < L - 0.1; u += 0.28) frameBox(b.m, f, u - 0.05, u + 0.05, D, D + 0.04, 0.12, H - 0.12, RED_DARK);
    for (const u of [-L, L]) for (const v of [-D, D]) frameBox(b.m, f, u - (u > 0 ? 0.12 : -0.02), u + (u > 0 ? 0.02 : 0.12), v - (v > 0 ? 0.12 : -0.02), v + (v > 0 ? 0.02 : 0.12), 0, H, RED_DARK);
    for (const y of [0, H - 0.12]) frameBox(b.m, f, -L, L, D - 0.02, D + 0.05, y, y + 0.12, RED_DARK);
    // its doors at the south end of the west side: the locking bars
    for (const u of [0.25, 0.6, 1.05, 1.4]) frameBox(b.m, f, u - 0.015, u + 0.015, D + 0.04, D + 0.08, 0.2, H - 0.2, STEEL);
    frameBox(b.solid, f, -L, L, -D, D, -0.2, H, RED);
    const [x0, y0, z0] = f.P(-1.45, D + 0.05, 1.25), [x1, , z1] = f.P(-0.25, D + 0.05, 1.25);
    signs.add([[x0, y0, z0], [x1, y0, z1]], 0.45, { bg: null, fg: '#ffffff', weight: '600', lines: [{ text: 'Entré' }, { text: 'Entrance', size: 0.85 }] });
}

/** A café table with four chairs, and a parasol over it in the warm months. */
function cafeSet(b: Build, x: number, z: number, angle: number, open: boolean) {
    const f = spot(b, x, z, angle), m = b.m;
    cylinder(m, f, 0, 0, 0.04, 0, 0.72, 0, Math.PI * 2, BLACK, 6);
    cylinder(m, f, 0, 0, 0.4, 0.72, 0.75, 0, Math.PI * 2, BLACK, 12);
    for (let i = 0; i < 4; i++) {
        const t = (i / 4) * Math.PI * 2, g = f.sub(Math.cos(t) * 0.75, Math.sin(t) * 0.75, t);
        frameBox(m, g, -0.2, 0.2, -0.2, 0.2, 0.43, 0.46, WOOD);
        frameBox(m, g, 0.18, 0.22, -0.2, 0.2, 0.46, 0.85, WOOD);
        for (const [u, v] of [[-0.18, -0.18], [-0.18, 0.18], [0.18, -0.18], [0.18, 0.18]]) frameBox(m, g, u - 0.015, u + 0.015, v - 0.015, v + 0.015, 0, 0.43, BLACK);
    }
    frameBox(b.solid, f, -0.45, 0.45, -0.45, 0.45, -0.2, 0.75, BLACK);
    if (!open) return;
    cylinder(m, f, 0, 0, 0.025, 0.75, 2.4, 0, Math.PI * 2, SHADE, 6);
    const r = 1.4, top = f.P(0, 0, 2.55);
    for (let i = 0; i < 8; i++) {
        const t0 = (i / 8) * Math.PI * 2, t1 = ((i + 1) / 8) * Math.PI * 2;
        m.tri(top, f.P(Math.cos(t0) * r, Math.sin(t0) * r, 2.15), f.P(Math.cos(t1) * r, Math.sin(t1) * r, 2.15), SHADE, [0, 1, 0]);
    }
}

/** A half-sphere of white concrete, 0.8 m across: what keeps cars off the square. */
function dome(b: Build, x: number, z: number) {
    const f = spot(b, x, z, 0), r = 0.42, n = 10, rows = 4;
    for (let j = 0; j < rows; j++) {
        const p0 = (j / rows) * (Math.PI / 2), p1 = ((j + 1) / rows) * (Math.PI / 2);
        for (let i = 0; i < n; i++) {
            const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
            const P = (t: number, p: number): V3 => f.P(Math.cos(t) * Math.cos(p) * r, Math.sin(t) * Math.cos(p) * r, Math.sin(p) * r - 0.02);
            const tm = (t0 + t1) / 2, pm = (p0 + p1) / 2;
            b.m.quad(P(t0, p0), P(t1, p0), P(t1, p1), P(t0, p1), DOME, f.N(Math.cos(tm) * Math.cos(pm), Math.sin(tm) * Math.cos(pm), Math.sin(pm)));
        }
    }
    frameBox(b.solid, f, -0.3, 0.3, -0.3, 0.3, -0.2, 0.4, DOME);
}

/** Two cantilevered bike shelters side by side along a wall (u along it, +v away from it), with bikes. */
function bikeShelters(b: Build, x: number, z: number, angle: number, bikes: Color[]) {
    const f = spot(b, x, z, angle), m = b.m;
    for (const u0 of [-2.4, 0.05]) {
        const u1 = u0 + 2.35;
        for (const u of [u0 + 0.1, u1 - 0.1]) {
            frameBox(m, f, u - 0.05, u + 0.05, -0.05, 0.05, -0.1, 2.25, DARK);
            frameBox(m, f, u - 0.04, u + 0.04, 0, 2.2, 2.1, 2.2, DARK);
        }
        m.quad(f.P(u0, -0.25, 2.3), f.P(u1, -0.25, 2.3), f.P(u1, 2.3, 2.12), f.P(u0, 2.3, 2.12), DARK, f.N(0, 0.07, 1));
        m.quad(f.P(u0, -0.25, 2.27), f.P(u1, -0.25, 2.27), f.P(u1, 2.3, 2.09), f.P(u0, 2.3, 2.09), DARK, f.N(0, 0, -1));
        frameBox(b.solid, f, u0, u1, -0.1, 0.1, -0.2, 2.2, DARK);
    }
    const [rx, , rz] = f.P(0, 1.0, 0);
    bikeRack(b, rx, rz, angle, 7, (i) => (i % 3 === 1 ? null : bikes[(i * 3 + 1) % bikes.length]), 0.66);
}

/** Everything round the museum; returns the clock's hands and the street lamps' light. */
/** `flags` and `banners` take the flags' and the lamps' banners: the largest signs, each lot drawn in a
 *  part of its own (world/steps.ts); `signs` the rest. */
export function museumSquare(b: Build, signs: Signs, month: number, bikes: Color[], flags: Signs, banners: Signs) {
    const warm = month >= 5 && month <= 10, summer = month >= 5 && month <= 9;
    const hands = giantClock(b, -153.3, -173.8, 0.1);
    // the clock's dial: numbers and minute marks, on both faces
    {
        const f = spot(b, -153.3, -173.8, 0.1), R = 0.62, HY = 2.55, D = 0.55 + 0.03;
        const dial: SignStyle = {
            bg: null,
            draw: (c, w, h) => {
                const cx = w / 2, cy = h / 2, r = w / 2;
                c.strokeStyle = '#2a2b2d';
                for (let i = 0; i < 60; i++) {
                    if (i % 5 === 0) continue;
                    const t = (i / 60) * Math.PI * 2;
                    c.lineWidth = r * 0.012;
                    c.beginPath(); c.moveTo(cx + Math.sin(t) * r * 0.92, cy - Math.cos(t) * r * 0.92); c.lineTo(cx + Math.sin(t) * r * 0.96, cy - Math.cos(t) * r * 0.96); c.stroke();
                }
                c.fillStyle = '#2a2b2d';
                c.textAlign = 'center';
                c.textBaseline = 'middle';
                c.font = `400 ${r * 0.13}px Helvetica, Arial, sans-serif`;
                for (let i = 1; i <= 12; i++) {
                    const t = (i / 12) * Math.PI * 2;
                    c.fillText(String(i), cx + Math.sin(t) * r * 0.74, cy - Math.cos(t) * r * 0.74);
                }
            },
        };
        for (const s of [1, -1]) signs.add([f.P(-s * R, s * D, HY - R), f.P(s * R, s * D, HY - R)], 2 * R, dial);
    }
    // concrete sofas, back to back in pairs, along the canopy's edge
    for (let i = 0; i < 4; i++) {
        const z = -171 + i * 3.2, x = -151.9 - (z + 171) * 0.12;
        concreteSofa(b, x - 0.46, z, ALONG + Math.PI);
        concreteSofa(b, x + 0.46, z, ALONG);
    }
    container(b, signs);
    // the café's tables between the canopy's posts, by the restaurant's door
    for (const [x, z, a] of [[-129.3, -172.8, 0.3], [-130.5, -165.5, 1.1], [-131.8, -158.2, 0.6], [-136.2, -169.4, 0.9], [-137.4, -162.2, 0.2]] as const) cafeSet(b, x, z, a, summer);
    // white domes along the edge of the square, by the car park
    for (const [x, z] of [[-161.3, -180.6], [-161.6, -177.6], [-161.9, -174.6]] as const) dome(b, x, z);
    // flags by the car park's north end
    for (const [i, [x, z]] of ([[-161.8, -185.2], [-160.1, -187.6], [-158.3, -190.0]] as const).entries()) flagpole(b, flags, x, z, 0.5, i === 1 ? 'welcome' : undefined);
    // street lamps with the birthday banners along the west front, flower tubs between them
    const lamps: Lamp[] = [];
    const LAMPS = [6, 28, 50, 72];
    LAMPS.forEach((a, i) => lamps.push(streetLamp(b, banners, ...front(a, 8.2), ALONG - Math.PI / 2, BANNERS[i % 2])));
    for (let a = 10.5; a < 86; a += 4.4) {
        if (LAMPS.some((l) => Math.abs(l - a) < 1.6)) continue;
        flowerTub(b, ...front(a, 8.7), ALONG, warm, 1.0, undefined, warm ? SILVER : undefined);
    }
    // the yellow signs: by the clock, under the canopy and at the south end
    const text = (f: LocalFrame, w: number, y: number, h: number, lines: string[]) => {
        for (const s of [-1, 1])
            signs.add([f.P(s * w / 2, s * -0.08, y), f.P(-s * w / 2, s * -0.08, y)], h, { bg: null, fg: '#26292c', weight: '600', lines: lines.map((t) => ({ text: t })) });
    };
    text(standSign(b, -156.2, -163.6, 0.3, 1.1, 1.9), 1.0, 1.0, 0.75, ['↑ IKEA Hotell', 'Grillen restaurant', 'Aktivitetshuset']);
    text(standSign(b, -159.0, -170.6, 0.25, 1.0, 1.75), 0.9, 1.05, 0.5, ['→ IKEA Museum', '↗ Centrum/City centre']);
    const [sx, sz] = southEnd(18.1, 3.0);
    text(standSign(b, sx, sz, 0.21, 1.1, 1.9), 1.0, 0.95, 0.75, ['← IKEA Museum', '→ Aktivitetshuset', '↑ Centrum/City centre']);
    bikeShelters(b, ...southEnd(15.1, 0.45), 0.2094, bikes);
    return { hands, lamps };
}
