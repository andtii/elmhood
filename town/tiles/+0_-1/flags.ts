// "Världens hem – flaggor": the nine flags in the roundabout. None is a country's: each is put
// together from several. They are one mesh, one picture and one draw call; the cloth hangs, flies
// and turns with the town's wind (sky/environment.ts) in the vertex shader. See refs.md.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh, MeshDepthMaterial, MeshStandardMaterial, SRGBColorSpace, Sphere, Vector3, Vector4, type Material } from 'three';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { windSway } from '../../../apps/client/src/sky/materials.ts';

/** Where a flag's upper corner is tied: the pole's middle, and the height. */
export type Hoist = { x: number; y: number; z: number };
type P2 = [number, number];
type Ctx = CanvasRenderingContext2D;

/** A flag is taller than it is wide (m). */
const W = 1.5, H = 2.35;
/** Its picture (pixels), and how many stand side by side. */
const CW = 160, CH = 250, COLS = 3;

const RED = '#d0322f', GREEN = '#2c8a45', YELLOW = '#f0c22e', BLUE = '#2a5cab', BLACK = '#1d1e21', WHITE = '#f2f1ec', NAVY = '#1c2f6e', SKY = '#5fb4e8';

/** A shape with corners (across from the pole, down), both 0..1. */
function shape(g: Ctx, col: string, ...pts: P2[]) {
    g.fillStyle = col;
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x * CW, y * CH);
    g.fill();
}
const all = (g: Ctx, col: string) => shape(g, col, [0, 0], [1, 0], [1, 1], [0, 1]);

/** A trigram: three black bars, whole or broken, turned. */
function trigram(g: Ctx, x: number, y: number, turn: number, whole: readonly boolean[]) {
    g.save();
    g.translate(x * CW, y * CH);
    g.rotate(turn);
    g.fillStyle = BLACK;
    whole.forEach((w, i) => {
        const top = (i - 1) * 11 - 3.5;
        if (w) g.fillRect(-20, top, 40, 7);
        else { g.fillRect(-20, top, 18, 7); g.fillRect(2, top, 18, 7); }
    });
    g.restore();
}

/** The flags from the east, on towards the south. */
const DESIGNS: readonly ((g: Ctx) => void)[] = [
    (g) => {   // rays from the pole's side
        all(g, YELLOW);
        shape(g, NAVY, [0, 0], [0.72, 0], [0, 0.5]);
        shape(g, RED, [0, 0.5], [1, 0.16], [1, 0.46], [0, 0.62]);
        shape(g, GREEN, [0, 0.56], [0.5, 0.5], [0, 0.78]);
        shape(g, RED, [0, 0.8], [1, 0.5], [1, 0.72], [0, 0.9]);
        shape(g, GREEN, [0, 0.9], [0.62, 0.8], [0.62, 1], [0, 1]);
        shape(g, BLACK, [0.62, 0.8], [1, 0.68], [1, 1], [0.62, 1]);
    },
    (g) => { all(g, WHITE); shape(g, '#7fa3d6', [1, 0], [1, 1], [0, 1]); },
    (g) => {
        all(g, WHITE);
        shape(g, GREEN, [0, 0], [0.42, 0], [0, 0.36]);
        shape(g, RED, [0.3, 0], [1, 0], [0.5, 0.5], [0, 0.72], [0, 0.34]);
        shape(g, BLACK, [1, 0], [1, 0.52], [0.5, 0.5]);
        shape(g, GREEN, [1, 0.5], [1, 0.84], [0.5, 0.5]);
        shape(g, BLACK, [0, 1], [0, 0.78], [0.5, 0.64], [1, 0.86], [1, 1]);
    },
    (g) => {
        all(g, GREEN);
        shape(g, BLACK, [0, 0], [1, 0], [1, 0.14], [0, 0.2]);
        shape(g, RED, [0, 0.46], [0.36, 0.44], [0.36, 1], [0, 1]);
        shape(g, BLUE, [0.5, 0.44], [1, 0.42], [1, 1], [0.5, 1]);
        shape(g, YELLOW, [0, 0.38], [1, 0.34], [1, 0.46], [0, 0.5]);
        shape(g, YELLOW, [0.34, 0.4], [0.5, 0.4], [0.5, 1], [0.34, 1]);
    },
    (g) => { all(g, BLACK); shape(g, '#3a6fd0', [0, 0], [0.34, 1], [0, 1]); shape(g, '#78b83a', [1, 0.42], [1, 1], [0.34, 1]); },
    (g) => {   // a saw's edge between green and white
        all(g, WHITE);
        const teeth: P2[] = Array.from({ length: 19 }, (_, i): P2 => [1 - i / 18, i % 2 ? 0.7 : 0.56]);
        shape(g, GREEN, [0, 0], [1, 0], ...teeth);
    },
    (g) => {
        all(g, WHITE);
        shape(g, BLACK, [0.3, 0], [1, 0], [1, 0.34], [0.62, 0.4]);
        shape(g, GREEN, [0, 0.06], [0.42, 0.5], [0, 0.9]);
        shape(g, RED, [0.62, 0.5], [1, 0.42], [1, 0.72], [0.62, 0.6]);
        shape(g, BLUE, [0.56, 0.64], [1, 0.8], [1, 1], [0.18, 1]);
    },
    (g) => {
        all(g, SKY);
        trigram(g, 0.24, 0.16, -0.95, [true, true, true]);
        trigram(g, 0.76, 0.16, 0.95, [false, true, false]);
        trigram(g, 0.24, 0.84, 0.95, [true, false, true]);
        trigram(g, 0.76, 0.84, -0.95, [false, false, false]);
    },
    (g) => {   // three discs, the lower the larger
        all(g, '#c9685c');
        g.fillStyle = WHITE;
        for (const [y, r] of [[0.17, 0.17], [0.42, 0.22], [0.74, 0.28]]) { g.beginPath(); g.arc(CW * 0.5, CH * y, CW * r, 0, Math.PI * 2); g.fill(); }
    },
];
export const FLAGS = DESIGNS.length;

