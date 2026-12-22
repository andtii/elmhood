import { CanvasTexture, Float32BufferAttribute, MeshStandardMaterial, SRGBColorSpace, type BufferGeometry, type Color } from 'three';
import type { Park } from './park.ts';

/** Use a temporary worker once per visit. Never make the rider wait for
 * the paint to dry: the collider and vertex colours work immediately. */
export function surfaceFor(p: Park, ready: (canvas: ImageBitmap | HTMLCanvasElement) => void) {
    let worker: Worker | undefined, stopped = false;
    const fallback = () => {
        worker?.terminate();
        void import('./pour.ts').then(({ paintSlab }) => {
            if (stopped) return;
            const c = document.createElement('canvas');
            paintSlab(c, p);
            ready(c);
        });
    };
    try {
        if (typeof OffscreenCanvas === 'undefined') fallback();
        else {
            worker = new Worker(new URL('./concrete.worker.ts', import.meta.url), { type: 'module', name: 'concrete' });
            worker.onmessage = ({ data }: MessageEvent<ImageBitmap>) => {
                worker?.terminate();
                if (stopped) data.close();
                else ready(data);
            };
            worker.onerror = fallback;
            worker.postMessage(p);
        }
    } catch { fallback(); }
    return () => { stopped = true; worker?.terminate(); };
}

export function poured(g: BufferGeometry, p: Park, tones: Color[], canvas: ImageBitmap | HTMLCanvasElement) {
    const [x0, z0] = p.slab[0], w = p.slab[1][0] - x0, h = p.slab[2][1] - z0;
    const tex = new CanvasTexture(canvas);
    tex.flipY = false;
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
    const { position: pos, color, normal } = g.attributes;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
        if (tones.some(t => Math.abs(color.getX(i) - t.r) + Math.abs(color.getY(i) - t.g) + Math.abs(color.getZ(i) - t.b) < .002)) {
            uv[i * 2] = (pos.getX(i) - x0) / w;
            uv[i * 2 + 1] = (pos.getZ(i) - z0) / h;
            if (Math.abs(normal.getY(i)) < .05) {
                // Use a clean patch on the slab for the vertical faces.
                uv[i * 2] = .34 + ((Math.abs(normal.getZ(i)) > .5 ? pos.getX(i) : pos.getZ(i)) % 3) / w;
                uv[i * 2 + 1] = .33 + (pos.getY(i) % 4) / h;
            }
            color.setXYZ(i, 1, 1, 1);
        } else { uv[i * 2] = .01; uv[i * 2 + 1] = .005; }
    }
    color.needsUpdate = true;
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    return new MeshStandardMaterial({ vertexColors: true, roughness: .88, map: tex });
}
