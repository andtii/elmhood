// Building material: MeshStandardMaterial + a procedural facade shader (windows, doors,
// cladding) driven by the facadeA / facadeB vertex attributes MeshBuilder writes for walls
// (see massing.ts addWalls, facade.ts FacadeStyle). One material, one draw call per tile.
// Vertices without facade data (style 0: roofs, soffits) keep plain vertex colour.
import { BackSide, Color, MeshStandardMaterial, Vector3, type MeshStandardMaterialParameters } from 'three';
import { SHOPS_GLSL, shopUniforms } from './shop-light.ts';
import { DOOR_GLSL, SEEN_GLSL } from './seen-facade.ts';
import { LIFE_GLSL } from './window-life.ts';
import { drawnMeanwhile, FACADE_VERT, FACADE_VERT_HEAD, plainFacade } from './plain-facade.ts';

const FRAG_HEAD = /* glsl */ `
varying vec3 vFW;      // world position
varying vec2 vFUV;     // u, v in metres along the wall / above the base
// flat: per-triangle constants (interpolating them jitters the hashes and speckles the windows)
flat varying vec2 vFC; // edgeLen (<0: gable), doorU (gable: roof height)
flat varying vec4 vFB; // style, levelHeight, wallTop, seed
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyGround;
uniform vec3 uSunGlow;   // the sky's colour near the sun, as strong as it is
uniform vec3 uSunAt;     // the way to the sun
uniform float uSunClear; // how much of its light comes through, 0 at night
uniform float uReflect;
uniform float uGlassLight;
uniform float uNight;    // 0 day .. 1 night
uniform float uLitShare; // the share of windows with someone home and awake
// the room behind the glass at this pixel: how lit it is (0..1, shown as uNight says) and its light
float fLit = 0.0;
vec3 fLitCol = vec3(1.0, 0.7, 0.38);
float fShare = 0.0;      // this facade's share of lit windows
float fPane = 0.0;       // the number of the window at this pixel: no two hang quite alike

float fH1(float n) { return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
float fH2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// How the surface leans at this pixel: how fast it rises out of the wall along u and v. The light goes by it (FRAG_RELIEF).
vec2 fLean = vec2(0.0);
float fNear = 0.0;       // 1 near by, 0 from some 25 m off: how much of it there is
float fNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fH2(i), fH2(i + vec2(1.0, 0.0)), f.x), mix(fH2(i + vec2(0.0, 1.0)), fH2(i + vec2(1.0, 1.0)), f.x), f.y);
}
// anti-aliased 1 inside [lo, hi]
float fBox(float x, float lo, float hi, float w) { return clamp(min(x - lo, hi - x) / w + 0.5, 0.0, 1.0); }
// anti-aliased thin line around c
float fLine(float x, float c, float hw, float w) { return clamp((hw - abs(x - c)) / w + 0.5, 0.0, 1.0); }

// How a raised strip from lo to hi leans: up over e metres at its one edge, down at its other.
float fRaised(float x, float lo, float hi, float e, float w) { return fBox(x, lo, lo + e, w) - fBox(x, hi - e, hi, w); }
// Rough render or concrete: how it leans, in lumps of a size.
vec2 fLumps(vec2 q) {
  const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8); // (aslant, or its rows show)
  vec2 p = turn * q;
  vec2 i = floor(p), f = fract(p), k = f * f * (3.0 - 2.0 * f), d = 6.0 * f * (1.0 - f);
  float a = fH2(i), b = fH2(i + vec2(1.0, 0.0)), c = fH2(i + vec2(0.0, 1.0)), e = a - b - c + fH2(i + vec2(1.0, 1.0));
  return d * vec2(b - a + e * k.y, c - a + e * k.x) * turn;
}

// Is the light on behind the window whose number is n? Lights it: the same one for every player.
void fRoom(float n, vec2 gp, float shade) {
  float h = fH1(n * 57.31 + vFB.w * 131.7);
  if (h > fShare) return;
  float k = fH1(n * 23.7 + vFB.w * 71.3);
  fLitCol = k > 0.95 ? vec3(0.42, 0.58, 1.0) : mix(vec3(1.0, 0.46, 0.14), vec3(1.0, 0.68, 0.34), k);
  // brightest up by the lamp, dimmer behind a curtain; just switched on or off: no sudden step
  fLit = shade * (0.5 + 0.5 * smoothstep(0.0, 0.9, gp.y)) * (0.45 + 0.55 * fH1(n * 91.9)) * smoothstep(0.0, 0.02, fShare - h);
}

${SHOPS_GLSL}
${SEEN_GLSL}
${DOOR_GLSL}${LIFE_GLSL}
// Bricks (0.25 x 0.077 m with the joints) at (u, v) on a wall of this colour: fades to their mean far away.
// pale: 1 for white brick, laid in joints a little darker than itself and with bricks more alike, or it would be a grid across the street.
vec3 fBricks(vec3 wall, float u, float v, vec2 fw, float seed, float pale) {
  float row = floor(v / 0.077);
  float bx = u / 0.25 + 0.5 * mod(row, 2.0);
  // the courses go by how high a pixel is, a brick's ends and its own tone by how wide too: along a wall one sees the courses farthest
  float rows = 1.0 - smoothstep(0.012, 0.038, fw.y), bf = rows * (1.0 - smoothstep(0.03, 0.1, fw.x));
  vec2 q = fract(vec2(bx, v / 0.077)) * vec2(0.25, 0.077), id = vec2(floor(bx), row) + seed;
  float mortar = max((1.0 - fBox(q.y, 0.011, 1.0, fw.y)) * rows, (1.0 - fBox(q.x, 0.0125, 1.0, fw.x)) * bf);
  // each brick its own: most a little lighter or darker, one in nine burnt darker than the rest
  float h = fH2(id), h2 = fH2(id + 17.3);
  vec3 col = wall * (1.0 + ((h - 0.5) * mix(0.34, 0.13, pale) - step(0.89, h2) * mix(0.3, 0.08, pale)) * bf);
  col = mix(col, mix(vec3(0.3, 0.29, 0.27), wall * 0.74, pale), mortar * 0.8);
  if (fNear > 0.0) {
    fLean = vec2(fRaised(q.x, 0.0125, 0.25, 0.007, fw.x) * bf, fRaised(q.y, 0.011, 0.077, 0.007, fw.y) * rows) * 0.9 * fNear;
    fLean += (vec2(h, h2) - 0.5) * 0.22 * (1.0 - mortar) * fNear * bf; // (none is laid quite flat)
  }
  col = mix(col, mix(wall * 1.05 + 0.02, wall * 0.8, pale), (1.0 - rows) * 0.25); // far: average of brick + mortar
  return col * (0.9 + 0.2 * fNoise(vec2(u * 0.7, v * 1.9) + seed * 31.0)); // (loads of brick that differ, and years of rain)
}
// Cladding panels, pw x ph metres, with open joints between them; those over 2.5 m wide are elements of concrete, their joints sealed.
vec3 fPanels(vec3 wall, float u, float v, float pw, float ph, vec2 fw, float seed) {
  bool poured = pw > 2.5;
  float gap = poured ? 0.012 : 0.006;
  vec2 q = vec2(u / pw, v / ph), w = fw / vec2(pw, ph), hw = gap / vec2(pw, ph);
  vec2 t = abs(fract(q) - 0.5);
  vec2 l = clamp((t - (0.5 - hw)) / w + 0.5, 0.0, 1.0) * min(vec2(1.0), 2.0 * hw / w + 0.35);
  vec2 id = floor(q) + seed;
  vec3 col = wall * (1.0 + (fH2(id) - 0.5) * (poured ? 0.3 : 0.07));
  if (poured) col *= 0.82 + 0.16 * fNoise(vec2(u, v) * 0.8 + id * 7.0) + 0.2 * fNoise(vec2(u * 4.6, v * 0.3) + id.x); // clouds in the casting, and where the rain runs
  if (fNear > 0.0) {
    vec2 m = fract(q) * vec2(pw, ph);
    fLean = vec2(fRaised(m.x, gap, pw - gap, gap * 1.5, fw.x), fRaised(m.y, gap, ph - gap, gap * 1.5, fw.y)) * 0.7;
    if (poured) fLean += fLumps(vec2(u, v) * 45.0) * 0.05;
    else fLean += (vec2(fH2(id + 5.1), fH2(id + 9.7)) - 0.5) * 0.03; // (no two hang quite true)
    fLean *= fNear;
  }
  return col * (1.0 - (poured ? 0.5 : 0.6) * max(l.x, l.y) * (1.0 - smoothstep(0.02, 0.12, max(fw.x, fw.y))));
}
// Signed distance to a window/door outline: x centred, y up; r = (halfWidth, y0, y1); arch: round top.
float fSdf(vec2 p, vec3 r, float arch) {
  if (arch > 0.5 && p.y > r.z - r.x) return length(vec2(p.x, p.y - (r.z - r.x))) - r.x;
  return max(abs(p.x) - r.x, max(r.y - p.y, p.y - r.z));
}

// How deep the windows of this wall sit in it (m; 0: far off, where it can't be seen), what is seen a metre in as one looks,
// and where the sun comes from a metre out (both along u and v), how much it lights the wall, and what the wall is of.
float fDeep = 0.0, fSunny = 0.0;
vec2 fSee = vec2(0.0), fRay = vec2(0.0);
vec3 fWallCol = vec3(0.5);

// Draws a window. p: local coords (x centred on the window, y above its floor).
// r = (halfWidth, sill, top). mull: 0 none, 1 vertical, 2 cross (sprojs), 3 lead grid, 4 mullions every ~1.5 m.
void fWindow(vec2 p, vec3 r, float arch, float frame, float casing, vec3 frameCol, vec3 casingCol,
             float mull, float px, float rnd, inout vec3 col, inout float glass) {
  float d = fSdf(p, r, arch);
  if (d > casing + 2.0 * px) return;
  float inCasing = casing > 0.0 ? clamp((casing - d) / px + 0.5, 0.0, 1.0) : 0.0;
  float inWall = 0.0, shaded = 0.0, inHole = clamp(-d / px + 0.5, 0.0, 1.0);
  if (fDeep > 0.0 && d < px) {
    // it sits in the wall: one sees it past the edge of the opening, and at the side the opening's own depth
    p -= fSee * fDeep;
    d = fSdf(p, r, arch);
    inWall = clamp(d / px + 0.5, 0.0, 1.0) * inHole;
    shaded = fSunny * clamp(fSdf(p + fRay * fDeep, r, arch) / (px + 0.008) + 0.5, 0.0, 1.0);
  }
  float inFrame = clamp(-d / px + 0.5, 0.0, 1.0);
  float inGlass = clamp((-d - frame) / px + 0.5, 0.0, 1.0);
  float gw = max(r.x - frame, 0.01), gy0 = r.y + frame, gy1 = r.z - frame;
  vec2 gp = vec2(p.x / gw * 0.5 + 0.5, (p.y - gy0) / max(gy1 - gy0, 0.01)); // 0..1 over the glass
  // interior: dark, slightly warm, some windows with a light curtain valance / side curtains
  vec3 gc = vec3(0.022, 0.026, 0.03) * (0.7 + 0.6 * rnd);
  float valance = step(0.5, rnd) * step(0.84, gp.y) * (1.0 - step(2.5, mull) * 1.0);
  float sides = step(0.78, rnd) * (step(gp.x, 0.13) + step(0.87, gp.x));
  vec2 held = vec2(clamp(valance + sides, 0.0, 1.0), 0.0);
  if (fHomes < 0.5) gc = mix(gc, vec3(0.55, 0.5, 0.42) * (0.5 + 0.5 * fH1(rnd * 91.0)), held.x * 0.8);
  else held = inGlass > 0.0 ? fLife(vec2(p.x, p.y - gy0), gw, gy1 - gy0, rnd, px, gc) : vec2(0.0);
  gc *= mix(0.55, 1.0, smoothstep(0.0, 0.14, gy1 - p.y)); // recess shadow under the top frame
  float m = 0.0;
  float mfade = 1.0 - smoothstep(0.035, 0.09, px);
  if (mull > 0.5 && mull < 2.5) m = fLine(p.x, 0.0, 0.03, px);
  if (mull > 1.5 && mull < 2.5) m = max(m, fLine(gp.y, 0.62, 0.03 / max(gy1 - gy0, 0.01), px / max(gy1 - gy0, 0.01)));
  if (mull > 2.5 && mull < 3.5) {
    vec2 q = vec2(p.x + p.y, p.x - p.y) / 0.32;
    m = max(fLine(fract(q.x), 0.5, 0.04, px * 3.0), fLine(fract(q.y), 0.5, 0.04, px * 3.0)) * 0.7;
  }
  if (mull > 3.5) {
    float n = max(1.0, floor(2.0 * gw / 1.5 + 0.5));
    float cell = 2.0 * gw / n;
    float t = mod(p.x + gw, cell);
    m = max(fLine(t, 0.0, 0.035, px), fLine(t, cell, 0.035, px));
  }
  m *= mfade;
  vec3 c = mix(col, casingCol, inCasing);
  if (fDeep > 0.0) inFrame = max(inFrame, inWall);
  fLean *= 1.0 - max(inCasing, inFrame);
  // little bevel: frame lighter on top, darker at the bottom
  c = mix(c, frameCol * (0.9 + 0.2 * smoothstep(r.y, r.z, p.y)), inFrame);
  vec3 mc = mull > 2.5 && mull < 3.5 ? vec3(0.02) : frameCol;
  c = mix(c, mix(gc, mc, m), inGlass);
  c *= 1.0 - 0.5 * shaded * inHole;
  if (inWall > 0.0) c = mix(c, (casing > 0.0 ? casingCol : fWallCol) * 0.62, inWall);
  col = c;
  glass = max(glass, inGlass * (1.0 - m));
  if (inGlass > 0.0) fPane = rnd + (mull > 0.5 && mull < 2.5 ? step(0.0, p.x) * 0.37 : 0.0); // (each leaf by itself)
  if (inGlass > 0.0 && uNight > 0.01) {
    fLit = 0.0;
    fRoom(rnd, gp, (1.0 - 0.45 * held.x) * (1.0 - 0.85 * held.y));
    fLit *= inGlass * (1.0 - m);
  }
}
`;

