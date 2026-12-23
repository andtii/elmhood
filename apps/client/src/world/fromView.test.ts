import { expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { BEHIND, fromView } from './fromView.ts';

it('counts what is behind the camera as farther', () => {
    const cam = new PerspectiveCamera();
    cam.position.set(100, 160, -50); cam.lookAt(200, 150, -50); cam.updateMatrixWorld();   // east, a little down
    expect(fromView(cam, [130, -10])).toBeCloseTo(50);
    expect(fromView(cam, [70, -10])).toBeCloseTo(50 + BEHIND);
});
