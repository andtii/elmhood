// A villa along a street of them: the generated massing (walls with windows and a door towards the
// street, its gabled or hipped roof) in the colours seen, with corner boards, a plinth and a chimney.
import { Color, Mesh } from 'three';
import { createBuildingMaterial } from '../building-material.ts';
import { LocalFrame, frameBox } from '../hand.ts';
import { addBuilding } from '../massing.ts';
import { MeshBuilder } from '../mesh-builder.ts';
import type { GenBuilding, XZ } from '../types.ts';

export type VillaLook = {
    wall: string;
    roof: string;
    /** corner boards and plinth trim; default white */
    trim?: string;
    /** no chimney (sheds, garages, carports) */
    plain?: boolean;
};

/** A villa as a mesh of its own; `street`: the point its door faces. */
export function buildHouse(g: GenBuilding, street: XZ, look: VillaLook) {
    const m = new MeshBuilder();
    const trim = new Color(look.trim ?? '#f2f1ec');
    addBuilding(m, g, { wallColour: new Color(look.wall), roofColour: new Color(look.roof), street });

    // corner boards: a thin post at every corner of the footprint, turned with its first wall
    const ring = g.footprint as XZ[], n = ring.length, y0 = g.base - 0.1, y1 = g.base + g.height;
    for (let i = 0; i < n; i++) {
        const a = ring[i]!, b = ring[(i + 1) % n]!, p = ring[(i + n - 1) % n]!;
        const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d0 = Math.hypot(a[0] - p[0], a[1] - p[1]);
        if (d1 < 1 || d0 < 1) continue;
        const f = new LocalFrame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), 0);
        frameBox(m, f, -0.09, 0.09, -0.09, 0.09, y0, y1, trim);
    }
    // plinth: a darker band at the foot of every wall
    const plinth = new Color(look.wall).multiplyScalar(0.55);
    for (let i = 0; i < n; i++) {
        const a = ring[i]!, b = ring[(i + 1) % n]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.3) continue;
        const f = new LocalFrame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), 0);
        frameBox(m, f, 0, L, -0.04, 0.04, g.base - 0.6, g.base + 0.35, plinth);
    }
    // chimney: brick-red or grey stack through the roof, off the ridge
    if (!look.plain && g.area > 70 && g.roof.height > 0) {
        const f = LocalFrame.of(g), u = g.obb.len * 0.18, v = g.obb.wid * 0.12;
        frameBox(m, f, u - 0.3, u + 0.3, v - 0.3, v + 0.3, g.height + g.roof.height * 0.4, g.height + g.roof.height + 0.7, new Color('#5d5a57'));
    }

    const geo = m.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = g.address ?? g.id;
    return { mesh, dispose() { geo.dispose(); mat.dispose(); } };
}