const FRAG_FACADE = /* glsl */ `
#include <color_fragment>
float fGlass = 0.0;
float fRough = -1.0;
// How fast u, v and the place in the world go from pixel to pixel, and which way u runs, seen from the camera. All asked out here:
// in a branch it isn't known at its edge, and Direct3D, which can't ask it there, works out every branch for every pixel instead.
vec2 fRate = fwidth(vFUV);
vec3 fRateW = fwidth(vFW), fAlong = dFdx(vViewPosition) * dFdx(vFUV.x) + dFdy(vViewPosition) * dFdy(vFUV.x);
{
  float fStyle = floor(vFB.x + 0.5);
  // a seen house's code (seen-facade.ts): glazing bars, trim and door colours, lying boards, brick
  float fCode = vFB.x >= fStyle || !fCoded(fStyle) ? 0.0 : floor((fStyle - vFB.x) * SEEN_SCALE + 0.5);
  float fKind = floor(fCode / 192.0);
  bool masonry = fStyle == 13.0 || fKind >= 2.0, laid = fKind == 3.0 || fKind == 5.0, asBoards = fKind >= 4.0; // brick or render, without boards and casings; brick for sure; with the windows of the boards over it
  bool brickHouse = masonry && fStyle != 7.0 && fStyle != 8.0; // (a garage or a shed of it keeps its own door and windows)
  if (brickHouse) fStyle = 1.0;
  if (fStyle == 10.0) {
    // hand-modelled window pane: dark interior, a light curtain on some, sky reflection (FRAG_REFLECT)
    float seed = vFB.w;
    vec2 gp = vFUV; // 0..1 across the pane
    vec3 gc = vec3(0.022, 0.026, 0.03) * (0.7 + 0.6 * seed);
    float curtain = step(0.5, seed) * step(0.86, gp.y) + step(0.8, seed) * (step(gp.x, 0.12) + step(0.88, gp.x));
    vec2 held = vec2(clamp(curtain, 0.0, 1.0), 0.0);
    // (a home's says how wide and high it is)
    if (vFC.x > 0.0) held = fLife(vec2(gp.x - 0.5, gp.y) * vFC, vFC.x * 0.5, vFC.y, seed, max(fRate.x * vFC.x, fRate.y * vFC.y), gc);
    else gc = mix(gc, vec3(0.55, 0.5, 0.42) * (0.6 + 0.4 * fract(seed * 7.3)), held.x * 0.8);
    gc *= mix(0.55, 1.0, smoothstep(0.0, 0.12, 1.0 - gp.y));
    diffuseColor.rgb = gc;
    fGlass = 1.0;
    fPane = seed;
    fRough = 0.08;
    fShare = uLitShare;
    if (uNight > 0.01) fRoom(seed, gp, (1.0 - 0.45 * held.x) * (1.0 - 0.85 * held.y));
  } else if (fStyle == 11.0 || fStyle == 12.0) {
    // roofs: u along the ridge, v up the slope
    vec2 q = vFUV;
    float px = max(fRate.x, fRate.y), fine = 1.0 - smoothstep(0.03, 0.12, px);
    #if defined( WORLD_SHADING ) && ! defined( NO_WEATHER )
      fine *= 1.0 - 0.85 * smoothstep(0.35, 0.9, uGround.x); // (thick snow hides what the roof is laid with)
    #endif
    float mottle = 0.88 + 0.24 * fNoise(q * vec2(0.5, 0.35) + vFB.w * 50.0);
    vec3 col = diffuseColor.rgb * mottle;
    if (fStyle == 11.0) {
      // pantiles: waves across, each course lapping the one below
      float row = floor(q.y / 0.36), fy = fract(q.y / 0.36);
      float wave = sin(q.x / 0.23 * 6.2832);
      float tile = fH2(vec2(floor(q.x / 0.23), row));
      col *= 1.0 + fine * (0.11 * wave + (tile - 0.5) * 0.14 - 0.36 * (1.0 - smoothstep(0.0, 0.18, fy)));
      fLean = vec2(0.45 * cos(q.x / 0.23 * 6.2832), 0.2 * (1.0 - smoothstep(0.04, 0.12, fy)) + (tile - 0.5) * 0.08) * fine;
    } else {
      float t = fract(q.x / 0.6);
      col *= 1.0 + fine * (0.25 * fBox(t, 0.0, 0.05, px) - 0.3 * fBox(t, 0.05, 0.1, px));
      fLean.x = fRaised(t, 0.0, 0.06, 0.02, px) * fine;
    }
    diffuseColor.rgb = col;
    fRough = fStyle == 11.0 ? 0.85 : 0.5;
  } else if (fStyle > 16.5) {
    // roofing felt: strips 1 m wide and some 8 m long, no two of quite the same tone, each lapping the next; dust where water has stood
    vec2 q = vFUV + vFB.w;
    vec2 w = max(fRate, vec2(1e-4));
    float strip = floor(q.y), y = fract(q.y), x = q.x / 8.0 + fH1(strip * 0.37 + 0.1), end = fract(x) * 8.0;
    float there = 1.0 - smoothstep(0.35, 0.9, w.y);
    float t = 0.15 * (fH2(vec2(floor(x), strip)) - 0.5) * there;
    // the lap: a dark edge, a little of the tar pressed out of it; as wide as it is, or a pixel and paler
    float lap = max(fBox(y, 0.0, 0.03, w.y) * min(1.0, 0.03 / w.y), fBox(end, 0.0, 0.04, w.x) * min(1.0, 0.04 / w.x) * there);
    t -= 0.42 * lap - 0.1 * fBox(y, 0.03, 0.11, w.y) * there;
    if (w.y < 0.03) t += 0.22 * (fNoise(q * 85.0) - 0.5) * (1.0 - smoothstep(0.006, 0.03, w.y));
    float pool = fNoise(q * 0.23) * 0.65 + fNoise(q * 0.9 + 7.0) * 0.35;
    diffuseColor.rgb *= 1.0 + t + 0.2 * (pool - 0.5);
    // (its rim is where the dust is left)
    float dust = smoothstep(0.46, 0.64, pool) * (0.6 + 0.4 * (1.0 - smoothstep(0.6, 0.74, pool)));
    diffuseColor.rgb += (diffuseColor.rgb * 0.2 + vec3(0.003, 0.0028, 0.0024)) * dust * (1.0 - 0.6 * smoothstep(0.3, 0.6, diffuseColor.g));
  } else if (fStyle > 0.5) {
    float u = vFUV.x, v = vFUV.y, L = vFC.x, doorU = vFC.y;
    bool leaf = vFB.y < 0.0; // (the leaf of a door that stands open: flat, it isn't in the wall; home-doors.ts)
    float lvH = max(abs(vFB.y), 2.2), top = vFB.z, seed = vFB.w;
    vec2 fw = max(fRate, vec2(1e-4));
    float px = max(fw.x, fw.y);
    float fine = 1.0 - smoothstep(0.02, 0.07, px);
    fNear = 1.0 - smoothstep(0.014, 0.028, px);
    if (fNear > 0.0 && fStyle < 8.5) {
      // (as the camera has them: small numbers, or the edges would shiver far from the middle of the map)
      vec3 fN = normalize(vNormal), fV = normalize(vViewPosition), fUp = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, fSun = (viewMatrix * vec4(uSunAt, 0.0)).xyz;
      vec3 fA = normalize(cross(fUp, fN));
      if (dot(fAlong, fA) > 0.0) fA = -fA;
      fSee = vec2(dot(fV, fA), dot(fV, fUp)) / max(dot(fV, fN), 0.2);
      float fS = dot(fSun, fN);
      fRay = vec2(dot(fSun, fA), uSunAt.y) / max(fS, 0.12);
      fSunny = uSunClear * smoothstep(0.02, 0.15, fS);
      fDeep = leaf ? 0.0 : fNear;
      fWallCol = diffuseColor.rgb;
    }
    bool gable = L < 0.0;
    float Lw = abs(L);
    vec3 wall = diffuseColor.rgb;
    vec3 col = wall;
    bool wood = !masonry && (fStyle == 1.0 || fStyle == 7.0 || fStyle == 8.0) || fStyle == 9.0;
    bool boardsOnly = fStyle == 9.0 || fStyle > 13.5; // hand-made walls
    bool metal = fStyle == 4.0;
    vec3 trim = vec3(0.80, 0.78, 0.72);
    float luma = dot(wall, vec3(0.3, 0.59, 0.11));
    bool lying = fKind == 1.0;

    // ---- cladding
    bool brick = fStyle == 14.0; // (laid below, in one place)
    if (brick) {}
    else if (fStyle == 15.0) col = fPanels(wall, u, v, Lw, max(doorU, 0.1), fw, seed);
    else if (wood && lying) {
      // lying boards (fasspont): narrow courses, each with a thin shadow under the one above
      float bw = 0.15;
      float t = mod(v, bw);
      float tone = 1.0 + (fH1(floor(v / bw) + seed * 311.0) - 0.5) * 0.05 * fine;
      float shadow = fBox(t, 0.0, 0.014, fw.y) * fine;
      float grain = 1.0 + (fNoise(vec2(u * 0.7, v * 30.0)) - 0.5) * 0.06 * fine;
      col *= tone * grain * (1.0 - 0.32 * shadow);
      // (each board leans out a little to its lower edge, and has a round one)
      fLean.y = (fBox(t, 0.014, 0.03, fw.y) * 0.8 - 0.05 - fBox(t, 0.135, bw, fw.y) * 0.5) * fNear;
    } else if (wood) {
      // board-and-batten (lockpanel): wide boards with a narrow lit batten and its shadow
      float bw = 0.22;
      float t = mod(u, bw);
      float board = floor(u / bw);
      float tone = 1.0 + (fH1(board + seed * 311.0) - 0.5) * 0.08 * fine;
      float batten = fBox(t, 0.0, 0.05, fw.x) * fine;
      float shadow = fBox(t, 0.05, 0.065, fw.x) * fine;
      float grain = 1.0 + (fNoise(vec2(u * 30.0, v * 0.7)) - 0.5) * 0.06 * fine;
      col *= tone * grain * (1.0 + 0.08 * batten) * (1.0 - 0.35 * shadow);
      fLean.x = (fRaised(t, 0.0, 0.05, 0.014, fw.x) * 1.1 + (fH1(board * 3.7 + seed * 97.0) - 0.5) * 0.07) * fNear;
    } else if (metal) {
      // corrugated sheet: a flat crest every 0.3 m with sloping sides; sheets of 0.9 m, no two of quite the same tone
      float t = mod(u, 0.3);
      float side = fBox(t, 0.1, 0.13, fw.x);
      col *= (1.0 - 0.15 * side * fine) * (1.0 + (fH1(floor(u / 0.9) + seed * 211.0) - 0.5) * 0.045);
      fLean.x = fRaised(t, 0.0, 0.13, 0.035, fw.x) * 0.9 * fNear;
    } else {
      // brown to yellow: brick; near white: plaster, unless it was seen to be brick
      brick = fStyle < 15.5 && (laid || (masonry ? wall.r > BRICK_RED * wall.g : wall.r > 1.6 * wall.g && wall.r > 0.12)) && (!gable || masonry);
      if (!brick) {
        // clouded, and in faint streaks where the rain runs down; near by the grain is seen in the shade too, where no light tells it
        col *= 0.945 + 0.12 * fNoise(vec2(u, v) * 1.1) - 0.05 * smoothstep(0.42, 0.95, fNoise(vec2(u * 4.3, v * 0.32 + seed * 40.0)));
        if (fNear > 0.0) col *= 1.0 + 0.12 * (fNoise(mat2(0.8, 0.6, -0.6, 0.8) * vec2(u, v) * 62.0) - 0.5) * fNear;
        if (fNear > 0.0) fLean = (fLumps(vec2(u, v) * 62.0) * 0.085 + fLumps(vec2(u, v) * 2.3) * 0.02) * fNear; // render: a rough coat, not quite even
      }
    }
    if (brick) col = fBricks(wall, u, v, fw, seed, laid && fStyle != 14.0 ? smoothstep(0.15, 0.4, luma) : 0.0);
    // weathering: grime towards the ground, shade under the eaves
    if (!gable) col *= mix(0.82, 1.0, smoothstep(-0.2, 1.6, v)) * mix(0.82, 1.0, smoothstep(0.0, 0.5, top - v));

    float wfade = 1.0 - smoothstep(0.25, 0.6, px); // windows only, past this they flatten to a tint

    // who is in: homes follow the hour, few work late, shops leave a light on
    fShare = fStyle < 2.5 ? uLitShare : fStyle < 3.5 ? (v < lvH ? 0.35 : uLitShare) : fStyle < 4.5 ? uLitShare * 0.2 : fStyle < 5.5 ? 0.0 : fStyle < 6.5 ? uLitShare * 0.3 : 0.04;

    // ---- style parameters
    float plinth = 0.3, corner = 0.0;
    float sp = 3.0, ww = 1.1, sill = 0.95, wtop = 2.2, prob = 0.8, frame = 0.07, casing = 0.0, mull = 1.0, arch = 0.0;
    vec3 frameCol = trim, casingCol = trim;
    float dw = 1.0, dh = 2.1, dy = 0.3, dGlazed = 0.0, dArch = 0.0, dLines = 0.0;
    vec3 dCol = fDoorPaint(seed);
    bool colWise = false; // window presence per column (houses) instead of per window
    if (fStyle == 1.0) { // house
      plinth = 0.38; corner = 0.13; colWise = true;
      ww = 0.95 + 0.35 * fract(seed * 5.3); sill = 0.95; wtop = min(lvH - 0.55, 2.25);
      prob = 0.82; casing = 0.1; mull = fract(seed * 3.1) > 0.45 ? 2.0 : 1.0;
      if (luma > 0.45 && fract(seed * 7.9) > 0.6) { trim = vec3(0.06, 0.08, 0.09); frameCol = vec3(0.75); casingCol = trim; }
    } else if (fStyle == 2.0) { // apartments
      plinth = 0.55; sp = 2.7; ww = 1.15 + 0.35 * fract(seed * 5.3); sill = 0.9; wtop = min(lvH - 0.45, 2.35);
      prob = 0.96; frame = 0.06; mull = ww > 1.3 ? 1.0 : 0.0;
      frameCol = fract(seed * 4.7) < 0.6 ? vec3(0.78) : vec3(0.05, 0.05, 0.055);
      casing = fract(seed * 2.3) > 0.65 ? 0.09 : 0.0; casingCol = wall * 1.25 + 0.05;
      dw = 1.5; dh = 2.3; dy = 0.0; dGlazed = 1.0; dCol = vec3(0.06, 0.035, 0.02);
    } else if (fStyle == 3.0) { // shop
      plinth = 0.3; sp = 2.8; ww = 1.3; sill = 0.9; wtop = min(lvH - 0.45, 2.35); prob = 0.95; frame = 0.06; mull = 1.0;
      frameCol = vec3(0.75); dw = 1.8; dh = 2.4; dy = 0.0; dGlazed = 1.0; dCol = vec3(0.03);
    } else if (fStyle == 4.0) { // industrial
      plinth = 0.25; sp = 6.0; ww = 3.2; sill = top - 1.9; wtop = top - 1.0; prob = top > 4.5 ? 0.55 : 0.0;
      frame = 0.05; mull = 4.0; frameCol = vec3(0.05);
      dw = 3.8; dh = min(4.2, top - 0.6); dy = 0.0; dLines = 1.0; dCol = wall * 0.9 + 0.08;
    } else if (fStyle == 5.0) { // church
      plinth = 0.7; sp = 4.0; ww = 1.2; sill = 1.9; wtop = max(sill + 1.6, top - 1.3); prob = 1.0;
      frame = 0.07; casing = 0.14; casingCol = wall * 0.85; frameCol = vec3(0.7); mull = 3.0; arch = 1.0;
      dw = 1.8; dh = min(3.2, top - 0.5); dy = 0.0; dArch = 1.0; dCol = vec3(0.06, 0.03, 0.015);
    } else if (fStyle == 6.0) { // office / school
      plinth = 0.4; sp = 3.2; ww = 2.5; sill = 0.9; wtop = min(lvH - 0.6, 2.7); prob = 1.0; frame = 0.05; mull = 4.0; // (as block-details.ts)
      frameCol = fract(seed * 4.7) < 0.5 ? vec3(0.05) : vec3(0.7);
      dw = 2.0; dh = 2.4; dy = 0.0; dGlazed = 1.0; dCol = vec3(0.04);
    } else if (fStyle == 7.0) { // garage
      plinth = 0.12; corner = 0.1; sp = 3.5; ww = 0.7; sill = 1.15; wtop = 1.75; prob = 0.3; casing = 0.07; mull = 1.0;
      dw = 2.5; dh = min(2.15, top - 0.25); dy = 0.0; dLines = 1.0; dCol = trim * 0.95;
    } else { // shed / outbuilding
      plinth = 0.12; corner = 0.1; sp = 3.5; ww = 0.6; sill = 1.2; wtop = 1.75; prob = 0.35; casing = 0.07; mull = 1.0;
      dw = 0.9; dh = min(1.95, top - 0.2); dy = 0.05;
    }

    if (masonry) { corner = 0.0; if (!asBoards) casing = 0.0; }
    if (brickHouse && !asBoards) {
      ww += 0.35; frame = 0.08; mull = fract(seed * 3.1) > 0.5 ? 1.0 : 0.0;
      trim = vec3(0.80, 0.78, 0.72); casingCol = trim;
      frameCol = fract(seed * 6.3) < 0.5 ? vec3(0.8, 0.78, 0.72) : vec3(0.07, 0.035, 0.018);
    }
    if (fCode > 0.5) {
      float cm = mod(fCode, 4.0), ct = mod(floor(fCode / 4.0), 8.0), cd = mod(floor(fCode / 32.0), 6.0);
      if (cm > 0.5) mull = cm - 1.0;
      if (ct > 0.5) { trim = fTrimSeen(ct); casingCol = trim; frameCol = brickHouse && !asBoards ? trim : mix(trim, vec3(0.8, 0.78, 0.72), 0.15); }
      if (cd > 0.5) dCol = fDoorSeen(cd);
    }
    // in brick and render a good way in, between boards and casings less, in sheet metal hardly
    fDeep *= fStyle == 4.0 ? 0.04 : fStyle == 5.0 ? 0.22 : casing > 0.0 && fStyle == 1.0 || fStyle > 6.5 ? 0.05 : 0.11;
    // The window at this pixel, if there is one: the branches below say which, and it is drawn once, after them. (Direct3D copies a
    // function in wherever it is called: with a call in each branch this shader took it over 6 s to compile.)
    bool wDraw = false, wDoor = false, wPane = false; // wDoor: a door is here too, over it; wPane: a wall's own window, that fades far away
    vec2 wAt = vec2(0.0);
    vec3 wHole = vec3(0.0), wDoorHole = vec3(0.0), wFrameCol = frameCol, wCasingCol = casingCol, wJambCol = vec3(0.0), wBefore = vec3(0.0);
    float wArch = 0.0, wFrame = frame, wCasing = casing, wMull = mull, wRnd = 0.0, wJamb = 0.0, wStep = 0.0;
    if (boardsOnly) {
      // hand-modelled walls: cladding + weathering only, windows/doors/trim are real geometry
    } else if (gable) {
      // attic window, centred on houses with a roof tall enough
      float H = doorU, gy = v - top;
      if (fStyle == 1.0 && H > 2.3 && (Lw * 0.5) * (1.0 - 1.75 / H) > 0.6) {
        float wv = H > 3.2 ? 1.0 : 0.85;
        fHomes = 1.0;
        wDraw = true; wAt = vec2(u - Lw * 0.5, gy); wHole = vec3(0.38, 0.55, 0.55 + wv); wMull = 1.0; wRnd = fH1(seed * 17.0);
      }
    } else {
      // corner boards and plinth
      if (corner > 0.0) {
        float cb = max(fBox(u, -1.0, corner, fw.x), fBox(u, Lw - corner, Lw + 1.0, fw.x));
        col = mix(col, trim, cb);
        fLean *= 1.0 - cb;
      }
      if (fStyle == 2.0 || fStyle == 3.0) { // floor bands
        float lv = floor(v / lvH + 0.5);
        if (lv >= 1.0 && v < top - 0.5) col = mix(col, col * 1.1 + 0.015, fBox(v, lv * lvH - 0.1, lv * lvH + 0.12, fw.y) * 0.8);
      }
      if (fStyle != 7.0 && fStyle != 8.0 && fStyle != 1.0 && v > top - 0.35) col = mix(col, wall * 1.15 + 0.02, 0.7); // cornice
      if (v < plinth) {
        // concrete or render, pale or mid grey as a rule, on some painted blue-grey or white (as on the streets s753 looked at, #891); a little darker at the ground, where it is splashed
        float pk = fract(seed * 17.9);
        vec3 pc = pk < 0.5 ? vec3(0.4, 0.39, 0.36) : pk < 0.82 ? vec3(0.27, 0.275, 0.28) : pk < 0.88 ? vec3(0.6, 0.58, 0.53) : vec3(0.21, 0.235, 0.265);
        if (luma > 0.3 && pc.r > 0.35) pc = vec3(0.29, 0.285, 0.27); // (a pale wall's shows against it)
        pc *= (0.93 + 0.14 * fNoise(vec2(u, v) * 1.3)) * (0.93 + 0.14 * fNoise(mat2(0.8, 0.6, -0.6, 0.8) * vec2(u, v) * 14.0) * fine);
        if (fNear > 0.0) pc *= 1.0 + 0.24 * (fNoise(mat2(0.6, 0.8, -0.8, 0.6) * vec2(u, v) * 70.0) - 0.5) * fNear;
        pc *= mix(0.8, 1.0, smoothstep(-0.6, 0.1, v));
        if (fStyle == 5.0) pc = vec3(0.3, 0.29, 0.27) * (0.8 + 0.4 * fNoise(vec2(u * 1.5, v * 3.0)));
        col = mix(col, pc, fBox(v, -5.0, plinth, fw.y));
        fLean = fNear > 0.0 ? fLumps(vec2(u, v) * 45.0) * 0.08 * fNear : vec2(0.0);
      }

      if (Lw >= 1.5 && doorU > -1.5) { // (-2: its openings are said, seen-walls.ts)
        float n = max(1.0, floor(Lw / sp + 0.5));
        float bay = Lw / n;
        float bi = floor(u / bay);
        float bx = u - (bi + 0.5) * bay;
        float lvl = floor(v / lvH);
        float vy = v - lvl * lvH;
        float edgeSeed = fract(Lw * 0.731 + seed * 13.13);
        bool doorBay = doorU >= 0.0 && floor(doorU / bay) == bi;
        float hw = min(ww * 0.5, bay * 0.5 - 0.35);
        if (fStyle == 3.0 && lvl < 0.5) {
          // shop front: big windows on a sign band
          bool titled = doorU >= 0.0 && lvH >= 3.2; // (the entrance's wall has the sign, where there is room for one)
          float stop = titled ? min(lvH - 0.95, 3.0) : min(lvH - 0.45, 3.0);
          float sh = max(bay * 0.5 - 0.3, 0.0);
          float band = fBox(v, stop + 0.15, stop + 0.7, fw.y) * fBox(u, 0.3, Lw - 0.3, fw.x) * (titled ? 1.0 : 0.0);
          float sc = fract(seed * 9.1);
          vec3 signCol = sc < 0.3 ? vec3(0.02, 0.05, 0.1) : sc < 0.55 ? vec3(0.12, 0.015, 0.01) : sc < 0.8 ? vec3(0.03) : vec3(0.02, 0.06, 0.03);
          col = mix(col, signCol, band);
          if (doorBay) {
            float dwh = min(dw * 0.5, sh);
            wDraw = wDoor = true;
            wDoorHole = vec3(dwh, 0.0, min(dh, stop));
          } else wDraw = sh > 0.4 && fH2(vec2(bi, edgeSeed)) < 0.85;
          wAt = vec2(bx, v); wHole = vec3(sh, 0.4, stop); wFrame = 0.06; wCasing = 0.0; wFrameCol = vec3(0.04); wCasingCol = vec3(0.0); wMull = 4.0; wRnd = fH2(vec2(bi, 3.0) + seed);
        } else if (doorBay && lvl < 0.5) {
          float dwh = min(dw * 0.5, bay * 0.5 - 0.2);
          float dtop = min(dy + dh, top - 0.2);
          float d = fSdf(vec2(bx, v), vec3(dwh, dy, dtop), dArch);
          float fr = fStyle == 4.0 || fStyle == 7.0 ? 0.05 : 0.08;
          vec3 frCol = fStyle == 1.0 || fStyle == 8.0 ? trim : fStyle == 2.0 || fStyle == 6.0 || fStyle == 3.0 ? vec3(0.04) : wall * 0.7;
          float inFr = clamp((fr - d) / px + 0.5, 0.0, 1.0);
          float inDoor = clamp(-d / px + 0.5, 0.0, 1.0);
          // the leaf stands in the wall as the windows do, and is seen past the edge of its opening
          vec2 at = vec2(bx, v);
          float jamb = 0.0, shaded = 0.0, deep = fDeep;
          if (deep > 0.0 && d < px) {
            at -= fSee * deep;
            jamb = clamp(fSdf(at, vec3(dwh, dy, dtop), dArch) / px + 0.5, 0.0, 1.0) * inDoor;
            shaded = fSunny * clamp(fSdf(at + fRay * deep, vec3(dwh, dy, dtop), dArch) / (px + 0.008) + 0.5, 0.0, 1.0);
          }
          fDeep = deep > 0.0 ? 0.018 : 0.0; // (its own pane is only as deep as the leaf's frame)
          vec2 leafLean = vec2(0.0);
          vec3 dcol = dCol;
          if (dLines > 0.5) { // garage / roller door: horizontal panels
            float pitch = fStyle == 4.0 ? 0.12 : 0.5;
            float t = mod(at.y - dy, pitch);
            leafLean.y = fRaised(t, 0.0, pitch, fStyle == 4.0 ? 0.03 : 0.014, fw.y) * (fStyle == 4.0 ? 0.6 : 0.8);
            float l = max(fLine(t, 0.0, 0.015, fw.y), fLine(t, pitch, 0.015, fw.y)) * (1.0 - smoothstep(pitch * 0.15, pitch * 0.5, px));
            dcol *= 1.0 - 0.35 * l;
            dcol *= mix(0.8, 1.0, smoothstep(dy, dy + 0.4, v));
          } else if (dGlazed < 0.5) { // wooden door: sunk panels, a small window, a handle
            float ax = abs(at.x), x1 = dwh - 0.12, y0 = dy + 0.2, y1 = dy + 0.9, y2 = dy + 1.05, y3 = dtop - 0.15, tall = fStyle == 5.0 ? 1.0 : 0.0;
            float across = fBox(ax, 0.06, x1, fw.x), up = fBox(at.y, y0, y1, fw.y) + fBox(at.y, y2, y3, fw.y) * tall;
            dcol *= 1.0 - 0.2 * across * up * fine;
            // (sunk: down at the edge one comes to, up at the next)
            leafLean = -vec2(sign(at.x) * fRaised(ax, 0.06, x1, 0.022, fw.x) * up, (fRaised(at.y, y0, y1, 0.022, fw.y) + fRaised(at.y, y2, y3, 0.022, fw.y) * tall) * across) * 0.9;
            if (fStyle == 5.0) dcol *= 1.0 - 0.5 * fLine(at.x, 0.0, 0.02, fw.x);
            float hand = fDoorHand(seed), hx = at.x * hand - (fStyle == 5.0 ? 0.07 : dwh - 0.07), hy = at.y - dy - 1.0;
            float handle = max(fBox(hx, -0.022, 0.022, fw.x) * fBox(hy, -0.11, 0.09, fw.y), fBox(hx, -0.12, 0.012, fw.x) * fBox(hy, 0.02, 0.045, fw.y));
            dcol = mix(dcol, vec3(0.42, 0.41, 0.38), handle * fine);
          }
          col = mix(col, frCol, inFr);
          col = mix(col, dcol, inDoor);
          fLean *= 1.0 - max(inFr, inDoor);
          fLean += leafLean * inDoor * fNear;
          col *= 1.0 - 0.45 * shaded * inDoor;
          wCasing = 0.0; wCasingCol = vec3(0.0);
          if (dGlazed > 0.5) { fDeep = deep; wDraw = true; wAt = vec2(bx, v); wHole = vec3(dwh, dy, dtop); wFrame = 0.07; wFrameCol = dCol; wMull = 1.0; wRnd = 0.15; }
          else {
            if (fStyle == 1.0 && dwh > 0.4) { wDraw = true; wAt = at; wHole = vec3(dwh - 0.16, dy + 1.25, dtop - 0.18); wFrame = 0.04; wFrameCol = dcol; wMull = 0.0; wRnd = 0.1; }
            wJamb = jamb; wJambCol = (casing > 0.0 || fStyle == 1.0 ? frCol : fWallCol) * 0.62;
          }
          // a step / canopy line above the door on apartments
          if (fStyle == 2.0 || fStyle == 6.0) wStep = fBox(v, dtop + 0.1, dtop + 0.22, fw.y) * fBox(abs(bx), -1.0, dwh + 0.5, fw.x);
        } else if (hw > 0.22 && v < top - 0.3 && lvl >= 0.0 && (fStyle == 4.0 || fStyle == 5.0 ? lvl < 0.5 : true)) {
          float r = colWise ? fH2(vec2(bi, edgeSeed * 7.0)) : fH2(vec2(bi + lvl * 31.0, edgeSeed * 7.0));
          // houses: never leave a whole short wall blank
          if (colWise && n < 2.5) r *= 0.6;
          if (r < prob) {
            float wy0 = sill, wy1 = min(wtop, lvH - 0.2);
            if (fStyle == 4.0 || fStyle == 5.0) { wy1 = wtop; }
            if (fStyle == 1.0) fSize(bi * 1.7 + edgeSeed * 9.1 + seed * 5.7, bay, hw, wy0, wy1, mull);
            fHomes = fStyle < 2.5 || fStyle == 3.0 ? 1.0 : 0.0;
            if (wy1 - wy0 > 0.4) {
              if (fStyle == 1.0 || fStyle == 2.0 || fStyle == 3.0) { // sill (fönsterbleck) with a soft shadow under it
                float sy = wy0 - casing;
                float sx = fBox(bx, -hw - casing - 0.06, hw + casing + 0.06, fw.x);
                fLean *= 1.0 - sx * fBox(vy, sy - 0.06, sy + 0.005, fw.y);
                col = mix(col, fStyle == 1.0 ? trim * 0.92 : vec3(0.22, 0.23, 0.24), sx * fBox(vy, sy - 0.06, sy + 0.005, fw.y));
                col *= 1.0 - 0.25 * sx * fBox(vy, sy - 0.2, sy - 0.06, fw.y) * smoothstep(sy - 0.2, sy - 0.06, vy);
              }
              wDraw = wPane = true; wBefore = col;
              wAt = vec2(bx, vy); wHole = vec3(hw, wy0, wy1); wArch = arch; wMull = mull; wRnd = fH2(vec2(bi * 1.7 + lvl, edgeSeed + seed));
            }
          }
        }
      }
    }
    if (wDraw) fWindow(wAt, wHole, wArch, wFrame, wCasing, wFrameCol, wCasingCol, wMull, px, wRnd, col, fGlass);
    if (wDoor) {
      // (the window's pane ends at the door, or it would shine over the door's frame)
      fGlass *= clamp(fSdf(wAt, wDoorHole, 0.0) / px + 0.5, 0.0, 1.0);
      fWindow(wAt, wDoorHole, 0.0, 0.08, 0.0, vec3(0.04), vec3(0.0), 1.0, px, 0.2, col, fGlass);
    }
    if (wPane) {
      // far away: fade window detail into a flat dark tint (avoids shimmering)
      float rect = fBox(wAt.x, -wHole.x, wHole.x, fw.x) * fBox(wAt.y, wHole.y, wHole.z, fw.y);
      col = mix(mix(wBefore, vec3(0.05), rect * 0.75), col, wfade);
    }
    if (wJamb > 0.0) { col = mix(col, wJambCol, wJamb); fLean *= 1.0 - wJamb; fGlass *= 1.0 - wJamb; }
    if (wStep > 0.0) col = mix(col, vec3(0.1), wStep);
    diffuseColor.rgb = col;
    fRough = mix(metal ? 0.6 : 0.82, 0.08, fGlass);
  } else {
    // steps, landings, ramps, balcony slabs: what is grey and has no pattern of its own is never quite even.
    // By where it is in the world (it has no measure of its own), aslant so that no side is streaked.
    float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
    float grey = (1.0 - smoothstep(0.1, 0.24, (mx - mn) / max(mx, 0.001))) * smoothstep(0.015, 0.04, mx) * (1.0 - smoothstep(0.5, 0.65, mx));
    float px = max(fRateW.x + fRateW.z, fRateW.y);
    if (grey > 0.0) {
      vec2 p = mod(vec2(vFW.x + 0.7 * vFW.y, vFW.z - 0.6 * vFW.y), 97.0);
      float t = 0.24 * (fNoise(p * 1.1) - 0.5) + 0.16 * (fNoise(p * 6.3) - 0.5);
      if (px < 0.03) t += 0.2 * (fNoise(vec2(0.8 * p.x + 0.6 * p.y, 0.8 * p.y - 0.6 * p.x) * 85.0) - 0.5) * (1.0 - smoothstep(0.006, 0.03, px));
      diffuseColor.rgb *= 1.0 + t * grey;
    }
  }
}
`;

