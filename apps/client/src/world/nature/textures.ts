// Procedural canvas textures for vegetation (made once, shared by all tiles).
import { CanvasTexture, SRGBColorSpace, RepeatWrapping, LinearMipmapLinearFilter } from 'three';
import { rng } from './rand.ts';

function canvas(w: number, h: number) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')!] as const;
}

function finish(c: HTMLCanvasElement) {
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 4;
    return t;
}

/**
 * A leaf cluster seen from outside: many small leaves, dense in the middle and ragged at the
 * rim (alpha-tested). Three clusters side by side: broad leaves (linden / maple),
 * small birch leaves on hanging twigs, pine needle tufts, whose very centres are solid, so
 * crown-core geometry can sample an opaque texel; and a spruce's bough from the trunk (left) out to
 * its tip, seen from above, its middle line solid; and tall grass from its foot up, pale, for a field's colour to be laid on.
 */
export const leafTexture = (() => {
    const S = 256;
    const [c, g] = canvas(S * 5, S);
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
    // bark where the bough begins, for the trunks of trees far off (species.ts FAR_BARK)
    g.fillStyle = '#54463b'; g.fillRect(sx + 1, my - 11, 10, 10);
    g.fillStyle = '#ecebe4'; g.fillRect(sx + 1, my + 1, 10, 10);
    // grass: thin blades up from the foot, bent by their own weight, some with an ear
    const gx = S * 4;
    for (let i = 0; i < 95; i++) {
        const x = gx + S * (0.12 + 0.76 * r()), side = r() * 2 - 1, mid = 1 - Math.abs((x - gx) / S - 0.5) * 1.3, foot = S * (1 - 0.1 * r()), h = S * (0.3 + 0.62 * Math.pow(r(), 0.8)) * mid, bend = side * h * (0.12 + 0.3 * r()), w = 2.2 + r() * 2.2, l = 52 + r() * 26;
        const tx = Math.max(gx + 5, Math.min(gx + S - 5, x + bend)), ty = foot - h, mx = x + bend * 0.25, my2 = foot - h * 0.6;
        const up = g.createLinearGradient(0, S, 0, ty);
        up.addColorStop(0, `hsl(75, 12%, ${l * 0.62}%)`); up.addColorStop(1, `hsl(${58 + r() * 16}, 16%, ${l * 1.15}%)`);
        g.fillStyle = up;
        g.beginPath(); g.moveTo(x - w * 0.5, foot); g.quadraticCurveTo(mx - w * 0.8, my2, tx, ty); g.quadraticCurveTo(mx + w * 0.8, my2, x + w * 0.5, foot); g.fill();
        if (i % 6 === 0) { g.fillStyle = `hsl(48, 22%, ${l * 1.1}%)`; g.beginPath(); g.ellipse(tx, ty + 9, 3.4, 11, Math.atan2(bend, h) * 1.2, 0, Math.PI * 2); g.fill(); }
    }
    return finish(c);
})();

/** Tileable leafy texture for clipped hedges (repeat-wrapped, world-scaled uvs). */
export const hedgeTexture = (() => {
    const S = 128;
    const [c, g] = canvas(S, S);
    const r = rng(23);
    g.fillStyle = 'hsl(85, 30%, 26%)'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
        const x = r() * S, y = r() * S, L = 3 + r() * 4, rot = r() * Math.PI * 2;
        g.fillStyle = `hsl(${78 + r() * 18}, ${28 + r() * 20}%, ${24 + r() * 34}%)`;
        for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
            if (x + ox < -10 || x + ox > S + 10 || y + oy < -10 || y + oy > S + 10) continue;
            g.save(); g.translate(x + ox, y + oy); g.rotate(rot);
            g.beginPath(); g.ellipse(0, 0, L, L * 0.55, 0, 0, Math.PI * 2); g.fill();
            g.restore();
        }
    }
    const t = finish(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    return t;
})();

/**
 * Bark atlas: u 0..0.5 = grey-brown furrowed bark, u 0.5..1 = birch (white with black
 * lenticels, dark and rough near the ground). v runs up the trunk.
 */
export const barkTexture = (() => {
    const W = 128, H = 256;
    const [c, g] = canvas(W, H);
    const r = rng(11);
    // generic bark
    g.fillStyle = '#6b5d50'; g.fillRect(0, 0, W / 2, H);
    for (let i = 0; i < 90; i++) {
        const x = r() * W / 2, w = 1 + r() * 2.5;
        g.fillStyle = r() < 0.5 ? 'rgba(40,32,26,0.55)' : 'rgba(150,140,125,0.35)';
        g.fillRect(x, r() * H, w, 20 + r() * 80);
    }
    // birch
    g.fillStyle = '#ecebe4'; g.fillRect(W / 2, 0, W / 2, H);
    for (let i = 0; i < 160; i++) {
        const y = r() * H, x = W / 2 + r() * W / 2;
        const near = 1 - y / H; // canvas y=0 is the top of the trunk (v=1)
        g.fillStyle = `rgba(25,22,20,${0.55 + r() * 0.4})`;
        g.fillRect(x, y, 3 + r() * 12, 1 + r() * (2 + (1 - near) * 2));
    }
    // dark rough base (bottom ~18% of the trunk)
    const grd = g.createLinearGradient(0, H * 0.78, 0, H);
    grd.addColorStop(0, 'rgba(40,36,32,0)'); grd.addColorStop(0.5, 'rgba(40,36,32,0.75)'); grd.addColorStop(1, 'rgba(35,30,28,0.95)');
    g.fillStyle = grd; g.fillRect(W / 2, H * 0.78, W / 2, H * 0.22);
    // faint grey patches
    for (let i = 0; i < 25; i++) { g.fillStyle = 'rgba(160,160,150,0.35)'; g.fillRect(W / 2 + r() * W / 2, r() * H * 0.8, 6 + r() * 14, 4 + r() * 10); }
    const t = finish(c);
    t.wrapT = RepeatWrapping;
    return t;
})();

/** Bare winter twigs, for the cards of a crown that has shed its leaves (one cell, u repeats). */
export const twigTexture = (() => {
    const S = 256;
    const [c, g] = canvas(S, S);
    const r = rng(31);
    g.lineCap = 'round';
    const twig = (x: number, y: number, a: number, len: number, w: number) => {
        if (len < 7 || w < 0.5) return;
        const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
        g.strokeStyle = `hsl(${22 + r() * 14}, ${10 + r() * 10}%, ${34 + r() * 14}%)`;
        g.lineWidth = w;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x1) / 2 + (r() - 0.5) * len * 0.3, (y + y1) / 2 + (r() - 0.5) * len * 0.3, x1, y1); g.stroke();
        const n = r() < 0.35 ? 3 : 2;
        for (let i = 0; i < n; i++) twig(x1, y1, a + (r() - 0.5) * 1.5, len * (0.6 + r() * 0.25), w * 0.68);
    };
    for (let i = 0; i < 5; i++) twig(S / 2 + (r() - 0.5) * 30, S / 2 + (r() - 0.5) * 30, (i / 5) * Math.PI * 2 + r() * 0.5, S * 0.17, 3);
    const t = finish(c);
    t.wrapS = RepeatWrapping;
    return t;
})();
