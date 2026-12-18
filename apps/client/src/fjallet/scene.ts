// Paradisfjället drawn: a world of its own on a canvas of its own (the town isn't drawn meanwhile). A
// deep blue sky with the sun low over a ring of peaks, the run's snow groomed and glittering, the
// park's rails and boxes in bright colours, rings that glow, pines along the sides, the start and the
// finish, the rider, snow thrown up by the edge, and the camera chasing behind. Its look is its own,
// not the town's: brighter, faster, an arcade's.
import {
    ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color,
    ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, IcosahedronGeometry,
    InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PCFSoftShadowMap, PerspectiveCamera,
    PlaneGeometry, PMREMGenerator, Points, PointsMaterial, Quaternion, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace,
    TorusGeometry, Vector3, WebGLRenderer, type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { LineBasicMaterial, LineSegments, Vector2 } from 'three';
import { BUMPS, FINISH, LENGTH, PIPE, RAILS, RINGS, START, groundAt, mid, normalAt, railEnds, widthAt, worldOf } from './course.ts';
import { speedOf, type Gear, type Rider } from './ride.ts';

const SUN = new Vector3(-0.55, 0.2, -0.82).normalize();
const HORIZON = new Color('#f4a88f');

/** A small steady random number for a seed. */
const rnd = (k: number) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Colours one geometry's every vertex (and leaves it without an index, so all can be merged). */
function paint(g: BufferGeometry, hex: string): BufferGeometry {
    const out = g.index ? g.toNonIndexed() : g, c = new Color(hex), n = out.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    out.setAttribute('color', new BufferAttribute(a, 3));
    return out;
}
const merge = (parts: BufferGeometry[]) => mergeGeometries(parts.map((p) => { for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') p.deleteAttribute(k); return p; }))!;

// ---------- the sky ----------

function sky(): Mesh {
    const mat = new ShaderMaterial({
        side: BackSide, depthWrite: false, fog: false,
        uniforms: { sun: { value: SUN } },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
        fragmentShader: `
            uniform vec3 sun; varying vec3 vDir;
            void main(){
                float h = max(vDir.y, 0.0);
                // golden hour: hot orange at the horizon, through rose, to deep violet overhead
                vec3 zen = vec3(0.09, 0.06, 0.32), mid = vec3(0.78, 0.32, 0.55), hor = vec3(1.0, 0.62, 0.38);
                vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, h));
                c = mix(c, zen, smoothstep(0.12, 0.75, h));
                float s = max(dot(vDir, sun), 0.0);
                c += vec3(1.0, 0.55, 0.25) * (pow(s, 6.0) * 0.6 + pow(s, 40.0) * 0.9) + vec3(1.0, 0.92, 0.75) * smoothstep(0.9985, 0.9992, s) * 6.0;
                if (vDir.y < 0.0) c = mix(hor, vec3(0.55, 0.35, 0.5), min(1.0, -vDir.y * 4.0));
                gl_FragColor = vec4(c, 1.0);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
    });
    const m = new Mesh(new SphereGeometry(4000, 32, 16), mat);
    m.frustumCulled = false; m.renderOrder = -1;
    return m;
}

/** A ring of peaks far round the run: rock below, snow above, in a few large meshes. */
function peaks(): Mesh {
    const parts: BufferGeometry[] = [];
    const along = (k: number, s: number, side: number, dist: number, h: number, r: number) => {
        const g = new ConeGeometry(r, h, 7, 4, false);
        const p = g.getAttribute('position');
        // jagged: every vertex moved a little, the tip off its middle
        for (let i = 0; i < p.count; i++) {
            const y = p.getY(i), t = (y + h / 2) / h;
            p.setX(i, p.getX(i) * (0.8 + 0.4 * rnd(k * 31 + i)) + (t > 0.95 ? r * 0.1 : 0));
            p.setZ(i, p.getZ(i) * (0.8 + 0.4 * rnd(k * 17 + i * 3)));
        }
        g.computeVertexNormals();
        const ng = g.toNonIndexed(), q = ng.getAttribute('position'), col = new Float32Array(q.count * 3);
        const snowLine = 0.45 + 0.2 * rnd(k);
        for (let i = 0; i < q.count; i += 3) {
            const yMax = Math.max(q.getY(i), q.getY(i + 1), q.getY(i + 2)), t = (yMax + h / 2) / h;
            const c = t > snowLine ? new Color('#ffe2d6') : new Color('#3e3560').lerp(new Color('#6e5f93'), rnd(k + i));
            for (let j = 0; j < 3; j++) { col[(i + j) * 3] = c.r; col[(i + j) * 3 + 1] = c.g; col[(i + j) * 3 + 2] = c.b; }
        }
        ng.setAttribute('color', new BufferAttribute(col, 3));
        ng.translate(mid(s) + side * dist, groundAt(mid(s), -s) + h / 2 - 60, -s);
        parts.push(ng);
    };
    let k = 0;
    for (let s = -600; s < LENGTH + 900; s += 120) for (const side of [-1, 1]) {
        const dist = 380 + 300 * rnd(k++), h = 260 + 420 * rnd(k++), r = 170 + 160 * rnd(k++);
        along(k, s, side, dist, h, r);
    }
    // behind the top and past the finish
    for (let i = 0; i < 9; i++) { along(k++, -700 - 150 * rnd(k), 1, (i - 4) * 160, 380 + 300 * rnd(k++), 220); along(k++, LENGTH + 1100, 1, (i - 4) * 170, 300 + 250 * rnd(k++), 200); }
    const m = new Mesh(merge(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
    m.frustumCulled = false;
    return m;
}

// ---------- the snow ----------

/** The across positions of the snow's columns: fine on the run, coarse far off it. */
function columns(): number[] {
    const out: number[] = [];
    for (let d = -150; d < -32; d += 5) out.push(d);
    for (let d = -32; d < -13; d += 1.2) out.push(d);
    for (let d = -13; d < 13; d += 0.55) out.push(d);
    for (let d = 13; d < 32; d += 1.2) out.push(d);
    for (let d = 32; d <= 150; d += 5) out.push(d);
    return out;
}

function snowMaterial(): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
    m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nfloat h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }')
            // groomed lines down the run (the colour's alpha says where it is groomed), cold blue in the shadows
            .replace('#include <color_fragment>', '#include <color_fragment>\nfloat cord = 0.965 + 0.035 * sin(vWp.x * 9.0);\ndiffuseColor.rgb *= mix(1.0, cord, vColor.r > 0.85 && vColor.b > 0.95 ? 1.0 : 0.0);')
            .replace('#include <dithering_fragment>', `#include <dithering_fragment>
                vec3 V = normalize(cameraPosition - vWp);
                float sp = h31(floor(vWp * 22.0));
                float glint = step(0.992, sp) * pow(max(dot(reflect(-V, normal), normalize(vec3(-0.45, 0.42, 0.78))), 0.0), 3.0);
                float fade = 1.0 - smoothstep(25.0, 70.0, length(cameraPosition - vWp));
                gl_FragColor.rgb += vec3(1.0, 0.97, 0.9) * glint * 2.5 * fade;
                float lum = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11));
                gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.72, 0.7, 1.25), (1.0 - smoothstep(0.3, 0.9, lum)) * 0.75);`);
    };
    return m;
}

/** The snow from s0 to s1, one mesh. */
function snowPiece(s0: number, s1: number, mat: Material): Mesh {
    const cols = columns(), rows: number[] = [];
    for (let s = s0; s <= s1 + 1e-6; s += 1.5) rows.push(s);
    const nc = cols.length, nr = rows.length;
    const pos = new Float32Array(nc * nr * 3), col = new Float32Array(nc * nr * 3), nor = new Float32Array(nc * nr * 3);
    const nrm = { x: 0, y: 1, z: 0 };
    const groomed = new Color('#f2f6fb'), offRun = new Color('#d9e3f0'), park = new Color('#e3eefc'), rock = new Color('#8a97aa');
    for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) {
        const s = rows[j]!, x = mid(s) + cols[i]!, z = -s, y = groundAt(x, z), k = (j * nc + i) * 3;
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
        normalAt(x, z, nrm);
        nor[k] = nrm.x; nor[k + 1] = nrm.y; nor[k + 2] = nrm.z;
        const off = Math.abs(cols[i]!) - widthAt(s) / 2;
        let c = off < 0.5 ? groomed : offRun;
        if (off < 0.5 && s > 260 && s < 600 && Math.abs(y - groundAt(x + 0.01, z)) >= 0 && nrm.y < 0.93) c = park;
        // steep slopes far off show rock through the snow
        if (off > 12 && nrm.y < 0.55) c = rock;
        col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    const idx: number[] = [];
    for (let j = 0; j < nr - 1; j++) for (let i = 0; i < nc - 1; i++) {
        const a = j * nc + i, b = a + 1, c = a + nc, d = c + 1;
        idx.push(a, c, b, b, c, d);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('color', new BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new Mesh(g, mat);
    m.receiveShadow = true;
    return m;
}

// ---------- what stands on it ----------

/** The park: the rails (chrome), the boxes (painted), the kickers' lips (orange lines). */
function park(): Group {
    const g = new Group();
    const chrome = new MeshStandardMaterial({ color: '#e8eef5', metalness: 1, roughness: 0.18 });
    const legs = new MeshStandardMaterial({ color: '#2b3444', metalness: 0.5, roughness: 0.5 });
    const boxTop = new MeshStandardMaterial({ color: '#f4f6fb', metalness: 0.2, roughness: 0.35 });
    const sides = ['#ff3c8a', '#19c3ff', '#ffb300', '#7a5cff'];
    let k = 0;
    const legGeos: BufferGeometry[] = [];
    for (const r of RAILS) {
        const { a, b } = railEnds(r);
        const va = new Vector3(...a), vb = new Vector3(...b), len = va.distanceTo(vb), midp = va.clone().add(vb).multiplyScalar(0.5);
        const dir = vb.clone().sub(va).normalize();
        const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir);
        if (r.kind === 'rail') {
            const m = new Mesh(new CylinderGeometry(0.06, 0.06, len, 12), chrome);
            m.position.copy(midp); m.quaternion.copy(q); m.castShadow = true; g.add(m);
        } else {
            // a box: its slide on top, its sides in a bright colour
            const flat = new Vector3(dir.x, 0, dir.z).normalize(), yaw = Math.atan2(flat.x, flat.z), pitch = Math.asin(dir.y);
            const body = new Mesh(new BoxGeometry(0.6, 0.12, len), boxTop);
            const side = new Mesh(new BoxGeometry(0.62, 0.42, len), new MeshStandardMaterial({ color: sides[k++ % sides.length], roughness: 0.4 }));
            for (const [m, dy] of [[body, 0], [side, -0.27]] as const) {
                m.position.set(midp.x, midp.y - 0.06 + dy, midp.z); m.rotation.set(-pitch, yaw, 0, 'YXZ'); m.castShadow = true; g.add(m);
            }
        }
        // legs every 2.5 m down to the snow (all of them one mesh, below)
        const n = Math.max(2, Math.round(len / 2.5));
        for (let i = 0; i <= n; i++) {
            const p = va.clone().lerp(vb, i / n), gy = groundAt(p.x, p.z), h = p.y - gy;
            if (h < 0.05) continue;
            legGeos.push(new CylinderGeometry(0.05, 0.05, h + 0.3, 6).translate(p.x, gy + h / 2 - 0.15 - (r.kind === 'box' ? 0.2 : 0), p.z));
        }
    }
    if (legGeos.length) g.add(new Mesh(merge(legGeos), legs));
    // the kickers' and tables' lips: a bright line, so one sees where the jump ends
    const lip = new MeshStandardMaterial({ color: '#ff6a1a', emissive: '#ff3d00', emissiveIntensity: 2.2, roughness: 0.6 });
    for (const b of BUMPS) {
        if (b.kind === 'roller') continue;
        const s = b.s0 + b.len, x = mid(s) + b.d, y = groundAt(x, -s - 0.05);
        const bar = new Mesh(new BoxGeometry(b.kind === 'gap' ? widthAt(s) : b.w, 0.06, 0.25), lip);
        bar.position.set(x, y + 0.03, -s + 0.05); g.add(bar);
    }
    return g;
}

/** The rings: glowing tori, turning, a soft halo round each. */
function rings(): { group: Group; tori: Mesh[] } {
    const g = new Group(), tori: Mesh[] = [];
    const halo = new MeshBasicMaterial({ color: '#7fe9ff', transparent: true, opacity: 0.18, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
    for (const r of RINGS) {
        const [x, y, z] = worldOf(r.s, r.d, r.h);
        const mat = new MeshStandardMaterial({ color: '#2ee6ff', emissive: '#18d0ff', emissiveIntensity: 3.2, metalness: 0.3, roughness: 0.3 });
        const t = new Mesh(new TorusGeometry(r.r, 0.16, 12, 48), mat);
        t.position.set(x, y, z);
        const h = new Mesh(new TorusGeometry(r.r, 0.55, 8, 48), halo);
        t.add(h);
        g.add(t); tori.push(t);
    }
    return { group: g, tori };
}

/** Pines along the sides, snow on them; and rocks. Instanced. */
function forest(): Group {
    const g = new Group();
    const tree = merge([
        paint(new CylinderGeometry(0.25, 0.35, 2.2, 6).translate(0, 1.1, 0), '#4a3424'),
        paint(new ConeGeometry(2.6, 4.2, 8).translate(0, 3.4, 0), '#1f4f3a'),
        paint(new ConeGeometry(2.25, 0.9, 8).translate(0, 3.0, 0), '#f2f6fb'),
        paint(new ConeGeometry(2.0, 3.6, 8).translate(0, 5.6, 0), '#245a42'),
        paint(new ConeGeometry(1.7, 0.8, 8).translate(0, 5.0, 0), '#f2f6fb'),
        paint(new ConeGeometry(1.3, 3.0, 8).translate(0, 7.6, 0), '#2a6649'),
        paint(new ConeGeometry(0.75, 1.3, 8).translate(0, 8.6, 0), '#f6f9ff'),
    ]);
    const spots: [number, number, number, number][] = [];
    for (let s = -40; s < LENGTH + 120; s += 3) {
        for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
            const key = s * 7 + side * 3 + k, off = widthAt(s) / 2 + 7 + rnd(key) * (k === 0 ? 14 : 70);
            if (rnd(key + 9) < (k === 0 ? 0.35 : 0.55)) continue;
            // the halfpipe's decks stay open
            if (s > PIPE.from - 15 && s < PIPE.to + 15 && off < widthAt(s) / 2 + 14) continue;
            const x = mid(s) + side * off;
            spots.push([x, groundAt(x, -s) - 0.3, -s, 0.7 + rnd(key + 4) * 0.8]);
        }
    }
    const im = new InstancedMesh(tree, new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), spots.length);
    const m = new Matrix4(), q = new Quaternion(), e = new Object3D();
    spots.forEach(([x, y, z, sc], i) => { e.position.set(x, y, z); e.rotation.set(0, rnd(i) * 6.28, 0); e.scale.setScalar(sc); e.updateMatrix(); im.setMatrixAt(i, e.matrix); });
    void m; void q;
    im.castShadow = false; im.receiveShadow = false;
    g.add(im);
    // rocks poking through the snow off the run
    const rock = paint(new IcosahedronGeometry(1.4, 0), '#7d8a9c');
    const rs: [number, number, number, number][] = [];
    for (let s = 0; s < LENGTH; s += 9) for (const side of [-1, 1]) {
        const key = s * 13 + side; if (rnd(key) < 0.6) continue;
        const x = mid(s) + side * (widthAt(s) / 2 + 4 + rnd(key + 1) * 30);
        rs.push([x, groundAt(x, -s) - 0.4, -s, 0.5 + rnd(key + 2) * 1.6]);
    }
    const ri = new InstancedMesh(rock, new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), rs.length);
    rs.forEach(([x, y, z, sc], i) => { e.position.set(x, y, z); e.rotation.set(rnd(i) * 3, rnd(i + 1) * 6, 0); e.scale.set(sc, sc * 0.7, sc); e.updateMatrix(); ri.setMatrixAt(i, e.matrix); });
    g.add(ri);
    return g;
}

/** A banner's picture: big italic words on a colour. */
function banner(text: string, bg: string, fg = '#ffffff', w = 1024, h = 192): CanvasTexture {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d')!;
    const grad = x.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, bg); grad.addColorStop(1, '#141a3a');
    x.fillStyle = grad; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < w; i += 48) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 30, 0); x.lineTo(i - 10, h); x.lineTo(i - 40, h); x.fill(); }
    x.font = `italic 900 ${Math.round(h * 0.55)}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = h * 0.06; x.strokeStyle = 'rgba(0,0,0,0.35)'; x.strokeText(text, w / 2, h / 2 + 4);
    x.fillStyle = fg; x.fillText(text, w / 2, h / 2);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
    return t;
}

/** An arch over the run at `s`: two towers and a banner. */
function arch(s: number, text: string, bg: string): Group {
    const g = new Group(), w = widthAt(s) * 0.7, x = mid(s), y = groundAt(x, -s);
    const tower = new MeshStandardMaterial({ color: '#1c2340', metalness: 0.4, roughness: 0.5 });
    for (const side of [-1, 1]) {
        const t = new Mesh(new BoxGeometry(1.2, 9, 1.2), tower);
        t.position.set(x + side * w / 2, groundAt(x + side * w / 2, -s) + 4.5, -s); t.castShadow = true; g.add(t);
    }
    const b = new Mesh(new PlaneGeometry(w + 1.2, (w + 1.2) * 0.1875), new MeshBasicMaterial({ map: banner(text, bg), side: DoubleSide }));
    b.position.set(x, y + 8.2, -s); g.add(b);
    return g;
}

/** Flags on poles along the run's edges, in the park's colours. */
function flags(): Group {
    const g = new Group(), cols = ['#ff3c8a', '#19c3ff', '#ffb300', '#7a5cff', '#22e08a'];
    // all the poles one mesh, the flags one mesh (each coloured by its vertices)
    const poles: BufferGeometry[] = [], cloth: BufferGeometry[] = [];
    let k = 0;
    for (let s = 30; s < FINISH + 20; s += 24) for (const side of [-1, 1]) {
        const x = mid(s) + side * (widthAt(s) / 2 + 1.5), y = groundAt(x, -s);
        poles.push(new CylinderGeometry(0.05, 0.05, 3, 5).translate(x, y + 1.5, -s));
        const f = paint(new PlaneGeometry(1.1, 0.7).translate(0.55, 2.6, 0), cols[k++ % cols.length]!);
        if (side > 0) f.rotateY(Math.PI);
        cloth.push(f.translate(x, y, -s));
    }
    g.add(new Mesh(merge(poles), new MeshStandardMaterial({ color: '#d8dde6', metalness: 0.6, roughness: 0.4 })));
    g.add(new Mesh(merge(cloth), new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.6, emissive: '#222222' })));
    return g;
}

