// Disc golf in the scene (docs/design/games.md): reads the throw from the keys, the mouse and the
// gamepad, flies my disc at the physics' 60 Hz against the world (Rapier ray casts) and the basket,
// tells the server where it came to rest, flies the others' throws from the card the same way, and
// draws the discs lying on the course with a beam of light over each (beams.ts), a trail behind the
// one in the air, and a marker over mine when it is my turn. At night every disc glows in its colour
// like an LED glow disc, with a halo you can follow in flight from the tee.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { AdditiveBlending, CanvasTexture, Color, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Sprite, SpriteMaterial, Vector3 } from 'three';
import { lampMap } from '../sky/worldShading.ts';
import { DISC_KINDS, GOLF_REACH, type GolfThrow, type GolfWind } from '@elmhood/protocol';
import { onTick, sim, STEP } from '../physics/loop.ts';
import { GROUND_QUERY_GROUPS } from '../physics/groups.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { heightAt } from '../world/terrain.ts';
import { me } from '../state.ts';
import { serverNow } from '../net/clock.ts';
import { openPanel } from '../hud/panels.ts';
import { play } from '../games/state.ts';
import { launch, step, type Cast, type Disc } from './flight.ts';
import { around } from './around.ts';
import { colourOf, discFor, golf, holeOf, meOn, myCard, myTurn, onTee, OVER, PUTT_NEAR, sendGolf, specOf, TILT_MAX, TILT_STEP } from './store.ts';
import { basketNow, charge, handNow, local, reportWind, throwNow } from './throw.ts';
import { groundCast, previewPath, PreviewLine } from './preview.ts';
import { Beams, type Lying } from './beams.ts';
import { Baskets } from './Baskets.tsx';
import type { Plate } from './chains.ts';

/** Fixed bodies only: the ground, trunks, walls, the basket; GROUND_QUERY_GROUPS leaves out the players' capsules (they have no body, so they count as fixed). */
const FIXED = 2 | 4 | 8;

/** The meter goes up and down in this many seconds each way; slower with the putter, for fine putts. */
const SWING = 1.0, SWING_PUTT = 1.5;
/** How fast A and D change the release angle while the meter runs (radians a second). */
const TILT_RATE = 0.9;
/** The preview line is worked out this often (ms), at this power before the meter runs. */
const PREVIEW_EVERY = 100, PREVIEW_POWER = 0.92;
/** The gamepad's buttons: the d-pad (angle, disc) and RB (backhand / forehand). */
const PAD_UP = 12, PAD_DOWN = 13, PAD_LEFT = 14, PAD_RIGHT = 15, PAD_RB = 5;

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

