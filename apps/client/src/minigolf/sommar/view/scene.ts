// The summer course on the screen: puts the island together, follows the ball with the camera, and keeps the
// pictures coming (fewer points when the machine is slow).
import { ACESFilmicToneMapping, Color, DirectionalLight, FogExp2, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Quaternion, RingGeometry, Scene, SphereGeometry, Vector3, WebGLRenderer, type Object3D } from 'three';
import { disposeScene } from '../../../world/disposeScene.ts';
import { BALL_R, onLane, pathAt, type Shot, type ShotEvent } from '../../sim.ts';
import { heightOf } from '../floor.ts';
import type { Baked } from '../bake.ts';
import { STORE, VOLCANO } from '../holes.ts';
import { DOOR, fromHole, groundAt, PLACES, smooth } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { makeFalls } from './falls.ts';
import { makeGarden } from './garden.ts';
import { makeGrass, makeGround } from './ground.ts';
import { makeLake } from './lake.ts';
import { makeMill } from './mill.ts';
import { makeForest } from './forest.ts';
import { makeVolcano } from './volcano.ts';
import { makeLane } from './lane.ts';
import { modelMat, noiseMap, shared, SUN } from './mats.ts';
import { makePlants } from './plants.ts';
import { makeStadium } from './stadium.ts';
import { makeStore } from './store.ts';
import { makeTower } from './tower.ts';
import { makeWater } from './water.ts';
import { makeSea } from './sea.ts';
import { makeSky } from './sky.ts';
import { makeTrain } from './train.ts';

export type Grade = 'high' | 'low';
export const GRADES = {
    high: { points: 1920 * 1080, cells: 300, fine: 0.1, grass: 0.85, plants: 1, layers: 5, shade: 2048 },
    low: { points: 1180 * 820, cells: 220, fine: 0.16, grass: 0.35, plants: 0.5, layers: 3, shade: 1024 },
};
const HAZE = new Color(0.44, 0.74, 0.98), THICK = 0.0014, haze = `${HAZE.r}, ${HAZE.g}, ${HAZE.b}`;
/** Where the camera is: over the ball, high up over the hole, or gliding in from the door. */
export type Look = 'ball' | 'survey' | 'door';
export type Frame = { x: number; y: number; z: number; seen: boolean; ready: boolean; aim: number; power: number; shot: Shot | null; elapsed: number; t: number; strokes: number; /** the ball's (a round: whose it is) */ colour?: string };

/** How far up (px) a picture is moved for the ball and the putter to clear the `covered` px at its foot: they are a tenth of its height up, and a little more in a narrow one. */
export const liftOver = (w: number, h: number, covered: number) => Math.max(0, covered + 6 - (w < 0.75 * h ? 0.15 : 0.09) * h);

export class SummerView {
    readonly cam = new PerspectiveCamera(49, 1.7, 0.05, 4000);
    look: Look = 'door';
    private covered = 0;
    private raised = 0;
    /** share of the points drawn, 1 in full; it goes down by itself on a slow machine */
    private wait = 3; private since = 99;
    scale = 1; gpuMs = 0; frameMs = 16;
    readonly gl: WebGLRenderer;
    private scene = new Scene(); private set; private lanes; private at = 0; private warm = false; private side = 0; private train; private tower; private store; private stadium; private garden; private lake; private mill; private forest; private volcano; private clock = 0; private grass; private falls; private sky; private sea;
    private ball; private club = new Group(); private stick; private dots; private ring; private leaf; private sun;
    private M = new Matrix4(); private Q = new Quaternion(); private eye = new Vector3(); private aimAt = new Vector3(); private follow = new Vector3(); private v = new Vector3();
    private pulse = 0; private size = 0; private cut = true; private slow = 0; private quick = 0; private open = 0; private w = 0; private h = 0;
    private timer: { ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; q: WebGLQuery | null };

