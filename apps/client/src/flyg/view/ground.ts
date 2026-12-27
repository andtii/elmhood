// The ground of the whole kommun, to the horizon. Its shape is a net that lies finest round the eye (each ring twice as
// coarse as the one inside it, easing into it), its heights read on the graphics card. Its colours lie in four pictures round
// the eye, each four times as coarse as the one before: fields, crowns, shores, roads and the sun's light painted once and
// only added to at their edges as one flies on, so a picture on the screen costs two looks a point.
import {
    BufferAttribute, BufferGeometry, DataTexture, Frustum, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, OrthographicCamera,
    PlaneGeometry, RedIntegerFormat, RepeatWrapping, Scene, ShaderMaterial, UnsignedByteType, UnsignedShortType, Vector2, WebGLRenderTarget, Box3, type Camera, type WebGLRenderer,
} from 'three';
import type { Ground } from '../land.ts';
import { CAST, LAND_GLSL, LIGHT, NOISE, shared, TREE_CELL, TREE_GLSL } from './glsl.ts';
import { makeWays } from './ways.ts';

export const LEVELS = 4;
/** Metres a point of the finest picture; each next one is four times as coarse. */
const FINE = 0.4, CELL = 4, HALF = 128, RINGS = 7;

const whole = (a: Uint8Array | Uint16Array, w: number, h: number) => {
    const t = new DataTexture(a, w, h, RedIntegerFormat, a instanceof Uint8Array ? UnsignedByteType : UnsignedShortType);
    t.internalFormat = a instanceof Uint8Array ? 'R8UI' : 'R16UI'; t.minFilter = t.magFilter = NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
};

export const landGlsl = (g: Ground) => {
    const H = g.head, s = g.slots();
    return LAND_GLSL.replace('__ACROSS__', `${H.towns.across}`).replace('__LO__', H.far.lo.toFixed(1)).replace('__K__', `${H.far.k}`).replace('__FW__', `${H.far.w}`).replace('__FH__', `${H.far.h}`).replace('__LW__', `${H.land.w}`).replace('__LH__', `${H.land.h}`).replace('__SW__', `${s.w}`).replace('__SH__', `${s.h}`);
};

