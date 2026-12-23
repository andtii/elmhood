// Bisect by the length of an edge alone, so both faces (and both cells)
// sharing it always cut at the same places. A second, finer cut is needed
// only inside the circle where the vertex shader lifts the surface.
export interface WaterTriangles {
    face(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, level: number): void;
}

export function subdivide(out: WaterTriangles, limitSquared: number, ax: number, az: number, bx: number, bz: number, cx: number, cz: number, level: number) {
    const ab = (ax - bx) ** 2 + (az - bz) ** 2, bc = (bx - cx) ** 2 + (bz - cz) ** 2, ca = (cx - ax) ** 2 + (cz - az) ** 2;
    const longest = Math.max(ab, bc, ca);
    if (longest <= limitSquared) {
        out.face(ax, az, bx, bz, cx, cz, level);
        return;
    }
    if (longest === bc) {
        const x = ax, z = az;
        ax = bx; az = bz; bx = cx; bz = cz; cx = x; cz = z;
    } else if (longest === ca) {
        const x = ax, z = az;
        ax = cx; az = cz; cx = bx; cz = bz; bx = x; bz = z;
    }
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    subdivide(out, limitSquared, ax, az, mx, mz, cx, cz, level);
    subdivide(out, limitSquared, mx, mz, bx, bz, cx, cz, level);
}
