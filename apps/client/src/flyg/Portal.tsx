// The portal to the flying game (portal.ts): an oval of golden roots with another world seen through it. Drawn within
// 450 m; the game behind it is game.ts, whose land is fetched when one goes in. One comes back into the town where one landed.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { Group, Mesh, PlaneGeometry, Vector3, type ShaderMaterial } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { takeMusic } from '../radio/ownMusic.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { me, teleport } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { BACK, PORTAL } from './portal.ts';
import { flyg, flygPress } from './state.ts';

const NEAR = 450, DROP = 520;

export const FlygPortal = component((ctx) => {
    const root = new Group(), eye = { value: new Vector3() }, three = useThree(); root.name = 'flyg-portal';
    let made: { skin: ShaderMaterial; drop(): void } | null = null, making = false, gone = false, lookIn = 0, t = 0;
    const make = async (g: number) => {
        making = true; // (the game's own code too: it is there when one steps in)
        try {
            const [{ loadModels, dropModels, partsOf }, { portalSkin }] = await Promise.all([import('./view/models.ts'), import('./view/air.ts'), import('./game.ts'), import('./sound.ts')]), M = await loadModels(['things']); if (gone) { dropModels(M); return; }
            const p = partsOf(M, 'portal'), skin = portalSkin(eye), geo = new PlaneGeometry(3, 4.6), pane = new Mesh(geo, skin); pane.position.y = 2.6; pane.renderOrder = 2; p.add(pane); p.position.set(PORTAL.x, g, PORTAL.z); p.rotation.y = PORTAL.yaw;
            p.traverse((o) => { const m = o as Mesh; if (m.isMesh && m !== pane) m.castShadow = m.receiveShadow = true; }); root.add(p); addLamps('flyg-portal', [{ x: PORTAL.x, y: g + 2.6, z: PORTAL.z, r: 14, k: 0.9 }]);
            made = { skin, drop() { root.clear(); geo.dispose(); skin.dispose(); dropModels(M); removeLamps('flyg-portal'); } };
        } catch (e) { console.warn('flyg: no portal', e); lookIn = 20; } finally { making = false; }
    };
    const drop = () => { made?.drop(); made = null; };

    let game: { close(): void } | null = null, loading = false;
    const rest = () => {
        const gl = three.gl!, render = gl.render;
        const still: typeof render = (scene, camera) => { if (scene !== three.scene) render.call(gl, scene, camera); };
        gl.render = still;
        return () => { if (gl.render === still) gl.render = render; };
    };
    const through = () => {
        if (flyg.open || loading) return; flyg.open = true; flyg.prompt = false; loading = true; const giveBack = takeMusic(), wake = rest();
        const back = () => { game = null; flyg.open = false; giveBack(); wake(); };
        void import('./sound.ts').then(async ({ Sound }) => {
            const sound = new Sound(); sound.start(); // (before the rest is here: the music plays while it loads)
            try { const m = await import('./game.ts'); if (gone) { sound.close(); back(); return; } game = m.openFlyg((at) => { back(); if (at) teleport(at.x, at.z, at.yaw, 'spot'); else teleport(BACK.x, BACK.z, BACK.yaw, 'spot'); }, sound); } catch (e) { sound.close(); throw e; }
        }).catch((e: unknown) => { console.error('flyg:', e); back(); }).finally(() => { loading = false; });
    };

    useTimedFrame('portal', (_s, dt) => {
        if (flygPress.pressed) { flygPress.pressed = false; through(); }
        lookIn -= dt;
        if (lookIn <= 0) { lookIn = 0.5; const d = Math.hypot(PORTAL.x - me.position.x, PORTAL.z - me.position.z); if (d > DROP) drop(); else if (!made && !making && d < NEAR) { const g = heightAt(PORTAL.x, PORTAL.z); if (g != null) void make(g); } }
        if (made && !flyg.open) { t += dt; made.skin.uniforms.t!.value = t; if (three.camera) three.camera.getWorldPosition(eye.value); }
    });
    ctx.onUnmounted(() => { gone = true; game?.close(); drop(); });
    return () => <primitive object={root} />;
});
