// How much snow may lie on driven asphalt (the ground's `wxSnow`, sky/worldShading.ts), by the distance from the
// carriageway's edge (ground/builder.ts's edge, vSurf.z): a ploughed and driven street, lane by lane. The same
// numbers in TypeScript (tested) and in GLSL (ground/materials.ts).

/** A lane (m): the pattern repeats across a wider street. */
export const LANE = 3.25;
/** What may lie: along the kerb, in the wheels' tracks, between them (slush), on open asphalt. */
export const KERB = 0.95, TRACK = 0.12, SLUSH = 0.5, OPEN = 0.42;
/** Beyond this from any edge it is a square or a car park, driven over everywhere (m). */
export const WIDE = 8;

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mod = (x: number, m: number) => x - m * Math.floor(x / m);

/** The snow that may lie at `d` m from the carriageway's edge (0..1). */
export function ploughed(d: number): number {
    const p = mod(d, LANE);
    // a car's wheels, 1.8 m apart, either side of the lane's middle
    const track = smooth(0.45, 0.7, p) * (1 - smooth(1.15, 1.35, p)) + smooth(1.95, 2.15, p) * (1 - smooth(2.6, 2.8, p));
    // a thin ridge where two lanes meet (not at the kerb)
    const ridge = d > LANE - 0.4 ? Math.max(smooth(LANE - 0.3, LANE - 0.15, p), (1 - smooth(0.0, 0.15, p)) * (d > LANE - 0.2 ? 1 : 0)) : 0;
    const kerb = 1 - smooth(0.3, 0.6, d);
    const lane = SLUSH + (TRACK - SLUSH) * track, plough = Math.max(kerb, ridge);
    const street = lane + (KERB - lane) * plough;
    const wide = smooth(WIDE - 1, WIDE + 1, d);
    return street + (OPEN - street) * wide;
}

/** The same as GLSL (a function `ploughed(float d)`), for the ground's material. */
export const PLOUGH_GLSL = /* glsl */`
float ploughed(float d) {
    float p = mod(d, ${LANE.toFixed(2)});
    float track = smoothstep(0.45, 0.7, p) * (1.0 - smoothstep(1.15, 1.35, p)) + smoothstep(1.95, 2.15, p) * (1.0 - smoothstep(2.6, 2.8, p));
    float ridge = d > ${(LANE - 0.4).toFixed(2)} ? max(smoothstep(${(LANE - 0.3).toFixed(2)}, ${(LANE - 0.15).toFixed(2)}, p), (1.0 - smoothstep(0.0, 0.15, p)) * step(${(LANE - 0.2).toFixed(2)}, d)) : 0.0;
    float kerb = 1.0 - smoothstep(0.3, 0.6, d);
    float lane = mix(${SLUSH.toFixed(2)}, ${TRACK.toFixed(2)}, track);
    float street = mix(lane, ${KERB.toFixed(2)}, max(kerb, ridge));
    return mix(street, ${OPEN.toFixed(2)}, smoothstep(${(WIDE - 1).toFixed(1)}, ${(WIDE + 1).toFixed(1)}, d));
}
`;
