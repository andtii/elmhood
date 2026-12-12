// On a touch screen only (App.tsx mounts it when TOUCH): while the screen is upright the camera sees
// wider (portrait.ts); turned sideways it is back to the desktop's angle. Left alone while a pinned
// photo camera (player/pin.ts) holds its own angle. Nothing in the world changes.
import { component } from 'sigx';
import { useFrame, useThree } from '@sigx/three';
import type { PerspectiveCamera } from 'three';
import { pin } from '../player/pin.ts';
import { portraitFov } from './portrait.ts';

export const Portrait = component(() => {
    const three = useThree();
    useFrame(() => {
        const cam = three.camera as PerspectiveCamera | undefined;
        if (pin.at || !cam?.isPerspectiveCamera) return;
        const fov = portraitFov(cam.aspect);
        if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    });
    return () => null;
});
