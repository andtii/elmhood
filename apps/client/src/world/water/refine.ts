// Bisect by the endpoints of an edge alone, so both faces (and both cells)
// sharing it always cut at the same places. A second, finer cut is needed
// only inside the circle where the vertex shader lifts the surface.
export interface WaterTriangles {
    face(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, level: number): void;
}

// At eye level the nearest crest hides everything behind it. Shorten
// edges there to round its outline, using their midpoints so adjacent
// faces still agree. Away from the eye the multiplier is exactly one.
function weight(ax: number, az: number, bx: number, bz: number, x: number, z: number) {
    const d2 = ((ax + bx) / 2 - x) ** 2 + ((az + bz) / 2 - z) ** 2;
    return Math.max(1, Math.min(12, 16 - d2 * 0.06));
}

export function subdivide(out: WaterTriangles, limitSquared: number, ax: number, az: number, bx: number, bz: number, cx: number, cz: number, level: number, eyeX = Infinity, eyeZ = Infinity) {
    let ab = (ax - bx) ** 2 + (az - bz) ** 2, bc = (bx - cx) ** 2 + (bz - cz) ** 2, ca = (cx - ax) ** 2 + (cz - az) ** 2;
    if (eyeX !== Infinity) {
        ab *= weight(ax, az, bx, bz, eyeX, eyeZ);
        bc *= weight(bx, bz, cx, cz, eyeX, eyeZ);
        ca *= weight(cx, cz, ax, az, eyeX, eyeZ);
    }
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
    subdivide(out, limitSquared, ax, az, mx, mz, cx, cz, level, eyeX, eyeZ);
    subdivide(out, limitSquared, mx, mz, bx, bz, cx, cz, level, eyeX, eyeZ);
}
