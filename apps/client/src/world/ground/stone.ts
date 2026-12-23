// The same scattered centres for sharp railway ballast and water-worn gravel.
export const STONE_CELL = /* glsl */`
// (three numbers for a cell without a sine, which costs as much as a texture read; the cells begin anew every 30 m)
vec3 hash3(vec2 c) { vec3 p = fract(mod(c, 512.0).xyx * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yzz) * p.zyx); }
vec2 stoneOffset(vec2 local, vec3 r) { return local - 0.12 - 0.76 * r.xy; }
`;

// One rounded pebble or none. Keep the radius inside the cell so its edge never
// clips to a square. Groups turn up on both sides of the waterline.
export const PEBBLES = /* glsl */`${STONE_CELL}
float pebbles(vec2 p) {
    vec2 q = mat2(.8,.6,-.6,.8) * p * 6.;
    vec2 cell = floor(q);
    vec3 r = hash3(cell);
    vec2 off = stoneOffset(fract(q), r);
    float radius = min(.085 + .31*r.z, .48 - .76 * max(abs(r.x-.5),abs(r.y-.5)));
    float cluster = hash3(floor(q * .2)).z;
    return step(.84, r.x + .64 * cluster) * (1. - smoothstep(.54*radius, radius, length(off)));
}
`;
