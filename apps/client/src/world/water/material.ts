// The game's one water material: lit by the scene (the sun, the moon, the sky's light, so it darkens at
// night), the sky reflected by the image-based light, no snow or puddles on it, no discard and no
// reflection pass (AGENTS.md section 29). Drawn after the ground and before the far layer's blocks.
import { Color, MeshStandardMaterial } from 'three';

let made: MeshStandardMaterial | null = null;

/** Draw order of water: after the ground it lies in (0), before what is seen through haze far off. */
export const WATER_ORDER = 1;

export function waterMaterial(): MeshStandardMaterial {
    if (!made) {
        made = new MeshStandardMaterial({ color: new Color('#2f5a73'), roughness: 0.12, metalness: 0.0, envMapIntensity: 1.1 });
        made.defines = { ...(made.defines ?? {}), NO_WEATHER: '' };
        made.name = 'water';
    }
    return made;
}
