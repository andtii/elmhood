// The kommun on the screen: ground, forest, houses, sky and the last steps, round one camera.
import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Material } from 'three';
import { createBuildingMaterial } from '@elmhood/town-kit';
import { Ground } from '../land.ts';
import type { Land } from '../landFile.ts';
import { LIGHT, shared, SUN } from './glsl.ts';
import { makeGround } from './ground.ts';
import { makeHouses } from './houses.ts';
import { makePost } from './post.ts';
import { makeSky } from './sky.ts';
import { makeTrees } from './trees.ts';

export type Grade = 'high' | 'low';
const GRADES = { high: { pic: 2048, aniso: 8, near: 130, stand: 900, samples: 4, bloom: true, houses: 9000 }, low: { pic: 1024, aniso: 4, near: 70, stand: 420, samples: 2, bloom: true, houses: 5000 } };

/** A material of three's own (the houses', the models') seen through the same haze as the land. */
export function hazed<T extends Material>(m: T): T {
    const was = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (s, r) => {
        was.call(m, s, r); Object.assign(s.uniforms, { uSun: shared.uSun, uEye: shared.uEye, uTime: shared.uTime });
        s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vHaze;\nvoid main() {').replace(/}\s*$/, '#ifdef USE_INSTANCING\nvHaze = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvHaze = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif\n}');
        const names = LIGHT.replace('uniform float uTime;', s.fragmentShader.includes('uniform float uTime;') ? '' : 'uniform float uTime;');
        s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vHaze;\n${names}\nvoid main() {`).replace('#include <fog_fragment>', 'gl_FragColor.rgb = haze(gl_FragColor.rgb, vHaze);');
    };
    m.customProgramCacheKey = () => `${key()}|flyg`; return m;
}

export class World {
    readonly cam = new PerspectiveCamera(62, 1.7, 0.3, 60000); readonly scene = new Scene(); readonly ground: Ground; readonly r: WebGLRenderer; readonly post;
    private net; private trees; private houses; private sky; private mat; t = 0; readonly ready: Promise<void>;
    gpuMs = 0; private timer: { ext: { TIME_ELAPSED_EXT: number } | null; q: WebGLQuery | null };
    constructor(canvas: HTMLCanvasElement, land: Land, grade: Grade) {
        const s = GRADES[grade]; this.r = new WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); this.r.autoClear = false; this.r.setPixelRatio(1); this.r.info.autoReset = false;
        shared.uStand.value = s.stand; this.ground = new Ground(land); this.net = makeGround(this.ground, s.pic, Math.min(s.aniso, this.r.capabilities.getMaxAnisotropy())); this.trees = makeTrees(this.ground, s.near, s.stand); this.sky = makeSky(); this.post = makePost(s.samples, s.bloom);
        this.mat = hazed(createBuildingMaterial({ skyZenith: '#3f8fc8', skyHorizon: '#e8cdb8' })); this.houses = makeHouses(this.ground, this.mat, s.houses); this.ready = this.houses.done;
        const sun = new DirectionalLight('#ffdcae', 3.4 * Math.PI / 3.2); sun.position.copy(SUN).multiplyScalar(100); const sky = new HemisphereLight('#9fd8ff', '#8a7a58', 2.4); this.scene.add(sun, sky, this.net.root, this.trees.root, this.houses.root, this.sky);
        this.timer = { ext: this.r.getContext().getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number } | null, q: null };
    }
    resize(w: number, h: number, page: number) { this.r.setSize(w, h, false); this.post.resize(w, h); this.cam.aspect = page; this.cam.updateProjectionMatrix(); }
    get counts() { return { calls: this.r.info.render.calls, triangles: this.r.info.render.triangles, trees: this.trees.count, houseTris: this.houses.tris, painted: this.net.painted }; }
    draw(dt: number) {
        const c = this.cam, gl = this.r.getContext() as WebGL2RenderingContext, T = this.timer; this.t += dt; shared.uTime.value = this.t; this.r.info.reset(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); shared.uEye.value.copy(c.position);
        if (T.ext && T.q && gl.getQueryParameter(T.q, gl.QUERY_RESULT_AVAILABLE)) { const ms = gl.getQueryParameter(T.q, gl.QUERY_RESULT) / 1e6; this.gpuMs += (ms - this.gpuMs) * (this.gpuMs ? 0.1 : 1); gl.deleteQuery(T.q); T.q = null; }
        const time = T.ext && !T.q; if (time) { T.q = gl.createQuery(); gl.beginQuery(T.ext!.TIME_ELAPSED_EXT, T.q!); }
        c.getWorldDirection(D); const y = c.position.y - this.ground.height(c.position.x, c.position.z), k = Math.min(260, y * 0.8); this.net.follow(this.r, c.position.x + D.x * k, c.position.z + D.z * k);
        this.net.update(c); this.trees.update(c); this.houses.update(c); this.post.draw(this.r, this.scene, c, this.t); if (time) gl.endQuery(T.ext!.TIME_ELAPSED_EXT);
    }
    dispose() { this.net.dispose(); this.trees.dispose(); this.houses.dispose(); this.mat.dispose(); this.sky.geometry.dispose(); this.sky.material.dispose(); this.post.dispose(); this.scene.clear(); this.r.dispose(); this.r.forceContextLoss(); }
}
const D = new Vector3();
