// What the pictures of the plants hold: leaves, hedges, bark. Painting them takes some 0.4 s at a phone's speed, so a worker does it (paint.worker.ts); until they
// come the plants have plain ones (textures.ts). No page and no three.js in here.
import { BARK_COLUMNS, BARK_RIM, barkU, type Skin } from './placement.ts';
import { rng } from './rand.ts';

export type Canvas = HTMLCanvasElement | OffscreenCanvas;
/** Gives a canvas its size, empty, and what one draws on it with. */
function sized(canvas: Canvas, w: number, h: number) {
    canvas.width = w; canvas.height = h;
    return canvas.getContext('2d') as CanvasRenderingContext2D;
}

/**
 * A leaf cluster seen from outside: many small leaves, dense in the middle and ragged at the
 * rim (alpha-tested). Three clusters side by side: broad leaves (linden / maple / oak),
 * small birch leaves on hanging twigs, pine needle tufts, whose very centres are solid, so
 * crown-core geometry can sample an opaque texel; and a spruce's bough from the trunk (left) out to
 * its tip, seen from above, its middle line solid.
 */
function paintLeaves(canvas: Canvas) {
    const S = 256;
    const g = sized(canvas, S * 4, S);
    const r = rng(7);
    const cluster = (cx: number, size: number, count: number, hue: number, light: number, droop: boolean) => {
        // solid core
        g.fillStyle = `hsl(${hue * 360}, 32%, ${light * 70}%)`;
        g.beginPath(); g.arc(cx, S / 2, S * 0.2, 0, Math.PI * 2); g.fill();
        if (droop) {
            g.strokeStyle = 'rgba(70,60,45,0.9)'; g.lineWidth = 1.2;
            for (let i = 0; i < 14; i++) {
                const x = cx + (r() - 0.5) * S * 0.8, y = S * 0.08 + r() * S * 0.3;
                g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 30, y + 60, x + (r() - 0.5) * 20, y + 90 + r() * 60); g.stroke();
            }
        }
        for (let i = 0; i < count; i++) {
            // radius biased to the centre, ragged rim
            const a = r() * Math.PI * 2, d = Math.pow(r(), 0.65) * S * 0.47;
            const x = cx + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * (droop ? 1.05 : 0.95);
            const shade = 1 - (d / (S * 0.47)) * 0.25; // rim leaves a bit darker (inside the crown)
            const l = (light + (r() - 0.5) * 0.22) * shade;
            g.fillStyle = `hsl(${(hue + (r() - 0.5) * 0.05) * 360}, ${28 + r() * 18}%, ${Math.max(15, l * 100)}%)`;
            g.save();
            g.translate(x, y);
            g.rotate(droop ? Math.PI / 2 + (r() - 0.5) * 1.2 : r() * Math.PI * 2);
            const L = size * (0.7 + r() * 0.6);
            g.beginPath();
            g.moveTo(-L, 0);
            g.quadraticCurveTo(-L * 0.2, -L * 0.62, L, 0);
            g.quadraticCurveTo(-L * 0.2, L * 0.62, -L, 0);
            g.fill();
            g.restore();
        }
    };
    cluster(S / 2, 12, 620, 0.24, 0.55, false);
    cluster(S * 1.5, 7, 900, 0.21, 0.6, true);
    // pine: tufts of dark needles radiating from twig ends
    const px = S * 2.5;
    g.fillStyle = 'hsl(95, 30%, 22%)';
    g.beginPath(); g.arc(px, S / 2, S * 0.2, 0, Math.PI * 2); g.fill();
    g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
        const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7) * S * 0.4;
        const tx = px + Math.cos(a) * d, ty = S / 2 + Math.sin(a) * d * 0.9;
        for (let k = 0; k < 22; k++) {
            const b = r() * Math.PI * 2, L = 8 + r() * 12;
            g.strokeStyle = `hsl(${88 + r() * 20}, ${25 + r() * 15}%, ${16 + r() * 22}%)`;
            g.lineWidth = 1.6;
            g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.cos(b) * L, ty + Math.sin(b) * L); g.stroke();
        }
    }
    // spruce: twigs off both sides of the bough, forwards, longest a third of the way out, each a brush of short needles; their tips the lightest
    const needles = (x0: number, y0: number, x1: number, y1: number, half: number, light: number) => {
        const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
        for (let d = 0; d < L; d += 1.5) for (const s of [-1, 1]) {
            const t = d / L, n = half * (1 - 0.45 * t) * (0.7 + r() * 0.6), x = x0 + ux * d, y = y0 + uy * d;
            g.strokeStyle = `hsl(${80 + r() * 34}, ${18 + r() * 13}%, ${light * (0.65 + 0.6 * t) * (0.8 + r() * 0.4)}%)`;
            g.lineWidth = 1.9;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + (ux * 0.75 - uy * s * 0.8) * n, y + (uy * 0.75 + ux * s * 0.8) * n); g.stroke();
        }
    };
    const sx = S * 3, my = S / 2;
    g.fillStyle = 'hsl(100, 22%, 23%)';
    g.beginPath(); g.moveTo(sx, my - 26); g.lineTo(sx + S * 0.55, my - 12); g.lineTo(sx + S * 0.9, my); g.lineTo(sx + S * 0.55, my + 12); g.lineTo(sx, my + 26); g.fill();
    for (let i = 0; i < 26; i++) for (const s of [-1, 1]) {
        const t = (i + r() * 0.7) / 26, x = sx + 4 + t * S * 0.86, long = S * 0.5 * (0.55 + 0.45 * Math.min(1, t / 0.25)) * Math.pow(1 - t, 0.75) * (0.72 + r() * 0.36);
        needles(x, my, Math.min(sx + S - 5, x + long * 0.55), my + s * Math.min(S / 2 - 7, long * 0.9), 11, 37);
    }
    needles(sx + 10, my, sx + S - 9, my, 9, 41);
    // a light spot where the bough begins, for what stands in a wood with colours of its own (species.ts WHITE)
    g.fillStyle = '#ecebe4'; g.fillRect(sx + 1, my + 1, 10, 10);
}
/** Round leaves and a plain bough, of the picture's own colours. */
function plainLeaves(canvas: Canvas) {
    const S = 256, g = sized(canvas, S * 4, S);
    ['#7a9f4c', '#91a656', '#3f5b2e'].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.arc((k + 0.5) * S, S / 2, S * 0.4, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = '#597548'; g.beginPath(); g.moveTo(S * 3, S * 0.15); g.lineTo(S * 3.95, S / 2); g.lineTo(S * 3, S * 0.85); g.fill();
    g.fillStyle = '#ecebe4'; g.fillRect(S * 3 + 1, S / 2 + 1, 10, 10);   // (WHITE, as in the picture)
}

/** Tileable leafy texture for clipped hedges and bushes (repeat-wrapped, world-scaled uvs: LEAVES metres of it): the dark
 *  inside, and leaves of two or three centimetres over each other, those farther in darker, each lit from above. */
function paintHedge(canvas: Canvas) {
    const S = 256, N = 2600;
    const g = sized(canvas, S, S);
    const r = rng(23);
    g.fillStyle = 'hsl(88, 28%, 21%)'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < N; i++) {
        const out = i / N, x = r() * S, y = r() * S, L = 3 + r() * 2.6, rot = r() * Math.PI * 2, light = 26 + 38 * out * (0.7 + r() * 0.6), hue = 76 + r() * 22, sat = 26 + r() * 18;
        for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
            if (x + ox < -8 || x + ox > S + 8 || y + oy < -8 || y + oy > S + 8) continue;
            for (const [dy, l] of [[0.9, light * 0.62], [0, light]] as const) {
                g.fillStyle = `hsl(${hue}, ${sat}%, ${l}%)`;
                g.beginPath(); g.ellipse(x + ox, y + oy + dy, L, L * 0.52, rot, 0, Math.PI * 2); g.fill();
            }
        }
    }
}
function plainHedge(canvas: Canvas) {
    const g = sized(canvas, 256, 256);
    g.fillStyle = '#738f51'; g.fillRect(0, 0, 256, 256);
}

