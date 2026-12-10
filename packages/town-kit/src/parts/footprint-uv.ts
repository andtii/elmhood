/** The outline of a generated footprint in a building's frame (u, v), wound so that each edge's left normal points out. */
export function footprintUV(g: { footprint: [number, number][]; obb: { cx: number; cz: number; angle: number } }) {
    const { cx, cz, angle } = g.obb, c = Math.cos(angle), s = Math.sin(angle);
    let ring = g.footprint.map(([x, z]) => [(x - cx) * c + (z - cz) * s, -(x - cx) * s + (z - cz) * c] as [number, number]);
    const last = ring[ring.length - 1];
    if (ring.length > 2 && last[0] === ring[0][0] && last[1] === ring[0][1]) ring = ring.slice(0, -1);
    let area = 0;
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }
    if (area > 0) ring.reverse();
    // drop corners that barely turn (under ~3°), so a straight front is one wall
    for (let i = 0; i < ring.length && ring.length > 3;) {
        const p = ring[(i + ring.length - 1) % ring.length], q = ring[i], r = ring[(i + 1) % ring.length];
        const ax = q[0] - p[0], az = q[1] - p[1], bx = r[0] - q[0], bz = r[1] - q[1];
        const sin = (ax * bz - az * bx) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1), cos = ax * bx + az * bz;
        if (Math.abs(sin) < 0.05 && cos > 0) ring.splice(i, 1); else i++;
    }
    return ring;
}
