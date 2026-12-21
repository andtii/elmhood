// The simulation and the four rails sample the same path in playfield coordinates.
// Cubic sections share tangents so neither the ball nor the guards jump at a join.
export type TrackPoint = { x: number; y: number; h: number };
type Point = [number, number, number];

function path(start: Point, ...sections: [Point, Point, Point][]) {
    const points: TrackPoint[] = [];
    let a = start;
    for (const [b, c, d] of sections) {
        for (let i = 0; i < 80; i++) {
            const t = i / 80, u = 1 - t;
            const at = (k: 0 | 1 | 2) => a[k] * u ** 3 + 3 * b[k] * t * u * u + 3 * c[k] * u * t * t + d[k] * t ** 3;
            points.push({ x: at(0), y: at(1), h: at(2) });
        }
        a = d;
    }
    points.push({ x: a[0], y: a[1], h: a[2] });
    return points;
}

export const RAMPS = {
    harbor: path([42, 166, 0],
        [[42, 140, 0], [42, 108, 28], [42, 86, 28]],
        [[42, 61, 28], [14, 61, 26], [14, 86, 26]],
        [[14, 165, 26], [14, 212, 19], [61, 256, 0]]),
    express: path([180, 166, 0],
        [[180, 130, 0], [200, 125, 24], [200, 78, 28]],
        [[200, 50, 30], [168, 44, 30], [111, 44, 29]],
        [[35, 44, 28], [15, 19, 26], [15, 69, 26]],
        [[15, 175, 26], [15, 213, 14], [61, 256, 0]]),
    dispatch: path([111, 166, 0],
        [[111, 132, 0], [111, 132, 28], [86, 120, 30]],
        [[61, 108, 32], [20, 95, 30], [20, 139, 24]],
        [[20, 173, 21], [10, 210, 14], [61, 256, 0]]),
};
