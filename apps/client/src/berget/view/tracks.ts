// Tracks in the snow: a picture from above of the snow round the rider, into which the edges are pressed
// as one rides, and which the snow's shader (ground.ts) reads. The picture goes round and round: what
// is left behind is wiped as new snow comes into it.
import { BufferAttribute, BufferGeometry, CustomBlending, LinearFilter, MaxEquation, Mesh, OneFactor, OrthographicCamera, RedFormat, RepeatWrapping, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { shared } from './glsl.ts';

const MAX = 64, BLOCKS = 16;
export type Mark = { x0: number; z0: number; x1: number; z1: number; /** half the width across */ w: number; deep: number };

export function makeTracks(size: number, width: number) {
    const rt = new WebGLRenderTarget(size, size, { format: RedFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping });
    const pos = new Float32Array(MAX * 4 * 4 * 3), across = new Float32Array(MAX * 4 * 4 * 2), idx: number[] = [];
    for (let i = 0; i < MAX * 4; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    const g = new BufferGeometry(), P = new BufferAttribute(pos, 3), A = new BufferAttribute(across, 2);
    g.setAttribute('position', P); g.setAttribute('across', A); g.setIndex(idx);
    const mat = new ShaderMaterial({
        depthTest: false, depthWrite: false, side: 2, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
        vertexShader: 'attribute vec2 across; varying vec2 vA; void main(){ vA = across; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); }',
        fragmentShader: 'varying vec2 vA; void main(){ float d = 1.0 - smoothstep(0.55, 1.0, abs(vA.x)); gl_FragColor = vec4(vec3(d * vA.y), 1.0); }',
    });
    const mesh = new Mesh(g, mat), scene = new Scene(), cam = new OrthographicCamera(); mesh.frustumCulled = false; scene.add(mesh);
    const owner = new Int32Array(BLOCKS * BLOCKS * 2).fill(1 << 30), marks: Mark[] = [], block = width / BLOCKS;
    shared.uTrack.value = rt.texture; shared.uTrackW.value = width;
    return {
        mark(m: Mark) { if (marks.length < MAX) marks.push(m); },
        draw(r: WebGLRenderer, x: number, z: number) {
            shared.uTrackMid.value.set(x, z);
            const t = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; r.setRenderTarget(rt);
            const bx = Math.floor(x / block), bz = Math.floor(z / block), H = BLOCKS / 2 - 1, px = size / BLOCKS;
            for (let j = -H; j <= H; j++) for (let i = -H; i <= H; i++) {
                const a = bx + i, b = bz + j, u = ((a % BLOCKS) + BLOCKS) % BLOCKS, v = ((b % BLOCKS) + BLOCKS) % BLOCKS, k = (v * BLOCKS + u) * 2;
                if (owner[k] === a && owner[k + 1] === b) continue;
                owner[k] = a; owner[k + 1] = b;
                rt.scissor.set(u * px, v * px, px, px); rt.scissorTest = true; r.setRenderTarget(rt); r.clearColor();
            }
            if (rt.scissorTest) { rt.scissorTest = false; r.setRenderTarget(rt); }
            if (marks.length) {
                let n = 0;
                for (const m of marks) {
                    let dx = m.x1 - m.x0, dz = m.z1 - m.z0; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
                    const ex = dx * 0.015, ez = dz * 0.015, ox = -dz * m.w, oz = dx * m.w, cx = Math.floor(Math.min(m.x0, m.x1) / width - 0.01), cz = Math.floor(Math.min(m.z0, m.z1) / width - 0.01);
                    for (let c = 0; c < 4; c++) {
                        const sx = cx + (c & 1), sz = cz + (c >> 1);
                        for (let q = 0; q < 4; q++) {
                            const e = q > 1 ? 1 : 0, s = q & 1 ? 1 : -1, k = n * 4 + q;
                            pos[k * 3] = ((e ? m.x1 + ex : m.x0 - ex) + ox * s) / width - sx; pos[k * 3 + 1] = ((e ? m.z1 + ez : m.z0 - ez) + oz * s) / width - sz;
                            across[k * 2] = s; across[k * 2 + 1] = m.deep;
                        }
                        n++;
                    }
                }
                marks.length = 0; P.needsUpdate = true; A.needsUpdate = true; g.setDrawRange(0, n * 6);
                r.render(scene, cam);
            }
            r.setRenderTarget(t); r.autoClear = auto;
        },
        dispose() { rt.dispose(); g.dispose(); mat.dispose(); },
    };
}