    constructor(canvas: HTMLCanvasElement, models: Models, land: Baked, readonly grade: Grade) {
        const set = (this.set = GRADES[grade]), gl = (this.gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })), s = this.scene;
        gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.setPixelRatio(1); gl.info.autoReset = false; gl.localClippingEnabled = true;
        this.timer = { ext: gl.getContext().getExtension('EXT_disjoint_timer_query_webgl2'), q: null };
        noiseMap(); s.fog = new FogExp2(HAZE, THICK);
        this.sky = makeSky(gl); s.environment = this.sky.env; s.environmentIntensity = 0.75; s.add(this.sky.mesh);
        const sun = (this.sun = new DirectionalLight('#fff0d2', 4.1)); sun.castShadow = true; sun.shadow.mapSize.setScalar(set.shade); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 2.2;
        Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 60 }); s.add(sun, sun.target);
        this.sea = makeSea(haze, THICK); this.falls = makeFalls(haze, THICK); this.lanes = PLACES.map((_, i) => makeLane(i, models, set.layers)); this.tower = makeTower(1, models); this.store = makeStore(2, models); this.stadium = makeStadium(3, models); this.garden = makeGarden(4, models); this.lake = makeLake(5, models); this.mill = makeMill(6, models); this.forest = makeForest(7, models); this.volcano = makeVolcano(8, models); this.grass = makeGrass(land.grass).map((mesh) => ({ mesh, all: mesh.count })); this.train = makeTrain(models);
        for (let i = 0; i < PLACES.length; i++) { const w = makeWater(i); if (w) s.add(w); }
        s.add(...makeGround(land.sheets), this.tower.root, this.tower.spray, this.store.root, ...this.store.loose, this.stadium.root, ...this.stadium.loose, this.garden.root, ...this.garden.loose, this.lake.root, ...this.lake.loose, this.mill.root, this.mill.spray, this.forest.root, ...this.forest.loose, this.volcano.root, this.volcano.smoke, ...this.grass.map((g) => g.mesh), ...makePlants(models, set.plants), this.sea.mesh, this.falls.root, ...this.lanes.map((l) => l.root), this.train.root, this.train.steam);

        const mat = modelMat(), put = (name: string, x: number, z: number, yaw: number, k = 1, up = 0) => { const m = new Mesh(oneMesh(models.things, name), mat); m.position.set(x, groundAt(x, z) + up, z); m.rotation.y = yaw; m.scale.setScalar(k); m.castShadow = m.receiveShadow = true; s.add(m); return m; };
        // the door home, ajar; and the beach's things
        put('doorFrame_', DOOR.x, DOOR.z, DOOR.yaw + Math.PI); this.leaf = put('doorLeaf_', DOOR.x, DOOR.z, 0); this.leaf.position.add(this.v.set(Math.cos(DOOR.yaw + Math.PI) * -0.55, 0, Math.sin(DOOR.yaw + Math.PI) * 0.55));
        put('hut_', -10.5, -13.5, 1.15); put('surf_', -9.8, -6.4, 1.3); put('surfA', -9.8, -6.4, 1.3); put('surfB', -9.8, -6.4, 1.3); put('surfC', -9.8, -6.4, 1.3); put('shade_', -11.6, -3.4, 1.7); put('shade_', -12.6, -9.2, 1.4); put('canoe_', -13.4, -6.4, 1.2);
        for (const [x, z] of [[-2.5, -2.3], [1.9, -7], [-1.95, -7.2]] as const) put('torch_', x, z, x);

        this.ball = new Mesh(new SphereGeometry(BALL_R, 32, 20), new MeshStandardMaterial({ color: '#ff5aa5', roughness: 0.22 })); this.ball.castShadow = true; s.add(this.ball);
        this.stick = new Mesh(oneMesh(models.things, 'putter_'), mat); this.stick.castShadow = true; this.club.add(this.stick); s.add(this.club);
        this.dots = new InstancedMesh(new SphereGeometry(0.013, 10, 8), new MeshBasicMaterial({ color: '#fffbe0' }), 24); this.dots.frustumCulled = false; s.add(this.dots);
        this.ring = new Mesh(new RingGeometry(0.87, 1, 48), new MeshBasicMaterial({ transparent: true, depthWrite: false })); this.ring.rotation.x = -Math.PI / 2; s.add(this.ring);
    }

    resize(w: number, h: number) { this.w = w; this.h = h; const k = Math.min(devicePixelRatio, Math.sqrt(this.set.points / Math.max(1, w * h))) * this.scale; this.gl.setSize(Math.round(w * k), Math.round(h * k), false); this.cam.aspect = w / Math.max(1, h); this.cam.updateProjectionMatrix(); }
    jump() { this.cut = true; }
    /** The lowest `px` of the page are covered (the meter): the ball is drawn above them. */
    clear(px: number) { this.covered = px; }
    /** Has the card make its programs, many at once and beside the page, before the first picture. */
    async ready() { await this.gl.compileAsync(this.scene, this.cam); }
    /** On to hole i (from 0): the camera glides over there. */
    hole(i: number) { this.at = i; const h = this.lanes[i]!.hole; this.follow.set(h.tee[0], h.tee[1], heightOf(h, ...h.tee)); }
    /** How high the lane is at (x, y) just now: a jetty rocks. */
    private floor(x: number, y: number) { const h = this.lanes[this.at]!.hole; return heightOf(h, x, y) + this.lift(x, y); }
    private lift(x: number, y: number) { return this.lanes[this.at]!.hole.theme === 'lake' ? this.lake.lift(x, y, this.clock) : 0; }
    contact(e: Pick<ShotEvent, 'x' | 'y'> & { k: string }) {
        const h = this.lanes[this.at]!.hole; if (h.theme === 'football' && (e.k === 'ride' || e.k === 'cup')) this.stadium.cheer(); if (h.theme === 'volcano' && e.k === 'ride') this.volcano.erupt(); if (h.theme === 'lake' && e.k === 'splash') this.lake.splash(e.x, e.y); this.pulse = 0.42; this.size = e.k === 'cup' ? 0.6 : e.k === 'lip' ? 0.38 : 0.2;
        this.ring.position.set(...fromHole(this.at, e.x, e.y, heightOf(h, e.x, e.y) + 0.018)); this.ring.material.color.set(e.k === 'lip' ? '#ff6435' : e.k === 'cup' ? '#ffda45' : '#ffffff');
    }

    draw(f: Frame, dt: number) {
        const i = this.at, h = this.lanes[i]!.hole, place = PLACES[i]!, heightOf = (_: unknown, x: number, y: number) => this.floor(x, y); this.clock = f.t; const z = this.floor(f.x, f.y), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        shared.uTime.value = (shared.uTime.value + dt) % 7200;
        this.train.update(f.t, dt); this.falls.update(dt); this.tower.update(dt); this.stadium.update(f.t, dt, f.strokes); this.garden.update(f.t, dt, h.theme === 'garden' && this.look === 'ball' ? f.y : null); this.lake.update(f.t, dt); this.mill.update(f.t, dt); this.forest.update(f.t); this.volcano.update(f.t, dt, h.theme === 'volcano' && f.y > 2.2 && f.y < 6.6);
        const roofed = h.theme === 'store'; this.store.update(f.t, dt, roofed && (this.look === 'survey' || (f.y > STORE.y0 - 0.5 && f.y < STORE.y1 + 2.2))); this.sky.mesh.position.copy(this.cam.position);
        this.open += ((this.look === 'door' ? 1 : 0.28) - this.open) * Math.min(1, dt * 1.5); this.leaf.rotation.y = DOOR.yaw + Math.PI + this.open * 1.7;

        // the ball rolls: turned about the axis across its way
        const [bx, by, bz] = fromHole(this.at, f.x, f.y, f.z + this.lift(f.x, f.y) + BALL_R); this.v.set(bx - this.ball.position.x, 0, bz - this.ball.position.z); const went = this.v.length();
        if (went > 1e-5 && went < 0.5) this.ball.quaternion.premultiply(this.Q.setFromAxisAngle(this.v.set(this.v.z / went, 0, -this.v.x / went), went / BALL_R));
        this.ball.position.set(bx, by, bz); this.ball.visible = f.seen; if (f.colour) this.ball.material.color.set(f.colour);
        this.club.visible = f.ready; this.dots.count = 0;
        if (f.ready) {
            this.club.position.set(bx, by - BALL_R, bz); this.club.rotation.y = place.yaw - f.aim; this.stick.position.set(0, 0.012, 0.075 + f.power * 0.26);
            for (let i = 1; i <= 20; i++) { const u = f.x + Math.sin(f.aim) * i * 0.1, v = f.y + Math.cos(f.aim) * i * 0.1; if (!onLane(h, u, v)) break; const q = 1 - i / 28; this.M.makeScale(q, q, q).setPosition(...fromHole(this.at, u, v, heightOf(h, u, v) + 0.024)); this.dots.setMatrixAt(this.dots.count++, this.M); }
        } else if (f.shot && f.seen && !still) for (let i = 1; i <= 12 && f.elapsed > i * 0.013; i++) { const p = pathAt(f.shot, f.elapsed - i * 0.013), q = (13 - i) / 13; if (p.hidden) break; this.M.makeScale(q, q, q).setPosition(...fromHole(this.at, p.x, p.y, p.z + this.lift(p.x, p.y) + BALL_R)); this.dots.setMatrixAt(this.dots.count++, this.M); }
        this.dots.instanceMatrix.needsUpdate = true;
        this.pulse = Math.max(0, this.pulse - dt); this.ring.visible = this.pulse > 0; this.ring.scale.setScalar(still ? 0.16 : 0.05 + this.size * (1 - this.pulse / 0.42)); this.ring.material.opacity = this.pulse / 0.42;
        // the flag is lifted out of the way of a ball close by
        const off = Math.hypot(f.x - h.cup[0], f.y - h.cup[1]), lift = this.lanes[i]!.flag, base = heightOf(h, ...h.cup); lift.position.y += (base + (off < 0.9 ? 0.55 : 0) - lift.position.y) * Math.min(1, dt * 5);

        const near = 1 - Math.min(1, Math.max(0, (off - 0.3) / 2.2)), wide = Math.max(1, 0.8 / this.cam.aspect);
        if (this.cut) this.follow.set(f.x, f.y, z); else { const k = 1 - Math.exp(-dt * 16); this.follow.lerp(this.v.set(f.x, f.y, z), k); }
        const { x: u, y: v, z: g } = this.follow;
        if (this.look === 'survey') { const e = h.theme === 'football' ? [1.5, -2.0, 7.4] as const : [4.2, -0.6, 6.6] as const; /* in between the stands */ this.eye.set(...fromHole(this.at, e[0] * wide, e[1], e[2] * wide)); this.aimAt.set(...fromHole(this.at, 0, h.theme === 'football' ? 4.5 : 5.6, 0)); }
        else if (this.look === 'door') { this.eye.set(DOOR.x + 0.5, PLACES[0]!.y + 1.62, DOOR.z + 1.5); this.aimAt.set(-2.4, PLACES[0]!.y + 1.2, -10); }
        else { const past = h.theme === 'mill' ? smooth(3.8, 4.4, v) : 0, behind = v - (2.55 - 1.15 * near) * wide, back = Math.max(behind, behind + (Math.min(v - 0.3, 4.4) - behind) * past), by = h.theme === 'tower' && f.shot ? Math.max(0, 1 - Math.abs(back - 4.2) / 1.9) : 0, wheel = h.theme === 'mill' ? smooth(0.6, 1.5, back) * (1 - past) + 0.8 * (back - behind) : 0;   // round the tower, not through it; up beside the wheel, then over it to its far side
            this.side += ((by > 0 ? 1.5 * Math.sqrt(by) : h.theme === 'mill' ? -1.3 * smooth(0.6, 1.5, back) * (1 - past) : 0) - this.side) * Math.min(1, dt * 9); // into the store: from high up, over its cut walls
            const close = Math.min(1, (back - behind) / 1.6) * (1 - near), k = roofed ? smooth(STORE.y0 - 0.6, STORE.y0 + 0.4, v) * (1 - smooth(STORE.y1 + 1.2, STORE.y1 + 2.2, v)) : 0, to = (a: number, b: number) => a + (b - a) * k;
            this.eye.set(...fromHole(this.at, to(u + this.side, u * 0.6), to(back, v - 1.75 * wide), g + to((1.28 - 0.18 * near) * wide, 2.75 * wide) + 0.75 * wheel)); this.aimAt.set(...fromHole(this.at, to(u, u * 0.75), v + to(3.4 - 2.8 * near - 2.5 * close, 0.62), g + to((0.42 - 0.4 * near) * (1 - close), 0)));
            // the volcano from high up: its lane leads back towards oneself
            const over = h.theme === 'volcano' ? smooth(2.0, 3.2, v) * (1 - smooth(6.3, 6.9, v)) : 0; if (over) { this.eye.lerp(this.v.set(...fromHole(this.at, VOLCANO.x + 0.1, VOLCANO.y - 2.3 * wide, 4.1 * wide)), over); this.aimAt.lerp(this.v.set(...fromHole(this.at, VOLCANO.x + 0.1, VOLCANO.y - 0.1, 0.2)), over); } }
        const k = this.cut || still ? 1 : 1 - Math.exp(-dt * (f.shot ? 9 : 2.6)); this.cam.position.lerp(this.eye, k); this.cam.quaternion.slerp(this.Q.setFromRotationMatrix(this.M.lookAt(this.eye, this.aimAt, this.cam.up)), k);
        const want = this.look === 'ball' ? liftOver(this.w, this.h, this.covered) : 0; this.raised += (want - this.raised) * k; this.cam.setViewOffset(this.w, this.h, 0, this.raised, this.w, this.h); this.cut = false;

        // the shadows' square keeps in steps of its own points, or they would crawl
        const q = 22 / this.set.shade * 8, mid = this.sun.target.position.set(Math.round((place.x + (this.cam.position.x - place.x) * 0.4) / q) * q, 3, Math.round((Math.max(place.z - 7, this.cam.position.z - 4.5)) / q) * q); this.sun.position.set(mid.x + SUN[0] * 30, mid.y + SUN[1] * 30, mid.z + SUN[2] * 30);

        const c = this.gl.getContext() as WebGL2RenderingContext, T = this.timer; this.gl.info.reset();
        if (T.q && c.getQueryParameter(T.q, c.QUERY_RESULT_AVAILABLE)) { if (!c.getParameter(T.ext!.GPU_DISJOINT_EXT)) this.gpuMs += (c.getQueryParameter(T.q, c.QUERY_RESULT) / 1e6 - this.gpuMs) * 0.15; c.deleteQuery(T.q); T.q = null; }
        const time = T.ext && !T.q; if (time) { T.q = c.createQuery(); c.beginQuery(T.ext!.TIME_ELAPSED_EXT, T.q!); }
        // further off the grass stands thinner
        for (const { mesh, all } of this.grass) { const s = mesh.boundingSphere!, d = Math.max(0, this.cam.position.distanceTo(s.center) - s.radius); mesh.count = this.warm ? Math.round(all * (0.22 + 0.78 / (1 + (d / 5) ** 2))) : all; }
        // the first frame draws everything there is, so nothing has to be sent to the card in the middle of a round
        const all: Object3D[] = []; if (!this.warm) { this.warm = true; this.scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; all.push(o); } }); }
        this.gl.render(this.scene, this.cam); for (const o of all) o.frustumCulled = true;
        if (time) c.endQuery(T.ext!.TIME_ELAPSED_EXT);
        this.pace(dt);
    }
    /** A card with time to spare is never the reason that pictures come late (a tired battery holds every page at 30 a second): then the
     *  points stay. Else: fewer points when pictures come late for a second and a half (now and then one, or all a little: under some 57 a second); more again when the card has time to spare (or, where it won't say, after long in good time); each time that proves too much the next try waits twice as long. */
    private pace(dt: number) {
        if (dt > 0.2 || dt <= 0) return; this.frameMs += (dt * 1000 - this.frameMs) * 0.05;
        const spare = this.gpuMs > 0 && this.gpuMs < 14; this.slow = !spare && (dt > 0.0205 || this.frameMs > 17.5) ? this.slow + dt : Math.max(Math.min(0, this.slow + dt), this.slow - dt * 2); this.quick = spare || dt < 0.0175 ? this.quick + dt : Math.max(0, this.quick - 0.5); this.since += dt;
        if (this.slow > 1.5 && this.scale > 0.55) { this.scale *= this.frameMs > 21 ? 0.88 : 0.94; this.slow = -0.6; this.quick = 0; this.frameMs = 16.7; if (this.since < 8) this.wait = Math.min(48, this.wait * 2); this.resize(this.w, this.h); } else if (this.quick > (spare ? this.wait : 40) && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.08); this.quick = this.since = 0; this.resize(this.w, this.h); }
    }
    dispose() { disposeScene(this.scene); this.sky.dispose(); this.sea.dispose(); shared.uNoise.value?.dispose(); this.gl.dispose(); this.gl.forceContextLoss(); }
}