const FRAG_ROUGH = /* glsl */ `
#include <roughnessmap_fragment>
if (fRough >= 0.0) roughnessFactor = fRough;
`;

// The light falls on the joints, the battens and the grain as they lean, near by.
const FRAG_RELIEF = /* glsl */ `
#include <normal_fragment_begin>
if (fLean != vec2(0.0)) {
  // u and v on the wall (or up a roof's slope), as the camera has them
  vec3 fUp = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, fT = normalize(cross(fUp, normal)), fB = cross(normal, fT);
  if (dot(fAlong, fT) > 0.0) fT = -fT;
  normal = normalize(normal - fT * fLean.x - fB * fLean.y);
}
`;

const FRAG_REFLECT = /* glsl */ `
#include <emissivemap_fragment>
// places: shop fronts (shop-light.ts)
if (fGlass > 0.0 && uNight > 0.01) fShops();
totalEmissiveRadiance += fLit * uNight * 1.5 * fLitCol;
if (fGlass > 0.0) {
  vec3 fVd = normalize(vViewPosition);
  vec3 fR = inverseTransformDirection(reflect(-fVd, normal), viewMatrix);
  float fFres = 0.04 + 0.96 * pow(1.0 - saturate(dot(normal, fVd)), 5.0);
  // no two panes hang quite alike, so each shows a piece of the world of its own
  fR += (vec3(fH1(fPane * 41.3), fH1(fPane * 67.9), fH1(fPane * 23.1)) - 0.5) * vec3(0.09, 0.05, 0.09);
  vec3 fSky = mix(uSkyHorizon, uSkyZenith, saturate(fR.y * 1.4));
  float fSun = max(dot(fR, uSunAt), 0.0);
  fSun *= fSun; fSun *= fSun;
  fSky += uSunGlow * fSun * fSun;
  // what stands across the street, as a dark edge against the sky: treetops and roofs, made up, by the way one looks
  vec2 fOver = fR.xz / max(length(fR.xz), 0.001) * 5.0 + vFW.xz * 0.045;
  float fTop = abs(fract((fOver.x + fOver.y) * 2.3) - 0.5); // (spruces, taller and lower)
  float fEdge = 0.15 * fNoise(fOver) + 0.05 * fNoise(fOver * 9.7) - 0.06 * fTop - 0.01;
  vec3 fFar = uSkyGround * mix(2.6, 1.0, smoothstep(-0.16, 0.03, fR.y)) + uSkyHorizon * 0.06; // (lawns and streets below them, in the light)
  fSky = mix(fFar, fSky, smoothstep(fEdge - 0.012, fEdge + 0.012, fR.y));
  totalEmissiveRadiance += fGlass * fSky * (0.4 + 0.6 * fFres) * uReflect * uGlassLight;
}
`;

