// How the materials that don't follow the scene's lights by themselves (plants, figures, window
// glass) learn how light it is: uniforms they all share, set once a frame by Sky.tsx.
import { Color } from 'three';
import { Light } from './light.ts';

/** The light there is now (light.ts), set once a frame by Sky.tsx. */
export const light = new Light();

/** Light on plants' shaded side: 1 at noon (world/nature/materials.ts). */
export const plantLight = { value: new Color(1, 1, 1) };
/** Light on the flat-shaded figures, cars and buses: 1 at noon (kuller/material.ts). */
export const figureLight = { value: new Color(1, 1, 1) };