/** Paints a piece of land seen from straight above: rgb its light (the root of half of it), a: 0 water, 1 land. */
const PAINT = /* glsl */ `
precision highp float; varying vec2 vP; uniform float uTexel; uniform vec3 uSun;
vec3 col(int k, vec2 p, float n, float m) {
    if (k == 12) return vec3(0.010, 0.075, 0.095);
    if (k == 3) return mix(vec3(0.050, 0.085, 0.030), vec3(0.085, 0.095, 0.036), n);
    if (k == 7 || k == 0) {
        // each field its own: hay, young corn, stubble, and the rows it was driven in
        vec2 f = floor(p / vec2(260.0, 190.0) + vec2(vn(p * 0.0021), vn(p * 0.0024 + 9.0)) * 0.8); float a = h12(f + 3.0), w = h12(f + 19.0) * 3.14159;
        vec3 c = a < 0.34 ? vec3(0.235, 0.330, 0.060) : a < 0.62 ? vec3(0.155, 0.300, 0.075) : a < 0.84 ? vec3(0.430, 0.360, 0.110) : vec3(0.300, 0.350, 0.090);
        float r = sin(dot(p, vec2(cos(w), sin(w))) * 1.05) * (1.0 - smoothstep(0.8, 2.4, uTexel));
        return c * (0.80 + 0.34 * m + 0.10 * n + 0.07 * r);
    }
    if (k == 1) return mix(vec3(0.150, 0.265, 0.058), vec3(0.225, 0.300, 0.080), m) * (0.86 + 0.24 * n);
    if (k == 2) return vec3(0.215, 0.215, 0.200) * (0.86 + 0.2 * n);
    if (k == 4) return mix(vec3(0.125, 0.290, 0.050), vec3(0.200, 0.330, 0.070), m) * (0.86 + 0.24 * n);
    if (k == 5) { float r = step(0.5, fract(p.x / 11.0)); return mix(vec3(0.110, 0.340, 0.070), vec3(0.150, 0.400, 0.085), r); }
    if (k == 6) return vec3(0.140, 0.260, 0.070) * (0.86 + 0.24 * n);
    if (k == 8) return vec3(0.560, 0.450, 0.260) * (0.88 + 0.2 * n);
    if (k == 9) return vec3(0.150, 0.150, 0.158) * (0.88 + 0.2 * n);
    if (k == 10) return vec3(0.190, 0.160, 0.135) * (0.8 + 0.35 * n);
    return vec3(0.300, 0.290, 0.275) * (0.9 + 0.15 * n);
}
void main() {
    vec2 p = vP; float n = fbm(p * 0.21), m = fbm(p * 0.019 + 5.0);
    // the four samples round here, their border drawn sharp but bent as nature has it
    float s = slotOf(p) < 0 ? 10.0 : 2.5; vec2 b = p + (s > 5.0 ? (vec2(vn(p * 0.12), vn(p * 0.12 + 31.0)) - 0.5) * 9.0 : vec2(0.0)), u = b / s - 0.5, f = smoothstep(0.22, 0.78, fract(u)), o = (floor(u) + 0.5) * s;
    int k0 = kindAt(o), k1 = kindAt(o + vec2(s, 0.0)), k2 = kindAt(o + vec2(0.0, s)), k3 = kindAt(o + vec2(s)); vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
    vec3 c = col(k0, p, n, m) * w.x; if (k1 == k0 && k2 == k0 && k3 == k0) c = col(k0, p, n, m); else c += col(k1, p, n, m) * w.y + col(k2, p, n, m) * w.z + col(k3, p, n, m) * w.w;
    float wet = dot(vec4(k0 == 12, k1 == 12, k2 == 12, k3 == 12), w), wood = dot(vec4(k0 == 3, k1 == 3, k2 == 3, k3 == 3), w);
    // a shore of sand and stones
    c = mix(c, vec3(0.36, 0.31, 0.20) * (0.7 + 0.5 * n), smoothstep(0.10, 0.42, wet) * (1.0 - smoothstep(0.42, 0.60, wet)) * 0.75); wet = smoothstep(0.44, 0.56, wet);
    float e = max(8.0, uTexel * 2.0), hx = landY(p + vec2(e, 0.0)) - landY(p - vec2(e, 0.0)), hz = landY(p + vec2(0.0, e)) - landY(p - vec2(0.0, e)); vec3 N = normalize(vec3(-hx, 2.0 * e, -hz));
    float lit = max(0.0, dot(mix(N, vec3(0.0, 1.0, 0.0), 0.15), uSun)), sky = 0.8;
    // the wood's shade falls out over the open land beside it
    vec2 away = uSun.xz / uSun.y; float shade = 0.0;
    if (wood < 0.6 && wet < 0.5) { shade = kindAt(p + away * 5.0) == 3 || kindAt(p + away * 10.0) == 3 ? 1.0 : 0.0; }
    if (wood > 0.35) {
        // the crowns, each the very tree that stands there when one comes near (trees.ts)
        vec2 g = floor(p / ${TREE_CELL.toFixed(1)}); float top = 0.0, S = 0.0; vec3 cc = c, cn = N;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            Tree t = treeOf(g + vec2(i, j)); vec2 d = p - t.at; float r = t.r * 1.22, q = dot(d, d) / (r * r); if (q > 1.0) continue;
            float y = t.h * (1.0 - q * mix(0.72, 0.34, t.leaf)); if (y > top) { top = y; cc = t.col; cn = normalize(vec3(d.x / r * 1.15, mix(0.55, 0.95, t.leaf), d.y / r * 1.15)); }
            vec2 sd = p + away * 3.4 - t.at; if (dot(sd, sd) < r * r && t.h > top + 2.0) S = 1.0;
        }
        float k = smoothstep(0.35, 0.55, wood), cl = max(0.0, dot(cn, uSun)) * (1.0 - 0.45 * S);
        c = mix(c, top > 0.0 ? cc * 1.25 : c * 0.42, k); lit = mix(lit, top > 0.0 ? cl : 0.18, k); sky = mix(sky, top > 0.0 ? 0.45 + 0.5 * cn.y : 0.3, k);
    }
    lit *= 1.0 - 0.8 * shade;
    vec3 light = c * (vec3(3.5, 2.95, 2.25) * lit + vec3(0.50, 0.74, 0.95) * sky);
    gl_FragColor = vec4(sqrt(clamp(mix(light, c, wet) * 0.5, 0.0, 1.0)), 1.0 - wet);
}`;

