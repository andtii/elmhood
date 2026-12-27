// The flying game: out of the portal onto a pad high over Älmhult, up the ramp of the ship Kantarellen when it has
// come in, round the kommun after its lost star spores, through rings of light, with a small task each time, out through the back with jets at the legs, down by parachute,
// and back into the town at the place one landed. The rules are flight.ts, spores.ts and goals.ts, the picture view/.
import './flyg.css';
import landUrl from 'virtual:flygland';
import { Mesh, PlaneGeometry, PMREMGenerator, RingGeometry, Scene, ShaderMaterial, AdditiveBlending, Vector3, type Object3D } from 'three';
import { signal } from 'sigx';
import { LITE, TOUCH } from '../device.ts';
import { gameScreen } from '../games/gameScreen.ts';
import { FLYG, named, type Does } from '../input/games.ts';
import { hands } from '../input/playing.ts';
import { loadJson, save } from '../storage.ts';
import { DT, jump, JET_TIME, KIND, newFlyer, Obstacles, openChute, push as thrust, SHIP_TIME, STILL, step, type Flyer } from './flight.ts';
import { LOW, makeHoops, makeTargets, nothing, PASS, points, ROLL_GIFT, TASK_GIFT, taskOf, through, type Task } from './goals.ts';
import { Pace } from '../portalgame/pace.ts';
import { makeControls, type Press } from './input.ts';
import { ashore, LAND } from './land.ts';
import { readLand } from './landFile.ts';
import { SITE } from './site.ts';
import { Sound } from './sound.ts';
import { caught, CATCH, makeSpores, MOST_EXTRA, PER_SECOND, type Spore } from './spores.ts';
import { flygProbe } from './state.ts';
import { makeClouds, makeSporeView, portalSkin } from './view/air.ts';
import { shared } from './view/glsl.ts';
import { makeHoopView, makeTargetView } from './view/goals.ts';
import { dress, dropModels, loadModels, makePerson, makeShip, partsOf } from './view/models.ts';
import { makeSkins } from './view/skin.ts';
import { makeSky } from './view/sky.ts';
import { makeSpecks, makeTrails } from './view/trails.ts';
import { World, type Grade } from './view/world.ts';

export type Place = { x: number; z: number; yaw: number };
type Phase = 'pad' | 'board' | 'lift' | 'fly' | 'landed' | 'done';
type Kept = { best: number; places: string[]; /** flights begun, tasks done, the best landing */ flights: number; tasks: number; aim: number };
/** A roll takes so many seconds. */
const ROLL = 0.85;
const KEY = 'elmhood:flyg', PAD_UP = 240, /** seconds from the start until the ship begins to come in, and until it stands */ COMES = 2, STANDS = 13;
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); }, to = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt)), turn = (a: number, b: number) => { const d = b - a; return d - Math.round(d / (Math.PI * 2)) * Math.PI * 2; };
const km = (m: number) => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

/** The game on the page now: the bar over it has the way back to town and the sound (games/GameBar.tsx). */
const here = signal({ on: false });
let out = () => {};
gameScreen({ on: () => here.on, full: true, ownStart: true, leave: () => out() });

