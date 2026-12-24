// A play place's sign: what is written on it and where (pure, tested), painted; and the plate it is on, a real one with a thickness,
// rounded corners and a rim, both sides alike. Its rim takes its colour from a strip at the foot of the same picture, so the plate is one
// mesh with one picture, and no corner of it has to be cut away in the shader.
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, ShapeGeometry, type CanvasTexture } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasPicture } from '@elmhood/town-kit';

/** The plate (m), its corners, thickness and how wide its rim is. */
export const PLATE = { w: 2.9, h: 1.12, round: 0.3, thick: 0.1, rim: 0.07 };
/** The picture (dots): the face, and under it the strip with the rim's colour. */
const W = 512, H = Math.round((W * (PLATE.h - 2 * PLATE.rim)) / (PLATE.w - 2 * PLATE.rim)), STRIP = 28;

const PAD = 24, GAP = 20, BADGE = 136, NAME = 58, NOTE = 30, SMALL = 40, LINE = 1.06, UNDER = 12;
export type Face = { /** the badge's middle and width */ badge: { x: number; y: number; d: number }; /** each line's left edge, the middle of its height, and its letters' size */ lines: { text: string; x: number; y: number; size: number; note: boolean }[] };

/** Where everything stands: the badge and the text as one block in the plate's middle, each line as large as it can be; a long name on two
 *  lines. `wide`: how wide a text is in letters of 100 dots. */
export function faceOf(name: string, note: string, wide: (text: string, note: boolean) => number): Face {
    const room = W - 2 * PAD - BADGE - GAP, fit = (text: string, most: number, isNote: boolean) => Math.min(most, (100 * room) / wide(text, isNote));
    let names = [name];
    if (fit(name, NAME, false) < SMALL) {
        const words = name.split(' ');
        let best = fit(name, NAME, false) * 1.15;
        for (let i = 1; i < words.length; i++) { const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')], size = Math.min(...two.map((t) => fit(t, 46, false))); if (size > best) { best = size; names = two; } }
    }
    const size = Math.min(...names.map((t) => fit(t, names.length > 1 ? 46 : NAME, false))), small = fit(note, NOTE, true);
    const high = names.length * size * LINE + UNDER + small, text = Math.max(...names.map((t) => (wide(t, false) * size) / 100), (wide(note, true) * small) / 100);
    const x0 = (W - (BADGE + GAP + text)) / 2, x = x0 + BADGE + GAP, y0 = (H - high) / 2;
    return {
        badge: { x: x0 + BADGE / 2, y: H / 2, d: BADGE },
        lines: [...names.map((t, i) => ({ text: t, x, y: y0 + (i + 0.5) * size * LINE, size, note: false })), { text: note, x, y: y0 + names.length * size * LINE + UNDER + small / 2, size: small, note: true }],
    };
}

const FONT = (size: number, note: boolean) => `${note ? 500 : 600} ${size}px Fredoka, system-ui, sans-serif`;
const EMOJI = (size: number) => `${size}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"`;

/** An emoji in the middle of a round badge: by what is seen of it, as each device's letters lie differently in their line. `band`: how much of
 *  its half is of the sign's own dark colour, round the light middle (much of it up in the sky, before pale clouds). */
export function paintBadge(g: CanvasRenderingContext2D, icon: string, x: number, y: number, d: number, ink: string, bg: string, band = 0.08) {
    const shine = g.createLinearGradient(0, y - d / 2, 0, y + d / 2);
    shine.addColorStop(0, '#ffffff'); shine.addColorStop(0.55, ink); shine.addColorStop(1, ink);
    g.fillStyle = shine; g.beginPath(); g.arc(x, y, d / 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(x, y, d / 2 - d * 0.05, 0, Math.PI * 2); g.fill();
    // (a light ground: many of the pictures are dark)
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, (d / 2) * (0.9 - band), 0, Math.PI * 2); g.fill();
    g.fillStyle = ink; g.globalAlpha = 0.3; g.fill(); g.globalAlpha = 1;
    g.fillStyle = '#20242c';
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = EMOJI(d * 0.66 * (0.9 - band));
    const m = g.measureText(icon);
    g.fillText(icon, x - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

export function signPicture(s: { name: string; icon: string; bg: string; ink: string }, note: string): CanvasTexture | null {
    return canvasPicture(W, H + STRIP, (g) => {
        g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
        const sheen = g.createLinearGradient(0, 0, 0, H);
        sheen.addColorStop(0, 'rgba(255,255,255,0.16)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
        g.fillStyle = sheen; g.fillRect(0, 0, W, H);
        g.fillStyle = s.ink; g.fillRect(0, H, W, STRIP);
        const f = faceOf(s.name, note, (t, small) => { g.font = FONT(100, small); return g.measureText(t).width; });
        paintBadge(g, s.icon, f.badge.x, f.badge.y, f.badge.d, s.ink, s.bg);
        g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        for (const l of f.lines) {
            g.font = FONT(l.size, l.note); g.fillStyle = l.note ? '#ffffff' : s.ink; g.globalAlpha = l.note ? 0.88 : 1;
            // (by the height of its capitals, so a line with no g or j stands as the others)
            const cap = g.measureText('H').actualBoundingBoxAscent;
            g.fillText(l.text, l.x, l.y + cap / 2);
        }
        g.globalAlpha = 1;
    }, 8, 'seen');
}

function rounded(w: number, h: number, r: number): Shape {
    const s = new Shape(), x = w / 2, y = h / 2;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
    s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
}

/** The plate, its middle in the origin, its faces along z both ways; a colour in the corners shades its rim (it is lit by nothing). */
export function plateGeometry(): BufferGeometry {
    const { w, h, round, thick, rim } = PLATE, bevel = 0.025, fw = w - 2 * rim, fh = h - 2 * rim, foot = STRIP / (H + STRIP);
    const body = new ExtrudeGeometry(rounded(w - 2 * bevel, h - 2 * bevel, round - bevel), { depth: thick - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -(thick - 2 * bevel) / 2);
    const uv = body.getAttribute('uv'), nrm = body.getAttribute('normal'), n = uv.count, shade = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { uv.setXY(i, 0.5, foot * 0.4); shade.fill(Math.min(1, 0.72 + 0.28 * nrm.getY(i) + 0.22 * Math.abs(nrm.getZ(i))), i * 3, i * 3 + 3); }
    body.setAttribute('color', new Float32BufferAttribute(shade, 3));
    const face = (back: boolean) => {
        const g = new ShapeGeometry(rounded(fw, fh, round - rim), 6), p = g.getAttribute('position'), t = g.getAttribute('uv');
        for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i) / fw + 0.5, foot + (p.getY(i) / fh + 0.5) * (1 - foot));
        g.setAttribute('color', new Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
        g.translate(0, 0, thick / 2 + 0.008);
        return (back ? g.rotateY(Math.PI) : g).toNonIndexed();
    };
    const parts = [body, face(false), face(true)], all = mergeGeometries(parts)!;
    for (const q of parts) q.dispose();
    return all;
}
