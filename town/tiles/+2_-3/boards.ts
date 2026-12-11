// The faces of the text boards in park.ts, each drawn once on a canvas and mapped onto a flat
// quad (bottom-left to bottom-right as seen from the front, `h` tall):
//   - course: Älmhult Discgolfpark's board at the first tee. Sage green, the name top left, the
//     club badge faint top right, six panels of rules and welcome text in Swedish and English
//     (drawn as headings and lines of small print), and the sponsor column on the right;
//   - banner: the white sponsor banner below it;
//   - dogpark: the name board at Hundleksparken's gate;
//   - nine: the course map of the 9-hole Älmhult Discgolfpark, drawn from our own data
//     (discgolf9.ts) in the layout of the club's board: east up, the title over it, the welcome
//     and rules panel and the score card on the left, a compass rose on the right;
//   - hole: a hole sign of that course (course.ts), like the club's: the number, "Älmhult Junior
//     DiscGolfPark", par and length, a note, and the hole drawn from our data, the tee at the
//     bottom and the basket at the top.
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { lampMap } from '../../../apps/client/src/sky/worldShading.ts';
import type { Board } from './park.ts';
import { NINE_BOARD, NINE_HOLES, NINE_HOMES, NINE_HOUSES, NINE_PARKING, NINE_PATHS, NINE_STREETS, type XZ } from './discgolf9.ts';

const SANS = 'Helvetica, Arial, sans-serif';

function drawCourse(c: CanvasRenderingContext2D, w: number, h: number) {
    const col = w * 0.79;
    c.fillStyle = '#a3b382'; c.fillRect(0, 0, col, h);                 // main board
    c.fillStyle = '#dfe5cf'; c.fillRect(col + w * 0.01, 0, w - col - w * 0.01, h); // sponsor column
    c.fillStyle = '#3d4a33';
    c.font = `700 ${h * 0.085}px ${SANS}`; c.textBaseline = 'top'; c.textAlign = 'left';
    c.fillText('Älmhult', w * 0.03, h * 0.05);
    c.fillText('Discgolfpark', w * 0.03, h * 0.14);
    // the badge, faint, top right of the main board
    const bx = col * 0.86, by = h * 0.15, br = h * 0.11;
    c.globalAlpha = 0.35;
    c.strokeStyle = '#3d4a33'; c.lineWidth = br * 0.12;
    c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.stroke();
    c.font = `700 ${br * 0.42}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('★★★', bx, by - br * 0.25);
    c.font = `700 ${br * 0.3}px ${SANS}`; c.fillText('ÄLMHULT', bx, by + br * 0.2);
    c.globalAlpha = 1;
    // six panels: welcome, rules and good luck, in Swedish and English
    const heads = [['Välkommen!', 'Welcome!', 'Grundregler'], ['Lycka till och ha kul!', 'Good luck and have fun!', 'Banregler']];
    const pw = col * 0.3, ph = h * 0.3, gx = col * 0.025, top = h * 0.33;
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
        const x = gx + k * (pw + gx), y = top + r * (ph + h * 0.03);
        c.fillStyle = '#c3cea8'; c.fillRect(x, y, pw, ph);
        c.fillStyle = '#34402c'; c.textAlign = 'left'; c.textBaseline = 'top';
        c.font = `700 ${ph * 0.13}px ${SANS}`;
        c.fillText(heads[r][k], x + pw * 0.06, y + ph * 0.08, pw * 0.88);
        c.fillStyle = 'rgba(52,64,44,0.55)';
        for (let l = 0; l < 5; l++) c.fillRect(x + pw * 0.06, y + ph * (0.32 + l * 0.12), pw * (l === 4 ? 0.5 : 0.86), ph * 0.035);
    }
    // sponsor column: heading and a stack of logo plates
    c.fillStyle = '#34402c'; c.textAlign = 'center'; c.textBaseline = 'top';
    c.font = `700 ${h * 0.06}px ${SANS}`;
    const cx = col + (w - col) / 2;
    c.fillText('Sponsorer', cx, h * 0.04);
    const tint = ['#4a7fbf', '#2f2f2f', '#c8452f', '#3f8f4a', '#d9a02f', '#6a4fa0', '#2f6f8f'];
    for (let i = 0; i < 7; i++) {
        const y = h * (0.14 + i * 0.12), x0 = col + w * 0.025, pw2 = w - col - w * 0.04;
        c.fillStyle = '#ffffff'; c.fillRect(x0, y, pw2, h * 0.095);
        c.fillStyle = tint[i]; c.fillRect(x0 + pw2 * 0.25, y + h * 0.025, pw2 * 0.5, h * 0.045);
    }
}

function drawBanner(c: CanvasRenderingContext2D, w: number, h: number) {
    c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `italic 800 ${h * 0.42}px ${SANS}`;
    const word1 = 'disc', word2 = 'sport';
    const w1 = c.measureText(word1).width, w2 = c.measureText(word2).width, x0 = w / 2 - (w1 + w2) / 2;
    c.textAlign = 'left';
    c.fillStyle = '#5a8f2e'; c.fillText(word1, x0, h * 0.4);
    c.fillStyle = '#3b3b3b'; c.fillText(word2, x0 + w1, h * 0.4);
    c.textAlign = 'center';
    c.fillStyle = '#4a4a4a'; c.font = `italic 600 ${h * 0.14}px Georgia, serif`;
    c.fillText('The Discgolfers Supplier', w / 2, h * 0.78);
}

function drawDogPark(c: CanvasRenderingContext2D, w: number, h: number) {
    c.fillStyle = '#2f5a3a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e9efe4'; c.lineWidth = h * 0.05; c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${h * 0.34}px ${SANS}`;
    c.fillText('Hundleksparken', w / 2, h * 0.52, w * 0.9);
}