/** Opens the game over the page. `sound` was started in the press that opened it; `leave` is told where one landed. */
export function openFlyg(leave: (at?: Place) => void, sound: Sound, grade: Grade = LITE ? 'low' : 'high') {
    const el = document.createElement('div'); el.className = TOUCH ? 'fk fk-t' : 'fk'; el.tabIndex = -1;
    el.innerHTML = `<canvas></canvas><div class="fk-hud off"><div class="fk-nums"><div><b data-v="kmh">0</b><small>km/h</small></div><div><b data-v="up">0</b><small>m över marken</small></div><p class="fk-task" hidden></p></div><div class="fk-clock"><svg viewBox="0 0 104 104"><circle cx="52" cy="52" r="47"/><circle cx="52" cy="52" r="47" pathLength="100" stroke-dasharray="100 100"/></svg><b data-v="left"></b><span data-v="what"></span></div><div class="fk-spores"><b data-v="spores">0</b><small>stjärnsporer</small></div><div class="fk-labels"></div></div>
        <div class="fk-say" aria-live="polite"></div><div class="fk-keys"></div><button class="fk-pausebtn" aria-label="Paus">❚❚</button><div class="fk-card fk-pause" hidden></div><div class="fk-card fk-done" hidden></div><div class="fk-card fk-load"><h1>Kantarellen</h1><p>En främmande planet har dykt upp över Älmhult. Skeppet Kantarellen har tappat sina stjärnsporer över hela kommunen.</p><div class="fk-bar"><i></i></div></div>`;
    document.body.append(el); el.focus();
    const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!, v = Object.fromEntries([...el.querySelectorAll<HTMLElement>('[data-v]')].map((e) => [e.dataset.v!, e])) as Record<'kmh' | 'up' | 'left' | 'what' | 'spores', HTMLElement>, set = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
    const canvas = $<HTMLCanvasElement>('canvas'), hud = $('.fk-hud'), sayEl = $('.fk-say'), keysEl = $('.fk-keys'), pauseEl = $('.fk-pause'), doneEl = $('.fk-done'), bar = $('.fk-bar i'), ring = el.querySelectorAll('circle')[1]!, clock = $('.fk-clock');
    let closed = false, paused = false, raf = 0, stop = () => {}; const kept: Kept = { best: 0, places: [], flights: 0, tasks: 0, aim: 0, ...(loadJson(KEY) as Partial<Kept> | null) }; if (!Array.isArray(kept.places)) kept.places = [];
    let onPress: (p: Press) => void = () => {}; const ctl = makeControls(canvas, (p) => onPress(p)); if (TOUCH) ctl.touchPad(el); ctl.name('');
    const close = (at?: Place) => { if (closed) return; closed = true; here.on = false; cancelAnimationFrame(raf); ctl.close(); sound.close(); stop(); el.remove(); flygProbe.state = () => null; leave(at); }; out = close; here.on = true;
    const card = (e: HTMLElement, html: string, acts: [string, () => void][]) => { e.innerHTML = html + '<div class="fk-row"></div>'; for (const [t, f] of acts) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { sound.click(); f(); }; e.querySelector('.fk-row')!.append(b); } e.hidden = false; ctl.free(); e.querySelector('button')?.focus(); };
    let again = () => {};
    const pause = (on: boolean) => { if (paused === on || !doneEl.hidden) return; paused = on; sound.muffle(on); ctl.clear(); if (on) card(pauseEl, '<h1>Paus</h1>', [['Fortsätt', () => pause(false)], ['Börja om', () => { pause(false); again(); }], ...(hands() === 'pad' ? [['Till stan', () => close()] as [string, () => void]] : [])]); else { pauseEl.hidden = true; el.focus(); } };
    $('.fk-pausebtn').onclick = () => pause(!paused); const hidden = () => { if (document.hidden) pause(true); }; document.addEventListener('visibilitychange', hidden);
    onPress = (p) => { if (p === 'pause') pause(!paused); }; stop = () => document.removeEventListener('visibilitychange', hidden);

    void (async () => {
        const part = (k: number) => { bar.style.width = `${Math.round(k * 100)}%`; }, models = loadModels(); part(0.08);
        const buf = await new Response((await fetch(landUrl)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); part(0.45); if (closed) return;
        const land = readLand(buf), w = new World(canvas, land, grade); const M = await models; if (closed) { w.dispose(); dropModels(M); return; } part(0.7);
        const G = w.ground, O = new Obstacles(G), spores = makeSpores(O, SITE), gone = new Set<number>(), deck = G.height(SITE.x, SITE.z) + PAD_UP;
        const skyScene = new Scene(), sky2 = makeSky(); skyScene.add(sky2); const pm = new PMREMGenerator(w.r), env = pm.fromScene(skyScene, 0, 0.1, 1000); sky2.geometry.dispose(); sky2.material.dispose(); pm.dispose(); w.r.autoClear = false; const skins = makeSkins(grade === 'high'); dress(M, env.texture, skins);
        const hoops = makeHoops(O, SITE), targets = makeTargets(O), hoopView = makeHoopView(hoops), targetView = makeTargetView(targets, (x, z) => G.height(x, z)), trails = makeTrails(2), specks = makeSpecks(grade === 'high' ? 260 : 150), task$ = $('.fk-task');
        const ship = makeShip(M, skins), who = makePerson(M), pad = partsOf(M, 'pad'), portal = partsOf(M, 'portal'), chute = partsOf(M, 'chute'), clouds = makeClouds(grade === 'high' ? 5 : 3, grade === 'high' ? 9 : 6), lights = makeSporeView(spores), skin = portalSkin(shared.uEye), skinG = new PlaneGeometry(3, 4.6), pane = new Mesh(skinG, skin);
        pane.position.y = 2.6; pane.renderOrder = 35; portal.add(pane); pad.add(portal); portal.position.set(0, 0, 14.6); pad.position.set(SITE.x, deck, SITE.z);
        const aimM = new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, uniforms: { t: shared.uTime }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t; void main() { gl_FragColor = vec4(vec3(0.75, 0.45, 1.0) * (1.6 + 0.6 * sin(t * 4.0)), 1.0); }' }), aimG = new RingGeometry(0.82, 1, 48), aim = new Mesh(aimG, aimM); aim.rotation.x = -Math.PI / 2; aim.renderOrder = 50; aim.visible = false;
        w.scene.add(pad, ship.root, who.root, chute, clouds.root, lights.root, hoopView.root, targetView.root, trails.root, specks.root, aim); ship.root.rotation.order = who.root.rotation.order = 'YXZ'; w.cam.rotation.order = 'YXZ';

        // how many pixels: Full HD's worth at the most (three quarters of it on a tablet), fewer while the machine can't keep up
        const size = new Pace(), sizes = () => { const k = Math.min(1, Math.sqrt((LITE ? 1.5e6 : 1920 * 1080) / (innerWidth * innerHeight * devicePixelRatio ** 2))) * devicePixelRatio * size.scale; w.resize(Math.round(innerWidth * k), Math.round(innerHeight * k), innerWidth / innerHeight); }; sizes(); addEventListener('resize', sizes);
        const pace = (ms: number) => { if (size.tell(ms, 0)) sizes(); };

        // --- what goes on
        let phase: Phase = 'pad', t = 0, f: Flyer = newFlyer(SITE.x, deck, SITE.z, 0), was: Flyer = { ...f }, acc = 0, got = 0, extra = 0, given = 0, sayTill = 0, stride = 0, push = 0, jetPush = 0, cy = 0, cp = 0, dist = 5, up = 2, fov = 62, tilt = 0, landedAt: Place | null = null, away: { x: number; y: number; z: number; yaw: number; v: number; t: number } | null = null, fall = 0, near = '', did = nothing(), task: Task = taskOf(kept.flights, O, SITE), won = false, spin = 0, spun = 1; const flown = new Set<number>(), ends = [new Vector3(), new Vector3()], mouth = new Vector3();
        let steer = STILL; const p = { x: 0, y: 0, z: 13.4, yaw: 0, v: 0 }, S = { x: 0, y: 3.75, z: -3, yaw: 0 };
        const say = (text: string, s = 4.5) => { sayEl.textContent = text; sayEl.classList.add('on'); sayTill = w.t + s; };
        // written anew when a controller is taken up or put down on the way
        let told: [string, string, (Does | string)?][] = [], as = hands();
        const keys = (...k: typeof told) => { told = k; as = hands(); const pad = as === 'pad'; keysEl.innerHTML = TOUCH && !pad ? '' : k.map(([a, b, d]): [string, string] => [!pad || !d ? a : typeof d === 'string' ? d : named(d), b]).map(([a, b]) => `<span><kbd>${a}</kbd>${b}</span>`).join(''); };
        const go = (to: Phase) => { phase = to; t = 0; };
        const begin = () => {
            go('pad'); Object.assign(p, { x: 0, y: 0, z: 13.4, yaw: 0, v: 0 }); gone.clear(); lights.again(); flown.clear(); hoopView.again(); trails.cut(); did = nothing(); won = false; spin = 0; task = taskOf(kept.flights++, O, SITE); save(KEY, JSON.stringify(kept)); w.post.hot = 0; specks.root.visible = false; task$.hidden = true; got = extra = given = 0; near = ''; away = null; landedAt = null; doneEl.hidden = true; hud.classList.add('off'); aim.visible = chute.visible = false; chute.scale.setScalar(1); chute.rotation.set(0, 0, 0); pad.visible = portal.visible = true; portal.scale.setScalar(1); ship.root.visible = true; w.scene.add(who.root); who.root.visible = true; who.pose = 'stand'; who.casts(true); who.push = 0; who.cut(); cy = Math.PI; cp = -0.1; dist = 4.6; up = 1.5; fov = 58; sound.level = 0; sound.portal(); set(v.spores, '0'); ctl.clear(); ctl.name('');
            keys(['W A S D', 'gå', FLYG.steer], ['Esc', 'paus', FLYG.pause]); say('Portalen har gjort dig till flygare. Kantarellen är på väg in för att hämta dig.', 7);
        }; again = begin;
        const start = () => { const y = deck + S.y + 26; f = newFlyer(SITE.x, y, SITE.z + S.z - 90, 0); f.v = 60; f.pitch = 0.1; was = { ...f }; acc = 0; go('fly'); hud.classList.remove('off'); keys(['W A S D', 'styr', FLYG.steer], ['Shift', 'fart', FLYG.fast], ['Q', 'sakta', FLYG.slow], ['R', 'rulle', FLYG.roll], ['Mellanslag', 'hoppa', FLYG.act]); ctl.name('Hoppa'); telling(); task$.hidden = false; say(`Ditt uppdrag: ${task.text}. Ringarna ger extra fart.`, 6); };
        const telling = () => { const n = Math.min(task.most, Math.floor(task.now(did))), t = won ? `✓ ${task.text}` : task.most > 1 ? `${task.text} ${n}/${task.most}` : task.text; set(task$, t); task$.classList.toggle('won', won); };
        /** Spores given at once. */
        const gift = (n: number) => { got += n; set(v.spores, String(got)); extra = Math.min(MOST_EXTRA, Math.floor(got / PER_SECOND)); if (f.mode === 'jet' && extra > given) { f.left += extra - given; given = extra; } };
        const check = () => { if (!won && task.now(did) >= task.most) { won = true; kept.tasks++; gift(TASK_GIFT); sound.fanfare(); say(`Uppdraget är klart! ${TASK_GIFT} extra stjärnsporer.`, 4); } telling(); };
        const roll = () => { if (spin > 0 || f.mode !== 'ship' && f.mode !== 'jet') return; spin = 1e-6; spun = steer.x < -0.05 ? -1 : 1; sound.roll(); did.rolls++; check(); };
        const leap = (self: boolean) => { if (!self) jump(f); f.left = JET_TIME + extra; given = extra; was = { ...f }; away = { x: f.x, y: f.y + 6, z: f.z, yaw: f.yaw, v: f.v, t: 0 }; w.scene.add(who.root); who.pose = 'jet'; who.casts(true); trails.cut(); spin = 0; dist = 9; sound.level = 2; sound.jump(); ctl.shake(0.8); keys(['W A S D', 'styr', FLYG.steer], ['Shift', 'fart', FLYG.fast], ['Q', 'sakta', FLYG.slow], ['R', 'rulle', FLYG.roll], ['Mellanslag', 'fallskärm', FLYG.act]); ctl.name('Fallskärm'); say(self ? 'Skeppet måste hem och ladda. Jetmotorerna tar dig vidare.' : 'Jetmotorerna är igång. Flyg dit du vill landa.', 4); };
        const canopy = (self: boolean) => { if (!self) openChute(f); was = { ...f }; who.pose = 'hang'; chute.visible = true; fall = 0; sound.level = 3; sound.chute(); ctl.shake(0.6); keys(['A D', 'sväng', FLYG.steer], ['W', 'bromsa', `${named(FLYG.steer)} ↑`], ['S', 'dyk', `${named(FLYG.steer)} ↓`]); ctl.name(''); say('Ringen visar var du landar. Sikta mitt i målringen vid orten.', 5); trails.cut(); spin = 0; w.post.hot = 0; };
        const landed = () => {
            go('landed'); landedAt = { x: f.x, z: f.z, yaw: f.yaw }; who.pose = 'land'; aim.visible = false; hud.classList.add('off'); keys(); ctl.name(''); sound.land(f.wet); ctl.shake(1); fall = 0;
            let d = Infinity; for (const q of land.things.places) { const l = Math.hypot(q.x - f.x, q.z - f.z); if (l < d) { d = l; near = q.name; } } const at = d < Math.max(900, (land.things.places.find((q) => q.name === near)?.r ?? 0) * 1.2); if (!at) near = `${km(d)} från ${near}`; else if (!kept.places.includes(near)) kept.places.push(near); did.points = f.wet ? 0 : points(targets, f.x, f.z); kept.aim = Math.max(kept.aim, did.points); check(); kept.best = Math.max(kept.best, got); save(KEY, JSON.stringify(kept)); if (did.points) sound.fanfare(); say(did.points === 100 ? `Mitt i prick! 100 poäng, ${near}.` : did.points ? `I målringen! ${did.points} poäng, ${near}.` : f.wet ? `Plask! Du landade i vattnet, ${near}.` : `Du landade: ${near}.`, 3.2);
        };
        const finish = () => { go('done'); sound.fanfare(); const all = land.things.places.length; card(doneEl, `<h1></h1><p>${f.wet ? 'En blöt landning, men sporerna är i säkerhet.' : 'Kantarellen tackar för hjälpen.'}</p><dl><div><dt>stjärnsporer</dt><dd>${got}</dd></div><div><dt>ditt rekord</dt><dd>${kept.best}</dd></div><div><dt>landning</dt><dd>${did.points} p</dd></div><div><dt>uppdrag klara</dt><dd>${kept.tasks}</dd></div><div><dt>besökta orter</dt><dd>${kept.places.length} av ${all}</dd></div></dl>`, [['Gå ut i stan här', () => { const to = landedAt && ashore(w.ground, landedAt.x, landedAt.z); close(to ? { ...landedAt!, ...to } : undefined); }], ['Flyg igen', () => { el.focus(); begin(); }]]); doneEl.querySelector('h1')!.textContent = near; };
        const ramp = () => p.z - S.z, atRamp = () => phase === 'pad' && t > STANDS + 1.2 && Math.abs(p.x) < 1.9 && ramp() < 11.4 && ramp() > 5;
        onPress = (k) => { if (k === 'pause') { pause(!paused); return; } if (paused) return; if (k === 'roll') { if (phase === 'fly') roll(); return; } if (phase === 'pad' && t > STANDS + 1.2) { go('board'); sound.click(); } else if (phase === 'fly' && f.mode === 'ship' && f.age > 0.6) leap(false); else if (phase === 'fly' && f.mode === 'jet' && f.age > 0.8) canopy(false); };

        // --- the names over the land
        const labels = [...land.things.places, { ...taskOf(1, O, SITE).at!, r: 0 }].map((q) => { const e = document.createElement('div'); e.className = 'fk-place'; e.innerHTML = '<b></b><small></small>'; e.querySelector('b')!.textContent = q.name; e.style.display = 'none'; $('.fk-labels').append(e); return { q, y: O.top(q.x, q.z) + 60, e, s: e.querySelector('small')!, d: 0, on: false }; }), order = [...labels]; let lookIn = 0;
        const name = (dt: number) => {
            lookIn -= dt; const c = w.cam, e = c.matrixWorldInverse.elements, P = c.projectionMatrix.elements, W = innerWidth, H = innerHeight, taken: [number, number][] = [], look = lookIn <= 0; if (look) { lookIn = 0.25; for (const l of labels) { l.d = Math.hypot(l.q.x - f.x, l.q.z - f.z); set(l.s, km(l.d)); l.e.classList.toggle('got', kept.places.includes(l.q.name)); l.e.classList.toggle('task', !won && task.at?.name === l.q.name); } order.sort((a, b) => a.d - b.d); }
            let n = 0; for (const l of order) { const x = l.q.x, y = l.y, z = l.q.z, vz = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!; let on = phase === 'fly' && f.mode !== 'chute' && (l.q.r > 0 || !won && task.at?.name === l.q.name) && n < 7 && vz < -1 && l.d > 250 && l.d < 26000; if (on) { const sx = (0.5 + 0.5 * ((e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) * P[0]!) / -vz) * W, sy = (0.5 - 0.5 * ((e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) * P[5]!) / -vz) * H; on = sx > 40 && sx < W - 40 && sy > 150 && sy < H - 60 && !taken.some(([a, b]) => Math.abs(a - sx) < 120 && Math.abs(b - sy) < 74); if (on) { taken.push([sx, sy]); n++; l.e.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`; } } if (on !== l.on) { l.on = on; l.e.style.display = on ? '' : 'none'; } }
        };
        const place = (o: Object3D, x: number, y: number, z: number, yaw: number, pitch = 0, roll = 0) => { o.position.set(x, y, z); o.rotation.set(pitch, yaw, -roll); };
        /** The camera behind (x, y, z), swinging in after the way it looks. */
        const chase = (x: number, y: number, z: number, yaw: number, pitch: number, roll: number, d: number, h: number, wide: number, dt: number, quick = 5) => {
            cy += turn(cy, yaw) * (1 - Math.exp(-quick * dt)); cp = to(cp, pitch, quick * 0.8, dt); dist = to(dist, d, 2.4, dt); up = to(up, h, 2.4, dt); fov = to(fov, wide, 2.6, dt); tilt = to(tilt, roll, 3, dt); const c = w.cam, q = Math.cos(cp); c.position.set(x + Math.sin(cy) * q * dist, y - Math.sin(cp) * dist + up, z + Math.cos(cy) * q * dist);
            if (phase !== 'pad' && phase !== 'board') c.position.y = Math.max(c.position.y, G.height(c.position.x, c.position.z) + 1.3, O.roof(c.position.x, c.position.z, 1) + 1); c.rotation.set(cp - Math.atan2(up * 0.55, dist), cy, -tilt); if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
        };
        const shipIn = () => { // over one's head from behind, slower and slower, and down on the pad
            const u = Math.min(1, Math.max(0, (t - COMES) / (STANDS - COMES))), k = 1 - (1 - u) ** 2.6, b = (a: number, c: number, d: number, e: number) => { const m = 1 - k; return m * m * m * a + 3 * m * m * k * c + 3 * m * k * k * d + k * k * k * e; }, x = b(-560, -240, 0, 0), z = b(1500, 560, 60, S.z), y = b(420, 170, 46, S.y), settle = ease((k - 0.75) / 0.25);
            place(ship.root, SITE.x + x, deck + y, SITE.z + z, (1 - settle) * -0.42 * Math.min(1, -x / 260), 0.10 * settle * (1 - ease((u - 0.8) / 0.2)), (1 - settle) * Math.min(0.5, -x / 700)); return u;
        };
        const sim = (inp: typeof STILL) => { was = { ...f }; const self = step(f, inp, O); if (self) { if (f.mode === 'jet') leap(true); else if (f.mode === 'chute') canopy(true); else if (f.mode === 'down') landed(); } const hit = caught(spores, gone, was as Spore, f, CATCH[f.mode]); for (const i of hit) { lights.take(i); got++; sound.spore(); ctl.shake(0.15); } if (hit.length) { gift(0); did.spores += hit.length; check(); }
            if (f.mode === 'ship' || f.mode === 'jet') {
                for (const i of through(hoops, was, f)) if (!flown.has(i)) { flown.add(i); hoopView.take(i); thrust(f); did.hoops++; sound.ring(); ctl.shake(0.5); if (spin > 0) { gift(ROLL_GIFT); say(`Rulle genom ringen! ${ROLL_GIFT} extra stjärnsporer.`, 2.5); } check(); }
                if (task.at && !won) { const d = Math.hypot(f.x - task.at.x, f.z - task.at.z), up = f.y - G.height(f.x, f.z); if (task.at.name === 'Möckeln') { if (up < LOW && G.kind(f.x, f.z) === LAND.water && d < 7000) { did.low += DT; check(); } } else if (d < PASS && up < 220) { did.past = true; check(); } }
            }
        };

        /** Where in the picture the air is hot: behind the ship's engines, as long as one sees them. */
        const hot = () => {
            const on = ship.root.visible && !away && (phase === 'fly' && f.mode === 'ship' || phase === 'lift' || phase === 'pad' && t > COMES && t < STANDS); w.post.hot = on ? Math.min(1, (phase === 'pad' ? 0.6 : 0.35 + push * 0.65)) : 0; if (!on) return;
            w.cam.updateMatrixWorld(); w.cam.matrixWorldInverse.copy(w.cam.matrixWorld).invert(); ship.root.updateMatrixWorld();
            ship.mouths.forEach(([a, b], i) => { const h = w.post.heat[i]!; mouth.copy(a).applyMatrix4(ship.root.matrixWorld).applyMatrix4(w.cam.matrixWorldInverse); if (mouth.z > -1) { w.post.hot = 0; return; } mouth.applyMatrix4(w.cam.projectionMatrix); h.x = mouth.x * 0.5 + 0.5; h.y = mouth.y * 0.5 + 0.5; mouth.copy(b).applyMatrix4(ship.root.matrixWorld).applyMatrix4(w.cam.matrixWorldInverse); mouth.z = Math.min(mouth.z, -2); mouth.applyMatrix4(w.cam.projectionMatrix); h.z = mouth.x * 0.5 + 0.5; h.w = mouth.y * 0.5 + 0.5; });
        };
        const tick = (dt: number) => {
            t += dt; const inp = ctl.read(dt); steer = inp; if (as !== hands()) keys(...told); if (w.t > sayTill) sayEl.classList.remove('on'); let post = 0; skin.uniforms.t!.value = w.t;
            if (phase === 'pad' || phase === 'board') {
                const u = phase === 'pad' ? shipIn() : 1; const open = phase === 'board' ? 1 : ease((t - STANDS - 0.2) / 1.3); ship.set(open, ease((u - 0.72) / 0.2), 1 - ease((u - 0.86) / 0.14), w.t); if (phase === 'pad' && t - dt < STANDS && t >= STANDS) { sound.thump(); ctl.shake(0.5); } if (phase === 'pad' && t - dt < STANDS + 1.3 && t >= STANDS + 1.3) { say(TOUCH ? 'Kantarellen har landat. Gå upp för landgången.' : 'Kantarellen har landat. Gå upp för landgången, eller tryck mellanslag.', 9); ctl.name('Gå ombord'); }
                const near = Math.hypot(ship.root.position.x - pad.position.x, ship.root.position.z - pad.position.z); sound.air(0, phase === 'pad' ? Math.max(0, 1 - near / 700) * (1 - ease((u - 0.9) / 0.1)) * 0.9 : 0, 0);
                let mx = inp.x, mz = inp.y; if (phase === 'pad' && t < 3.4) mx = mz = 0;
                if (phase === 'board') { // by itself to the ramp's foot, up it and in
                    const q = ramp(), foot = q > 11.2 || Math.abs(p.x) > 0.5 && q > 10.4, gz = foot ? S.z + 11.1 : S.z + 2.5; let dx = -p.x, dz = gz - p.z; if (foot && Math.hypot(dx, dz) < 0.35) p.x = dx = 0; const l = Math.hypot(dx, dz) || 1; p.yaw += turn(p.yaw, Math.atan2(-dx, -dz)) * (1 - Math.exp(-9 * dt)); p.v = to(p.v, 4.4, 6, dt); p.x += dx / l * p.v * dt; p.z += dz / l * p.v * dt; if (ramp() < 3.2) { go('lift'); keys(); ctl.name(''); sayEl.classList.remove('on'); sound.level = 1; ship.root.add(who.root); who.root.position.set(0, -0.52, -6.85); who.root.rotation.set(0, 0, 0); who.pose = 'sit'; who.casts(false); who.cut(); }
                } else {
                    const l = Math.min(1, Math.hypot(mx, mz)), a = cy + Math.atan2(-mx, mz); p.v = to(p.v, l > 0.12 ? (inp.fast ? 7.5 : 4.6) * l : 0, 9, dt); if (l > 0.12) p.yaw += turn(p.yaw, a) * (1 - Math.exp(-11 * dt)); p.x -= Math.sin(p.yaw) * p.v * dt; p.z -= Math.cos(p.yaw) * p.v * dt;
                    const r = Math.hypot(p.x, p.z); if (r > 16) { p.x *= 16 / r; p.z *= 16 / r; } if (t > STANDS - 4 && ramp() < 11 && ramp() > -12 && Math.abs(p.x) < 5.6 && !(Math.abs(p.x) < 1.9 && ramp() > 5)) { if (Math.abs(p.x) > 3.5) p.x = Math.sign(p.x) * 5.6; else p.z = S.z + (ramp() > 0 ? 11 : -12); } if (atRamp()) { go('board'); sound.click(); }
                }
                const q = ramp(), h = phase === 'board' && q < 10.9 ? (q > 6.55 ? (10.9 - q) / 4.35 * 2.36 : 2.36) : 0; p.y = to(p.y, h, 18, dt); stride += p.v * dt * 2.5; who.step = stride; who.pose = (phase as Phase) === 'lift' ? 'sit' : p.v > 0.4 ? 'walk' : 'stand'; who.push = 0;
                if ((phase as Phase) !== 'lift') { place(who.root, SITE.x + p.x, deck + p.y, SITE.z + p.z, p.yaw); const meet = phase === 'pad' ? ease((t - 3.0) / 1.8) : 1; if (phase === 'pad' && t < 4.8) { portal.scale.set(1 - ease((t - 2.5) / 0.6) * 0.999, 1 - ease((t - 2.7) / 0.6) * 0.999, 1); portal.visible = t < 3.3; cy = Math.PI * (1 - meet); chase(SITE.x + p.x, deck + p.y + 1.25, SITE.z + p.z, cy, -0.06, 0, 4.4, 0.7, 58, dt); } else chase(SITE.x + p.x, deck + p.y + 1.2, SITE.z + p.z, phase === 'pad' ? cy + turn(cy, p.v > 0.4 ? p.yaw : 0) * 0.35 : 0, phase === 'pad' && u < 0.92 ? 0.16 : -0.03, 0, phase === 'pad' ? 6.2 : 5.2, 1.0, 64, dt, 3.5); }
                if (u < 0.9) w.casts(ship.root.position.x, ship.root.position.y, ship.root.position.z, 17); else w.casts(pad.position.x, deck + 3, pad.position.z, 20);
                // one comes through in coarse squares and is made finer and finer
                if (phase === 'pad') { w.post.block = t < 2.5 ? Math.max(1, 90 * (1 - t / 2.5) ** 2.2) : 1; w.post.fade = Math.max(0, 1 - t / 0.7); w.post.warp = Math.max(0, 0.7 - t * 0.35); skin.uniforms.k!.value = 1; }
            }
            if (phase === 'lift') {
                const k = t / 3, y = deck + S.y + 26 * ease(k), z = SITE.z + S.z - 10 * t * t; ship.set(1 - ease(t / 0.8), 1 - ease((t - 0.9) / 1), 0.4 + 0.6 * ease(k), w.t); place(ship.root, SITE.x, y, z, 0, 0.16 * Math.sin(Math.min(1, k) * Math.PI)); w.casts(SITE.x, y, z, 17); chase(SITE.x, y, z, 0, 0.02, 0, 33, 11, 64, dt, 3); sound.air(20 * t, ease(k), 0); if (t >= 3) start();
            } else if (phase === 'fly') {
                acc += dt; while (acc >= DT && phase === 'fly') { acc -= DT; sim(inp); }
                const a = phase === 'fly' ? acc / DT : 1, x = was.x + (f.x - was.x) * a, y = was.y + (f.y - was.y) * a, z = was.z + (f.z - was.z) * a, yaw = was.yaw + turn(was.yaw, f.yaw) * a, pitch = was.pitch + (f.pitch - was.pitch) * a, roll = was.roll + (f.roll - was.roll) * a, most = f.mode === 'ship' ? KIND.ship : KIND.jet;
                const hard = f.mode === 'chute' || f.mode === 'down' ? 0 : inp.fast ? 1 : inp.slow ? 0.25 : 0.55; post = f.mode === 'ship' || f.mode === 'jet' ? ease((f.v - most.cruise) / (most.fast - most.cruise)) : 0;
                if (spin > 0) { spin += dt / ROLL; if (spin >= 1) spin = 0; } const over = spun * Math.PI * 2 * ease(spin), lead = inp.x * 0.16, thrown = f.boost > 0 ? 1 : 0;
                if (f.mode === 'ship' || f.mode === 'jet') { const k = Math.min(1, f.v / most.fast); specks.set(-Math.sin(yaw) * f.v, f.vy, -Math.cos(yaw) * f.v, 0.25 + 0.75 * k, f.mode === 'ship' ? 110 : 46); } else specks.root.visible = false;
                if (f.mode === 'ship') { push = to(push, thrown ? 1.35 : hard, 4, dt); ship.set(0, 0, push, w.t, inp.x, inp.y); place(ship.root, x, y, z, yaw, pitch, roll + over); w.casts(x, y, z, 17); chase(x, y, z, yaw - lead, pitch * 0.8 - 0.02, roll * 0.46, 31 - post * 5 + thrown * 4, 11.5, 62 + 18 * post + thrown * 8, dt, 5.5); ship.root.updateMatrixWorld(); ship.tips.forEach((e, i) => ends[i]!.copy(e).applyMatrix4(ship.root.matrixWorld)); trails.look(0.16, 1.5, 1.35, 1.45); trails.add(ends, Math.min(1, 0.22 + Math.abs(roll) * 0.9 + (spin > 0 ? 0.8 : 0) + post * 0.25), w.t); sound.air(f.v, push, 0); pad.visible = Math.hypot(x - SITE.x, z - SITE.z) < 9000; }
                else if (f.mode === 'jet') { jetPush = to(jetPush, hard, 5, dt); who.push = 0.4 + jetPush + thrown * 0.5; place(who.root, x, y - 0.9, z, yaw, pitch, roll * 1.3 + over); w.casts(x, y, z, 5); chase(x, y, z, yaw - lead, pitch * 0.85, roll * 0.5, 5.0 + post * 1.2 + thrown, 1.25, 66 + 18 * post + thrown * 8, dt, 7); const sy = Math.sin(yaw), cw = Math.cos(yaw); ends.forEach((e, i) => e.set(x + sy * 1.3 + (i ? 0.12 : -0.12) * cw, y - 0.1 - Math.sin(pitch) * 1.3, z + cw * 1.3 - (i ? 0.12 : -0.12) * sy)); trails.look(0.05, 1.0, 0.7, 1.6); trails.add(ends, 0.35 + 0.4 * post, w.t); sound.air(f.v * 1.6, 0, jetPush); }
                else { w.casts(x, y + 3, z, 8); who.push = to(who.push, 0, 4, dt); fall += dt; const o = Math.min(1, fall / 0.7), s = o < 1 ? 0.15 + 0.95 * ease(o) : 1 + 0.06 * Math.exp(-(fall - 0.7) * 3) * Math.cos((fall - 0.7) * 9), sway = Math.sin(w.t * 1.3) * 0.05; place(who.root, x, y, z, yaw, 0.03, roll * 0.6 + sway); place(chute, x, y + 1.45, z, yaw, -0.03, roll * 0.8 + sway); chute.scale.set(s, 0.4 + 0.6 * o, s); chase(x, y + 2.4, z, yaw, -0.26, roll * 0.15, 13, 2.2, 64, dt, 2.6); sound.air(f.v * 6, 0, 0); const h = y - G.height(x, z), s2 = f.vy < -0.5 ? h / -f.vy : 0, ax = x - Math.sin(yaw) * f.v * s2, az = z - Math.cos(yaw) * f.v * s2; aim.visible = fall > 1 && h < 700; aim.position.set(ax, Math.max(G.height(ax, az), O.roof(ax, az)) + 0.4, az); aim.scale.setScalar(Math.max(2.2, aim.position.distanceTo(w.cam.position) * 0.022)); }
                if (away) { away.t += dt; away.v = to(away.v, 300, 0.8, dt); away.x -= Math.sin(away.yaw) * away.v * dt; away.z -= Math.cos(away.yaw) * away.v * dt; away.y += (20 + away.t * 26) * dt; ship.set(0.0, 0, 1, w.t); place(ship.root, away.x, away.y, away.z, away.yaw, 0.18); if (away.t > 14) { away = null; ship.root.visible = false; } }
                const high = Math.max(0, f.y - G.height(f.x, f.z)), all = f.mode === 'ship' ? SHIP_TIME : JET_TIME + extra; set(v.kmh, String(Math.round(Math.hypot(f.v, f.mode === 'chute' ? f.vy : 0) * 3.6 / 5) * 5)); set(v.up, String(Math.round(high))); clock.style.display = f.mode === 'chute' ? 'none' : ''; set(v.left, String(Math.max(0, Math.ceil(f.left)))); set(v.what, f.mode === 'ship' ? 'Kantarellen' : 'Jetmotorer'); clock.classList.toggle('low', f.left < 8); ring.setAttribute('stroke-dasharray', `${Math.max(0, Math.min(100, f.left / all * 100)).toFixed(1)} 100`); if (f.out) say('Här slutar kommunen. Du vänds hemåt.', 1.5);
            } else if (phase === 'landed' || phase === 'done') {
                trails.cut(); specks.root.visible = false; w.casts(f.x, f.y + 1, f.z, 9); who.push = 0; fall += dt; if (phase === 'landed' && t > 1.1) who.pose = 'stand'; place(who.root, f.x, f.y - (f.wet ? 0.95 : 0), f.z, f.yaw); const k = ease(fall / 2.2); place(chute, f.x + Math.sin(f.yaw) * -7 * k, Math.max(f.y, G.height(f.x, f.z)) + 1.45 * (1 - k) + 0.1, f.z + Math.cos(f.yaw) * -7 * k, f.yaw, -1.25 * k, 0); chute.scale.set(1 + 0.12 * k, 1 - 0.55 * k, 1 - 0.75 * k); chase(f.x, f.y + 1.2, f.z, f.yaw + (phase === 'done' ? 2.6 + t * 0.12 : 2.6 * ease(t / 3)), -0.12, 0, 6.5, 1.1, 58, dt, 2.2); sound.air(0, 0, 0); if (phase === 'landed' && t > 3.4) finish();
            }
            w.post.rush = to(w.post.rush, post + (f.boost > 0 && phase === 'fly' ? 0.5 : 0), 4, dt); hot(); who.tick(dt, w.t); name(dt); w.draw(dt);
        };
        await Promise.race([w.ready, new Promise((r) => setTimeout(r, 20000))]); part(0.9); if (closed) { w.dispose(); return; }
        // (everything drawn once behind the cover, so no shader is made in the air)
        stop = () => { document.removeEventListener('visibilitychange', hidden); removeEventListener('resize', sizes); ship.dispose(); who.dispose(); skins.dispose(); hoopView.dispose(); targetView.dispose(); trails.dispose(); specks.dispose(); clouds.dispose(); lights.dispose(); skin.dispose(); skinG.dispose(); aimM.dispose(); aimG.dispose(); env.dispose(); dropModels(M); w.dispose(); };
        begin(); kept.flights--; chute.visible = aim.visible = specks.root.visible = true; trails.add(ends, 1, 0); who.push = 1; ship.set(1, 1, 1, 0); w.cam.position.set(SITE.x + 20, deck + 12, SITE.z + 60); w.cam.rotation.set(-0.3, 0.3, 0); w.draw(0.016); await new Promise((r) => setTimeout(r, 60)); w.draw(0.016); if (closed) return; part(1);
        const ms: number[] = [], cpu: number[] = []; let last = performance.now(); begin(); $('.fk-load').classList.add('gone');
        const loop = (n: number) => { raf = requestAnimationFrame(loop); const d = n - last; last = n; if (paused) return; ms.push(d); if (ms.length > 9000) ms.shift(); pace(d); const a = performance.now(); tick(Math.min(0.05, Math.max(0.001, d / 1000))); cpu.push(performance.now() - a); if (cpu.length > 9000) cpu.shift(); }; raf = requestAnimationFrame(loop);
        flygProbe.state = () => ({ phase, mode: f.mode, t, f: { ...f }, p: { ...p }, got, extra, share: size.scale, ms, cpu, counts: w.counts, size: [w.r.domElement.width, w.r.domElement.height], spores: spores.length, landedAt, w, hoops, targets, did, task, won, roll: () => onPress('roll'), go: (x: number, z: number, y: number, yaw: number) => { Object.assign(f, { x, y, z, yaw }); was = { ...f }; }, skip: () => { if (phase === 'pad') t = Math.max(t, STANDS + 1.25); }, left: (s: number) => { f.left = s; } });
    })().catch((e: unknown) => { console.error('flyg:', e); if (closed) return; card(doneEl, '<h1>Det gick inte att starta</h1><p>Flygspelet kunde inte laddas. Prova igen om en stund.</p>', [['Tillbaka till stan', () => close()]]); });
    return { close: () => close() };
}
