/** The part of a ring (u, v) between u0 and u1: for giving each house on one footprint its own roof. */
export function clipU(ring: [number, number][], u0: number, u1: number) {
    const clip = (pts: [number, number][], keep: (p: [number, number]) => boolean, cut: (p: [number, number], q: [number, number]) => [number, number]) => {
        const out: [number, number][] = [];
        for (let i = 0; i < pts.length; i++) {
            const p = pts[i], q = pts[(i + 1) % pts.length];
            if (keep(p)) out.push(p);
            if (keep(p) !== keep(q)) out.push(cut(p, q));
        }
        return out;
    };
    const at = (u: number) => (p: [number, number], q: [number, number]): [number, number] => [u, p[1] + ((q[1] - p[1]) * (u - p[0])) / (q[0] - p[0])];
    return clip(clip(ring, (p) => p[0] >= u0, at(u0)), (p) => p[0] <= u1, at(u1));
}
