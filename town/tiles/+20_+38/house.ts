// The villas along one street: each house is the generated massing (walls with windows and a
// door towards the street, its gabled or hipped roof) in the colours seen in Street View, with
// white corner boards, a plinth and a chimney. Copied as is into each tile that uses it.

import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, addBuilding, createBuildingMaterial, frameBox, type GenBuilding, type XZ } from '@elmhood/town-kit';

export type HouseLook = {
    wall: string;
    roof: string;
    /** corner boards and plinth trim; default white */
    trim?: string;
    /** no chimney (sheds, garages, carports) */
    plain?: boolean;
};

/** The point of a street polyline nearest to (x, z). */
export function nearestOn(lines: XZ[][], x: number, z: number): XZ {
    let best: XZ = [x, z], bd = Infinity;
    for (const l of lines) for (let i = 0; i + 1 < l.length; i++) {
        const [ax, az] = l[i]!, [bx, bz] = l[i + 1]!, dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const px = ax + dx * t, pz = az + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
        if (d < bd) { bd = d; best = [px, pz]; }
    }
    return best;
}

export function buildHouse(g: GenBuilding, street: XZ, look: HouseLook) {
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
