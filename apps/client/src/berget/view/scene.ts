// The mountain on the screen: puts the parts together, follows the rider with the camera, and keeps the
// pictures coming (fewer points when the machine is slow).
import { turn as wrap } from '@elmhood/gamekit';
import { Group, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import type { Baked } from '../bake.ts';
import { makeBeasts, type Beast } from '../beasts.ts';
import { calm, type Fear } from '../danger.ts';
import { ground, makeWorld, type World } from '../features.ts';
import type { Race } from '../race.ts';
import { speedOf, type Event, type Input, type Rider } from '../sim.ts';
import { lead, type Slide } from '../slide.ts';
import { AVALANCHE } from '../tricks.ts';
import { heightAt } from '../terrain.ts';
import type { Models } from '../models.ts';
import { makeBeastView } from './beasts.ts';
import { makeCourse } from './course.ts';
import { makeFireworks, RISE, show } from './fireworks.ts';
import { forget, shared } from './glsl.ts';
import { makeOthers } from './others.ts';
import { place, type Mate } from '../live.ts';
import { makeGround } from './ground.ts';
import { Pace } from '../../portalgame/pace.ts';
import { makePost } from './post.ts';
import { RiderView } from './rider.ts';
import { makeShade } from './shade.ts';
import { makeSky } from './sky.ts';
import { makeSlideView } from './slide.ts';
import { makeSpray } from './spray.ts';
import { makeStands } from './stands.ts';
import { seeThrough } from './things.ts';
import { makeEvening } from './evening.ts';
import { makeTown } from './town.ts';
import { makeTracks } from './tracks.ts';

export type Grade = 'high' | 'low';
// `points`: drawn; `page`: of the picture on the page, which a smaller one is made crisp for (0: the same)
const GRADES = {
    high: { points: 1920 * 1080, page: 0, press: 0, samples: 4, shade: 2048, reach: 46, track: 4096, bloom: true, levels: 8, cell: 0.5, detail: 1, spray: 1500, drift: 900, cloud: 420 },
    low: { points: 1.9e6, page: 2.6e6, press: 3, samples: 0, shade: 1024, reach: 32, track: 2048, bloom: false, levels: 7, cell: 0.75, detail: 0.6, spray: 500, drift: 250, cloud: 170 },
};
// a phone's screen is small: the near trees with every needle, and the middling ones, reach less far
const PHONE_SET = { detail: 0.3 };
export type Shot = 'ride' | 'menu' | 'map' | 'crew';

export class MountainView {
    readonly world: World;
    readonly cam = new PerspectiveCamera(62, 1.7, 0.5, 24000);
    readonly rider: RiderView;
    /** another ride shown beside one's own (skuggning.ts), or null */
    other: { r: Rider; inp: Input } | null = null; private shadeOf: RiderView; private veil = seeThrough(); private drawnOnce = 0;
    shot: Shot = 'menu'; /** the middle of the group's row (shot 'crew') */ row = { x: 0, z: 0, yaw: 0 };
    /** share of the points drawn, 1 in full; it goes down by itself on a slow machine */
    get scale() { return this.size_.scale; }
    private size_ = new Pace();
    private r: WebGLRenderer; private scene = new Scene(); private set;
    /** what the game tells it of the animals and the race (game.ts moves them) */
    beasts: Beast[]; race: Race | null = null; slide: Slide | null = null; lag = 0; fear: Fear = calm();
    /** looking behind one, for as long as one asks to */
    set back(b: boolean) { if (b !== this.back_) { this.back_ = b; this.sortIn = 0; } }
    private back_ = false; private avalanche: ReturnType<typeof makeSlideView> | null = null;
    private town; private course; private herd;
    private ground; private sky; private stands; private shade; private post; private tracks; private spray; private rockets; private lamps; private lit = false;
    /** in the evening: moon, stars and lamps */
    evening = false;
    private w = 1; private h = 1; private t = 0; private at = new Vector3(0, 902, 0); private to = new Vector3(); private way = 0; private shake = 0; private roll = 0; private lead = 0; private dip = 0; private tilt = 0; private fall = 0; private fov = 62; private sortIn = 0; private menuT = 0; private high = 0; private snap = true;
    private mine = { foot: [] as readonly Vector3[], last: [new Vector3(), new Vector3()], pressed: false, /** how wide the swept track is now */ sweep: 0 };
    /** the other riders, in Live (live.ts) */
    mates: Mate[] = []; private others: ReturnType<typeof makeOthers> | null = null; private all = new Group();
    /** the graphics card's time for a picture (ms), where the browser tells it */
    gpuMs = 0; private timer: { ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; q: WebGLQuery | null } = { ext: null, q: null };

    constructor(readonly canvas: HTMLCanvasElement, b: Baked, private models: Models, readonly grade: Grade, phone = false) {
        const s = this.set = phone ? { ...GRADES[grade], ...PHONE_SET } : GRADES[grade];
        this.r = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
        this.r.autoClear = false; this.r.setPixelRatio(1); this.r.info.autoReset = false;
        this.world = makeWorld(b.field);
        this.ground = makeGround(b, s.levels, s.cell, s.track); this.sky = makeSky();
        this.stands = makeStands(this.world, models, s.detail, grade === 'low'); this.rider = new RiderView(models.rider, models.gear, this.world); this.shadeOf = new RiderView(models.rider, models.gear, this.world, { of: this.rider, mat: this.veil }); this.shadeOf.root.traverse((o) => { o.renderOrder = 40; });
        this.shade = makeShade(s.shade, s.reach); this.post = makePost(s.samples, s.bloom, s.press); this.tracks = makeTracks(s.track, 80); this.spray = makeSpray(s.spray, s.drift); this.rockets = makeFireworks(grade === 'high' ? 130 : 80, s.press);
        if (AVALANCHE) this.avalanche = makeSlideView(this.world, s.cloud, grade === 'high' ? 130 : 60); this.beasts = makeBeasts(this.world); this.herd = makeBeastView(this.world, models.beasts, this.beasts, grade === 'low' ? 40 : 0); this.town = makeTown(this.world, models.alp, models.things, models.tower); this.course = makeCourse(this.world, models.things); this.lamps = makeEvening(this.world); this.lamps.set(false, s.press);
        const all = this.all; this.mine.foot = this.rider.foot; all.add(this.herd.root, this.town.root, this.course.root, this.ground.root, this.sky, this.stands.root, this.rider.root, this.shadeOf.root, this.spray.root, this.rockets.root, this.lamps.root); if (this.avalanche) all.add(this.avalanche.root); this.scene.add(all);
        this.timer.ext = this.r.getContext().getExtension('EXT_disjoint_timer_query_webgl2');
    }

    resize(w: number, h: number) {
        this.w = w; this.h = h; const dpr = Math.min(2, window.devicePixelRatio || 1), k = Math.min(dpr, Math.sqrt(this.set.points / Math.max(1, w * h))) * this.scale;
        const pw = Math.max(2, Math.round(w * k)), ph = Math.max(2, Math.round(h * k));
        const full = Math.min(dpr, Math.sqrt(this.set.page / Math.max(1, w * h))), cw = this.set.page ? Math.max(pw, Math.round(w * full)) : pw, ch = this.set.page ? Math.max(ph, Math.round(h * full)) : ph;
        if (this.r.domElement.width !== cw || this.r.domElement.height !== ch) this.r.setSize(cw, ch, false);
        this.drawn = [pw, ph]; this.post.resize(pw, ph); this.cam.aspect = w / h;
    }
    /** the points drawn, across and down */
    get size() { return this.drawn; }
    private drawn: readonly [number, number] = [1, 1];
    get counts() { return { calls: this.r.info.render.calls, triangles: this.r.info.render.triangles, textures: this.r.info.memory.textures, puffs: this.spray.count }; }

    /** Where a point of the mountain is on the page (its own pixels), and whether the snow hides it. */
    onPage(x: number, z: number, up = 0) {
        const h = this.world.field.h, y = heightAt(h, x, z) + up, e = this.cam.position; P.set(x, y, z).project(this.cam);
        let hidden = false; for (let i = 1; i < 60 && !hidden; i++) { const t = i / 60, qx = x + (e.x - x) * t, qz = z + (e.z - z) * t; hidden = Math.abs(qx) < 1250 && qz < 2200 && heightAt(h, qx, qz) > y + 6 + (e.y - y) * t; }
        return { x: (P.x * 0.5 + 0.5) * this.w, y: (0.5 - P.y * 0.5) * this.h, hidden };
    }
    /** Where a rider's name goes on the page; null when they are out of sight, behind one or behind the snow. */
    nameAt(m: Mate) { const r = m.r; P.set(r.x, r.y, r.z).sub(this.cam.position); if (P.dot(this.cam.getWorldDirection(Q)) < 1 || P.length() > 420) return null; const d = P.length(), p = this.onPage(r.x, r.z, 2.25 + Math.max(0, r.y - heightAt(this.world.field.h, r.x, r.z))); return p.hidden ? null : { x: p.x, y: p.y, d }; }
    /** The camera of the map: the whole mountain from over the valley, beside the list (or over it, on a page that is tall). */
    mapCam() {
        const c = this.cam, wide = Math.min(1, Math.max(0, (this.w / this.h - 0.9) / 0.7)), s = -430 * wide;
        c.position.set(s, 1560, 3420); c.up.set(0, 1, 0); this.to.set(s, 300 - 420 * (1 - wide), 1130); c.fov = 43 + 22 * (1 - wide); c.updateProjectionMatrix(); c.lookAt(this.to); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
        this.fov = c.fov; this.roll = 0;
    }

    /** Cut to the rider at once, without the camera flying there. */
    cut() { this.snap = true; this.mine.pressed = false; }
    /** Makes what the others are drawn with, the first time one rides Live. */
    company() { if (this.others) return; this.others = makeOthers(this.models, this.world, this.grade === 'low'); this.all.add(this.others.root); this.drawnOnce = 0; }

    /** Snow and shaking from what just happened. */
    happened(e: Event, r: Rider) {
        if (e.type === 'land') {
            const k = Math.min(1, e.hard / 11); this.shake = Math.max(this.shake, k * 0.4); this.dip = Math.max(this.dip, k * 0.42);
            if (e.hard > 2) this.spray.throw(r.x, r.y + 0.1, r.z, r.vx * 0.45, 1.6 + 2.6 * k, r.vz * 0.45, Math.round(14 + 60 * k), 1.0 + 2.6 * k, 0.16 + 0.12 * k, 0.9 + 0.5 * k, 0.55);
        } else if (e.type === 'crash') { this.shake = 0.9; this.spray.throw(r.x, r.y + 0.3, r.z, r.vx * 0.5, 3, r.vz * 0.5, 90, 3, 0.28, 1.4, 0.6); }
        else if (e.type === 'takeoff' && e.pop > 0) this.spray.throw(r.x, r.y + 0.05, r.z, r.vx * 0.5, 1.2, r.vz * 0.5, 14, 0.8, 0.12, 0.6, 0.4);
    }

    /** `n` rockets over a finish just passed. Gives when each bursts (s from now). */
    fireworks(n: number, q: { x: number; z: number; yaw: number }, v: number): number[] {
        const l = show(n, q, v, 400, (x, z) => heightAt(this.world.field.h, x, z)); this.rockets.launch(this.t, l); return l.map((k) => k.after + RISE);
    }

    private marks(r: Rider, dt: number, w = this.mine, share = 1) {
        const v = speedOf(r), F = w.foot, down = r.down > 0;
        // (a rail scrapes snow and ice off the skis)
        if (r.rail >= 0 && Math.random() < dt * (this.grade === 'high' ? 45 : 16)) { const f = F[Math.random() < 0.5 ? 0 : 1]!; this.spray.throw(f.x, f.y + 0.02, f.z, r.vx * 0.35, 0.9, r.vz * 0.35, 1, 1.1, 0.07, 0.45, 0.6); }
        if (r.air || (v < 0.05 && !down)) { w.pressed = false; return; }
        const soft = 1 - r.firm, e = Math.abs(r.edge), skid = Math.min(1, Math.abs(r.skid) + Math.min(1, r.slip / 6)), ski = r.gear === 'ski', L = w.last;
        // (the track widens into a swept one and back, never at once: a touch on the brake would leave a patch)
        w.sweep += (skid - w.sweep) * (1 - Math.exp(-7 * dt)); const wide = w.sweep;
        if (w.pressed) for (let i = 0; i < 2; i++) {
            const f = F[i]!, l = L[i]!;
            if (f.distanceToSquared(l) > 9) continue;
            // flat, the whole ski leaves a mark; on its edge a fine deep line; thrown across, a wide swept one
            const flat = ski ? 0.062 : 0.13, half = down ? 0.45 : flat * (1 - 0.6 * Math.min(1, e / 0.7)) + soft * 0.03 + wide * (ski ? 0.55 : 0.42);
            this.tracks.mark({ x0: l.x, z0: l.z, x1: f.x, z1: f.z, w: Math.max(0.055, half), deep: (0.42 + 0.35 * e + 0.25 * soft) * (1 - 0.25 * Math.min(1, wide / 0.6)) });
        }
        L[0]!.copy(F[0]!); L[1]!.copy(F[1]!); w.pressed = true;
        // the spray: out from the turn, off the edge that carries
        const work = down ? 1 : Math.min(1, (e * v * v) / (r.gear === 'ski' ? 190 : 170)) * (0.5 + 0.5 * soft) + skid * Math.min(1, v / 9) + soft * Math.min(0.35, v / 70);
        if (work < 0.04 || v < 2) return;
        const n = work * (this.grade === 'high' ? 260 : 80) * dt * share, k = Math.floor(n + Math.random()), out = r.edge > 0 ? 1 : r.edge < 0 ? -1 : 0;
        // (a turn to the right throws snow to the left: +x when looking down the way)
        const ux = Math.cos(r.yaw) * out, uz = -Math.sin(r.yaw) * out, hard = Math.min(1, v / 16);
        for (let i = 0; i < k; i++) { const f = F[Math.random() < 0.65 ? (out > 0 ? 0 : 1) : (out > 0 ? 1 : 0)]!, b = Math.random() * 0.8; this.spray.throw(f.x - Math.sin(r.yaw) * b, f.y + 0.04, f.z - Math.cos(r.yaw) * b, r.vx * 0.42 + ux * (1.2 + 4.2 * hard) * work, 0.7 + 2.6 * hard * work, r.vz * 0.42 + uz * (1.2 + 4.2 * hard) * work, 1, 0.35 + 0.9 * work, 0.055 + 0.13 * work, 0.55 + 0.6 * work, 0.34 + 0.3 * work); }
    }

    private follow(r: Rider, inp: Input, dt: number) {
        const c = this.cam, v = speedOf(r), ease = (s: number) => (this.snap ? 1 : 1 - Math.exp(-s * dt));
        if (this.shot === 'map') { this.mapCam(); this.snap = true; return; }
        if (this.shot === 'crew') {
            // before the row at the start, slowly from side to side; the group's screen is to the left
            this.menuT += dt; const l = this.row, a = l.yaw + 0.3 + Math.sin(this.menuT * 0.13) * 0.16, wide = c.aspect > 1, d = wide ? 10 : 15;
            this.to.set(l.x, heightAt(this.world.field.h, l.x, l.z) + 1.0, l.z); P.set(l.x + Math.sin(a) * d, 0, l.z + Math.cos(a) * d); P.y = Math.max(this.to.y + 0.9, heightAt(this.world.field.h, P.x, P.z) + 1.3); if (!wide) this.to.y -= 3.2; // (over the screen's words, where it is narrow)
            this.at.lerp(P, ease(3)); c.position.copy(this.at); Q.set(Math.cos(a), 0, -Math.sin(a)); this.to.addScaledVector(Q, -3.2 * Math.min(1, Math.max(0, c.aspect - 0.9))); c.up.set(0, 1, 0); c.lookAt(this.to); this.fov += (40 - this.fov) * ease(3); this.roll = 0; this.high = r.y; this.way = r.yaw;
        } else if (this.shot === 'menu') {
            // slowly round the rider, the mountains behind
            this.menuT += dt; const a = r.yaw + 0.55 + Math.sin(this.menuT * 0.16) * 0.5, d = 3.5;
            this.to.set(r.x, r.y + 1.05, r.z);
            P.set(this.to.x + Math.sin(a) * d, r.y + 1.0, this.to.z + Math.cos(a) * d); P.y = Math.max(P.y, heightAt(this.world.field.h, P.x, P.z) + 0.7);
            this.at.lerp(P, ease(3)); c.position.copy(this.at);
            // the rider stands to the right of the menu
            Q.set(Math.cos(a), 0, -Math.sin(a)); this.to.addScaledVector(Q, -0.95 * Math.min(1, Math.max(0, c.aspect - 0.9))); c.up.set(0, 1, 0); c.lookAt(this.to); this.fov += (40 - this.fov) * ease(3); this.roll = 0; this.high = r.y; this.way = r.yaw;
        } else {
            const go = Math.atan2(r.vx, r.vz), want = v > 2 ? go : r.yaw; const d = wrap(want - this.way);
            this.way += d * ease(r.air ? 1.6 : 3.2 + 0.06 * v);
            // it looks into the turn, where one is going, and sinks with the legs when one lands
            this.lead += ((r.air ? 0 : -r.edge * 0.2 * Math.min(1, v / 12)) - this.lead) * ease(4.5); this.dip *= Math.exp(-5.5 * dt);
            // near, low, and lower and further back the faster it goes
            const s = Math.min(1, v / 30), dist = 3.1 + 0.9 * s + (r.air ? 1.0 : 0), up = 1.55 - 0.20 * s + (r.air ? 0.35 : 0);
            this.fall += (r.vy - this.fall) * ease(9); this.high += this.fall * dt; this.high += (r.y - this.high) * ease(r.air ? 9 : 15);
            const g = ground(this.world, r.x, r.z, G3), lie = r.air ? Math.max(-0.75, Math.min(0, r.vy / Math.max(6, Math.hypot(r.vx, r.vz)))) * 0.75 - 0.08 : g[1]! * Math.sin(this.way) + g[2]! * Math.cos(this.way);
            // (eased: off the snow and on it again without a jerk)
            this.tilt += (lie - this.tilt) * ease(r.air ? 3 : 7); const drop = this.tilt;
            P.set(r.x - Math.sin(this.way) * dist, this.high + up - this.dip - drop * dist * 0.72, r.z - Math.cos(this.way) * dist);
            const side = Math.cos(this.way) * -r.edge * 0.55, sidez = Math.sin(this.way) * r.edge * 0.55; P.x -= side; P.z -= sidez;
            // never in the snow
            P.y = Math.max(P.y, heightAt(this.world.field.h, P.x, P.z) + 0.75);
            if (this.snap) this.at.copy(P); else { this.at.x += (P.x - this.at.x) * ease(16); this.at.z += (P.z - this.at.z) * ease(16); this.at.y += (P.y - this.at.y) * ease(13); }
            this.shake = Math.max(0, this.shake - dt * 2.2); const rough = (r.air ? 0 : 0.010 * s * (1.4 - r.firm)) + this.shake * 0.10, tt = this.t * 31;
            c.position.copy(this.at); c.position.y += (Math.sin(tt) + Math.sin(tt * 1.7 + 1)) * rough * 0.6; c.position.x += Math.sin(tt * 1.3 + 2) * rough * 0.5;
            const ahead = 3.5 + 7 * s;
            this.to.set(r.x + Math.sin(this.way + this.lead) * ahead, this.high + 1.15 + drop * ahead * 0.72, r.z + Math.cos(this.way + this.lead) * ahead);
            this.roll += ((r.air ? 0 : r.edge * 0.14 * s) - this.roll) * ease(5); c.up.set(Math.cos(this.way) * -this.roll, 1, Math.sin(this.way) * this.roll).normalize(); c.lookAt(this.to);
            if (this.back_) {
                const a = this.way, d = 5.6; c.position.set(r.x + Math.sin(a) * d, 0, r.z + Math.cos(a) * d); c.position.y = Math.max(r.y - 0.4, heightAt(this.world.field.h, c.position.x, c.position.z) + 1.25);
                this.to.set(r.x, r.y + 2.1, r.z); c.up.set(0, 1, 0); c.lookAt(this.to);
            }
            this.fov += (58 + 15 * s * s + 4 * Math.max(0, inp.lean) * s - 13 * this.fear.k - this.fov) * ease(3); // (hunted one sees less of it)
        }
        c.fov = this.fov * (c.aspect < 1 ? 1.25 : 1); c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.snap = false;
    }

    draw(r: Rider, inp: Input, dt: number) {
        const gl = this.r.getContext() as WebGL2RenderingContext, T = this.timer;
        this.t += dt; shared.uTime.value = this.t; this.r.info.reset();
        this.rider.update(r, inp, dt); this.marks(r, dt);
        // (drawn unseen in the first pictures, or the graphics card would stop to make its program at the first race)
        const o = this.other, first = this.drawnOnce < 3 && ++this.drawnOnce > 0; this.shadeOf.root.visible = !!o || first; if (o) this.shadeOf.update(o.r, o.inp, dt); else if (first) this.shadeOf.update(r, inp, dt); this.veil.uniforms.uHere!.value = o ? 1 : 0;
        // (the map is always seen by day)
        const dark = this.evening && this.shot !== 'map'; if (dark !== this.lit) { this.lit = dark; this.lamps.set(dark, this.set.press); }
        this.follow(r, inp, dt); if (dark) this.lamps.head(this.rider.head, this.shot === 'ride' ? this.way : r.yaw, this.drawn[1]); shared.uEye.value.copy(this.cam.position);
        if (this.others) { const now = performance.now(); for (const m of this.mates) place(m, now, dt); this.others.update(this.mates, r, this.cam, dt, (m, s) => this.marks(m.r, dt, s, 0.5)); if (first) this.others.first(r); }
        this.ground.follow(this.shot === 'map' ? MID : this.cam.position); this.stands.tick(this.t); // (the map's eye is too far off: the net would end short of the top)
        this.herd.update(this.beasts, this.cam, this.t, dt, this.lag); this.course.update(this.t, r.jumps, this.race); this.avalanche?.update(this.t, dt, this.slide);
        if (this.slide) this.shake = Math.max(this.shake, 0.55 * Math.min(1, this.slide.v / 12) * Math.max(0, 1 - Math.abs(lead(this.slide, r.z)) / 55)); // (the ground shakes)
        if ((this.sortIn -= dt) <= 0) { this.sortIn = 0.1; this.stands.sort(this.cam, this.cam.position); }
        this.spray.update(dt, (x, z) => heightAt(this.world.field.h, x, z), this.post ? this.size[1] : 1); this.rockets.update(this.t, this.size[1]); if (first) this.rockets.root.visible = true;
        if (T.ext && T.q && gl.getQueryParameter(T.q, gl.QUERY_RESULT_AVAILABLE)) {
            const ms = gl.getQueryParameter(T.q, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(T.ext.GPU_DISJOINT_EXT)) this.gpuMs += (ms - this.gpuMs) * (this.gpuMs ? 0.1 : 1); gl.deleteQuery(T.q); T.q = null;
        }
        const time = T.ext && !T.q; if (time) { T.q = gl.createQuery(); gl.beginQuery(T.ext!.TIME_ELAPSED_EXT, T.q!); }
        this.tracks.draw(this.r, r.x, r.z);
        // the shade's middle lies a little ahead of the rider
        const k = this.set.reach * 0.45; P.set(r.x + Math.sin(this.way) * k, 0, r.z + Math.cos(this.way) * k); if (this.shot === 'menu' || this.shot === 'crew') P.set(r.x, 0, r.z); P.y = heightAt(this.world.field.h, P.x, P.z);
        this.shade.draw(this.r, this.scene, P, [this.ground.root, this.sky, this.spray.root, this.rockets.root, this.shadeOf.root, this.lamps.root, ...(this.avalanche?.noShade ?? []), ...this.stands.noShade, ...this.course.noShade, ...this.herd.noShade, ...(this.others?.noShade ?? [])]);
        this.post.rush = this.shot === 'ride' && this.grade === 'high' ? Math.max(0, Math.min(1, (speedOf(r) - 17) / 22)) : 0;
        if (this.shot === 'ride') this.post.fear.set(this.fear.k, STILL ? 0 : this.fear.beat); else this.post.fear.set(0, 0);
        this.post.draw(this.r, this.scene, this.cam);
        if (time) gl.endQuery(T.ext!.TIME_ELAPSED_EXT);
    }

    /** Told how long each picture took; draws fewer points when it is too slow for a while. */
    pace(ms: number) { if (this.size_.tell(ms, this.gpuMs)) this.resize(this.w, this.h); }
    dispose() { this.ground.dispose(); this.stands.dispose(); this.town.dispose(); this.course.dispose(); this.herd.dispose(); this.others?.dispose(); this.shade.dispose(); this.post.dispose(); this.tracks.dispose(); this.spray.dispose(); this.avalanche?.dispose(); this.rockets.dispose(); this.lamps.dispose(); this.shadeOf.dispose(); this.rider.dispose(); this.sky.geometry.dispose(); (this.sky.material as { dispose(): void }).dispose(); this.scene.clear(); this.r.dispose(); this.r.forceContextLoss(); forget(); }
}
/** one who asks for less movement gets no throbbing */
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MID = new Vector3(0, 0, 960), P = new Vector3(), Q = new Vector3(), G3 = [0, 0, 0];