// ---------- the rider ----------

export type RiderLook = { jacket: string; pants: string; board: string };
export const LOOKS: RiderLook[] = [
    { jacket: '#ff3c8a', pants: '#1b2340', board: '#19c3ff' },
    { jacket: '#19c3ff', pants: '#2a2a2e', board: '#ffb300' },
    { jacket: '#ffb300', pants: '#3b2f6b', board: '#ff3c8a' },
    { jacket: '#22e08a', pants: '#20263a', board: '#7a5cff' },
];

export class RiderModel {
    readonly root = new Group();
    /** turns with the spin and the flip, round the rider's middle */
    private body = new Group();
    private hips = new Group();
    private legL: Group; private legR: Group; private armL: Group; private armR: Group; private torso: Mesh;
    private gearMesh: Group;
    private gear: Gear;

    constructor(gear: Gear, look: RiderLook) {
        this.gear = gear;
        const mat = (c: string, r = 0.6) => new MeshStandardMaterial({ color: c, roughness: r });
        const jacket = mat(look.jacket, 0.55), pants = mat(look.pants, 0.7), skin = mat('#f1c7a6'), helmet = mat('#f7f8fb', 0.3);
        const goggles = new MeshStandardMaterial({ color: '#ffb347', metalness: 0.9, roughness: 0.1, emissive: '#ff7a00', emissiveIntensity: 0.25 });
        const limb = (len: number, r: number, m: Material) => { const g = new Group(); const c = new Mesh(new CylinderGeometry(r, r * 0.9, len, 8).translate(0, -len / 2, 0), m); c.castShadow = true; g.add(c); return g; };
        this.legL = limb(0.85, 0.11, pants); this.legR = limb(0.85, 0.11, pants);
        this.armL = limb(0.62, 0.075, jacket); this.armR = limb(0.62, 0.075, jacket);
        this.torso = new Mesh(new BoxGeometry(0.42, 0.62, 0.26), jacket); this.torso.castShadow = true;
        const head = new Group();
        const hm = new Mesh(new SphereGeometry(0.16, 16, 12), helmet); hm.scale.set(1, 1.05, 1.1); hm.castShadow = true;
        const face = new Mesh(new SphereGeometry(0.13, 12, 10), skin); face.position.set(0, -0.06, -0.05);
        const gg = new Mesh(new BoxGeometry(0.26, 0.07, 0.08), goggles); gg.position.set(0, 0, -0.15);
        head.add(hm, face, gg);
        // the hips at the body's middle; legs down to the feet, torso up
        this.legL.position.set(-0.13, 0, 0); this.legR.position.set(0.13, 0, 0);
        this.torso.position.set(0, 0.33, 0);
        head.position.set(0, 0.82, 0);
        this.armL.position.set(-0.27, 0.58, 0); this.armR.position.set(0.27, 0.58, 0);
        this.hips.add(this.legL, this.legR, this.torso, head, this.armL, this.armR);
        this.gearMesh = new Group();
        if (gear === 'board') {
            const deck = new Mesh(new BoxGeometry(0.3, 0.04, 1.55), new MeshStandardMaterial({ color: look.board, roughness: 0.35, metalness: 0.2 }));
            const nose = new Mesh(new CylinderGeometry(0.15, 0.15, 0.04, 16, 1, false, 0, Math.PI), deck.material);
            nose.position.set(0, 0, -0.775); nose.rotation.y = Math.PI / 2;
            const tail = nose.clone(); tail.position.z = 0.775; tail.rotation.y = -Math.PI / 2;
            const stripe = new Mesh(new BoxGeometry(0.31, 0.045, 0.2), mat('#ffffff', 0.4));
            for (const b of [deck, nose, tail]) b.castShadow = true;
            this.gearMesh.add(deck, nose, tail, stripe);
        } else {
            const skiM = new MeshStandardMaterial({ color: look.board, roughness: 0.35, metalness: 0.2 });
            for (const x of [-0.13, 0.13]) {
                const s = new Mesh(new BoxGeometry(0.09, 0.03, 1.75), skiM); s.position.set(x, 0, -0.05); s.castShadow = true;
                const tip = new Mesh(new BoxGeometry(0.09, 0.03, 0.2), skiM); tip.position.set(x, 0.05, -0.97); tip.rotation.x = 0.45;
                this.gearMesh.add(s, tip);
            }
            // poles in the hands
            for (const arm of [this.armL, this.armR]) {
                const p = new Mesh(new CylinderGeometry(0.012, 0.012, 1.1, 5).translate(0, -0.55, 0), mat('#d9dee8', 0.3));
                p.position.set(0, -0.6, 0); arm.add(p);
            }
        }
        this.gearMesh.position.y = 0.02;
        this.body.add(this.gearMesh, this.hips);
        this.root.add(this.body);
    }

