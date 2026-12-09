// A small airliner, one unit long with its nose along -z, for an InstancedMesh (vertex colours).
import { BufferGeometry, Color, DataTexture, Float32BufferAttribute } from 'three';
import { LocalFrame, MeshBuilder, frameBox } from '@elmhood/town-kit';

export function planeGeometry() {
    const m = new MeshBuilder(), f = new LocalFrame(0, 0, 0, 0);
    const white = new Color('#f4f5f6'), grey = new Color('#a9afb5'), dark = new Color('#2c3e5c'), glass = new Color('#30363c');
    const box = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, c: Color) => frameBox(m, f, x0, x1, z0, z1, y0, y1, c);
    box(-0.05, 0.05, -0.42, 0.44, -0.05, 0.05, white);          // fuselage
    box(-0.035, 0.035, -0.5, -0.42, -0.035, 0.035, white);      // nose
    box(-0.03, 0.03, -0.46, -0.44, 0.0, 0.04, glass);           // cockpit windows
    box(-0.035, 0.035, 0.44, 0.5, -0.02, 0.045, white);         // tail cone
    box(-0.48, 0.48, -0.04, 0.1, -0.03, -0.012, grey);          // wings
    for (const s of [-1, 1]) box(s * 0.17 - 0.025, s * 0.17 + 0.025, -0.1, 0.0, -0.075, -0.03, grey);   // engines
    box(-0.17, 0.17, 0.4, 0.49, 0.03, 0.045, grey);             // tailplane
    box(-0.008, 0.008, 0.36, 0.49, 0.05, 0.2, dark);            // fin
    return m.geometry();
}

/**
 * Contrails: two thin ribbons (a cross, so they show from below and the side) behind the engines,
 * from the tail back `len` units. `uv.y` runs 0 at the plane to 1 at the end, for a fading alphaMap.
 */
export function trailGeometry(len: number) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => {
        const i = pos.length / 3;
        pos.push(...a, ...b, ...c, ...d);
        uv.push(0, 0, 1, 0, 1, 1, 0, 1);
        idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const z0 = 0.5, z1 = 0.5 + len, w = 0.07, y = -0.05;
    for (const x of [-0.17, 0.17]) {
        quad([x - w, y, z0], [x + w, y, z0], [x + w * 3, y, z1], [x - w * 3, y, z1]);         // flat, widening
        quad([x, y - w, z0], [x, y + w, z0], [x, y + w * 3, z1], [x, y - w * 3, z1]);         // upright
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
}

/** Opaque at the plane, gone by the end of the trail (alphaMap reads green; v runs along the trail). */
export function trailFade() {
    const n = 64, data = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
        const a = Math.round(255 * (1 - i / (n - 1)) ** 3);
        data.set([a, a, a, 255], i * 4);
    }
    const t = new DataTexture(data, 1, n);
    t.needsUpdate = true;
    return t;
}
