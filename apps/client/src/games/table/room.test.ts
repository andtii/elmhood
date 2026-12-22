import { expect, it } from 'vitest';
import { PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { showRoom } from './room.ts';

it('uses the game exposure only while drawing the room, even on an interrupted frame', () => {
    const town = new Scene(), room = new Scene(), preview = new Scene();
    const eye = new PerspectiveCamera(), view = new PerspectiveCamera();
    const render = (scene: Scene, camera: PerspectiveCamera) => {
        expect(camera).toBe(scene === room ? view : eye);
        expect(gl.toneMappingExposure).toBe(scene === room ? 0.86 : 0.5);
        if (scene === room) throw new Error('interrupted');
    };
    const gl = { render, toneMappingExposure: 0.5 } as unknown as WebGLRenderer;
    const restore = showRoom(gl, town, room, view, 0.86);
    gl.render(preview, eye);
    expect(() => gl.render(town, eye)).toThrow('interrupted');
    expect(gl.toneMappingExposure).toBe(0.5);
    restore();
    expect(gl.render).toBe(render);
});
