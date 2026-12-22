// The portal to the flying game (portal.ts): an oval of golden roots with another world seen through it. Drawn within
// 450 m; the game behind it is game.ts, whose land is fetched when one goes in. One comes back into the town where one landed.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { Group, Mesh, PlaneGeometry, Vector3, type ShaderMaterial } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { takeMusic } from '../radio/ownMusic.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { teleport } from '../state.ts';
import { townRests, whenNear } from '../portalgame/portal.ts';
import { landsAt } from '../world/light/lightPlan.ts';
import { sayNoGround } from '../world/light/NoGround.tsx';
import { BACK, PORTAL } from './portal.ts';
import { flyg, flygPress } from './state.ts';

export const FlygPortal = component((ctx) => {
    const root = new Group(), eye = { value: new Vector3() }, three = useThree(); root.name = 'flyg-portal';
    let made: { skin: ShaderMaterial; drop(): void } | null = null, making = false, gone = false, t = 0;
    const make = async (g: number) => {
        making = true; // (the game's own code too: it is there when one steps in)
        try {
            const [{ loadModels, dropModels, partsOf }, { portalSkin }] = await Promise.all([import('./view/models.ts'), import('./view/air.ts'), import('./game.ts'), import('./sound.ts')]), M = await loadModels(['things']); if (gone) { dropModels(M); return; }
            const p = partsOf(M, 'portal'), skin = portalSkin(eye), geo = new PlaneGeometry(3, 4.6), pane = new Mesh(geo, skin); pane.position.y = 2.6; pane.renderOrder = 2; p.add(pane); p.position.set(PORTAL.x, g, PORTAL.z); p.rotation.y = PORTAL.yaw;
            p.traverse((o) => { const m = o as Mesh; if (m.isMesh && m !== pane) m.castShadow = m.receiveShadow = true; }); root.add(p); addLamps('flyg-portal', [{ x: PORTAL.x, y: g + 2.6, z: PORTAL.z, r: 14, k: 0.9 }]);
            made = { skin, drop() { root.clear(); geo.dispose(); skin.dispose(); dropModels(M); removeLamps('flyg-portal'); } };
        } catch (e) { console.warn('flyg: no portal', e); look.later(20); } finally { making = false; }
    };
    const drop = () => { made?.drop(); made = null; };

    const look = whenNear(PORTAL, { made: () => !!made || making, make: (g) => void make(g), drop });

    /** Out into the town where one landed; at the portal when one didn't, or where the town has no ground to stand on (a jump there would wait for ever). */
    const out = (at?: { x: number; z: number; yaw: number }) => {
        const to = at && landsAt(at.x, at.z) ? at : BACK; if (at && to !== at) sayNoGround();
        teleport(to.x, to.z, to.yaw, 'spot');
    };
    let game: { close(): void } | null = null, loading = false;
    const through = () => {
        if (flyg.open || loading) return; flyg.open = true; flyg.prompt = false; loading = true; const giveBack = takeMusic(), wake = townRests(three);
        const back = () => { game = null; flyg.open = false; giveBack(); wake(); };
        void import('./sound.ts').then(async ({ Sound }) => {
            const sound = new Sound(); sound.start(); // (before the rest is here: the music plays while it loads)
            try { const m = await import('./game.ts'); if (gone) { sound.close(); back(); return; } game = m.openFlyg((at) => { back(); out(at); }, sound); } catch (e) { sound.close(); throw e; }
        }).catch((e: unknown) => { console.error('flyg:', e); back(); }).finally(() => { loading = false; });
    };

    useTimedFrame('portal', (_s, dt) => {
        if (flygPress.pressed) { flygPress.pressed = false; through(); }
        look.tick(dt);
        if (made && !flyg.open) { t += dt; made.skin.uniforms.t!.value = t; if (three.camera) three.camera.getWorldPosition(eye.value); }
    });
    ctx.onUnmounted(() => { gone = true; game?.close(); drop(); });
    return () => <primitive object={root} />;
});
