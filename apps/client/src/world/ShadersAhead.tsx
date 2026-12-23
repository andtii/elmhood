// Has the town's shaders made beside the game (shadersAhead.ts). First in the canvas.
import { component } from 'sigx';
import type { Scene, WebGLRenderer } from 'three';
import { useThree } from '@sigx/three';
import { tiles, useTimedFrame } from '../meter/timing.ts';
import { me, travel } from '../state.ts';
import { firstThings } from './firstShaders.ts';
import { setCanvas, shadersAhead } from './shadersAhead.ts';
import { slotsWait } from './slots.ts';
import { heightAt } from './terrain.ts';

/** ms a frame for starting them; while the player has no ground to see yet */
const SHARE = 5, URGENT = 40;
/** Behind the player's back one is asked for this often (ms), so none is made in the moment one turns round; when there was
 *  none, it is looked for again after so long. */
const BEHIND = 100, AGAIN = 1000;

export const ShadersAhead = component((ctx) => {
    const three = useThree(), gl = three.gl as unknown as WebGLRenderer;
    const it = shadersAhead(gl, three.scene as unknown as Scene);
    let first = true, next = 0, town: ReturnType<typeof firstThings> | null = null;
    useTimedFrame('shaders i förväg', () => {
        it.frame();
        if (!three.camera) return;
        // what is in the scene from the start but hidden until there is ground: the player's own figure
        if (first) { first = false; void it.all(three.scene as unknown as Scene); }
        // the town's longest, before there is any of it: once the sky lights the scene, which is part of every shader
        if (!town && (three.scene as unknown as Scene).environment) { town = firstThings(); void it.all(town.root); }
        const hurry = travel.target || heightAt(me.position.x, me.position.z) == null, t = performance.now();
        // never while there is ground on its way: that comes first
        if (hurry || tiles.coming || slotsWait()) next = t + AGAIN;
        else if (!it.waiting() && t > next) next = t + (it.behind() ? BEHIND : AGAIN);
        if (it.waiting()) it.step(three.camera, hurry ? URGENT : SHARE);
    });
    setCanvas(it);
    gl.domElement.addEventListener('webglcontextrestored', it.forget);
    ctx.onUnmounted(() => { gl.domElement.removeEventListener('webglcontextrestored', it.forget); it.forget(); it.stop(); setCanvas(null); town?.dispose(); });
    return () => null;
});