    /** Puts the rider where `r` is, posed for what it does. */
    pose(r: Rider, crouch: number, t: number) {
        const ground = !r.air && !r.grind;
        this.root.position.set(r.x, r.y, r.z);
        // stand on the snow's tilt; upright in the air
        const up = ground ? normalAt(r.x, r.z) : { x: 0, y: 1, z: 0 };
        const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(up.x, up.y, up.z));
        const yaw = r.yaw + (r.air ? -r.spin : 0) + (r.switch ? Math.PI : 0);
        this.root.quaternion.copy(q).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw));
        // the flip turns round the middle, about the board's across
        const midY = 0.75;
        this.body.position.set(0, midY, 0);
        this.body.rotation.set(r.air ? -r.flip : 0, 0, 0);
        this.gearMesh.position.y = -midY + 0.02;
        if (r.crashT > 0) { this.body.rotation.set(Math.sin(t * 9) * 0.6 + 1.3, t * 4, 0.8); }
        // a snowboarder stands sideways, a skier ahead; knees bend with the crouch
        const side = this.gear === 'board' ? -Math.PI / 2 : 0;
        const c = Math.min(1, crouch + (r.air ? 0.5 : 0) + (r.grab ? 0.5 : 0));
        const legY = 0.85 * (1 - 0.35 * c);
        this.hips.position.set(0, -midY + legY + 0.04, 0);
        this.hips.rotation.set(0, side, 0);
        const knee = 0.15 + 0.9 * c;
        this.legL.rotation.set(this.gear === 'board' ? 0 : -knee * 0.5, 0, this.gear === 'board' ? 0.18 + c * 0.1 : 0.05);
        this.legR.rotation.set(this.gear === 'board' ? 0 : -knee * 0.5, 0, this.gear === 'board' ? -0.18 - c * 0.1 : -0.05);
        if (this.gear === 'board') { this.legL.position.set(-0.13 - c * 0.08, 0, 0); this.legR.position.set(0.13 + c * 0.08, 0, 0); }
        this.torso.rotation.set(-0.25 * c, 0, 0);
        // arms out for balance; one reaches down for a grab
        const sway = Math.sin(t * 2) * 0.05;
        this.armL.rotation.set(0.2 + sway, 0, -0.9 - c * 0.2);
        this.armR.rotation.set(0.2 - sway, 0, 0.9 + c * 0.2);
        if (r.grab) {
            const arm = r.grab % 2 ? this.armR : this.armL;
            arm.rotation.set(this.gear === 'board' ? -0.2 : 0.6, 0, (r.grab % 2 ? 1 : -1) * 0.25);
        }
        if (this.gear === 'ski' && !r.air && crouch > 0.6) { this.armL.rotation.set(1.1, 0, -0.3); this.armR.rotation.set(1.1, 0, 0.3); }
    }
}