const typing = (e: Event) => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};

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
    const markerGeo = new ConeGeometry(0.18, 0.4, 12);
    const marker = new Mesh(markerGeo, new MeshStandardMaterial({ color: '#f2c14e', emissive: '#7a5a00', roughness: 0.4 }));
    marker.rotation.x = Math.PI;
    marker.visible = false;
    root.add(marker);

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

    // keys and the mouse: Space or the mouse button (while the pointer is locked) throws, Z and X set the angle (A and D while the meter runs), 1..6 pick a disc, F backhand or forehand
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
        if (k >= 0 && !golf.charging) golf.disc = DISC_KINDS[k]!;
        if (e.code === 'KeyF' && !golf.charging && !e.repeat) golf.hand = golf.hand === 'bh' ? 'fh' : 'bh';
        if (e.code === 'KeyZ' || e.code === 'KeyX') stepTilt(e.code === 'KeyZ' ? 1 : -1);
    };
    const onUp = (e: KeyboardEvent) => {
        held.delete(e.code);
        if (e.code === 'Space' && golf.charging) throwNow();
    };
    const onMouseDown = (e: MouseEvent) => { if (e.button === 0 && document.pointerLockElement && golf.ready) charge(); };
    const onMouseUp = (e: MouseEvent) => { if (e.button === 0 && golf.charging && document.pointerLockElement) throwNow(); };
    const onBlur = () => { held.clear(); golf.charging = false; };
    addEventListener('keydown', onDown);
    addEventListener('keyup', onUp);
    addEventListener('mousedown', onMouseDown);
    addEventListener('mouseup', onMouseUp);
    addEventListener('blur', onBlur);

    // my disc, and theirs, at 60 Hz
    const offTick = onTick('post', () => {
        const d = local.disc;
        if (d && local.landedV < 0) {
            step(d, STEP, cast, local.basket, around);
            if (d.phase === 'rest' || d.phase === 'basket' || d.phase === 'lost' || d.phase === 'water') {
                local.landedV = myCard()?.v ?? 0;
                golf.flying = false;
                sendGolf({ type: 'golf', action: 'landed', disc: d.spec.kind, style: golf.style, x: d.x, y: d.y, z: d.z, vx: 0, vy: 0, vz: 0, tilt: 0, basket: d.phase === 'basket', lost: d.phase === 'lost', water: d.phase === 'water' });
            }
        }
        if (theirs) step(theirs, STEP, cast, basketNow(), around);
    });

    const UP = new Vector3(0, 1, 0), top = new Vector3();
    /** How each player's disc lies in the basket, until the next throw moves it. */
    const lies = new Map<number, { x: number; z: number; plate: Plate }>();
    let swing = 0, padHeld = false, lastHole = -1, lastOver = false, lieKey = '', windKey = '', windDeg = NaN;
    const padWas: boolean[] = [];
    useTimedFrame('discgolf', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.05);
        const c = myCard();
        if (!c) {
            golf.ready = golf.charging = golf.flying = false;
            if (local.disc) local.disc = null;
            theirs = null; theirsKey = '';
            root.visible = false;
            return;
        }
        root.visible = true;
        // the card opens between holes and at the end
        if ((lastHole >= 0 && c.hole !== lastHole) || (c.over && !lastOver)) openPanel('lekar');
        lastHole = c.hole; lastOver = c.over;
        // my disc lying where it came to rest until the card has it
        if (local.disc && local.landedV >= 0 && c.v > local.landedV && !c.flight) local.disc = null;

        const hole = holeOf(c), mine = meOn(c);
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
            golf.ready = d <= GOLF_REACH - 1 && !!c.wind;
            const away = d <= GOLF_REACH - 1 ? 0 : Math.round(d);
            if (golf.toLie !== away) golf.toLie = away;
            const toBasket = Math.hypot(hole.basket.x - lx, hole.basket.z - lz);
            const style = toBasket <= PUTT_NEAR ? 'putt' : golf.hand;
            if (golf.style !== style) golf.style = style;
            const key = `${c.game}:${c.hole}:${lx}:${lz}`;
            if (key !== lieKey) { lieKey = key; golf.disc = discFor(toBasket); golf.tilt = 0; }
        } else {
            if (golf.ready) golf.ready = false;
            if (golf.charging) golf.charging = false;
            if (golf.toLie) golf.toLie = 0;
        }
        // the gamepad: the right trigger is the meter, the left stick's sideways part the angle while it
        // runs; the d-pad steps the angle (left, right) and the disc (up, down), RB backhand / forehand
        const pad = navigator.getGamepads?.()[0];
        const rt = pad?.buttons[7]?.value ?? 0;
        if (rt > 0.25 && !padHeld && golf.ready) { padHeld = true; charge(); }
        else if (rt < 0.15 && padHeld) { padHeld = false; if (golf.charging) throwNow(); }
        if (pad) {
            const pressed = (b: number) => { const now = !!pad.buttons[b]?.pressed, was = !!padWas[b]; padWas[b] = now; return now && !was; };
            if (pressed(PAD_LEFT)) stepTilt(1);
            if (pressed(PAD_RIGHT)) stepTilt(-1);
            const up = pressed(PAD_UP), downB = pressed(PAD_DOWN);
            if ((up || downB) && !golf.charging) {
                const i = DISC_KINDS.indexOf(golf.disc), j = Math.max(0, Math.min(DISC_KINDS.length - 1, i + (up ? 1 : -1)));
                golf.disc = DISC_KINDS[j]!;
            }
            if (pressed(PAD_RB) && !golf.charging) golf.hand = golf.hand === 'bh' ? 'fh' : 'bh';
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

        // the others' throw in the air
        const f = c.flight;
        if (f && f.id !== play.myId) {
            const key = `${f.id}:${f.at}`;
            if (key !== theirsKey) { theirsKey = key; theirs = flyTheirs(f, c.wind); }
        } else if (!f) { theirs = null; theirsKey = ''; }

        // draw: every disc lying on the course, the ones in the air, a marker over my lie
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
        const nameOf = (id: number, name: string) => (id === play.myId ? 'Du' : name || '…');
        c.players.forEach((p, i) => {
            if (onTee(c, p) || (f && f.id === p.id) || (p.id === play.myId && local.disc)) return;
            const colour = colourOf(i);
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
            const i = c.players.findIndex((p) => p.id === who), colour = colourOf(i);
            if (d.phase === 'rest') lying.push({ x: d.x, y: d.y, z: d.z, colour, name: nameOf(who, c.players[i]?.name ?? '') });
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
        beams.setLying(lying);
        beams.setFlying(flying, three.camera);
        for (let i = n; i < discs.length; i++) discs[i]!.mesh.visible = false;
        marker.visible = myTurn(c) && !!mine && !!hole && !local.disc;
        if (marker.visible && mine && hole) {
            const tee = onTee(c, mine);
            const x = tee ? hole.tee.x : mine.x, z = tee ? hole.tee.z : mine.z;
            const y = tee ? (heightAt(x, z) ?? me.position.y) : mine.y;
            marker.position.set(x, y + 2.3 + Math.sin(performance.now() / 300) * 0.12, z);
        }
    });

    ctx.onUnmounted(() => {
        offTick();
        removeEventListener('keydown', onDown);
        removeEventListener('keyup', onUp);
        removeEventListener('mousedown', onMouseDown);
        removeEventListener('mouseup', onMouseUp);
        removeEventListener('blur', onBlur);
        shape.dispose(); markerGeo.dispose(); beams.dispose(); preview.dispose();
        for (const m of mats.values()) m.dispose();
        for (const m of halos.values()) m.dispose();
        haloMap.dispose();
        (marker.material as MeshStandardMaterial).dispose();
    });
    return () => (
        <group>
            <primitive object={root} />
            <Baskets />
        </group>
    );
});
