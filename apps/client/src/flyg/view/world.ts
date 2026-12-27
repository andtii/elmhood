// The kommun on the screen: ground, forest, houses, sky and the last steps, round one camera.
import { DirectionalLight, HemisphereLight, PCFShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { createBuildingMaterial } from '@elmhood/town-kit';
import { Ground } from '../land.ts';
import type { Land } from '../landFile.ts';
import { CAST_FROM, shared, SUN } from './glsl.ts';
import { makeGround } from './ground.ts';
import { hazed } from './hazed.ts';
import { makeHouses } from './houses.ts';
import { makePost } from './post.ts';
import { makeSky } from './sky.ts';
import { makeTrees } from './trees.ts';

export type Grade = 'high' | 'low';
const GRADES = { high: { pic: 2048, aniso: 4, near: 130, stand: 900, samples: 2, bloom: true, houses: 9000, cast: 1024 }, low: { pic: 1024, aniso: 2, near: 70, stand: 420, samples: 2, bloom: true, houses: 5000, cast: 1024 } };

export class World {
    readonly cam = new PerspectiveCamera(62, 1.7, 0.3, 60000); readonly scene = new Scene(); readonly ground: Ground; readonly r: WebGLRenderer; readonly post;
    private net; private trees; private houses; private sky; private mat; private sun; t = 0; readonly ready: Promise<void>;
    gpuMs = 0; private timer: { ext: { TIME_ELAPSED_EXT: number } | null; q: WebGLQuery | null };
    constructor(canvas: HTMLCanvasElement, land: Land, grade: Grade) {
        const s = GRADES[grade]; this.r = new WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); this.r.autoClear = false; this.r.setPixelRatio(1); this.r.info.autoReset = false;
        shared.uStand.value = s.stand; this.ground = new Ground(land); this.net = makeGround(this.ground, s.pic, Math.min(s.aniso, this.r.capabilities.getMaxAnisotropy())); this.trees = makeTrees(this.ground, s.near, s.stand); this.sky = makeSky(); this.post = makePost(s.samples, s.bloom);
        this.mat = hazed(createBuildingMaterial({ skyZenith: '#3f8fc8', skyHorizon: '#e8cdb8' })); this.houses = makeHouses(this.ground, this.mat, s.houses); this.ready = this.houses.done;
        this.r.shadowMap.enabled = true; this.r.shadowMap.type = PCFShadowMap; const sun = this.sun = new DirectionalLight('#ffdcae', 3.4 * Math.PI / 3.2); sun.castShadow = true; sun.shadow.mapSize.set(s.cast, s.cast); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; shared.uCast.value = sun.shadow.matrix; this.casts(0, 0, 0, 16); const sky = new HemisphereLight('#9fd8ff', '#8a7a58', 2.4); this.scene.add(sun, sky, this.net.root, this.trees.root, this.houses.root, this.sky);
        this.timer = { ext: this.r.getContext().getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number } | null, q: null };
    }
    /** Where the shadows are: what stands `half` m or less from (x, y, z) casts one, on itself and on the land far below. */
    casts(x: number, y: number, z: number, half: number) {
        const l = this.sun, c = l.shadow.camera; l.target.position.set(x, y, z); l.position.copy(SUN).multiplyScalar(CAST_FROM).add(l.target.position); l.target.updateMatrixWorld();
        if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = CAST_FROM * 2; c.updateProjectionMatrix(); shared.uCastSize.value.set(half * 2, c.far); }
    }
    resize(w: number, h: number, page: number) { this.r.setSize(w, h, false); this.post.resize(w, h); this.cam.aspect = page; this.cam.updateProjectionMatrix(); }
    get counts() { return { calls: this.r.info.render.calls, triangles: this.r.info.render.triangles, trees: this.trees.count, houseTris: this.houses.tris, painted: this.net.painted }; }
    draw(dt: number) {
        const c = this.cam, gl = this.r.getContext() as WebGL2RenderingContext, T = this.timer; this.t += dt; shared.uTime.value = this.t; shared.tCast.value = this.sun.shadow.map?.depthTexture ?? null; this.r.info.reset(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); shared.uEye.value.copy(c.position);
        if (T.ext && T.q && gl.getQueryParameter(T.q, gl.QUERY_RESULT_AVAILABLE)) { const ms = gl.getQueryParameter(T.q, gl.QUERY_RESULT) / 1e6; this.gpuMs += (ms - this.gpuMs) * (this.gpuMs ? 0.1 : 1); gl.deleteQuery(T.q); T.q = null; }
        const time = T.ext && !T.q; if (time) { T.q = gl.createQuery(); gl.beginQuery(T.ext!.TIME_ELAPSED_EXT, T.q!); }
        c.getWorldDirection(D); const y = c.position.y - this.ground.height(c.position.x, c.position.z), k = Math.min(260, y * 0.8); this.net.follow(this.r, c.position.x + D.x * k, c.position.z + D.z * k);
        this.net.update(c); this.trees.update(c); this.houses.update(c); this.post.draw(this.r, this.scene, c, this.t); if (time) gl.endQuery(T.ext!.TIME_ELAPSED_EXT);
    }
    dispose() { this.net.dispose(); this.trees.dispose(); this.houses.dispose(); this.mat.dispose(); this.sky.geometry.dispose(); this.sky.material.dispose(); this.post.dispose(); this.sun.dispose(); shared.tCast.value = null; this.scene.clear(); this.r.dispose(); this.r.forceContextLoss(); }
}
const D = new Vector3();