/** The 9-hole board's map window: south to the right, east up (as on the club's board). */
const NW = { z0: 620, z1: 980, x0: 445, x1: 685 };

function drawNine(c: CanvasRenderingContext2D, w: number, h: number) {
    const k = w / (NW.z1 - NW.z0);                                       // pixels per metre
    const P = ([x, z]: XZ): [number, number] => [(z - NW.z0) * k, (NW.x1 - x) * k];
    const poly = (pts: XZ[]) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...P(p)) : c.moveTo(...P(p)))); };
    const stroke = (pts: XZ[], col: string, m: number, dash: number[] = []) => {
        poly(pts); c.strokeStyle = col; c.lineWidth = m * k; c.setLineDash(dash.map((d) => d * k));
        c.lineCap = c.lineJoin = 'round'; c.stroke(); c.setLineDash([]);
    };
    const text = (s: string, x: number, y: number, px: number, col = '#141414', weight = 400, align: CanvasTextAlign = 'left') => {
        c.fillStyle = col; c.font = `${weight} ${px}px ${SANS}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
    };
    // ground: the wood, the gardens and houses to the west, streets and paths
    c.fillStyle = '#39865a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b3d28b';
    for (const ring of NINE_HOMES) { poly(ring); c.closePath(); c.fill(); }
    for (const s of NINE_STREETS) stroke(s, '#9c9c98', 6);
    c.fillStyle = '#5e605f';
    for (const [cx, cz, a, len, wid] of NINE_HOUSES) {
        const du: XZ = [Math.cos(a) * len / 2, Math.sin(a) * len / 2], dv: XZ = [-Math.sin(a) * wid / 2, Math.cos(a) * wid / 2];
        poly([[cx - du[0] - dv[0], cz - du[1] - dv[1]], [cx + du[0] - dv[0], cz + du[1] - dv[1]], [cx + du[0] + dv[0], cz + du[1] + dv[1]], [cx - du[0] + dv[0], cz - du[1] + dv[1]]]);
        c.closePath(); c.fill();
    }
    for (const p of NINE_PATHS) stroke(p, '#c9d9a6', 4.2);
    for (const p of NINE_PATHS) stroke(p, '#8f6f51', 2.6);
    // the parking by hole 5: a gravel square
    {
        const [px, py] = P(NINE_PARKING), r = 7 * k;
        c.fillStyle = '#c9d9a6'; c.beginPath(); c.roundRect(px - r - 0.8 * k, py - r - 0.8 * k, 2 * r + 1.6 * k, 2 * r + 1.6 * k, 3 * k); c.fill();
        c.fillStyle = '#9a7556'; c.beginPath(); c.roundRect(px - r, py - r, 2 * r, 2 * r, 2.5 * k); c.fill();
        text('P', px, py, 7 * k, '#f4efe2', 700, 'center');
    }
    // fairways: a pale lane with a lighter edge, the dashed line of play, tee, basket and number
    for (const hl of NINE_HOLES) stroke(hl.fairway, '#b3d28b', 15);
    for (const hl of NINE_HOLES) stroke(hl.fairway, '#eae7d2', 11.5);
    for (const hl of NINE_HOLES) {
        const f = hl.fairway, t = f[0], n = f[1], b = f[f.length - 1];
        stroke(f, '#1d1d1d', 0.55, [1.6, 1.2]);
        const [tx, ty] = P(t), [nx, ny] = P(n);
        c.save(); c.translate(tx, ty); c.rotate(Math.atan2(ny - ty, nx - tx));
        c.fillStyle = '#4cb07b'; c.strokeStyle = '#1f3a2a'; c.lineWidth = 0.35 * k;
        c.fillRect(-1.2 * k, -2.4 * k, 3.2 * k, 4.8 * k); c.strokeRect(-1.2 * k, -2.4 * k, 3.2 * k, 4.8 * k);
        c.restore();
        const [bx, by] = P(b);
        c.fillStyle = '#e48a2c'; c.beginPath(); c.arc(bx, by, 2.4 * k, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3a3c3c'; c.beginPath(); c.arc(bx, by, 1.8 * k, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#c9cfcc'; c.lineWidth = 0.22 * k;
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI;
            c.beginPath(); c.moveTo(bx - Math.cos(a) * 1.6 * k, by - Math.sin(a) * 1.6 * k); c.lineTo(bx + Math.cos(a) * 1.6 * k, by + Math.sin(a) * 1.6 * k); c.stroke();
        }
        // the number on the fairway, a little past half way
        let L = 0;
        for (let i = 1; i < f.length; i++) L += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
        let go = L * 0.55, at: XZ = t;
        for (let i = 1; i < f.length; i++) {
            const d = Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
            if (go <= d) { const q = go / d; at = [f[i - 1][0] + (f[i][0] - f[i - 1][0]) * q, f[i - 1][1] + (f[i][1] - f[i - 1][1]) * q]; break; }
            go -= d;
        }
        const [mx, my] = P(at);
        c.fillStyle = '#ffffff'; c.strokeStyle = '#141414'; c.lineWidth = 0.5 * k;
        c.beginPath(); c.arc(mx, my, 4 * k, 0, Math.PI * 2); c.fill(); c.stroke();
        text(String(hl.n), mx, my + 0.3 * k, 6 * k, '#141414', 400, 'center');
    }
    // you are here: the board itself
    {
        const [ix, iy] = P(NINE_BOARD);
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ix, iy, 3 * k, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#2f9ad8'; c.beginPath(); c.arc(ix, iy, 2.6 * k, 0, Math.PI * 2); c.fill();
        text('i', ix, iy + 0.2 * k, 4.2 * k, '#ffffff', 700, 'center');
    }
    // the title and the club's badge
    text('Älmhult Discgolfpark', w * 0.2, h * 0.1, h * 0.105, '#111111', 500);
    {
        const bx = w * 0.085, by = h * 0.12, r = h * 0.085;
        c.strokeStyle = '#1f2a22'; c.lineWidth = r * 0.12; c.beginPath(); c.arc(bx, by, r, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#1f2a22'; c.fillRect(bx - r * 1.25, by - r * 0.22, r * 2.5, r * 0.42);
        text('ÄLMHULT', bx, by, r * 0.34, '#dfe6da', 700, 'center');
        text('★★★', bx, by - r * 0.5, r * 0.3, '#1f2a22', 700, 'center');
        text('DISCGOLF', bx, by + r * 0.45, r * 0.2, '#1f2a22', 700, 'center');
    }
    // the panel: welcome, rules and the key, on cream with a dark red edge
    {
        const x = w * 0.015, y = h * 0.225, pw = w * 0.185, ph = h * 0.33, s = ph / 100;
        c.fillStyle = '#8c1d32'; c.beginPath(); c.roundRect(x, y, pw, ph, 2.5 * s); c.fill();
        c.fillStyle = '#eef1de'; c.beginPath(); c.roundRect(x + 1.2 * s, y + 1.2 * s, pw - 2.4 * s, ph - 2.4 * s, 1.8 * s); c.fill();
        // the shield: a basket on dark red
        const sx = x + 9 * s, sy = y + 11 * s;
        c.fillStyle = '#9c2236'; c.beginPath(); c.moveTo(sx - 5 * s, sy - 6 * s); c.lineTo(sx + 5 * s, sy - 6 * s); c.lineTo(sx + 5 * s, sy + 1 * s); c.quadraticCurveTo(sx, sy + 7 * s, sx - 5 * s, sy + 1 * s); c.closePath(); c.fill();
        c.fillStyle = '#e8a53a'; c.fillRect(sx - 2.6 * s, sy - 3 * s, 5.2 * s, 1.2 * s); c.fillRect(sx - 0.3 * s, sy - 3 * s, 0.6 * s, 6 * s); c.fillRect(sx - 2 * s, sy + 0.4 * s, 4 * s, 1.1 * s);
        text('Älmhult', x + 17 * s, y + 8 * s, 7 * s, '#111', 500);
        text('Discgolfpark', x + 17 * s, y + 15.5 * s, 7 * s, '#111', 500);
        c.fillStyle = '#8c1d32';
        for (const yy of [21, 41]) c.fillRect(x + 2 * s, y + yy * s, pw - 4 * s, 0.35 * s);
        const lines = (lx: number, ly: number, n: number, lw: number) => {
            c.fillStyle = 'rgba(30,30,30,0.45)';
            for (let i = 0; i < n; i++) c.fillRect(lx, ly + i * 2.2 * s, (i === n - 1 ? 0.6 : 1) * lw, 0.9 * s);
        };
        const half = (pw - 6 * s) / 2;
        text('Discgolf', x + 3 * s, y + 25 * s, 3.4 * s, '#111');
        lines(x + 3 * s, y + 28.5 * s, 5, half - 2 * s);
        text('Älmhult Discgolfpark', x + 4 * s + half, y + 25 * s, 3.4 * s, '#111');
        lines(x + 4 * s + half, y + 28.5 * s, 3, half - 2 * s);
        text('Spelregler', x + 3 * s, y + 45 * s, 3.4 * s, '#111');
        for (let i = 0; i < 5; i++) {
            const ry = y + (50 + i * 9) * s;
            c.strokeStyle = '#8c1d32'; c.lineWidth = 0.4 * s; c.beginPath(); c.arc(x + 4.5 * s, ry + 1 * s, 1.4 * s, 0, Math.PI * 2); c.stroke();
            text(String(i + 1), x + 4.5 * s, ry + 1.1 * s, 2 * s, '#8c1d32', 700, 'center');
            lines(x + 7.5 * s, ry, 3, half - 6.5 * s);
        }
        text('Kartförklaringar', x + 4 * s + half, y + 45 * s, 3.4 * s, '#111');
        const kx = x + 6 * s + half, key = (yy: number, label: string, icon: (ix: number, iy: number) => void) => {
            icon(kx, y + yy * s); text(label, kx + 4 * s, y + yy * s, 2.4 * s, '#222');
        };
        key(51, 'Informationstavla', (ix, iy) => { c.fillStyle = '#2f9ad8'; c.beginPath(); c.arc(ix, iy, 1.5 * s, 0, Math.PI * 2); c.fill(); });
        key(57, 'Korg', (ix, iy) => { c.fillStyle = '#e48a2c'; c.beginPath(); c.arc(ix, iy, 1.5 * s, 0, Math.PI * 2); c.fill(); c.fillStyle = '#3a3c3c'; c.beginPath(); c.arc(ix, iy, 1.1 * s, 0, Math.PI * 2); c.fill(); });
        key(63, 'Hålets nummer', (ix, iy) => { c.strokeStyle = '#111'; c.lineWidth = 0.4 * s; c.beginPath(); c.arc(ix, iy, 1.5 * s, 0, Math.PI * 2); c.stroke(); text('5', ix, iy + 0.1 * s, 2 * s, '#111', 700, 'center'); });
        key(69, 'Utkast', (ix, iy) => { c.fillStyle = '#4cb07b'; c.fillRect(ix - 1.8 * s, iy - 1 * s, 3.6 * s, 2 * s); });
        key(75, 'Parkering', (ix, iy) => { c.fillStyle = '#9a7556'; c.fillRect(ix - 1.5 * s, iy - 1.5 * s, 3 * s, 3 * s); text('P', ix, iy + 0.1 * s, 2.2 * s, '#fff', 700, 'center'); });
        key(81, 'Träd', (ix, iy) => { c.fillStyle = '#5aa04a'; c.beginPath(); c.arc(ix, iy, 1.4 * s, 0, Math.PI * 2); c.fill(); });
    }
    // the score card: hole, par and length (the total is the sum; the club's board says 504 m)
    {
        const x = w * 0.015, y = h * 0.84, cw = w * 0.026, rh = h * 0.045;
        const cols = ['Hål', ...NINE_HOLES.map((hl) => String(hl.n)), 'Tot'];
        const par = ['Par', ...NINE_HOLES.map((hl) => String(hl.par)), String(NINE_HOLES.reduce((s, hl) => s + hl.par, 0))];
        const len = ['Längd', ...NINE_HOLES.map((hl) => String(hl.length)), String(NINE_HOLES.reduce((s, hl) => s + hl.length, 0))];
        const wOf = (i: number) => (i === 0 ? cw * 2.1 : i === cols.length - 1 ? cw * 1.5 : cw);
        c.fillStyle = '#1f1f1f'; c.fillRect(x - 3, y - 3, cols.reduce((s, _, i) => s + wOf(i), 0) + 6, rh * 3 + 6);
        [cols, par, len].forEach((row, r) => {
            let cx = x;
            row.forEach((v, i) => {
                const cwi = wOf(i);
                c.fillStyle = r === 0 ? '#2f8a4e' : '#f7c98a'; c.fillRect(cx + 1, y + r * rh + 1, cwi - 2, rh - 2);
                text(v, cx + cwi / 2, y + r * rh + rh / 2, rh * (i === 0 ? 0.5 : 0.55), r === 0 ? '#f3c04f' : '#222', r === 0 ? 500 : 400, 'center');
                cx += cwi;
            });
        });
    }
    // the compass rose: east up, north left
    {
        const cx = w * 0.925, cy = h * 0.76, r = h * 0.06;
        c.strokeStyle = '#111'; c.lineWidth = r * 0.04; c.beginPath(); c.arc(cx, cy, r * 0.6, 0, Math.PI * 2); c.stroke();
        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            for (const side of [-1, 1]) {
                c.fillStyle = side < 0 ? '#111' : '#f2f2f2';
                c.beginPath(); c.moveTo(cx, cy);
                c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
                c.lineTo(cx + Math.cos(a + side * Math.PI / 4) * r * 0.2, cy + Math.sin(a + side * Math.PI / 4) * r * 0.2);
                c.closePath(); c.fill();
            }
        }
        text('E', cx, cy - r * 1.3, r * 0.4, '#111', 700, 'center');
        text('W', cx, cy + r * 1.3, r * 0.4, '#111', 700, 'center');
        text('N', cx - r * 1.35, cy, r * 0.4, '#111', 700, 'center');
        text('S', cx + r * 1.35, cy, r * 0.4, '#111', 700, 'center');
    }
}

/** A hole sign: portrait, the facts on the left, the hole drawn on the right. */
function drawHole(c: CanvasRenderingContext2D, w: number, h: number, b: Board) {
    const hole = NINE_HOLES.find((x) => x.n === b.hole);
    if (!hole) return;
    const u = w / 100;                                                       // a hundredth of the width
    const text = (s: string, x: number, y: number, px: number, col = '#141414', weight = 400, align: CanvasTextAlign = 'left') => {
        c.fillStyle = col; c.font = `${weight} ${px}px ${SANS}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
    };
    c.fillStyle = '#e1ecd0'; c.fillRect(0, 0, w, h);
    // the number in a green ring, the course's name beside it
    c.fillStyle = '#ffffff'; c.strokeStyle = '#2f9a4e'; c.lineWidth = 3 * u;
    c.beginPath(); c.arc(17 * u, 17 * u, 12.5 * u, 0, Math.PI * 2); c.fill(); c.stroke();
    text('#', 9 * u, 12 * u, 5 * u, '#2f9a4e', 700, 'center');
    text(String(hole.n), 18.5 * u, 18.5 * u, 19 * u, '#2f9a4e', 400, 'center');
    text('Älmhult Junior', 34 * u, 11 * u, 8.5 * u, '#141414');
    text('DiscGolfPark', 34 * u, 20.5 * u, 8.5 * u, '#141414');
    // par and length, a note in orange, the club's badge
    text('Par 3', 15 * u, 42 * u, 11 * u, '#141414', 400, 'center');
    c.fillStyle = '#141414'; c.fillRect(3 * u, 49 * u, 25 * u, 0.5 * u);
    text(`${hole.length} m`, 15 * u, 57 * u, 11 * u, '#141414', 400, 'center');
    c.fillStyle = '#f2a33a'; c.beginPath(); c.roundRect(3 * u, 69 * u, 25 * u, 30 * u, 1.5 * u); c.fill();
    text('!', 7 * u, 79 * u, 14 * u, '#ffffff', 800, 'center');
    c.fillStyle = 'rgba(40,30,10,0.55)';
    for (let i = 0; i < 7; i++) c.fillRect(11 * u, (72 + i * 3.6) * u, (i === 6 ? 9 : 15) * u, 1.1 * u);
    {
        const bx = 15.5 * u, by = 118 * u, r = 10 * u;
        c.strokeStyle = '#1f2a22'; c.lineWidth = 1.4 * u; c.beginPath(); c.arc(bx, by, r, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#1f2a22'; c.fillRect(bx - r * 1.2, by - r * 0.22, r * 2.4, r * 0.44);
        text('ÄLMHULT', bx, by, r * 0.36, '#e1ecd0', 700, 'center');
        text('★★★', bx, by - r * 0.52, r * 0.3, '#1f2a22', 700, 'center');
    }
    // the hole: a dark green panel, the fairway turned so the basket is straight above the tee
    const px = 33 * u, py = 30 * u, pw = 63 * u, ph = h - py - 4 * u;
    c.save();
    c.beginPath(); c.roundRect(px, py, pw, ph, 3 * u); c.clip();
    c.fillStyle = '#2f8a55'; c.fillRect(px, py, pw, ph);
    const f = hole.fairway, t = f[0], e = f[f.length - 1];
    const ang = Math.atan2(e[1] - t[1], e[0] - t[0]);                          // tee -> basket, world
    const span = Math.hypot(e[0] - t[0], e[1] - t[1]);
    const k = (ph * 0.8) / span, cs = Math.cos(-ang - Math.PI / 2), sn = Math.sin(-ang - Math.PI / 2);
    // world -> panel: the tee at the bottom middle, the basket at the top
    const P = ([x, z]: XZ): [number, number] => {
        const dx = x - t[0], dz = z - t[1];
        return [px + pw / 2 + (dx * cs - dz * sn) * k, py + ph * 0.9 + (dx * sn + dz * cs) * k];
    };
    const stroke = (pts: XZ[], col: string, m: number, dash: number[] = []) => {
        c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...P(p)) : c.moveTo(...P(p))));
        c.strokeStyle = col; c.lineWidth = m * k; c.setLineDash(dash.map((d) => d * k)); c.lineCap = c.lineJoin = 'round'; c.stroke(); c.setLineDash([]);
    };
    for (const p of NINE_PATHS) stroke(p, '#8f6f51', 2.6);
    for (const other of NINE_HOLES) if (other !== hole) stroke(other.fairway, '#4d9a68', 12);
    stroke(f, '#b3d28b', 15);
    stroke(f, '#eae7d2', 11.5);
    stroke(f, '#1d1d1d', 0.5, [1.6, 1.2]);
    const [tx, ty] = P(t), [nx, ny] = P(f[1]);
    c.save(); c.translate(tx, ty); c.rotate(Math.atan2(ny - ty, nx - tx));
    c.fillStyle = '#4cb07b'; c.strokeStyle = '#1f3a2a'; c.lineWidth = 0.35 * k;
    c.fillRect(-1.5 * k, -1.6 * k, 3 * k, 3.2 * k); c.strokeRect(-1.5 * k, -1.6 * k, 3 * k, 3.2 * k);
    c.restore();
    const [bx, by] = P(e);
    c.fillStyle = '#e48a2c'; c.beginPath(); c.arc(bx, by, 2 * k, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3a3c3c'; c.beginPath(); c.arc(bx, by, 1.5 * k, 0, Math.PI * 2); c.fill();
    text('DiscGolfPark', px + pw - 2 * u, py + ph - 3.5 * u, 4 * u, '#ffffff', 700, 'right');
    c.restore();
}