/** Uniforms every building material shares; the sky sets them (apps/client/src/sky/Sky.tsx). */
export const buildingUniforms = {
  /** how bright the sky reflected in the windows is: 1 at noon */
  uGlassLight: { value: 1 },
  /** 0 day .. 1 night: lit windows show */
  uNight: { value: 0 },
  /** 0..1: the share of homes' windows that are lit (Älmhult's hour) */
  uLitShare: { value: 0 },
  /** the colours the glass reflects: straight up, along the horizon, near the sun (black: no glow), and the way to it */
  uSkyZenith: { value: new Color('#86aed3') },
  uSkyHorizon: { value: new Color('#c6dbea') },
  uSunGlow: { value: new Color(0, 0, 0) },
  uSunAt: { value: new Vector3(0, 1, 0) },
  /** 0..1: how much of the sun's light comes through (its shadows) */
  uSunClear: { value: 0 },
  ...shopUniforms,
};

export type BuildingMaterialOptions = MeshStandardMaterialParameters & {
  /** colours reflected in window glass, where they aren't to be the town's sky as it is */
  skyZenith?: Color | string; skyHorizon?: Color | string; skyGround?: Color | string;
  /** strength of the fake sky reflection in glass (0 = off) */
  reflect?: number;
};

// FOR TIMING ONLY, never for main: ?houses=main (as it is live), nothing (derivatives out of the branches), and on top of that:
// loop (a window and the door over it drawn by one call in a loop, the pots' loop as long as there are pots): the same picture, and
// what a part costs, each left out: nodoor, nobricks, nopanels, noroof, noplinth, nostyle, nopaint (no colours chosen), nowindow, nolife
import * as live from './zz-old.ts';
const TRIAL = typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('houses') ?? '';
const swap = (s: string, a: string, b: string) => { if (s.split(a).length !== 2) throw new Error(`${s.split(a).length - 1} x ${a}`); return s.replace(a, () => b); };
const cutBody = (src: string, head: string, body: string) => { const i = src.indexOf(head); if (i < 0) throw new Error(head); const o = src.indexOf('{', i + head.length - 1); let d = 0, k = o; do { if (src[k] === '{') d++; if (src[k] === '}') d--; k++; } while (d); return src.slice(0, o) + `{ ${body} }` + src.slice(k); };
function trial(s: string): string {
  if (TRIAL === 'loop') {
    s = swap(s, 'if (wDraw) fWindow(wAt, wHole, wArch, wFrame, wCasing, wFrameCol, wCasingCol, wMull, px, wRnd, col, fGlass);\n    if (wDoor) {', 'int wTimes = wDoor ? 2 : wDraw ? 1 : 0;\n    for (int i = 0; i < wTimes; i++) {\n    if (i > 0) {');
    s = swap(s, 'fWindow(wAt, wDoorHole, 0.0, 0.08, 0.0, vec3(0.04), vec3(0.0), 1.0, px, 0.2, col, fGlass);\n    }', 'wHole = wDoorHole; wArch = 0.0; wFrame = 0.08; wCasing = 0.0; wFrameCol = vec3(0.04); wCasingCol = vec3(0.0); wMull = 1.0; wRnd = 0.2;\n    }\n    fWindow(wAt, wHole, wArch, wFrame, wCasing, wFrameCol, wCasingCol, wMull, px, wRnd, col, fGlass);\n    }');
    s = swap(s, 'if (near > 0.0 && hw > 0.3 && t < 0.4) { // pot plants', 'int pots = near > 0.0 && hw > 0.3 && t < 0.4 ? 3 : 0;\n  if (pots > 0) {');
    return swap(s, 'for (int i = 0; i < 3; i++) {\n      float r = fH1', 'for (int i = 0; i < pots; i++) {\n      float r = fH1');
  }
  if (TRIAL === 'nodoor') return cutBody(s, 'else if (doorBay && lvl < 0.5) {', '');
  if (TRIAL === 'nobricks') return cutBody(s, 'vec3 fBricks(vec3 wall, float u, float v, vec2 fw, float seed, float pale) {', 'return wall;');
  if (TRIAL === 'nopanels') return cutBody(s, 'vec3 fPanels(vec3 wall, float u, float v, float pw, float ph, vec2 fw, float seed) {', 'return wall;');
  if (TRIAL === 'noroof') return cutBody(cutBody(s, 'else if (fStyle == 11.0 || fStyle == 12.0) {', ''), 'else if (fStyle > 16.5) {', '');
  if (TRIAL === 'noplinth') return cutBody(s, 'if (v < plinth) {', '');
  if (TRIAL === 'nostyle') return swap(s, 'if (fStyle == 1.0) { // house', 'if (true) {');
  if (TRIAL === 'nopaint') return cutBody(cutBody(cutBody(s, 'vec3 fTrimSeen(', 'return vec3(0.5);'), 'vec3 fDoorSeen(', 'return vec3(0.5);'), 'vec3 fDoorPaint(', 'return vec3(0.5);');
  if (TRIAL === 'nowindow') return cutBody(s, 'void fWindow(', '');
  if (TRIAL === 'nolife') return cutBody(s, 'vec2 fLife(', 'return vec2(0.0);');
  return s;
}

