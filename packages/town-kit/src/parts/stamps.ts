// The same drawn sign in many places, as one mesh with one texture: flags, billboards. (Signs
// makes a mesh and a texture for each; SignSheet puts different signs on one.)
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { V3 } from '../mesh-builder.ts';
import type { SignStyle } from './signs.ts';

export class Stamps {
    readonly meshes: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];

    /** The sign `h` tall standing on each of the bottom edges (left to right as seen from in front). */
    add(edges: readonly (readonly [V3, V3])[], h: number, style: SignStyle) {
        if (typeof document === 'undefined' || !edges.length) return;
        const [p, q] = edges[0], wide = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), k = Math.min(128, 512 / Math.max(wide, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(16, Math.round(wide * k)); canvas.height = Math.max(16, Math.round(h * k));
        const c = canvas.getContext('2d');
        if (!c) return;
        if (style.bg) { c.fillStyle = style.bg; c.fillRect(0, 0, canvas.width, canvas.height); }
        style.draw?.(c, canvas.width, canvas.height);
        const map = new CanvasTexture(canvas);
        map.colorSpace = SRGBColorSpace;
        map.anisotropy = 4;
        const pos: number[] = [], uv: number[] = [], idx: number[] = [];
        for (const [a, b] of edges) {
            const o = pos.length / 3;
            pos.push(...a, ...b, b[0], b[1] + h, b[2], a[0], a[1] + h, a[2]);
            uv.push(0, 0, 1, 0, 1, 1, 0, 1);
            idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
        }
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        this.meshes.push(new Mesh(geo, new MeshStandardMaterial({ map, alphaTest: style.bg ? 0 : 0.5, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 })));
    }

    dispose() {
        for (const { geometry, material } of this.meshes) { geometry.dispose(); material.map?.dispose(); material.dispose(); }
    }
}
