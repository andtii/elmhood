// Draws the tiles' landmarks (landmark.ts), near and far: made when the player comes within SHOW
// metres, gone beyond HIDE, whether or not the tile they stand in is loaded.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { Group, Vector3, type Fog, type PerspectiveCamera } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { distToTile, landmarkLoaders } from './tileIndex.ts';
import { HIDE, SHOW, reach, seenFromAfar, type Landmark } from './landmark.ts';
import { letGo } from './letGo.ts';
import { fitDetail } from './lod.ts';
import { onRedraw } from './redraw.ts';
import { inSlots } from './slots.ts';

type Made = { landmark: Landmark; built: ReturnType<Landmark['build']> };

export const Landmarks = component((ctx) => {
    const root = new Group(), three = useThree(), eye = new Vector3();
    root.name = 'landmarks';
    const made = new Map<string, Made>();
    /** tiles whose landmark is on its way (or, for a while, couldn't be had) */
    const busy = new Set<string>();
    /** frames in which to let go of the vertices, once drawn */
    let gone = false, acc = 1, fresh = 0;

    const away = (id: string) => distToTile(id, me.position.x, me.position.z);
    const build = (landmark: Landmark): Made => {
        const built = landmark.build();
        seenFromAfar(built.object, landmark.y);
        root.add(built.object);
        fresh = 3;
        return { landmark, built };
    };
    const drop = (id: string) => { const m = made.get(id); if (m) { root.remove(m.built.object); m.built.dispose(); made.delete(id); } };

    const come = async (id: string) => {
        busy.add(id);
        const { landmark } = await landmarkLoaders.get(id)!();
        await inSlots([() => { if (!gone && away(id) < HIDE) made.set(id, build(landmark)); }]);
        busy.delete(id);
    };

    useTimedFrame('landmärken', (_, dt) => {
        if (fresh > 0) { fresh--; letGo(root, (m) => (m.geometry.userData.wide ? 'shape' : 'all')); }
        acc += dt;
        if (acc < 0.3) return;
        acc = 0;
        for (const id of landmarkLoaders.keys()) {
            if (made.has(id)) { if (away(id) > HIDE) drop(id); } else if (!busy.has(id) && away(id) < SHOW) come(id).catch((e) => { console.error(`landmark of ${id}:`, e); setTimeout(() => busy.delete(id), 30_000); });
        }
        if (!made.size || !three.camera) return;
        three.camera.getWorldPosition(eye);
        const far = reach((three.scene.fog as Fog | null)?.far ?? Infinity);
        for (const { landmark: l, built } of made.values()) built.object.visible = Math.hypot(l.x - eye.x, l.z - eye.z) < far;
        fitDetail(root, three.camera as unknown as PerspectiveCamera, three.gl!.domElement!.height);
    });

    // the graphics card has lost everything (redraw.ts)
    const stopRedraw = onRedraw(() => inSlots([...made.keys()].map((id) => () => {
        const m = made.get(id);
        if (gone || !m) return;
        drop(id);
        made.set(id, build(m.landmark));
    })));
    ctx.onUnmounted(() => { gone = true; stopRedraw(); for (const id of [...made.keys()]) drop(id); });
    return () => <primitive object={root} />;
});
