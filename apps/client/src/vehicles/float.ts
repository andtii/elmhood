// Take pressures under the hull, not the height at one point. A long hull
// bridges crests a small boat rides over. At planing speed it meets chop too
// quickly to follow it. No local spring history: the same inputs always give
// the same pose, even for someone who has just come within sight.
export type FloatPose = { y: number; slope: number; roll: number };
export type Surface = (x: number, z: number, seconds: number, depth: number, level: number) => number;
export function afloat(out: FloatPose, surface: Surface, t: number, level: number, x: number, z: number, yaw: number,
    halfLength: number, halfWidth: number, speed: number, curvature: number) {
    const s = Math.sin(yaw), c = Math.cos(yaw), fore = halfLength * 0.62, side = halfWidth * 0.8;
    // Both routes are in open water. Sample behind the current phase by
    // a fraction of a second for the hull's delayed response.
    const phase = t - 0.035 * halfLength;
    const middle = surface(x, z, phase, Infinity, level);
    const bow = surface(x - fore * s, z - fore * c, phase, Infinity, level);
    const stern = surface(x + fore * s, z + fore * c, phase, Infinity, level);
    const port = surface(x - side * c, z + side * s, phase, Infinity, level);
    const starboard = surface(x + side * c, z - side * s, phase, Infinity, level);
    const response = 1 / (1 + halfLength * 0.08 + speed * speed * 0.035);
    const plane = speed * speed / (speed * speed + 70);
    const bank = Math.atan(speed * speed * curvature / 9.81);
    out.y = level + response * (2 * middle + bow + stern + port + starboard) / 6 + plane * 0.09;
    out.slope = response * (bow - stern) / (2 * fore) + 0.235 * plane / halfLength;
    out.roll = response * (starboard - port) / (2 * side) + Math.max(-0.15, Math.min(0.15, bank * 0.55));
    return out;
}