/** Where the cloth is: `q` across it from the pole and down it (0..1), `o` the hoist and the flag's own time. */
const CLOTH = /* glsl */`
attribute vec4 aFlag;
uniform vec4 uWind; // the way it blows (east, south), how hard (0..1), seconds
vec3 clothAt(vec2 q, float ph) {
    float s = uWind.z, t = uWind.w;
    float turn = 0.2 * sin(t * 0.31 + ph * 2.0);
    vec2 d = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * uWind.xy;
    // in a calm it hangs down along the pole, in a wind it stands out
    float fall = mix(1.05, 0.1, s) + 0.07 * sin(t * 0.7 + ph);
    float x = q.x * ${W.toFixed(2)} * cos(fall), y = -q.y * ${H.toFixed(2)} - q.x * ${W.toFixed(2)} * sin(fall);
    float side = q.x * ((0.07 + 0.11 * s) * sin(q.x * 5.0 + q.y * 1.7 - t * 2.6 + ph) + 0.1 * (1.0 - s) * sin(q.x * 8.0 - q.y * 2.5 + ph * 3.0));
    return vec3(d.x * (x + 0.06) - d.y * side, y, d.y * (x + 0.06) + d.x * side);
}
`;

/** The nine flags, each hoisted at its place. */
export function flags(at: readonly Hoist[]): { object: Mesh; dispose(): void } | null {
    if (typeof document === 'undefined') return null;
    const rows = Math.ceil(DESIGNS.length / COLS), canvas = document.createElement('canvas');
    canvas.width = COLS * CW; canvas.height = rows * CH;
    const g = canvas.getContext('2d');
    if (!g) return null;
    DESIGNS.forEach((draw, i) => {
        g.save();
        g.translate((i % COLS) * CW, Math.floor(i / COLS) * CH);
        g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
        draw(g);
        g.restore();
    });
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;

    const NU = 10, NV = 8, pos: number[] = [], uv: number[] = [], cloth: number[] = [], idx: number[] = [];
    const middle = new Vector3();
    at.slice(0, FLAGS).forEach((p, i) => {
        const k0 = pos.length / 3, cx = i % COLS, cy = Math.floor(i / COLS), px = 2;   // px: no bleeding from the flag beside
        middle.add(new Vector3(p.x, p.y - H, p.z).divideScalar(Math.min(at.length, FLAGS)));
        for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) {
            pos.push(p.x, p.y, p.z);
            uv.push((cx * CW + px + (u / NU) * (CW - 2 * px)) / canvas.width, 1 - (cy * CH + px + (v / NV) * (CH - 2 * px)) / canvas.height);
            cloth.push(u / NU, v / NV, i * 1.7, 0);
            if (u < NU && v < NV) { const a = k0 + v * (NU + 1) + u, b = a + 1, c = a + NU + 1; idx.push(a, c, b, b, c, c + 1); }
        }
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).fill(0.577), 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geo.setAttribute('aFlag', new Float32BufferAttribute(cloth, 4));
    geo.setIndex(idx);
    // the shader puts the cloth where it is: room for every way it can blow
    geo.boundingSphere = new Sphere(middle, 11);

    const wind = { value: new Vector4(1, 0, 0.3, 0) };
    const patch = (m: Material) => {
        m.onBeforeCompile = (s) => {
            s.uniforms.uWind = wind;
            s.vertexShader = s.vertexShader
                .replace('#include <common>', `#include <common>\n${CLOTH}`)
                .replace('#include <beginnormal_vertex>', /* glsl */`#include <beginnormal_vertex>
                {
                    vec3 p0 = clothAt(aFlag.xy, aFlag.z);
                    objectNormal = normalize(cross(clothAt(aFlag.xy + vec2(0.0, 0.02), aFlag.z) - p0, clothAt(aFlag.xy + vec2(0.02, 0.0), aFlag.z) - p0));
                }`)
                .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += clothAt(aFlag.xy, aFlag.z);');
        };
        m.customProgramCacheKey = () => 'elmhood-flags-1';
    };
    const mat = new MeshStandardMaterial({ map: tex, roughness: 0.85, side: DoubleSide });
    mat.defines = { ...mat.defines, NO_WEATHER: '' }; // no snow on an upright cloth
    const shadow = new MeshDepthMaterial({ side: DoubleSide });
    patch(mat); patch(shadow);
    const mesh = new Mesh(geo, mat);
    mesh.name = 'flags';
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = shadow;
    mesh.onBeforeRender = () => {
        const from = (environment.windDirection * Math.PI) / 180;   // from the north: it blows south
        wind.value.set(-Math.sin(from), Math.cos(from), Math.min(1, 0.25 + Math.max(0, environment.wind) / 12), windSway.value.x);
    };
    return { object: mesh, dispose: () => { geo.dispose(); mat.dispose(); shadow.dispose(); tex.dispose(); } };
}
