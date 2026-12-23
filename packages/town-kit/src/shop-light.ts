// The shop fronts' say in the windows of the building material (building-material.ts): behind the
// ground-floor glass near an open shop's door the light is on at night, near a closed one it is
// off. The client lists the ones near the player (apps/client/src/places/Shops.tsx).
import { Vector4 } from 'three';

/** How many shops the shader looks through. */
export const MAX_SHOPS = 22;

export const shopUniforms = {
  /** door x, ground y, door z, and how far its windows reach along the wall (shopReach): + open, - closed */
  uShops: { value: Array.from({ length: MAX_SHOPS }, () => new Vector4()) },
  uShopCount: { value: 0 },
};

/** What one sees behind a shop's panes (pane-room.ts): nothing of its own, goods on shelves, or tables. */
export const SHOP_ROOM = { plain: 0, goods: 1, tables: 2 } as const;
/** The fourth number of a shop in `uShops`: how far its windows reach (m, under 50), its room, whether it is open. */
export const shopReach = (reach: number, open: boolean, room: number) => (reach + 50 * room) * (open ? 1 : -1);
/** A large pane is the shop's so many times as far from its door as a window is, where no other shop's is nearer: one sees the same room
 *  through all of them, lit or dark. */
const ROOM_ON = 2.2;

/** Declares fShops(): sets fLit and fLitCol for the glass at vFW, and fShop: how much it is a shop's (below 0: not asked yet),
 *  whether that is open, and its room. Call it for glass only. */
export const SHOPS_GLSL = /* glsl */ `
uniform vec4 uShops[${MAX_SHOPS}];
uniform int uShopCount;
vec3 fShop = vec3(-1.0, 0.0, 0.0);
void fShops() {
  float best = 1e6, near = 0.0, lit = 0.0, room = 0.0;
  for (int i = 0; i < ${MAX_SHOPS}; i++) {
    if (i >= uShopCount) break;
    vec4 s = uShops[i];
    float up = vFW.y - s.y;
    if (up < -0.2 || up > 3.2) continue;
    float d = distance(vFW.xz, s.xz);
    float reach = mod(abs(s.w), 50.0) * (vFC.x < 0.0 ? ${ROOM_ON.toFixed(1)} : 1.0);
    if (d > reach || d > best) continue;
    best = d;
    room = floor(abs(s.w) / 50.0);
    near = 1.0 - smoothstep(reach - 1.2, reach, d); // no hard edge across a window
    lit = s.w > 0.0 ? 0.55 + 0.3 * smoothstep(0.0, 2.6, up) : 0.0;
  }
  if (lit > 0.0) fLitCol = mix(fLitCol, vec3(1.0, 0.76, 0.46), near);
  fLit = mix(fLit, lit, near);
  fShop = vec3(near, step(0.01, lit), room);
}
`;
