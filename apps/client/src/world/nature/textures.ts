// Procedural canvas textures for vegetation (made once, shared by all tiles).
import { CanvasTexture, SRGBColorSpace, RepeatWrapping, LinearMipmapLinearFilter } from 'three';
import { PICTURES, type Picture } from './paint.ts';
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

const wanted = new Map<Picture, (image?: ImageBitmap) => void>();
/** A picture of paint.ts: a plain one until the worker has painted it (`painted`). */
function picture(name: Picture) {
    const [c, g] = canvas(1, 1), t = finish(c);
    PICTURES[name].plain(c);
    wanted.set(name, (image) => {
        wanted.delete(name);
        if (image) { g.clearRect(0, 0, c.width, c.height); g.drawImage(image, 0, 0); image.close(); } else PICTURES[name].paint(c);
        t.needsUpdate = true;
    });
    return t;
}
export const leafTexture = picture('leaves');
leafTexture.wrapT = RepeatWrapping;   // (an oak's cards lie two pictures up: species.ts UV_OAK)
export const hedgeTexture = picture('hedge');
hedgeTexture.wrapS = hedgeTexture.wrapT = RepeatWrapping;
export const barkTexture = picture('bark');
barkTexture.wrapT = RepeatWrapping;

/** Has them painted in a worker; those it doesn't paint, or all where there is none or it has no canvas (an older iPad), here. */
(function painted() {
    const here = () => { for (const paint of [...wanted.values()]) paint(); };
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') { here(); return; }
    try {
        const worker = new Worker(new URL('./paint.worker.ts', import.meta.url), { type: 'module', name: 'paint' });
        worker.onmessage = ({ data }: MessageEvent<{ name: Picture; image: ImageBitmap } | null>) => { if (data) wanted.get(data.name)?.(data.image); else { worker.terminate(); here(); } };
        worker.onerror = (e) => { e.preventDefault(); console.warn(`no paint worker: ${e.message}`); worker.terminate(); here(); };
    } catch { here(); }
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
