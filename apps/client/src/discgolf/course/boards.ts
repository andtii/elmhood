// What is painted on a disc golf course's boards, from its own data (courses.ts) and the tiles round
// it (around.ts), in the layout of the club's: the map board (east up, the title over it, the
// welcome, rules and key on the left, the score card under it, a compass rose on the right), and a
// hole's sign (its number, the course's name, par and length, a note, and the hole with the tee at
// the bottom and the basket at the top).
import type { CourseHole } from '@elmhood/protocol';
import type { Around } from './around.ts';
import { fairwayOf, type Course, type Marker, type XZ } from './courses.ts';

const SANS = 'Helvetica, Arial, sans-serif';

/** `s` in lines of at most `most` pixels in the context's font for it. */
function words(c: CanvasRenderingContext2D, s: string, most: number, size: number): string[] {
    c.font = `600 ${size}px ${SANS}`;
    const out: string[] = [];
    for (const word of s.split(' ')) {
        const l = out.length ? `${out.at(-1)} ${word}` : word;
        if (out.length && c.measureText(l).width <= most) out[out.length - 1] = l; else out.push(word);
    }
    return out;
}

/** The map of `course`, for its map board. */
export function drawMap(c: CanvasRenderingContext2D, w: number, h: number, course: Course, around: Around) {
    const { map, holes } = course;
    const k = w / (map.z1 - map.z0);                                     // pixels per metre
    /** a mark's metre in pixels: on a big course's map the marks are larger than life, to be read */
    const mk = k * Math.max(1, (map.z1 - map.z0) / 480);
    const P = ([x, z]: XZ): [number, number] => [(z - map.z0) * k, (map.x1 - x) * k];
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
    for (const ring of around.homes) { poly(ring); c.closePath(); c.fill(); }
    c.fillStyle = '#7fb6d6';
    for (const ring of around.water) { poly(ring); c.closePath(); c.fill(); }
    for (const s of around.streets) stroke(s.pts, '#9c9c98', Math.max(5, s.width));
    c.fillStyle = '#5e605f';
    for (const ring of around.houses) { poly(ring); c.closePath(); c.fill(); }
    for (const p of around.paths) stroke(p, '#c9d9a6', 4.2);
    for (const p of around.paths) stroke(p, '#8f6f51', 2.6);
    // the parking: a gravel square
    if (course.parking) {
        const [px, py] = P(course.parking), r = 7 * k;
        c.fillStyle = '#c9d9a6'; c.beginPath(); c.roundRect(px - r - 0.8 * k, py - r - 0.8 * k, 2 * r + 1.6 * k, 2 * r + 1.6 * k, 3 * k); c.fill();
        c.fillStyle = '#9a7556'; c.beginPath(); c.roundRect(px - r, py - r, 2 * r, 2 * r, 2.5 * k); c.fill();
        text('P', px, py, 7 * k, '#f4efe2', 700, 'center');
    }
    // fairways: a pale lane with a lighter edge, the dashed line of play, tee, basket and number
    for (const hl of holes) stroke(fairwayOf(hl), '#b3d28b', 15);
    for (const hl of holes) stroke(fairwayOf(hl), '#eae7d2', 11.5);
    for (const hl of holes) {
        const f = fairwayOf(hl), t = f[0], n = f[1], b = f[f.length - 1];
        stroke(f, '#1d1d1d', 0.55, [1.6, 1.2]);
        const [tx, ty] = P(t), [nx, ny] = P(n);
        c.save(); c.translate(tx, ty); c.rotate(Math.atan2(ny - ty, nx - tx));
        c.fillStyle = '#4cb07b'; c.strokeStyle = '#1f3a2a'; c.lineWidth = 0.35 * mk;
        c.fillRect(-1.2 * mk, -2.4 * mk, 3.2 * mk, 4.8 * mk); c.strokeRect(-1.2 * mk, -2.4 * mk, 3.2 * mk, 4.8 * mk);
        c.restore();
        const [bx, by] = P(b);
        c.fillStyle = '#e48a2c'; c.beginPath(); c.arc(bx, by, 2.4 * mk, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3a3c3c'; c.beginPath(); c.arc(bx, by, 1.8 * mk, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#c9cfcc'; c.lineWidth = 0.22 * mk;
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI;
            c.beginPath(); c.moveTo(bx - Math.cos(a) * 1.6 * mk, by - Math.sin(a) * 1.6 * mk); c.lineTo(bx + Math.cos(a) * 1.6 * mk, by + Math.sin(a) * 1.6 * mk); c.stroke();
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
        c.fillStyle = '#ffffff'; c.strokeStyle = '#141414'; c.lineWidth = 0.5 * mk;
        c.beginPath(); c.arc(mx, my, 4 * mk, 0, Math.PI * 2); c.fill(); c.stroke();
        text(String(hl.n), mx, my + 0.3 * mk, 6 * mk, '#141414', 400, 'center');
    }
    // you are here: the board itself
    {
        const [ix, iy] = P(course.at);
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ix, iy, 3 * mk, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#2f9ad8'; c.beginPath(); c.arc(ix, iy, 2.6 * mk, 0, Math.PI * 2); c.fill();
        text('i', ix, iy + 0.2 * mk, 4.2 * mk, '#ffffff', 700, 'center');
    }
    // the title and the club's badge
    text(course.title, w * 0.2, h * 0.1, h * 0.105, '#111111', 500);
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
    // the score card: hole, par and length, nine holes to a card; the totals are the course's on the last
    for (let from = 0; from < holes.length; from += 9) {
        const nine = holes.slice(from, from + 9), last = from + 9 >= holes.length, sum = (of: (hl: CourseHole) => number) => (last ? [String(holes.reduce((s, hl) => s + of(hl), 0))] : []);
        const x = w * (0.015 + 0.31 * (from / 9)), y = h * 0.84, cw = w * 0.026, rh = h * 0.045;
        const cols = ['Hål', ...nine.map((hl) => String(hl.n)), ...(last ? ['Tot'] : [])];
        const par = ['Par', ...nine.map((hl) => String(hl.par)), ...sum((hl) => hl.par)];
        const len = ['Längd', ...nine.map((hl) => String(hl.length)), ...sum((hl) => hl.length)];
        const wOf = (i: number) => (i === 0 ? cw * 2.1 : i > nine.length ? cw * 1.5 : cw);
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

/** A hole's sign: portrait, the facts on the left, the hole drawn on the right. */
export function drawHole(c: CanvasRenderingContext2D, w: number, h: number, course: Course, hole: CourseHole, around: Around, marker?: Marker) {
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
    text(marker?.drop ? 'Drop Zone' : course.sign[0], 34 * u, 11 * u, 8.5 * u, '#141414');
    text(marker?.drop ? '' : course.sign[1], 34 * u, 20.5 * u, 8.5 * u, '#141414');
    // par and length, a note in orange, the club's badge
    if (!marker?.drop) text(`Par ${hole.par}`, 15 * u, 42 * u, 11 * u, '#141414', 400, 'center');
    c.fillStyle = '#141414'; c.fillRect(3 * u, 49 * u, 25 * u, 0.5 * u);
    text(`${hole.length} m`, 15 * u, 57 * u, 11 * u, '#141414', 400, 'center');
    c.fillStyle = '#f2a33a'; c.beginPath(); c.roundRect(3 * u, 69 * u, 25 * u, 30 * u, 1.5 * u); c.fill();
    text('!', 7 * u, 79 * u, 14 * u, '#ffffff', 800, 'center');
    const note = marker?.drop ? 'Drop Zone' : course.notes?.[hole.n];
    if (note) {
        let size = 2.9 * u, lines = words(c, note, 16 * u, size);
        while (lines.length * size * 1.2 > 27 * u) {
            size *= 0.92;
            lines = words(c, note, 16 * u, size);
        }
        lines.forEach((l, i) => text(l, 11 * u, 71.5 * u + i * size * 1.2, size, '#2a1e0a', 600));
    } else {
        c.fillStyle = 'rgba(40,30,10,0.55)';
        for (let i = 0; i < 7; i++) c.fillRect(11 * u, (72 + i * 3.6) * u, (i === 6 ? 9 : 15) * u, 1.1 * u);
    }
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
    const f = fairwayOf(hole), t = f[0]!, e = f[f.length - 1];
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
    for (const p of around.paths) stroke(p, '#8f6f51', 2.6);
    for (const other of course.holes) if (other.n !== hole.n) stroke(fairwayOf(other), '#4d9a68', 12);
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


/** A plate with a word or an arrow on it. */
export function drawPlate(c: CanvasRenderingContext2D, w: number, h: number, { text, ink, paper }: { text: string; ink: string; paper: string }) {
    c.fillStyle = paper; c.fillRect(0, 0, w, h);
    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    const lines = text.split('\n'), size = (h * 0.8) / lines.length;
    lines.forEach((l, i) => { c.font = `700 ${size * 0.9}px ${SANS}`; c.fillText(l, w / 2, h * 0.52 + (i - (lines.length - 1) / 2) * size, w * 0.9); });
}
