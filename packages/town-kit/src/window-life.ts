// The windows of the homes nobody has seen: of several sizes in one wall, as in life, and with somebody living behind them:
// curtains, a blind half down, a lamp or pot plants on the sill. For the building shader (building-material.ts), which asks it only in the
// pixels of a window: no triangles. From the window's own number, so everybody sees the same.

/** How wide a home's windows are (m): of the 924 seen in Älmhult's looks.ts (December 2026) a seventh are at most 0.65 m, a sixth 1.75 or more,
 *  and in two walls of three with several windows they differ by 0.25 m or more. The rest are as wide as the house's own seed has it. */
export const SMALL = { share: 0.16, w: 0.55, h: 0.6 }, NARROW = { share: 0.16, w: 0.75 }, BROAD = { share: 0.18, w: 1.9, wider: 0.4 };
/** The widest one is (m), its casing not counted; a bay's own width may hold it back. */
export const BROADEST = BROAD.w + BROAD.wider;

const f = (n: number) => n.toFixed(3);

export const LIFE_GLSL = /* glsl */ `
float fHomes = 0.0;  // 1 in a home's window

// The window of column n: half its width, its sill, and how it is parted.
void fSize(float n, float bay, inout float hw, inout float sill, float top, inout float mull) {
  float k = fH1(n * 61.7 + 3.1);
  float w = 2.0 * hw;
  if (k < ${f(SMALL.share)}) { w = ${f(SMALL.w)}; sill = max(sill, top - ${f(SMALL.h)}); mull = 0.0; }
  else if (k < ${f(SMALL.share + NARROW.share)}) { w = ${f(NARROW.w)}; mull = 0.0; }
  else if (k > ${f(1 - BROAD.share)}) { w = ${f(BROAD.w)} + ${f(BROAD.wider)} * fH1(n * 19.3); sill -= 0.15; mull = max(mull, 1.0); }
  hw = min(w * 0.5, bay * 0.5 - 0.35);
}

// What one sees in it from the street. m: metres from the middle of the glass and up from its lower edge; hw, h: half its width, its height.
// Gives how much of the light behind is held back: by cloth (x), by what stands on the sill (y).
vec2 fLife(vec2 m, float hw, float h, float rnd, float px, inout vec3 gc) {
  float k = fH1(rnd * 71.3 + 2.7), c = fH1(rnd * 33.1 + 5.9), near = 1.0 - smoothstep(0.02, 0.05, px);
  vec3 cloth = c < 0.6 ? vec3(0.6, 0.58, 0.52) : c < 0.78 ? vec3(0.4, 0.38, 0.33) : c < 0.89 ? vec3(0.17, 0.24, 0.27) : vec3(0.4, 0.19, 0.1);
  float edge = hw - abs(m.x), s = 0.0, fold = 1.0;
  if (k < 0.5) { // a curtain at each side
    s = clamp((hw * (0.2 + 0.18 * fH1(rnd * 17.3)) - edge) / px + 0.5, 0.0, 1.0);
    fold = 0.8 + 0.2 * sin(edge * 58.0) * near;
  } else if (k < 0.66) s = clamp((m.y - h * (0.5 + 0.35 * fH1(rnd * 29.9))) / px + 0.5, 0.0, 1.0); // a blind, part of the way down
  else if (k < 0.82) { // a short one along the top
    s = clamp((m.y - h + 0.24) / px + 0.5, 0.0, 1.0);
    fold = 0.85 + 0.15 * sin(m.x * 40.0) * near;
  }
  gc = mix(gc, cloth * fold, s * 0.9);
  float t = fH1(rnd * 47.9 + 8.1), thing = 0.0;
  if (near > 0.0 && hw > 0.3 && t < 0.4) { // pot plants
    for (int i = 0; i < 3; i++) {
      float r = fH1(rnd * 13.7 + float(i) * 5.3);
      if (r < 0.35) continue;
      vec2 q = m - vec2(hw * (float(i) - 1.0) * 0.58, 0.0);
      float pot = fBox(q.x, -0.07, 0.07, px) * fBox(q.y, -1.0, 0.13, px);
      float leaf = clamp((1.0 - length((q - vec2(0.0, 0.13 + 0.17 * r)) / vec2(0.08 + 0.09 * r, 0.19 * r)) + 0.25 * sin(q.x * 90.0) * sin(q.y * 70.0)) * 6.0, 0.0, 1.0);
      gc = mix(gc, r > 0.7 ? vec3(0.34, 0.33, 0.3) : vec3(0.28, 0.11, 0.05), pot * near);
      gc = mix(gc, vec3(0.07, 0.17, 0.04) * (0.7 + 0.8 * r), leaf * near);
      thing = max(thing, max(pot, leaf));
    }
  } else if (near > 0.0 && hw > 0.3 && t < 0.7) { // a lamp
    vec2 q = m - vec2(hw * (t < 0.55 ? 0.0 : t < 0.63 ? 0.45 : -0.45), 0.0);
    float shade = fBox(q.y, 0.24, 0.42, px) * clamp((0.15 - 0.3 * (q.y - 0.24) - abs(q.x)) / px + 0.5, 0.0, 1.0);
    float foot = max(fBox(q.x, -0.012, 0.012, px) * fBox(q.y, 0.0, 0.24, px), fBox(q.x, -0.06, 0.06, px) * fBox(q.y, -1.0, 0.03, px));
    gc = mix(gc, vec3(0.2, 0.17, 0.12), foot * near);
    gc = mix(gc, vec3(0.68, 0.62, 0.48), shade * near);
    thing = foot;
  }
  return vec2(s, thing * near);
}
`;
