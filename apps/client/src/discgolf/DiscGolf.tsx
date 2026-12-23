// Disc golf in the scene (docs/design/games.md): reads the throw from the keys and the
// gamepad, flies my disc at the physics' 60 Hz against the world (Rapier ray casts) and the basket,
// tells the server where it came to rest, flies the others' throws from the card the same way, and
// draws the discs lying on the course with a beam of light over each (beams.ts), a trail behind the
// one in the air, and where to aim and to go (guide.ts). At night every disc glows in its colour
// like an LED glow disc, with a halo you can follow in flight from the tee.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { AdditiveBlending, CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Sprite, SpriteMaterial, Vector3, type PerspectiveCamera } from 'three';
import { lampMap } from '../sky/worldShading.ts';
import { DISC_KINDS, type GolfThrow, type GolfWind } from '@elmhood/protocol';
import { onTick, sim, STEP } from '../physics/loop.ts';
import { GROUND_QUERY_GROUPS } from '../physics/groups.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { heightAt } from '../world/terrain.ts';
import { jumpWait, me, travel } from '../state.ts';
import { jumpToLie } from './lie.ts';
import { serverNow } from '../net/clock.ts';
import { openPanel } from '../hud/panels.ts';
import { myGame, play } from '../games/state.ts';
import { heard } from '../games/heard.ts';
import { flightEnded, launch, step, type Cast, type Disc } from './flight.ts';
import { around } from './around.ts';
import { colourFor, discFor, golf, golfAiming, golfMode, GREEN_FROM, holeOf, meOn, myCard, myTurn, onTee, OVER, PUTT_NEAR, round, sendGolf, specOf, TILT_MAX, TILT_STEP } from './store.ts';
import { basketNow, charge, flyMine, handNow, local, reportWind, throwNow } from './throw.ts';
import { groundCast, previewPath, PreviewLine } from './preview.ts';
import { Beams, type Lying } from './beams.ts';
import { GuideMarks, TEE_COLOUR, type Guide } from './guide.ts';
import { bearing, throwPosition, throwReach } from './rules.ts';
import { discLies, tidyCard } from './news.ts';
import { golfSounds } from './sounds.ts';
import { Baskets } from './Baskets.tsx';
import type { Plate } from './chains.ts';
import { typingIn } from '../hud/typing.ts';
import { GOLF, hits, holdOf } from '../input/games.ts';
import { gamepad } from '../input/pad.ts';

/** Fixed bodies only: the ground, trunks, walls, the basket; GROUND_QUERY_GROUPS leaves out the players' capsules (they have no body, so they count as fixed). */
const FIXED = 2 | 4 | 8;

/** The meter goes up and down in this many seconds each way; slower with the putter, for fine putts. */
const SWING = 1.0, SWING_PUTT = 1.5;
/** How fast A and D change the release angle while the meter runs (radians a second). */
const TILT_RATE = 0.9;
/** The preview line is worked out this often (ms), at this power before the meter runs. */
const PREVIEW_EVERY = 100, PREVIEW_POWER = 0.92;
/** This near (m) the tee I am there while somebody else throws. */
const TEE_NEAR = 8;

/** At night: how bright a disc glows, and its halo's size on screen (a fraction of the view's height). */
const GLOW = 2.4, HALO = 0.04;

/** A soft round glow, white in the middle. */
function haloTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (g) {
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    }
    return new CanvasTexture(c);
}

const ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 0 } };
const cast: Cast = (x, y, z, dx, dy, dz, len) => {
    const w = sim.world;
    if (!w) return null;
    ray.origin.x = x; ray.origin.y = y; ray.origin.z = z;
    ray.dir.x = dx; ray.dir.y = dy; ray.dir.z = dz;
    const hit = w.castRayAndGetNormal(ray as never, len, true, FIXED, GROUND_QUERY_GROUPS);
    return hit ? { t: hit.timeOfImpact, nx: hit.normal.x, ny: hit.normal.y, nz: hit.normal.z } : null;
};

const typing = (e: Event) => typingIn(e.target);

