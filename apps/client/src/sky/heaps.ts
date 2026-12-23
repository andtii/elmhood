// Where the sky's heaps of cloud lie in the clouds' picture (world/ground/pixels.ts): the numbers once, for the dome that draws them
// (dome.ts), what stands behind them (rainbow.ts), and the page, which asks for the one before the sun (passing.ts). Pure.

export const HEAPS = {
    /** the way one looks to a place on the clouds' ceiling: along the ground over this much more than its height */
    rise: 0.11,
    /** how large they are, and each higher look a little larger */
    size: 0.115, larger: 0.13,
    /** more of them here, fewer there: how wide such a stretch is, how it drives, how much it does */
    swell: 0.031, swellDrift: 0.4, swells: 0.5,
    /** their ragged edges, coarse and (near by) fine: how small, how they drive, how much */
    curl: 0.37, curlDrift: 3, curls: 0.34, fine: 1.3, fineDrift: 9, fines: 0.16,
    /** the curls' share at the bottom, and more of it at each higher look */
    ragged: 0.55, raggeder: 0.27,
    /** over this the picture is cloud: with none of them in the sky, and with the sky full */
    none: 0.86, full: 0.12,
} as const;

const H = Object.fromEntries(Object.entries(HEAPS).map(([k, v]) => [k, Number.isInteger(v) ? `${v}.0` : `${v}`])) as Record<keyof typeof HEAPS, string>;
/** The same in a shader that has uNoise, uDrift, uCloud and uGrey (dome.ts). */
export const HEAPS_GLSL = /* glsl */`
vec2 cloudAt(vec3 d) { return d.xz / (d.y + ${H.rise}); }
float cloudCurl(vec2 uv, float near) { return (texture2D(uNoise, uv * ${H.curl} + uDrift * ${H.curlDrift}).b - 0.5) * ${H.curls} + (texture2D(uNoise, uv * ${H.fine} + uDrift * ${H.fineDrift}).b - 0.5) * ${H.fines} * near; }
float cloudSwell(vec2 uv) { return texture2D(uNoise, uv * ${H.swell} + uDrift * ${H.swellDrift}).g - 0.5; }
float cloudEdge(float swell) { return mix(${H.none}, ${H.full}, uCloud) + swell * ${H.swells} * (1.0 - uGrey); }
float cloudHeap(vec2 uv, float look) { return texture2D(uNoise, uv * (1.0 + ${H.larger} * look) * ${H.size} + uDrift).r; }
`;
