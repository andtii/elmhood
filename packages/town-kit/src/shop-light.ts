// The shop fronts' say in the windows of the building material (building-material.ts): behind the
// ground-floor glass near an open shop's door the light is on at night, near a closed one it is
// off. The client lists the ones near the player (apps/client/src/places/Shops.tsx).
import { Vector4 } from 'three';

/** How many shops the shader looks through. */
export const MAX_SHOPS = 22;

export const shopUniforms = {
  /** door x, ground y, door z, and how far its windows reach along the wall: + open, - closed */
  uShops: { value: Array.from({ length: MAX_SHOPS }, () => new Vector4()) },
  uShopCount: { value: 0 },
};

/** Declares fShops(): sets fLit and fLitCol for the glass at vFW, and fShop: how much it is a shop's (below 0: not asked yet), and
 *  whether that is open. Call it for glass only. */
export const SHOPS_GLSL = /* glsl */ `
uniform vec4 uShops[${MAX_SHOPS}];
uniform int uShopCount;
vec2 fShop = vec2(-1.0, 0.0);
void fShops() {
  float best = 1e6, near = 0.0, lit = 0.0;
  for (int i = 0; i < ${MAX_SHOPS}; i++) {
    if (i >= uShopCount) break;
    vec4 s = uShops[i];
    float up = vFW.y - s.y;
    if (up < -0.2 || up > 3.2) continue;
    float d = distance(vFW.xz, s.xz);
    if (d > abs(s.w) || d > best) continue;
    best = d;
    near = 1.0 - smoothstep(abs(s.w) - 1.2, abs(s.w), d); // no hard edge across a window
    lit = s.w > 0.0 ? 0.55 + 0.3 * smoothstep(0.0, 2.6, up) : 0.0;
  }
  if (lit > 0.0) fLitCol = mix(fLitCol, vec3(1.0, 0.76, 0.46), near);
  fLit = mix(fLit, lit, near);
  fShop = vec2(near, step(0.01, lit));
}
`;