export const DiscGolf = component((ctx) => {
    const three = useThree();
    const root = new Group();
    root.name = 'discgolf';
    const beams = new Beams();
    root.add(beams.root);
    const shape = new CylinderGeometry(0.105, 0.1, 0.022, 20);
    const mats = new Map<string, MeshStandardMaterial>(), halos = new Map<string, SpriteMaterial>();
    const haloMap = haloTexture();
    const mat = (c: string) => { let m = mats.get(c); if (!m) { m = new MeshStandardMaterial({ color: c, roughness: 0.55, emissive: new Color(c), emissiveIntensity: 0 }); mats.set(c, m); } return m; };
    const haloMat = (c: string) => {
        let m = halos.get(c);
        if (!m) { m = new SpriteMaterial({ map: haloMap, color: c, blending: AdditiveBlending, transparent: true, depthWrite: false, sizeAttenuation: false, toneMapped: false, opacity: 0 }); halos.set(c, m); }
        return m;
    };
    const discs: { mesh: Mesh; halo: Sprite }[] = [];
    const discMesh = (i: number) => {
        while (discs.length <= i) {
            const mesh = new Mesh(shape, mat('#ffffff')), halo = new Sprite(haloMat('#ffffff'));
            mesh.castShadow = true;
            halo.scale.set(HALO, HALO, 1);
            halo.renderOrder = 8;
            mesh.add(halo);
            root.add(mesh);
            discs.push({ mesh, halo });
        }
        return discs[i]!;
    };
    const guide = new GuideMarks();
    root.add(guide.root);

    // the others' throws, flown from the card's throw and the server clock
    let theirs: Disc | null = null, theirsKey = '';
    const flyTheirs = (f: GolfThrow, wind: GolfWind | null) => {
        const d = launch(specOf(f.disc), f.style, f.x, f.y, f.z, f.vx, f.vy, f.vz, f.tilt, wind, heightAt(f.x, f.z) ?? f.y - 1.15);
        const b = basketNow();
        b?.chains?.reset();
        const behind = Math.min(20, Math.max(0, (serverNow() - f.at) / 1000));
        for (let t = 0; t < behind; t += STEP) step(d, STEP, cast, b, around);
        return d;
    };

    // Space runs the meter (the mouse pulls the disc in GolfHud), Z and X set the angle (A and D while the meter runs), 1..6 pick a disc, F backhand or forehand
    const held = new Set<string>();
    const stepTilt = (k: number) => {
        if (!myTurn()) return;
        golf.tilt = Math.max(-TILT_MAX, Math.min(TILT_MAX, Math.round(golf.tilt / TILT_STEP + k) * TILT_STEP));
    };
    const preview = new PreviewLine();
    const previewCast = groundCast((x, z) => heightAt(x, z));
    let previewAt = 0;
    root.add(preview.object);
    const onDown = (e: KeyboardEvent) => {
        if (typing(e) || !myCard()) return;
        held.add(e.code);
        if (e.code === 'Space' && golf.ready && !e.repeat) { charge(); e.preventDefault(); }
        const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].indexOf(e.code);
        if (k >= 0 && !golf.charging && golf.disc !== DISC_KINDS[k]) { golf.disc = DISC_KINDS[k]!; golfSounds.pick(); }
        if (e.code === 'KeyF' && !golf.charging && !e.repeat) golf.hand = golf.hand === 'bh' ? 'fh' : 'bh';
        if (e.code === 'KeyZ' || e.code === 'KeyX') stepTilt(e.code === 'KeyZ' ? 1 : -1);
    };
    const onUp = (e: KeyboardEvent) => {
        held.delete(e.code);
        if (e.code === 'Space' && golf.charging && !golf.dragging) throwNow();
    };
    const cancelPull = () => { golf.charging = golf.dragging = false; golf.px = golf.py = 0; };
    const onBlur = () => { held.clear(); cancelPull(); };
    addEventListener('keydown', onDown);
    addEventListener('keyup', onUp);
    addEventListener('blur', onBlur);

    /** How far (m) my disc is from where I let it go. */
    const flownBy = (d: Disc) => Math.hypot(d.x - local.x, d.z - local.z);

    // my disc, and theirs, at 60 Hz
    const offTick = onTick('post', () => {
        const d = local.disc;
        if (d && local.landedV < 0) {
            step(d, STEP, cast, local.basket, around);
            golfSounds.disc(d, d.plate && d.phase === 'chains' ? local.basket?.chains?.struck ?? 0 : 0, true);
            if (flightEnded(d.phase)) {
                local.landedV = myCard()?.v ?? 0; local.as = play.myId;
                golf.flying = false;
                const h = holeOf(myCard()!);
                if (h && d.phase !== 'basket') discLies(d, h, flownBy(d), golf.style === 'putt');
                sendGolf({ type: 'golf', action: 'landed', disc: d.spec.kind, style: golf.style, x: d.x, y: d.y, z: d.z, vx: 0, vy: 0, vz: 0, tilt: 0, basket: d.phase === 'basket', lost: d.phase === 'lost', water: d.phase === 'water' });
            }
        }
        if (theirs) {
            const b = basketNow();
            step(theirs, STEP, cast, b, around);
            golfSounds.disc(theirs, theirs.plate && theirs.phase === 'chains' ? b?.chains?.struck ?? 0 : 0, false);
        }
    });

    const UP = new Vector3(0, 1, 0), top = new Vector3();
    /** How each player's disc lies in the basket, until the next throw moves it. */
    const lies = new Map<number, { x: number; z: number; plate: Plate }>();
    let swing = 0, padHeld = '' as '' | 'A' | 'RT', lastOver = false, lieKey = '', windKey = '', windDeg = NaN, wayDeg = NaN, pulled = 0;
    const hit = hits(), aHold = holdOf('A');
    useTimedFrame('discgolf', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.05);
        const c = myCard();
        if (!c) {
            if (golf.charging || golf.dragging) cancelPull();
            golf.ready = golf.flying = false;
            if (local.disc) local.disc = null;
            theirs = null; theirsKey = '';
            if (golf.way.to) golf.way = { to: '', dist: 0 };
            if (round.result) round.result = null;
            if (root.visible) { guide.update(null, undefined); golfSounds.flight(null, false); }
            root.visible = false;
            return;
        }
        root.visible = true;
        // the score card opens at the end (between holes everyone's results: news.ts)
        if (c.over && !lastOver) openPanel('lekar');
        lastOver = c.over;
        tidyCard();
        // my disc lying where it came to rest until the card has it
        if (local.disc && local.landedV >= 0 && c.v > local.landedV && !c.flight) local.disc = null;

        const hole = holeOf(c), mine = meOn(c);
        // A click can beat the network. Wait for the accepted lie, never jump to the last throw.
        if (round.result?.kind === 'lie' && round.result.go === 'waiting' && !local.disc && !travel.target && !jumpWait()) {
            if (hole && mine && !mine.done && !c.over && !onTee(c, mine)) jumpToLie(c, mine, hole);
            round.result = null;
        }
        // the hole's wind: tell the server the town's, every 2 s until it has one (also while counting down)
        const wk = `${c.game}:${c.hole}`;
        const wt = `${wk}:${Math.floor(performance.now() / 2000)}`;
        if (!c.wind && !c.over && wt !== windKey) { windKey = wt; reportWind(); }
        // the wind arrow in the bar turns with the view: it points where the wind blows, seen from here
        if (c.wind) {
            const deg = Math.round((c.wind.from + 180 + (me.yaw * 180) / Math.PI) % 360);
            if (deg !== windDeg) { windDeg = deg; document.documentElement.style.setProperty('--dg-wind', `${deg}deg`); }
        }
        // am I where I throw from?
        if (myTurn(c) && mine && hole && !local.disc) {
            const tee = onTee(c, mine);
            const lx = tee ? hole.tee.x : mine.x, lz = tee ? hole.tee.z : mine.z;
            const d = Math.hypot(me.position.x - lx, me.position.z - lz);
            // not before the countdown is over: the server takes no throw until then
            const position = throwPosition(tee, d, golf.ready);
            const canThrow = !travel.target && !!c.wind && myGame()?.phase === 'playing';
            if (canThrow && position === 'centre' && !travel.arrived && !jumpWait()) jumpToLie(c, mine, hole);
            const ready = canThrow && position === 'aim';
            if (ready && !golf.ready && !tee && round.result?.kind === 'lie') round.result = null;
            golf.ready = ready;
            if (!ready && golf.charging) cancelPull();
            const away = position === 'walk' ? Math.round(d) : 0;
            if (golf.toLie !== away) golf.toLie = away;
            const toBasket = Math.hypot(hole.basket.x - lx, hole.basket.z - lz);
            const style = toBasket <= PUTT_NEAR ? 'putt' : golf.hand;
            if (golf.style !== style) golf.style = style;
            const key = `${c.game}:${c.hole}:${lx}:${lz}`;
            if (key !== lieKey) { lieKey = key; golf.disc = discFor(toBasket); golf.tilt = 0; }
        } else {
            if (golf.ready) golf.ready = false;
            if (golf.charging) cancelPull();
            if (golf.toLie) golf.toLie = 0;
        }
        // the gamepad (input/games.ts): the right trigger or A is the meter, the left stick's sideways part the angle while it
        // runs; the d-pad steps the angle (left, right) and the disc (up, down), RB or X backhand / forehand
        const pad = gamepad();
        const rt = pad?.buttons[7]?.value ?? 0;
        const a = golf.ready || golf.charging ? aHold.look(pad) : (aHold.rest(), '');
        if ((rt > 0.25 || a === 'down') && !padHeld && golf.ready && !golf.charging) { padHeld = a === 'down' ? 'A' : 'RT'; charge(); }
        else if (padHeld === 'RT' ? rt < 0.15 : padHeld && (a || !golf.charging)) { padHeld = ''; if (golf.charging && !golf.dragging) throwNow(); }
        if (pad) {
            if (hit(pad, GOLF.left)) stepTilt(1);
            if (hit(pad, GOLF.right)) stepTilt(-1);
            const up = hit(pad, GOLF.up), downB = hit(pad, GOLF.down);
            if ((up || downB) && !golf.charging) {
                const i = DISC_KINDS.indexOf(golf.disc), j = Math.max(0, Math.min(DISC_KINDS.length - 1, i + (up ? 1 : -1)));
                golf.disc = DISC_KINDS[j]!;
            }
            if (hit(pad, GOLF.hand) && !golf.charging) golf.hand = golf.hand === 'bh' ? 'fh' : 'bh';
        }
        // the meter and the tilt
        if (golf.charging && !golf.dragging) {
            swing += dt / (golf.style === 'putt' ? SWING_PUTT : SWING);
            const ph = swing % 2;
            golf.power = (ph < 1 ? ph : 2 - ph) * OVER;
            const stick = pad ? -(pad.axes[0] ?? 0) : 0;
            const keys = (held.has('KeyA') ? 1 : 0) - (held.has('KeyD') ? 1 : 0);
            if (Math.abs(stick) > 0.2) golf.tilt = stick * TILT_MAX;
            else if (keys) golf.tilt = Math.max(-TILT_MAX, Math.min(TILT_MAX, golf.tilt + keys * TILT_RATE * dt));
        } else swing = 0;
        if (golf.charging) { if (golf.power !== pulled) golfSounds.pull(pulled = golf.power, GREEN_FROM); } else pulled = 0;

        // the others' throw in the air; and mine, when its landing never got to the server
        const f = c.flight;
        if (f) {
            const news = heard(c.game, f, play.myId, { rolling: !!local.disc && local.landedV < 0, as: local.as }, theirsKey);
            // (mine is told as it lands here: not before the course is solid again, on a page loaded anew)
            const flies = !news.mine || !news.roll || (!!basketNow() && !!cast(f.x, f.y, f.z, 0, -1, 0, 6));
            if (flies) theirsKey = news.key;
            if (news.roll && news.mine) { if (flies) flyMine(f, flyTheirs(f, c.wind)); }
            else if (news.roll) { theirs = flyTheirs(f, c.wind); golfSounds.throw(f.x, f.z, Math.hypot(f.vx, f.vy, f.vz) / 22, false); }
        } else { theirs = null; theirsKey = ''; }

        // how far it has come, and how it sounds in the air
        if (local.disc && golf.flying) { const m = Math.round(flownBy(local.disc)); if (m !== golf.flown) golf.flown = m; }
        golfSounds.flight(local.disc ?? theirs, !!local.disc);

        // draw: every disc lying on the course, the ones in the air, where to aim and to go
        let n = 0;
        // at night the discs glow (as the lamps come on: the same night value)
        const night = lampMap.w;
        for (const m of mats.values()) m.emissiveIntensity = GLOW * night;
        for (const m of halos.values()) m.opacity = Math.min(1, night * 1.2);
        const put = (x: number, y: number, z: number, colour: string, bank = 0, yaw = 0, plate: Plate | null = null) => {
            const { mesh: m, halo } = discMesh(n++);
            m.visible = true;
            m.material = mat(colour);
            halo.material = haloMat(colour);
            halo.visible = night > 0.02;
            m.position.set(x, y + 0.012, z);
            if (plate) m.quaternion.setFromUnitVectors(UP, top.set(plate.nx, plate.ny, plate.nz)); else m.rotation.set(0, yaw, bank, 'YXZ');
        };
        const lying: Lying[] = [];
        let flying: { x: number; y: number; z: number; colour: string } | null = null;
        const nameOf = (id: number, name: string) => (id === play.myId ? '' : name || '…');   // mine has the guide's sign
        c.players.forEach((p) => {
            if (onTee(c, p) || (f && f.id === p.id) || (p.id === play.myId && local.disc)) return;
            const colour = colourFor(c, p.id);
            const lay = lies.get(p.id);
            put(p.x, p.y, p.z, colour, 0, 0, lay && Math.hypot(lay.x - p.x, lay.z - p.z) < 0.02 ? lay.plate : null);
            if (!p.done) lying.push({ x: p.x, y: p.y, z: p.z, colour, name: nameOf(p.id, p.name) });
        });
        for (const d of [local.disc, theirs]) {
            if (!d || d.phase === 'lost' || d.phase === 'water') continue;
            // rolling, it stands on its edge (a disc is 0.105 m across the middle), leaning over as it goes
            const up = Math.PI / 2 - d.lean;
            if (d.phase === 'roll') put(d.x, d.y + 0.105 * Math.sin(up), d.z, d.spec.colour, d.curl * up, Math.atan2(-d.vx, -d.vz));
            else if (d.plate && (d.phase === 'chains' || d.phase === 'basket' || (d.phase === 'rest' && d.plate.still > 0))) put(d.x, d.y, d.z, d.spec.colour, 0, 0, d.plate);
            else put(d.x, d.y, d.z, d.spec.colour, d.phase === 'air' ? d.bank : 0, Math.atan2(-d.vx, -d.vz));
            const who = d === local.disc ? play.myId : f?.id ?? -1;
            if (d.plate && (d.phase === 'basket' || d.phase === 'chains')) lies.set(who, { x: d.x, z: d.z, plate: d.plate });
            const colour = colourFor(c, who);
            if (d.phase === 'rest') lying.push({ x: d.x, y: d.y, z: d.z, colour, name: nameOf(who, c.players.find((p) => p.id === who)?.name ?? '') });
            else if (d.phase !== 'basket' && d.phase !== 'chains') flying = { x: d.x, y: d.y, z: d.z, colour };
        }
        // the preview line: the first part of the throw in hand, without the wind or the trees
        const now = performance.now();
        if (golf.ready && !local.disc) {
            if (now - previewAt > PREVIEW_EVERY) {
                previewAt = now;
                const h = handNow();
                preview.show(previewPath(specOf(golf.disc), golf.style, h.x, h.y, h.z, h.yaw, h.pitch, golf.charging ? Math.min(1, golf.power) : PREVIEW_POWER, golf.tilt, previewCast));
            }
        } else if (preview.object.visible) preview.show(null);
        beams.setLying(lying, three.camera);
        beams.setFlying(flying, three.camera);
        for (let i = n; i < discs.length; i++) discs[i]!.mesh.visible = false;
        // the basket I play at, and where I throw from next while I am not there
        let to: Guide['to'] = null;
        if (hole && mine && !mine.done && !local.disc && !c.over) {
            const tee = onTee(c, mine), x = tee ? hole.tee.x : mine.x, z = tee ? hole.tee.z : mine.z, far = Math.hypot(me.position.x - x, me.position.z - z);
            // waiting beside the tee is being there
            if (far > (tee && c.turn !== play.myId ? TEE_NEAR : throwReach(tee))) {
                to = { x, z, y: tee ? (heightAt(x, z) ?? me.position.y) : mine.y, kind: tee ? 'tee' : 'disc', text: tee ? `Hål ${hole.n}` : 'Din disc', colour: tee ? TEE_COLOUR : colourFor(c, play.myId) };
                const deg = Math.round(bearing(me.position.x, me.position.z, me.yaw, x, z));
                if (deg !== wayDeg) { wayDeg = deg; document.documentElement.style.setProperty('--dg-way', `${deg}deg`); }
            }
            const dist = to ? Math.round(far) : 0;
            if (golf.way.to !== (to?.kind ?? '') || golf.way.dist !== dist) golf.way = { to: to?.kind ?? '', dist };
        } else if (golf.way.to) golf.way = { to: '', dist: 0 };
        const mode = golfMode(), by = hole && !c.over ? heightAt(hole.basket.x, hole.basket.z) : null;
        guide.update({
            basket: hole && by != null ? { x: hole.basket.x, y: by, z: hole.basket.z } : null, aiming: golfAiming(mode), putt: golf.style === 'putt', to,
            me: me.position, yaw: me.yaw,
        }, three.camera as PerspectiveCamera | undefined);
    });

    ctx.onUnmounted(() => {
        offTick();
        removeEventListener('keydown', onDown);
        removeEventListener('keyup', onUp);
        removeEventListener('blur', onBlur);
        shape.dispose(); guide.dispose(); beams.dispose(); preview.dispose(); golfSounds.dispose();
        for (const m of mats.values()) m.dispose();
        for (const m of halos.values()) m.dispose();
        haloMap.dispose();
    });
    return () => (
        <group>
            <primitive object={root} />
            <Baskets />
        </group>
    );
});