// ---------- particles ----------

class Spray {
    readonly points: Points;
    private pos: Float32Array; private vel: Float32Array; private life: Float32Array;
    private next = 0;
    constructor(n = 600) {
        const g = new BufferGeometry();
        this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n);
        g.setAttribute('position', new BufferAttribute(this.pos, 3));
        const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(240,248,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new CanvasTexture(c); })();
        this.points = new Points(g, new PointsMaterial({ size: 0.55, map: tex, transparent: true, depthWrite: false, opacity: 0.85, sizeAttenuation: true }));
        this.points.frustumCulled = false;
        for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -1e5;
    }
    emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, k: number, spread: number) {
        const n = this.life.length;
        for (let j = 0; j < k; j++) {
            const i = this.next; this.next = (this.next + 1) % n;
            this.pos[i * 3] = x + (Math.random() - 0.5) * 0.4; this.pos[i * 3 + 1] = y + 0.05; this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
            this.vel[i * 3] = vx + (Math.random() - 0.5) * spread; this.vel[i * 3 + 1] = vy + Math.random() * spread; this.vel[i * 3 + 2] = vz + (Math.random() - 0.5) * spread;
            this.life[i] = 0.5 + Math.random() * 0.5;
        }
    }
    tick(dt: number) {
        const n = this.life.length;
        for (let i = 0; i < n; i++) {
            if (this.life[i]! <= 0) continue;
            this.life[i]! -= dt;
            if (this.life[i]! <= 0) { this.pos[i * 3 + 1] = -1e5; continue; }
            this.vel[i * 3 + 1]! -= 6 * dt;
            const drag = Math.exp(-2.5 * dt);
            this.vel[i * 3]! *= drag; this.vel[i * 3 + 2]! *= drag;
            this.pos[i * 3]! += this.vel[i * 3]! * dt; this.pos[i * 3 + 1]! += this.vel[i * 3 + 1]! * dt; this.pos[i * 3 + 2]! += this.vel[i * 3 + 2]! * dt;
        }
        this.points.geometry.getAttribute('position').needsUpdate = true;
    }
}