/**
 * The material for MeshBuilder geometry built with facades (addBuilding). Uniforms are on
 * `material.userData.uniforms` (uSkyZenith, uSkyHorizon, uSkyGround, uReflect) for day/night tweaks.
 */
export function createBuildingMaterial(opts: BuildingMaterialOptions = {}): MeshStandardMaterial {
  if (TRIAL === 'main') { const m = live.createBuildingMaterial(opts); Object.assign(m.userData.uniforms, buildingUniforms); return m; }
  const { skyZenith, skyHorizon, skyGround = '#3f463c', reflect = 0.9, ...params } = opts;
  // shadowSide BackSide: buildings are closed volumes, so casting from back faces keeps lit walls
  // free of shadow acne (which otherwise sparkles in the glossy window glass).
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, shadowSide: BackSide, ...params });
  const uniforms = {
    uSkyGround: { value: new Color(skyGround) },
    uReflect: { value: reflect },
    ...buildingUniforms,
    ...(skyZenith ? { uSkyZenith: { value: new Color(skyZenith) } } : {}),
    ...(skyHorizon ? { uSkyHorizon: { value: new Color(skyHorizon) } } : {}),
  };
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${FACADE_VERT_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${FACADE_VERT}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
      .replace('#include <color_fragment>', FRAG_FACADE)
      .replace('#include <roughnessmap_fragment>', FRAG_ROUGH)
      .replace('#include <normal_fragment_begin>', FRAG_RELIEF)
      .replace('#include <emissivemap_fragment>', FRAG_REFLECT);
  };
  mat.customProgramCacheKey = () => `elmhood-building-facade-23${TRIAL}`;
  if (TRIAL) { const was = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { was.call(mat, sh, r); sh.fragmentShader = trial(sh.fragmentShader); }; }
  drawnMeanwhile(mat, plainFacade(buildingUniforms));
  return mat;
}