const DRAW: Record<Board['id'], (c: CanvasRenderingContext2D, w: number, h: number, b: Board) => void> = { course: drawCourse, banner: drawBanner, dogpark: drawDogPark, nine: drawNine, hole: drawHole };

/** The boards that light up at night: the hole signs and the course map at the start. */
const LIT = new Set<Board['id']>(['hole', 'nine']);

/** One mesh per board, with its own small canvas texture. */
export function boardMeshes(boards: Board[]) {
    const made: { geo: BufferGeometry; mat: MeshStandardMaterial; tex: CanvasTexture }[] = [];
    const meshes: Mesh[] = [];
    if (typeof document === 'undefined') return { meshes, dispose() {} };
    for (const b of boards) {
        const L = Math.hypot(b.to[0] - b.from[0], b.to[2] - b.from[2]);
        const ppm = b.ppm ?? Math.min(400, 1024 / L, 512 / b.h);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(L * ppm); canvas.height = Math.round(b.h * ppm);
        const c = canvas.getContext('2d');
        if (!c) continue;
        DRAW[b.id](c, canvas.width, canvas.height, b);
        const tex = new CanvasTexture(canvas);
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = 4;
        const [a, e] = [b.from, b.to];
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute([a[0], a[1], a[2], e[0], e[1], e[2], e[0], e[1] + b.h, e[2], a[0], a[1] + b.h, a[2]], 3));
        geo.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
        geo.setIndex([0, 1, 2, 0, 2, 3]);
        geo.computeVertexNormals();
        const mat = new MeshStandardMaterial({ map: tex, roughness: 0.8, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
        const mesh = new Mesh(geo, mat);
        mesh.receiveShadow = true;
        if (LIT.has(b.id)) {
            // the course's own signs are lit from behind at night (night.ts), so you can read them
            mat.emissiveMap = tex;
            mat.emissive = new Color(1, 1, 1);
            mat.emissiveIntensity = 0;
            mesh.onBeforeRender = () => { mat.emissiveIntensity = 0.75 * lampMap.w; };
        }
        made.push({ geo, mat, tex });
        meshes.push(mesh);
    }
    return { meshes, dispose() { for (const m of made) { m.geo.dispose(); m.mat.dispose(); m.tex.dispose(); } } };
}