/** Snow in the air round the camera, glittering. */
function snowfall(): Points {
    const n = 1500, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (rnd(i) - 0.5) * 80; p[i * 3 + 1] = rnd(i + 0.3) * 40 - 10; p[i * 3 + 2] = (rnd(i + 0.7) - 0.5) * 80; }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3));
    const pts = new Points(g, new PointsMaterial({ color: '#ffffff', size: 0.09, transparent: true, opacity: 0.75, depthWrite: false }));
    pts.frustumCulled = false;
    return pts;
}

/** Neon posts along both edges of the run, pink and cyan by turns: they glow (bloom) and show its line. */
function neon(): Group {
    const g = new Group(), post = new CylinderGeometry(0.07, 0.07, 1.4, 6).translate(0, 0.7, 0), cap = new BoxGeometry(0.22, 0.5, 0.22).translate(0, 1.55, 0);
    const spots: [number, number, number, number][] = [];
    let k = 0;
    for (let s = 24; s < FINISH + 30; s += 9) for (const side of [-1, 1]) {
        if (s > PIPE.from - 8 && s < PIPE.to + 8) continue;
        const x = mid(s) + side * (widthAt(s) / 2 + 0.6);
        spots.push([x, groundAt(x, -s), -s, k++ % 2]);
    }
    const e = new Object3D();
    const posts = new InstancedMesh(post, new MeshStandardMaterial({ color: '#1d1b33', metalness: 0.6, roughness: 0.4 }), spots.length);
    const caps = [new Color(4, 0.5, 2.2), new Color(0.4, 2.6, 4)].map((c, i) => new InstancedMesh(cap, new MeshBasicMaterial({ color: c, toneMapped: false }), spots.filter((p) => p[3] === i).length));
    const n = [0, 0];
    spots.forEach(([x, y, z, c], i) => {
        e.position.set(x, y, z); e.updateMatrix();
        posts.setMatrixAt(i, e.matrix); caps[c]!.setMatrixAt(n[c]!++, e.matrix);
    });
    g.add(posts, ...caps);
    return g;
}

