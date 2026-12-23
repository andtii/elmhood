// Draws the bushes set out by hand (kitBushes.ts), those of all the loaded tiles in one go: a few draw calls for the whole town.
import { component } from 'sigx';
import { Group } from 'three';
import { useTimedFrame } from '../../meter/timing.ts';
import { allKitBushes, kitBushes } from './kitBushes.ts';
import { buildBushes } from './trees.ts';

/** They are drawn no farther off than this (m): one a metre high is then a few pixels. */
const FAR = 160;

export const KitBushes = component((ctx) => {
    const root = new Group();
    root.name = 'bushes by hand';
    let version = 0, still = 0, drawn: ReturnType<typeof buildBushes> = null;
    const clear = () => { if (drawn) { root.remove(drawn.object); drawn.dispose(); drawn = null; } };
    useTimedFrame('nature', (_, dt) => {
        // (a tile sets its out one after another: once no more come)
        if (version === kitBushes.version) return;
        still += dt;
        if (still < 0.4) return;
        still = 0; version = kitBushes.version;
        clear();
        const list = allKitBushes(), xs = list.map((b) => b.x), zs = list.map((b) => b.z);
        drawn = buildBushes({ bounds: { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) } }, list, FAR);
        if (drawn) root.add(drawn.object);
    });
    ctx.onUnmounted(clear);
    return () => <primitive object={root} />;
});
