// The concert in the park drawn: the trailer stage while it stands there (Friday noon to Saturday morning), its lamps,
// the dance floor, and the band while it plays; its sound and its sign. Nothing but a look at the clock twice a second
// when the stage isn't there or nobody is near. Mounted inside <Physics>.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';
import { MeshBuilder, standingBox } from '@elmhood/town-kit';
import { solidMesh } from '../physics/solidMesh.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { remotes } from '../net/net.ts';
import { poseAt } from '../net/samples.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { light } from '../sky/materials.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { TimeSigns } from '../world/timeSign.ts';
import type { Band } from './band.ts';
import type { StageSound } from './sound.ts';
import { byFloor, DECK, fromStage, onStageSpot, SIGN, STAGE } from './place.ts';
import { concertBy } from './program.ts';
import { farOff, HEARD, played, SEEN, signText, stageAt, stands } from './state.ts';

/** Let go this far off (m); the band is made and moves within so far. */
const DROP = 320, BAND_AT = 120;
const WARM = new Color('#ffdca0'), GLOW = new Color('#ff9a5a');

/** For the probe. */
export const konsertDrawn = { band: null as Band | null, sound: null as StageSound | null, stage: false };

export const Konsert = component((ctx) => {
    const root = new Group(), three = useThree(), rapier = useRapier();
    root.name = 'konsert';
    root.visible = false;
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), shine = new MeshBasicMaterial({ color: WARM });
    // (under a roof: no snow on its boards)
    mat.defines = { NO_WEATHER: '' };
    const signs = new TimeSigns(root, mat), hold = new Group();
    hold.name = 'konsert-scen';
    root.add(hold);
    let stage: { meshes: Mesh[]; collider: number } | null = null, model: typeof import('./model.ts') | null = null, extra: { band: typeof import('./band.ts'); sound: typeof import('./sound.ts') } | null = null, coming = false, gone = false;
    let band: Band | null = null, sound: StageSound | null = null, lookIn = 0, tick = 0, dancers = 0;
    const fwd = new Vector3(), other = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };

    const build = () => {
        const R = rapier.rapier, world = rapier.world;
        if (!R || !world || !model) return;
        const at = [-1, 0, 1].flatMap((r) => [-1, 0, 1].map((a) => { const p = fromStage((r * DECK.w) / 2, (a * DECK.d) / 2); return heightAt(p.x, p.z); }));
        if (at.some((y) => y == null)) return;
        const y = Math.max(...at as number[]);
        hold.position.set(STAGE.x, y, STAGE.z); hold.rotation.y = STAGE.yaw;
        const floor = model.danceFloor((x, z) => { const p = fromStage(x, -z); return (heightAt(p.x, p.z) ?? y) - y; });
        const meshes = [new Mesh(model.stage(), mat), new Mesh(floor, mat), new Mesh(model.glasses(), shine)];
        meshes[0]!.castShadow = true; meshes[0]!.receiveShadow = meshes[1]!.receiveShadow = true;
        hold.add(...meshes);
        // solid all the way up: the stage is the band's
        const m = new MeshBuilder(), s = Math.sin(STAGE.yaw), c = Math.cos(STAGE.yaw);
        standingBox(m, STAGE.x, STAGE.z, y - 0.8, y + 4, DECK.w / 2 + 1, DECK.d / 2 + 0.05, c, -s, WARM);
        const tm = m.trimesh();
        stage = { meshes, collider: solidMesh(world, R, tm) };
        const over = fromStage(0, 0.6), out = fromStage(0, DECK.d / 2 + 2);
        addLamps('konsert', [{ x: over.x, y: y + 3.6, z: over.z, r: 7, k: 1 }, { x: out.x, y: y + 3.8, z: out.z, r: 9, k: 0.6 }]);
        konsertDrawn.stage = true;
    };
    const dropBand = () => { band?.dispose(); band = null; sound?.dispose(); sound = null; konsertDrawn.band = konsertDrawn.sound = null; };
    const drop = () => {
        dropBand();
        if (!stage) return;
        for (const m of stage.meshes) { m.removeFromParent(); m.geometry.dispose(); }
        dropCollider(rapier.world, stage.collider);
        removeLamps('konsert');
        stage = null; konsertDrawn.stage = false;
    };
    /** How many players dance before the stage: the lamps pulse for them, on every page alike. */
    const dancing = () => {
        let n = me.anim === 'dance' && byFloor(me.position.x, me.position.z) ? 1 : 0;
        const now = performance.now();
        for (const r of remotes.values()) if (r.kind === 'player' && r.samples.length) { poseAt(r, now, other); if (other.anim === 'dance' && byFloor(other.x, other.z)) n++; }
        return n;
    };

    useTimedFrame('konsert', (_, dt) => {
        const ms = serverNow(), px = me.position.x, pz = me.position.z;
        if ((lookIn -= dt) <= 0) {
            lookIn = 0.5;
            const c = concertBy(ms), d = farOff(px, pz), there = stands(c, ms);
            if (stage && (!there || d > DROP)) drop();
            else if (!stage && there && d < SEEN && !onStageSpot(px, pz)) {
                if (model) build();
                else if (!coming) { coming = true; void import('./model.ts').then((m) => { model = m; }).catch((e) => { console.warn(e); }).finally(() => { coming = false; }); }
            }
            root.visible = !!stage;
            if (stage) signs.keep('scen', SIGN.x, SIGN.z, SIGN.yaw, () => signText(ms));
            // the band and its sound: from a little before it begins
            const soon = !!stage && d < BAND_AT && ms > c.at - 30_000;
            if (soon) {
                played(c, true);
                if (!extra && !coming) { coming = true; void Promise.all([import('./band.ts'), import('./sound.ts')]).then(([b, s]) => { if (!gone) extra = { band: b, sound: s }; }).catch((e) => { console.warn(e); }).finally(() => { coming = false; }); }
            }
            const now = stageAt(ms, c), on = soon && now.what !== 'off';
            if (on && extra && band?.n !== c.n) { band?.dispose(); band = new extra.band.Band(c.n); hold.add(band.root); konsertDrawn.band = band; }
            if (!on && band) dropBand();
            if (on && extra && !sound && d < HEARD) konsertDrawn.sound = sound = new extra.sound.StageSound();
            dancers = on ? dancing() : 0;
        }
        if (!band) { if (shine.color.r !== WARM.r || light.night) shine.color.copy(WARM).multiplyScalar(0.55 + 0.45 * light.night); return; }
        const now = stageAt(ms), d = farOff(px, pz);
        if (d < BAND_AT) band.update(dt, now);
        // steady lamps; with somebody dancing they keep the beat with them
        const beat = dancers ? 0.65 + 0.35 * Math.abs(Math.sin(now.t * Math.PI)) : 1;
        shine.color.copy(WARM).lerp(GLOW, dancers ? 0.5 + 0.5 * Math.sin(now.t * Math.PI) : 0).multiplyScalar(beat);
        if (sound && (tick -= dt) <= 0) {
            tick = 0.25;
            three.camera?.getWorldDirection(fwd);
            sound.update(played(concertBy(ms)), ms, d, STAGE.x - px, STAGE.z - pz, fwd.x, fwd.z);
        }
    });
    ctx.onUnmounted(() => { gone = true; drop(); signs.dispose(); mat.dispose(); shine.dispose(); });
    return () => <primitive object={root} />;
});