/** The line the board draws in the snow behind it: a glowing ribbon, cyan, pink in the turbo. */
class Trail {
    readonly mesh: Mesh;
    private pts: { x: number; y: number; z: number; sx: number; sz: number; on: boolean }[] = [];
    private pos: Float32Array; private col: Float32Array;
    constructor(private n = 90) {
        const g = new BufferGeometry();
        this.pos = new Float32Array(n * 2 * 3); this.col = new Float32Array(n * 2 * 3);
        g.setAttribute('position', new BufferAttribute(this.pos, 3));
        g.setAttribute('color', new BufferAttribute(this.col, 3));
        const idx: number[] = [];
        for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        g.setIndex(idx);
        this.mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false }));
        this.mesh.frustumCulled = false;
    }
    push(r: Rider, turbo: boolean) {
        const on = !r.air && !r.grind && r.crashT <= 0 && speedOf(r) > 3;
        const sx = Math.cos(r.yaw) * 0.16, sz = -Math.sin(r.yaw) * 0.16;
        this.pts.unshift({ x: r.x, y: r.y + 0.04, z: r.z, sx, sz, on });
        if (this.pts.length > this.n) this.pts.pop();
        const c = turbo ? [3.2, 0.5, 2.0] : [0.4, 2.0, 3.0];
        for (let i = 0; i < this.n; i++) {
            const p = this.pts[Math.min(i, this.pts.length - 1)]!, f = p.on ? (1 - i / this.n) ** 1.6 : 0;
            for (let j = 0; j < 2; j++) {
                const k = (i * 2 + j) * 3, sg = j ? 1 : -1;
                this.pos[k] = p.x + p.sx * sg; this.pos[k + 1] = p.y; this.pos[k + 2] = p.z + p.sz * sg;
                this.col[k] = c[0]! * f; this.col[k + 1] = c[1]! * f; this.col[k + 2] = c[2]! * f;
            }
        }
        this.mesh.geometry.getAttribute('position').needsUpdate = true;
        this.mesh.geometry.getAttribute('color').needsUpdate = true;
    }
}