export function makeGround(g: Ground, size: number, aniso: number) {
    const L = g.land, H = g.head, sl = g.slots();
    shared.tFar.value = whole(L.far, H.far.w, H.far.h) as never; shared.tLand.value = whole(L.land, H.land.w, H.land.h) as never; shared.tSlot.value = whole(sl.a, sl.w, sl.h) as never;
    shared.tTownH.value = whole(L.townH, H.towns.across * 26, L.townH.length / (H.towns.across * 26)) as never; shared.tTownL.value = whole(L.townL, H.towns.across * 100, L.townL.length / (H.towns.across * 100)) as never; shared.uMin.value = [H.minX, H.minZ];
    const glsl = landGlsl(g);

    // ---- the pictures
    const pics = Array.from({ length: LEVELS }, () => { const t = new WebGLRenderTarget(size, size, { depthBuffer: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true }); t.texture.wrapS = t.texture.wrapT = RepeatWrapping; t.texture.anisotropy = aniso; return t; });
    const at = pics.map(() => ({ x: NaN, z: NaN })), mids = pics.map(() => new Vector2(1e9, 1e9));
    const paint = new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...shared, uTexel: { value: FINE } }, vertexShader: 'varying vec2 vP; uniform vec4 uBox; void main() { vP = mix(uBox.xy, uBox.zw, uv); gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: NOISE + glsl + TREE_GLSL + PAINT });
    paint.uniforms.uBox = { value: [0, 0, 1, 1] };
    const quad = new Mesh(new PlaneGeometry(2, 2), paint); quad.frustumCulled = false; quad.renderOrder = -1;
    const ways = makeWays(g), table = new Scene(), over = new OrthographicCamera(); table.add(quad, ways.root); over.up.set(0, 0, -1);
    /** Paints the points [x0, x1) × [z0, z1) (counted from the world's middle) of picture `l`. */
    const draw = (r: WebGLRenderer, l: number, x0: number, z0: number, x1: number, z1: number, last: boolean) => {
        const m = FINE * 4 ** l, t = pics[l]!, wrap = (v: number) => ((v % size) + size) % size;
        const xs = split(x0, x1, size), zs = split(z0, z1, size), n = xs.length * zs.length; let k = 0;
        for (const [za, zb] of zs) for (const [xa, xb] of xs) {
            t.viewport.set(wrap(xa), wrap(za), xb - xa, zb - za); t.scissor.copy(t.viewport); t.scissorTest = true; t.texture.generateMipmaps = last && ++k === n;
            paint.uniforms.uBox!.value = [xa * m, za * m, xb * m, zb * m]; paint.uniforms.uTexel!.value = m; ways.detail(m);
            // (north down in the picture: rows grow with z)
            over.left = xa * m; over.right = xb * m; over.top = zb * m; over.bottom = za * m; over.near = -10; over.far = 10; over.position.set(0, 0, 0);
            over.matrixAutoUpdate = false; over.matrixWorldAutoUpdate = false; over.matrixWorld.set(1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1); over.matrixWorldInverse.copy(over.matrixWorld).invert(); over.updateProjectionMatrix();
            r.setRenderTarget(t); r.render(table, over);
        }
        t.texture.generateMipmaps = true;
    };
    let painted = 0, turn = 0;
    /** Whose turn it is to be added to, one picture a frame: the finest every other frame, as one leaves it soonest. */
    const TURNS = [0, 1, 0, 2, 0, 1, 0, 3];
    /** Paints what has come into the pictures round (x, z). Everything the first time, a strip or two after. */
    const follow = (r: WebGLRenderer, x: number, z: number) => {
        const auto = r.autoClear; r.autoClear = false; painted = 0; const mine = TURNS[turn++ % TURNS.length];
        for (let l = 0; l < LEVELS; l++) {
            const m = FINE * 4 ** l, a = at[l]!, grid = l ? 8 : 16, nx = Math.round(x / m / grid) * grid - size / 2, nz = Math.round(z / m / grid) * grid - size / 2;
            if (nx === a.x && nz === a.z || l !== mine && Math.max(Math.abs(nx - a.x), Math.abs(nz - a.z)) < size * 0.06) continue;
            const dx = nx - a.x, dz = nz - a.z;
            if (!(Math.abs(dx) < size && Math.abs(dz) < size)) { draw(r, l, nx, nz, nx + size, nz + size, true); painted += size * size; }
            else {
                if (dx) { draw(r, l, dx > 0 ? a.x + size : nx, nz, dx > 0 ? nx + size : a.x, nz + size, !dz); painted += Math.abs(dx) * size; }
                if (dz) { const xa = Math.max(nx, a.x), xb = Math.min(nx, a.x) + size; draw(r, l, xa, dz > 0 ? a.z + size : nz, xb, dz > 0 ? nz + size : a.z, true); painted += Math.abs(dz) * size; }
            }
            a.x = nx; a.z = nz; mids[l]!.set((nx + size / 2) * m, (nz + size / 2) * m);
        }
        r.autoClear = auto;
    };

    // ---- the net
    const mat = new ShaderMaterial({
        uniforms: { ...shared, uCell: { value: CELL }, uMid: { value: new Vector2() }, tPic: { value: pics.map((p) => p.texture) }, uMids: { value: mids }, uEnd: { value: 0 } },
        vertexShader: NOISE + glsl + /* glsl */ `
            uniform float uCell, uStand; uniform vec2 uMid; uniform vec3 uEye; varying vec3 vW; varying float vUp;
            void main() {
                vec2 g = position.xy; float far = max(abs(g.x), abs(g.y)) / ${HALF}.0; g -= fract(g * 0.5) * 2.0 * smoothstep(0.72, 0.94, far);
                vec2 p = uMid + g * uCell; float y = landY(p), d = distance(p, uEye.xz), k = smoothstep(uStand * 0.72, uStand * 1.02, d); vUp = 0.0;
                // far off the wood itself stands up out of the ground, and its trees sink into it
                if (k > 0.0) { float e = uCell * 0.5; float f = (float(kindAt(p) == 3) * 2.0 + float(kindAt(p + vec2(e, 0.0)) == 3) + float(kindAt(p - vec2(e, 0.0)) == 3) + float(kindAt(p + vec2(0.0, e)) == 3) + float(kindAt(p - vec2(0.0, e)) == 3)) / 6.0; vUp = f * k; y += vUp * (9.5 + 5.0 * (vn(p * 0.11) - 0.4)); }
                vW = vec3(p.x, y, p.y); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (vW - uEye), 1.0);
            }`,
        fragmentShader: NOISE + LIGHT + CAST + /* glsl */ `
            uniform sampler2D tPic[${LEVELS}]; uniform vec2 uMids[${LEVELS}]; varying vec3 vW; varying float vUp;
            vec4 pic(int l, vec2 p, vec2 dx, vec2 dy) { float s = ${FINE * size} * pow(4.0, float(l)); vec2 u = p / s, a = dx / s, b = dy / s; if (l == 0) return textureGrad(tPic[0], u, a, b); if (l == 1) return textureGrad(tPic[1], u, a, b); if (l == 2) return textureGrad(tPic[2], u, a, b); return textureGrad(tPic[3], u, a, b); }
            float inside(int l, vec2 p) { vec2 d = abs(p - uMids[l]) / (${FINE * size / 2} * pow(4.0, float(l))); return 1.0 - smoothstep(0.80, 0.95, max(d.x, d.y)); }
            void main() {
                vec2 p = vW.xz, dx = dFdx(p), dy = dFdy(p); vec4 c; float a = inside(0, p), b = inside(1, p), e = inside(2, p);
                if (a > 0.0) { c = pic(0, p, dx, dy); if (a < 1.0) c = mix(pic(1, p, dx, dy), c, a); } else if (b > 0.0) { c = pic(1, p, dx, dy); if (b < 1.0) c = mix(pic(2, p, dx, dy), c, b); } else { c = pic(3, p, dx, dy); if (e > 0.0) c = mix(c, pic(2, p, dx, dy), e); }
                vec3 v = vW - uEye; float l = length(v); vec3 light = c.rgb * c.rgb * 2.0;
                // near by, blades and grains the picture is too coarse for
                float close = 1.0 - smoothstep(12.0, 90.0, l); if (close > 0.0) light *= 1.0 + (vn(p * 9.0) * 0.6 + vn(p * 27.0) * 0.4 - 0.5) * 0.55 * close;
                // the clouds' shadows drift over the land
                float cl = smoothstep(0.52, 0.72, fbm(p * 0.00042 + uTime * vec2(0.0042, 0.0017))); light *= 1.0 - 0.38 * cl; float lit = castAt(vW); light *= mix(vec3(0.30, 0.38, 0.50), vec3(1.0), lit);
                if (c.a < 0.995) {
                    vec3 d = v / l; float near = 1.0 - smoothstep(300.0, 5000.0, l); vec2 q = p * 0.11 + uTime * 0.32, r = p * 0.031 - uTime * 0.11;
                    vec2 w = (vec2(vn(q), vn(q + 17.0)) - 0.5) * 0.10 * near + (vec2(vn(r), vn(r + 9.0)) - 0.5) * 0.07; vec3 n = normalize(vec3(w.x, 1.0, w.y)), R = reflect(d, n); R.y = abs(R.y);
                    float fr = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(-d, n)), 5.0), sp = max(0.0, dot(R, uSun)); vec3 deep = mix(vec3(0.012, 0.135, 0.170), vec3(0.02, 0.27, 0.27), vn(p * 0.004)) * 0.9;
                    vec3 wat = mix(deep * (0.45 + 0.55 * lit), skyAt(R), fr * (0.7 + 0.3 * lit)) + vec3(1.0, 0.82, 0.55) * (pow(sp, 900.0) * 26.0 + pow(sp, 60.0) * 0.55) * (1.0 - cl) * lit; light = mix(wat, light, smoothstep(0.25, 0.75, c.a));
                }
                gl_FragColor = vec4(haze(light, vW), 1.0);
            }`,
    });
    const root = new Group(), parts: { mesh: Mesh; ring: number; box: Box3; lx0: number; lx1: number; lz0: number; lz1: number }[] = [], geos: BufferGeometry[] = [];
    const verts = new BufferAttribute(new Float32Array((2 * HALF + 1) ** 2 * 3), 3); for (let j = 0, k = 0; j <= 2 * HALF; j++) for (let i = 0; i <= 2 * HALF; i++) { verts.array[k++] = i - HALF; verts.array[k++] = j - HALF; verts.array[k++] = 0; }
    const piece = HALF / 2, hole = HALF / 2 - 2;
    const make = (bi: number, bj: number, ring: boolean) => {
        const ix: number[] = [], n = 2 * HALF + 1;
        for (let j = bj * piece; j < (bj + 1) * piece; j++) for (let i = bi * piece; i < (bi + 1) * piece; i++) {
            const x = i - HALF, z = j - HALF; if (ring && x >= -hole && x < hole && z >= -hole && z < hole) continue;
            const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if ((i + j) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b);
        }
        const q = new BufferGeometry(); q.setAttribute('position', verts); q.setIndex(ix); geos.push(q); return q;
    };
    const mats: ShaderMaterial[] = [];
    for (let bj = 0; bj < 4; bj++) for (let bi = 0; bi < 4; bi++) {
        const full = make(bi, bj, false), ringed = make(bi, bj, true);
        for (let k = 0; k < RINGS; k++) {
            mats[k] ??= Object.assign(mat.clone(), { uniforms: { ...mat.uniforms, uCell: { value: CELL * 2 ** k }, uMid: { value: new Vector2() } } });
            const mesh = new Mesh(k ? ringed : full, mats[k]); mesh.frustumCulled = false; mesh.renderOrder = 5 + k; root.add(mesh); parts.push({ mesh, ring: k, box: new Box3(), lx0: bi * piece - HALF, lx1: (bi + 1) * piece - HALF, lz0: bj * piece - HALF, lz1: (bj + 1) * piece - HALF });
        }
    }
    const fr = new Frustum(), M = new Matrix4();
    const update = (cam: Camera) => {
        const e = cam.position; fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        for (const m of mats) { const c = m.uniforms.uCell!.value as number, s = c * 2; (m.uniforms.uMid!.value as Vector2).set(Math.round(e.x / s) * s, Math.round(e.z / s) * s); }
        for (const p of parts) { const m = mats[p.ring]!, c = m.uniforms.uCell!.value as number, q = m.uniforms.uMid!.value as Vector2; p.box.min.set(q.x + p.lx0 * c, 60, q.y + p.lz0 * c); p.box.max.set(q.x + p.lx1 * c, 235, q.y + p.lz1 * c); p.mesh.visible = fr.intersectsBox(p.box); }
    };
    return {
        root, follow, update, get painted() { return painted; },
        dispose() { for (const q of geos) q.dispose(); for (const m of mats) m.dispose(); mat.dispose(); paint.dispose(); quad.geometry.dispose(); ways.dispose(); for (const p of pics) p.dispose(); for (const k of ['tFar', 'tLand', 'tSlot', 'tTownH', 'tTownL'] as const) { (shared[k].value as { dispose(): void } | null)?.dispose(); shared[k].value = null; } },
    };
}
/** [a, b) cut where a picture of `n` points goes round. */
function split(a: number, b: number, n: number): [number, number][] { const c = Math.ceil((a + 1) / n) * n; return c < b ? [[a, c], [c, b]] : [[a, b]]; }
