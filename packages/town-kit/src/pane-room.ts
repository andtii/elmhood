// What one sees through the large panes of shops, showrooms and entrances: a room that goes in behind the glass, with a floor, lamps in
// its ceiling and a back wall; in a shop goods in the window, on shelves out on the floor and along the wall; in a café or a
// restaurant tables under lamps. For the building shader
// (building-material.ts), which works out where the way one looks meets each of them, so it moves behind the frames as one walks by. No
// triangles, no picture; asked only in those panes' own pixels. Made up from the place, so everybody sees the same.

/** Whether one sees a room through a pane of so many metres: a shop's window, or a glazed door's leaf. Smaller ones are a window's. */
export const seesIn = (w: number, h: number) => (h >= 1.5 && w * h >= 2.2) || (h >= 1.75 && w >= 0.7);

const f = (n: number) => n.toFixed(3);
/** How far in (m) the goods in the window stand, the shelves on the floor, and the back wall. */
const NEAR = 0.7, MID = 2.6, BACK = 5;

export const PANE_ROOM_GLSL = /* glsl */ `
vec3 fGoodsCol(float k) {
  return k < 0.2 ? vec3(0.55, 0.12, 0.08) : k < 0.36 ? vec3(0.1, 0.24, 0.42) : k < 0.52 ? vec3(0.62, 0.42, 0.1) : k < 0.66 ? vec3(0.14, 0.32, 0.15) : k < 0.86 ? vec3(0.62, 0.58, 0.5) : vec3(0.3, 0.2, 0.14);
}
// Shelves at q (m along, m up from the floor) with goods on them, of a kind for a stretch of each; from far away their mean.
vec3 fShelves(vec2 q, float px) {
  vec2 k = floor(q / vec2(0.7, 0.42)), at = q - k * vec2(0.7, 0.42);
  float a = fH2(k + 3.7), w = a < 0.5 ? 0.14 : 0.233, fine = 1.0 - smoothstep(0.02, 0.07, px);
  float n = fH2(vec2(floor(q.x / w), k.y)), high = 0.2 + 0.13 * fract(a * 7.1) + 0.03 * n;
  vec3 back = vec3(0.11, 0.1, 0.09), col = fGoodsCol(a) * (0.75 + 0.5 * n);
  col = mix(col, vec3(0.6), step(0.8, n) * 0.5);
  float is = fBox(at.y, 0.03, high, px) * mix(0.85, fBox(fract(q.x / w) * w, 0.012, w - 0.012, px), fine);
  col = mix(back, col, is);
  return mix(col, vec3(0.5, 0.49, 0.46), fBox(at.y, -0.03, 0.03, px));
}
// Tables with a chair at each side, before what is behind; from the ceiling at top a lamp over each (below 0: none).
vec3 fTables(vec2 q, float px, float top, vec3 col) {
  float n = floor(q.x / 1.95), x = q.x - n * 1.95 - 0.975, s = abs(x);
  if (fH1(n * 5.3 + top) > 0.2) {
    float is = max(fBox(q.y, 0.7, 0.75, px) * fBox(x, -0.4, 0.4, px), fBox(q.y, -1.0, 0.72, px) * fBox(x, -0.035, 0.035, px));
    float chair = max(fBox(q.y, 0.42, 0.47, px) * fBox(s, 0.42, 0.8, px), max(fBox(q.y, -1.0, 0.9, px) * fBox(s, 0.76, 0.8, px), fBox(q.y, -1.0, 0.44, px) * fBox(s, 0.42, 0.46, px)));
    col = mix(col, vec3(0.42, 0.27, 0.14), is);
    col = mix(col, vec3(0.13, 0.09, 0.07), chair);
    col = mix(col, vec3(0.7, 0.66, 0.6), fBox(q.y, 0.75, 0.84, px) * fBox(s, 0.14, 0.21, px)); // (cups)
  }
  if (top > 0.0) {
    col = mix(col, vec3(0.08), fBox(q.y, 1.9, top, px) * fBox(x, -0.008, 0.008, px));
    col = mix(col, vec3(2.4, 1.9, 1.2), fBox(q.y, 1.72, 1.9, px) * clamp((0.2 - 0.7 * (q.y - 1.72) - s) / px + 0.5, 0.0, 1.0));
  }
  return col;
}
// The room at this pixel: gp 0..1 over the pane, size its metres; out3: the way it faces; kind: what it is (SHOP_ROOM). The colour as its lamps show it.
vec3 fPaneRoom(vec3 out3, vec2 gp, vec2 size, float kind) {
  bool shop = kind == 1.0, eat = kind == 2.0;
  vec3 way = vFW - cameraPosition;
  float far = length(way);
  vec2 side = normalize(vec2(-out3.z, out3.x));
  vec3 d = vec3(dot(way.xz, side), way.y, max(-dot(way, out3), 0.02 * far)) / far;
  float up = max(0.3, 2.3 - size.y), px = max(length(vec2(dFdx(gp.y), dFdy(gp.y))) * size.y, far * 0.0004);
  vec2 p = vec2(dot(vFW.xz, side), gp.y * size.y + min(up, 0.45));   // (its floor lies a little under the pane)
  float top = size.y + min(up, 0.45) + 0.25;
  vec3 col;
  float t = d.y > 0.0 ? (top - p.y) / max(d.y, 1e-4) : p.y / max(-d.y, 1e-4), back = ${f(BACK)} / d.z;
  if (t < back) {
    vec2 q = vec2(p.x + d.x * t, d.z * t);
    float wide = px * (1.0 + t / far) / max(abs(d.y), 0.08);
    // rows of long lamps, or a floor that shines a little under them
    vec2 c = vec2(fract(q.x / 1.8) * 1.8, fract(q.y / 1.5 + 0.35) * 1.5);
    float lamp = eat ? 0.0 : fBox(c.x, 0.25, 1.55, wide) * fBox(c.y, 0.66, 0.84, wide);
    col = d.y > 0.0 ? mix(eat ? vec3(0.3, 0.26, 0.21) : vec3(0.42, 0.41, 0.38), vec3(2.6, 2.4, 2.0), lamp) : (eat ? vec3(0.26, 0.16, 0.09) : vec3(0.3, 0.27, 0.23)) * (1.0 + 0.5 * lamp);
  } else {
    vec2 q = p + d.xy * back;
    float wide = px * (1.0 + back / far);
    if (eat) { // boards half way up, and a shelf of bottles here and there
      col = mix(vec3(0.46, 0.36, 0.24), vec3(0.27, 0.15, 0.08), fBox(q.y, -1.0, 1.05, wide));
      float bar = fBox(fract(q.x / 4.4) * 4.4, 0.6, 2.7, wide) * fBox(q.y, 1.26, 2.1, wide);
      if (bar > 0.0) col = mix(col, fShelves(q, wide), bar);
    } else col = shop ? fShelves(q, wide) * 0.8 : mix(vec3(0.42, 0.38, 0.32), vec3(0.2, 0.13, 0.08), fBox(fract(q.x / 3.7) * 3.7, 0.5, 1.4, wide) * fBox(q.y, -1.0, 2.05, wide));
    if (q.y > 2.15) col = eat ? vec3(0.42, 0.33, 0.22) : vec3(0.45, 0.43, 0.39);
    t = back;
  }
  // what stands before that: shelves out on the floor (a shop) or a low counter, in stretches with room to walk between
  float mid = ${f(MID)} / d.z;
  if (mid < t && eat) col = fTables(p + d.xy * mid, px * (1.0 + mid / far), top, col);
  else if (mid < t) {
    vec2 q = p + d.xy * mid;
    float wide = px * (1.0 + mid / far), n = floor(q.x / 2.6), h = shop ? 1.36 : fH1(n * 3.1) < 0.4 ? 0.95 : 0.0;
    float is = fBox(q.x - n * 2.6, 0.0, 1.7, wide) * fBox(q.y, -1.0, h, wide);
    if (is > 0.0) col = mix(col, shop ? fShelves(q + vec2(n * 5.0, 0.0), wide) : vec3(0.36, 0.25, 0.15), is);
  }
  float near = ${f(NEAR)} / d.z;
  if (eat && near < t) col = fTables(p + d.xy * near + vec2(0.9, 0.0), px * (1.0 + near / far), -9.0, col);
  if (shop && near < t) {   // a few large things in the window, on low stands
    vec2 q = p + d.xy * near;
    float wide = px * (1.0 + near / far), n = floor(q.x / 0.8), k = fH1(n * 7.7 + 1.3), h = 0.45 + 0.3 * fract(k * 5.0);
    float x = q.x - n * 0.8 - 0.4;
    if (k > 0.35) {
      float w = 0.13 + 0.14 * fract(k * 11.0);
      col = mix(col, vec3(0.55, 0.53, 0.49), fBox(x, -0.33, 0.33, wide) * fBox(q.y, -1.0, h, wide));
      col = mix(col, fGoodsCol(fract(k * 17.0)) * 1.15, fBox(x, -w, w, wide) * fBox(q.y, h, h + 0.2 + 0.35 * fract(k * 23.0), wide));
    }
  }
  return col;
}
`;