/** Streaks of wind past the camera at speed. */
class Streaks {
    readonly lines: LineSegments;
    private base: Float32Array; private pos: Float32Array;
    private mat: LineBasicMaterial;
    constructor(private n = 160) {
        this.base = new Float32Array(n * 3); this.pos = new Float32Array(n * 6);
        for (let i = 0; i < n; i++) {
            const a = rnd(i * 3) * Math.PI * 2, rr = 2.5 + rnd(i * 3 + 1) * 9;
            this.base[i * 3] = Math.cos(a) * rr; this.base[i * 3 + 1] = Math.sin(a) * rr * 0.7 + 1; this.base[i * 3 + 2] = rnd(i * 3 + 2) * 60 - 30;
        }
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(this.pos, 3));
        this.mat = new LineBasicMaterial({ color: new Color(1.4, 1.3, 1.5), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
        this.lines = new LineSegments(g, this.mat);
        this.lines.frustumCulled = false;
    }
    tick(cam: PerspectiveCamera, r: Rider, dt: number, k: number) {
        this.mat.opacity += (k * 0.55 - this.mat.opacity) * (1 - Math.exp(-5 * dt));
        this.lines.visible = this.mat.opacity > 0.02;
        if (!this.lines.visible) return;
        const v = speedOf(r) || 1, ux = r.vx / v, uy = r.vy / v, uz = r.vz / v;
        // a frame round the way one goes: across (ax, az), up, along
        const ax = -uz, az = ux, len = 0.6 + v * 0.06;
        for (let i = 0; i < this.n; i++) {
            let along = this.base[i * 3 + 2]! - (this.t * v) % 60;
            if (along < -30) along += 60;
            const x = cam.position.x + ax * this.base[i * 3]! + ux * along, y = cam.position.y + this.base[i * 3 + 1]! + uy * along, z = cam.position.z + az * this.base[i * 3]! + uz * along;
            const o = i * 6;
            this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
            this.pos[o + 3] = x - ux * len; this.pos[o + 4] = y - uy * len; this.pos[o + 5] = z - uz * len;
        }
        this.t += dt;
        this.lines.geometry.getAttribute('position').needsUpdate = true;
    }
    private t = 0;
}

// ---------- the whole ----------

export class FjallScene {
    readonly renderer: WebGLRenderer;
    readonly scene = new Scene();
    readonly camera = new PerspectiveCamera(64, 1, 0.1, 6000);
    private sun: DirectionalLight;
    private rider: RiderModel;
    private ringMeshes: Mesh[];
    private spray = new Spray();
    private fall = snowfall();
    private camPos = new Vector3();
    private camLook = new Vector3();
    private shake = 0;
    private t = 0;
    private roll = 0;
    private trail = new Trail();
    private streaks = new Streaks();
    /** the glow (bloom); none on a phone */
    private composer: EffectComposer | null = null;
    private bloom: UnrealBloomPass | null = null;

    constructor(canvas: HTMLCanvasElement, gear: Gear, look: RiderLook, light: boolean) {
        this.renderer = new WebGLRenderer({ canvas, antialias: !light, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, light ? 1.25 : 2));
        this.renderer.toneMapping = ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.92;
        this.renderer.outputColorSpace = SRGBColorSpace;
        this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = PCFSoftShadowMap;
        const s = this.scene;
        s.background = HORIZON;
        s.fog = new Fog(HORIZON, 120, 1300);
        s.add(sky());
        // shine on the metal: the sky, baked once
        const pm = new PMREMGenerator(this.renderer), envScene = new Scene(); envScene.add(sky());
        s.environment = pm.fromScene(envScene, 0.02).texture; pm.dispose();
        s.add(new HemisphereLight('#7d6cff', '#ffc9a8', 0.55));
        this.sun = new DirectionalLight('#ffad6b', 3.6);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(light ? 1024 : 2048, light ? 1024 : 2048);
        const sc = this.sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 160;
        this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
        s.add(this.sun, this.sun.target);
        s.add(peaks());
        const snow = snowMaterial();
        for (let s0 = -80; s0 < LENGTH + 150; s0 += 150) s.add(snowPiece(s0, s0 + 150, snow));
        s.add(park(), forest(), flags());
        const r = rings(); this.ringMeshes = r.tori; s.add(r.group);
        s.add(arch(START + 26, 'PARADISFJÄLLET', '#ff3c8a'), arch(FINISH, 'MÅL', '#19c3ff'));
        s.add(neon());
        this.rider = new RiderModel(gear, look);
        s.add(this.rider.root, this.spray.points, this.fall, this.trail.mesh, this.streaks.lines);
        if (!light) {
            const c = new EffectComposer(this.renderer);
            c.addPass(new RenderPass(s, this.camera));
            this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.75, 0.55, 0.82);
            c.addPass(this.bloom);
            c.addPass(new OutputPass());
            this.composer = c;
        }
    }