/**
 * Paints the picture of the barks (BARK_M of a trunk, placement.ts): a column each (barkU there): plates (oak, pine: long ones parted by dark jagged cracks), birch (white, thin dark
 * lines across, a few black scars), ridges (linden, maple: grey, finely furrowed lengthwise), scales (spruce: small round flakes), granite (a wood's stones: grains and lichen). v runs up the trunk and repeats; a birch's dark foot is in its corners' colours (species.ts).
 */
function paintBark(canvas: Canvas) {
    const cell = 256, H = 512, rim = cell * BARK_RIM, half = cell - 2 * rim;   // (half: once round a trunk)
    const g = sized(canvas, cell * BARK_COLUMNS, H);
    const r = rng(11);
    /** The column of a bark, its rims too, in one colour. */
    const fill = (b: Skin, colour: string) => { g.fillStyle = colour; g.fillRect(barkU(b)[0] * cell * BARK_COLUMNS - rim, 0, cell, H); };
    /** Draws it again a whole turn away, so what crosses an edge of a trunk's turn goes on at the other one, and in the rims. `near`: x, y and how far from there it reaches: copies that don't come
     *  into the column aren't drawn. */
    const round = (b: Skin, draw: () => void, near?: readonly [number, number, number]) => {
        const x0 = barkU(b)[0] * cell * BARK_COLUMNS;
        g.save(); g.beginPath(); g.rect(x0 - rim, 0, cell, H); g.clip();
        for (const dx of [-half, 0, half]) for (const dy of [-H, 0, H]) {
            if (near && (Math.abs(near[0] + dx - half / 2) > half / 2 + rim + near[2] || Math.abs(near[1] + dy - H / 2) > H / 2 + near[2])) continue;
            g.save(); g.translate(x0 + dx, dy); draw(); g.restore();
        }
        g.restore();
    };
    // furrowed: long plates, some lighter than others, parted by jagged cracks that run up it and by short slanting ones between those
    fill('plates', 'hsl(27, 15%, 43%)');
    const COLS = 11, STEPS = 18, wide = half / COLS;
    // where crack k is at step s; its first step is its last, so the picture meets itself
    const xs = Array.from({ length: COLS }, (_, k) => Array.from({ length: STEPS }, () => (k + 0.5) * wide + (r() - 0.5) * wide * 0.7)), crack = (k: number, s: number) => xs[(k + COLS) % COLS]![s % STEPS]! + Math.floor(k / COLS) * half;
    for (let k = 0; k < COLS; k++) for (let s = Math.floor(r() * 3); s < STEPS;) {
        const n = 2 + Math.floor(r() * 4), l = 36 + r() * 15, hue = 24 + r() * 6, from = s, slant = (r() - 0.5) * 18, slant2 = (r() - 0.5) * 18;
        round('plates', () => {
            const y = (q: number) => (q / STEPS) * H;
            g.fillStyle = `hsl(${hue}, 15%, ${l}%)`; g.beginPath(); g.moveTo(crack(k, from), y(from) - slant);
            for (let q = from; q <= from + n; q++) g.lineTo(crack(k, q), y(q) - (q === from ? slant : q === from + n ? slant2 : 0));
            for (let q = from + n; q >= from; q--) g.lineTo(crack(k + 1, q), y(q) + (q === from ? slant : q === from + n ? slant2 : 0));
            g.closePath(); g.fill();
            g.strokeStyle = 'rgba(48,38,31,0.85)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(crack(k, from), y(from) - slant); g.lineTo(crack(k + 1, from), y(from) + slant); g.stroke();
        });
        s += n;
    }
    // the grain, up and down
    for (let i = 0; i < 520; i++) { const x = r() * half, y = r() * H, w = 0.8 + r() * 1.2, h = 6 + r() * 26, dark = r() < 0.6; round('plates', () => { g.fillStyle = dark ? 'rgba(50,40,33,0.35)' : 'rgba(200,184,164,0.22)'; g.fillRect(x, y, w, h); }, [x, y, 34]); }
    for (let k = 0; k < COLS; k++) {
        const ws = Array.from({ length: STEPS }, () => 1.6 + r() * 4.2);
        // (its lit edge first, then the dark)
        for (const [o, more, colour] of [[1.4, 0, 'rgba(186,168,148,0.5)'], [0, 0, '#352b24']] as const) round('plates', () => {
            g.fillStyle = colour; g.beginPath();
            for (let s = 0; s <= STEPS; s++) g.lineTo(crack(k, s) - ws[s % STEPS]! / 2 + o, (s / STEPS) * H);
            for (let s = STEPS; s >= 0; s--) g.lineTo(crack(k, s) + ws[s % STEPS]! / 2 + o + more, (s / STEPS) * H);
            g.closePath(); g.fill();
        });
    }
    /** `n` marks here and there, none reaching farther than `reach` from where it is. */
    const spots = (b: Skin, n: number, reach: number, draw: (x: number, y: number) => () => void) => { for (let i = 0; i < n; i++) { const x = r() * half, y = r() * H; round(b, draw(x, y), [x, y, reach]); } };
    // birch
    fill('birch', '#e9e7df');
    spots('birch', 34, 90, (x, y) => { const w = 25 + r() * 60, h = 10 + r() * 30, warm = r() < 0.4; return () => { g.fillStyle = warm ? 'rgba(214,190,165,0.22)' : 'rgba(150,152,146,0.2)'; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fill(); }; });
    spots('birch', 150, 36, (x, y) => { const w = 5 + r() * 26, h = 0.8 + r() * 1.7, a = 0.35 + r() * 0.5; return () => { g.fillStyle = `rgba(52,46,42,${a})`; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fill(); }; });
    // scars where boughs have been: small ones, and some as wide as a hand is long, which are what one sees of a birch across a field
    const scar = (n: number, wide: number, high: number) => spots('birch', n, 2 * wide, (x, y) => { const w = wide * (0.7 + r() * 0.6), h = high * (0.7 + r() * 0.6), s = r() < 0.5 ? -1 : 1; return () => { g.fillStyle = 'rgba(30,26,24,0.92)'; g.beginPath(); g.moveTo(x - w, y + h * 0.7); g.quadraticCurveTo(x - w * 0.2, y - h * 1.5, x + s * 2, y - h); g.quadraticCurveTo(x + w * 0.3, y - h * 1.2, x + w, y + h * 0.8); g.quadraticCurveTo(x, y + h * 0.1, x - w, y + h * 0.7); g.fill(); }; });
    scar(5, 19, 8); scar(5, 46, 19);
    // ridges: grey, with long narrow furrows that part and meet, a lit edge by each, and a pale or greenish bloom here and there
    fill('ridges', 'hsl(30, 9%, 38%)');
    spots('ridges', 26, 90, (x, y) => { const w = 14 + r() * 34, h = 24 + r() * 60, c = r() < 0.5 ? 'rgba(150,150,138,0.18)' : r() < 0.5 ? 'rgba(112,120,92,0.2)' : 'rgba(70,62,54,0.2)'; return () => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fill(); }; });
    spots('ridges', 230, 100, (x, y) => {
        const l = 26 + r() * 62, w = 1.3 + r() * 2.5, lean = (r() - 0.5) * 13, bend = (r() - 0.5) * 9, a = 0.5 + r() * 0.35;
        const slit = (o: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + o - lean, y - l); g.quadraticCurveTo(x + o + bend + w, y, x + o + lean, y + l); g.quadraticCurveTo(x + o + bend - w, y, x + o - lean, y - l); g.fill(); };
        return () => { slit(1.7, 'rgba(168,158,144,0.36)'); slit(0, `rgba(56,49,43,${a})`); };
    });
    // scales: small thin flakes, lighter at their loose lower edge, brown between them
    fill('scales', 'hsl(22, 15%, 23%)');
    spots('scales', 760, 18, (x, y) => {
        const w = 6.5 + r() * 7, h = 5.5 + r() * 7, turn = (r() - 0.5) * 0.9, hue = 20 + r() * 12, sat = 8 + r() * 8, l = 30 + r() * 13;
        return () => {
            for (const [dy, k, light] of [[1.8, 1.08, 15], [0.6, 1.02, l + 7], [-0.6, 0.94, l]] as const) { g.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`; g.beginPath(); g.ellipse(x, y + dy, w * k, h * k, turn, 0, Math.PI * 2); g.fill(); }
        };
    });
    // granite: grains of grey, white, black and a little red, and pale crusts of lichen
    fill('granite', 'hsl(28, 4%, 51%)');
    spots('granite', 30, 60, (x, y) => { const w = 12 + r() * 40, h = 10 + r() * 34, dark = r() < 0.6; return () => { g.fillStyle = dark ? 'rgba(60,58,58,0.13)' : 'rgba(214,212,204,0.14)'; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fill(); }; });
    spots('granite', 1500, 5, (x, y) => { const w = 1.2 + r() * 2.8, h = 1.2 + r() * 2.8, k = r(), a = 0.3 + r() * 0.4; return () => { g.fillStyle = k < 0.42 ? `rgba(46,44,46,${a})` : k < 0.84 ? `rgba(222,218,210,${a})` : `rgba(168,120,100,${a})`; g.fillRect(x, y, w, h); }; });
    spots('granite', 14, 24, (x, y) => { const blots = Array.from({ length: 6 }, () => [(r() - 0.5) * 20, (r() - 0.5) * 20, 3 + r() * 7] as const); return () => { g.fillStyle = 'rgba(196,204,182,0.42)'; for (const [dx, dy, w] of blots) { g.beginPath(); g.arc(x + dx, y + dy, w, 0, Math.PI * 2); g.fill(); } }; });
}
/** The mean of each bark's picture: a trunk far off looks the same with either. */
const PLAIN: Record<Skin, string> = { plates: '#746356', birch: '#ccc8bf', ridges: '#686158', scales: '#62564d', granite: '#89857f' };
function plainBark(canvas: Canvas) {
    const g = sized(canvas, 256 * BARK_COLUMNS, 512);
    for (const b of Object.keys(PLAIN) as Skin[]) { g.fillStyle = PLAIN[b]; g.fillRect((barkU(b)[0] * BARK_COLUMNS - BARK_RIM) * 256, 0, 256, 512); }
}

/** Each picture: how it is painted, and what stands for it until then. */
export const PICTURES = { leaves: { paint: paintLeaves, plain: plainLeaves }, hedge: { paint: paintHedge, plain: plainHedge }, bark: { paint: paintBark, plain: plainBark } } as const;
export type Picture = keyof typeof PICTURES;
