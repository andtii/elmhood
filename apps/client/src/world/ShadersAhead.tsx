// Has the town's shaders made beside the game, and its large pictures sent one a frame (shadersAhead.ts). First in the canvas.
import { component } from 'sigx';
import type { Scene, WebGLRenderer } from 'three';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { me, travel } from '../state.ts';
import { setCanvas, shadersAhead } from './shadersAhead.ts';
import { heightAt } from './terrain.ts';

/** ms a frame for starting them; while the player has no ground to see yet */
const SHARE = 5, URGENT = 40;

export const ShadersAhead = component((ctx) => {
    const three = useThree(), gl = three.gl as unknown as WebGLRenderer;
    const it = shadersAhead(gl, three.scene as unknown as Scene);
    let first = true;
    useTimedFrame('shaders i förväg', () => {
        if (!three.camera) return;
        // what is in the scene from the start but hidden until there is ground: the player's own figure
        if (first) { first = false; void it.all(three.scene as unknown as Scene); }
        const hurry = !!travel.target || heightAt(me.position.x, me.position.z) == null;
        it.frame(hurry);
        if (it.waiting()) it.step(three.camera, hurry ? URGENT : SHARE);
    });
    setCanvas(it);
    gl.domElement.addEventListener('webglcontextrestored', it.forget);
    ctx.onUnmounted(() => { gl.domElement.removeEventListener('webglcontextrestored', it.forget); it.forget(); it.stop(); setCanvas(null); });
    return () => null;
});