    /** A new rider (another gear or look); the old one goes. */
    setRider(gear: Gear, look: RiderLook) {
        this.scene.remove(this.rider.root);
        this.rider.root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); });
        this.rider = new RiderModel(gear, look);
        this.scene.add(this.rider.root);
    }

    resize(w: number, h: number) {
        this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
        const pr = this.renderer.getPixelRatio();
        this.composer?.setPixelRatio(pr); this.composer?.setSize(w, h);
    }
    bump(k: number) { this.shake = Math.max(this.shake, k); }

    /** Snaps the camera behind the rider (a start, a restart). */
    snap(r: Rider) {
        const h = r.yaw;
        this.camPos.set(r.x + Math.sin(h) * 7, r.y + 3, r.z + Math.cos(h) * 7);
        this.camLook.set(r.x, r.y + 1.2, r.z);
    }

    /** One frame: the rider, the camera, the rings, the snow; then draws. */
    draw(r: Rider, dt: number, crouch: number, edge: number, boosting: boolean, steer = 0) {
        this.t += dt;
        this.rider.pose(r, crouch, this.t);
        const v = speedOf(r), hv = Math.hypot(r.vx, r.vz);
        // the camera: behind where one goes, a little above, farther and wider with speed
        const head = hv > 1.5 && !r.grind ? Math.atan2(-r.vx, -r.vz) : r.yaw + (r.switch ? Math.PI : 0) + (r.grind && r.gear === 'board' ? -Math.PI / 2 : 0);
        const dist = 5.2 + Math.min(4.5, v * 0.08) + (r.air ? 1.8 : 0), height = 1.9 + (r.air ? 1.3 : 0);
        const want = new Vector3(r.x + Math.sin(head) * dist, r.y + height, r.z + Math.cos(head) * dist);
        const gy = groundAt(want.x, want.z) + 1.2;
        if (want.y < gy) want.y = gy;
        const k = 1 - Math.exp(-(r.crashT > 0 ? 2 : 6) * dt);
        this.camPos.lerp(want, k);
        this.camLook.lerp(new Vector3(r.x, r.y + 1.1, r.z), 1 - Math.exp(-12 * dt));
        this.camera.position.copy(this.camPos);
        if (this.shake > 0) { this.camera.position.x += (Math.random() - 0.5) * this.shake; this.camera.position.y += (Math.random() - 0.5) * this.shake; this.shake = Math.max(0, this.shake - dt * 2.5); }
        // lean into the turns
        this.roll += ((r.air ? 0 : -steer * Math.min(1, v / 25) * 0.09) - this.roll) * (1 - Math.exp(-4 * dt));
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(this.camLook);
        this.camera.rotateZ(this.roll);
        const fov = 60 + Math.min(28, v * 0.42) + (boosting ? 9 : 0) + (r.turbo > 0 ? 5 : 0);
        this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-4 * dt));
        this.camera.updateProjectionMatrix();
        // the sun's shadow follows the rider
        this.sun.position.set(r.x + SUN.x * 60, r.y + SUN.y * 60, r.z + SUN.z * 60);
        this.sun.target.position.set(r.x, r.y, r.z);
        // snow thrown up by the edge, by braking, and a puff on landing
        if (!r.air && !r.grind && r.crashT <= 0 && v > 4) {
            const n = Math.round(edge * 6 + (v > 20 ? 1 : 0));
            if (n > 0) this.spray.emit(r.x, r.y, r.z, -r.vx * 0.15 + Math.cos(r.yaw) * edge * 4, 1.5 + edge * 2, -r.vz * 0.15 - Math.sin(r.yaw) * edge * 4, n, 2.2);
        }
        if (boosting) this.spray.emit(r.x, r.y + 0.6, r.z, -r.vx * 0.3, 0.5, -r.vz * 0.3, 2, 0.6);
        this.spray.tick(dt);
        for (let i = 0; i < this.ringMeshes.length; i++) {
            const m = this.ringMeshes[i]!;
            m.rotation.z = this.t * 1.2 + i;
            const taken = r.rings[i];
            m.scale.setScalar(taken ? Math.max(0.01, m.scale.x - dt * 3) : 1 + Math.sin(this.t * 4 + i) * 0.04);
            m.visible = m.scale.x > 0.02;
        }
        this.fall.position.set(this.camPos.x, this.camPos.y - 10, this.camPos.z);
        const fp = this.fall.geometry.getAttribute('position') as BufferAttribute;
        for (let i = 0; i < fp.count; i++) { let y = fp.getY(i) - dt * 1.2; if (y < -10) y += 40; fp.setY(i, y); }
        fp.needsUpdate = true;
        this.trail.push(r, r.turbo > 0);
        this.streaks.tick(this.camera, r, dt, Math.max(0, Math.min(1, (v - 18) / 25)) + (boosting ? 0.4 : 0));
        if (this.bloom) this.bloom.strength = 0.7 + (r.turbo > 0 ? 0.35 : 0) + (boosting ? 0.15 : 0);
        if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    }
    /** A puff of snow where the rider is (a landing, a fall). */
    puff(r: Rider, k: number) { this.spray.emit(r.x, r.y, r.z, r.vx * 0.2, 2, r.vz * 0.2, Math.round(20 * k), 4); }

    dispose() {
        this.scene.traverse((o) => {
            const m = o as Mesh;
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
            for (const x of mats) { for (const v of Object.values(x)) if (v && typeof v === 'object' && 'isTexture' in v) (v as { dispose(): void }).dispose(); x.dispose(); }
        });
        this.scene.environment?.dispose();
        this.composer?.dispose();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
    }
}
