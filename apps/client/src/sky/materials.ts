// How the materials that don't follow the scene's lights by themselves (plants, figures, window
// glass) learn how light it is: uniforms they all share, set once a frame by Sky.tsx.
import { Color, Vector2, Vector4 } from 'three';
import { Light } from './light.ts';

/** The light there is now (light.ts), set once a frame by Sky.tsx. */
export const light = new Light();

/** The season (season.ts): leaves, autumn, fresh, dull grass. */
export const seasonLook = { value: new Vector4(1, 0, 0, 0) };
/** x: seconds (wrapped), y: how far the wind bends a tree top, metres (world/nature/materials.ts). */
export const windSway = { value: new Vector2() };
/** The colour of the sky's light on plants. */
export const AMBIENT_SKY = new Color('#b9cfe6');
/** Light on plants' shaded side: 1 at noon (world/nature/materials.ts). */
export const plantLight = { value: new Color(1, 1, 1) };
/** The sky's light on the land far off (world/mid/BlockLayer.tsx), whose material takes none by itself: without it whatever
 *  is turned from the sun there is black. */
export const farLight = { value: new Color(0, 0, 0) };
/** What the water out there shows of the sky low down, beside its own dark colour: as much as the near water has of it some hundred
 *  metres off (world/water/material.ts), so that the two meet with no bright line at dusk. */
export const farWater = { value: new Color(0, 0, 0) };
export const WATER_SHOWS = 0.4;
/** Light on the flat-shaded figures, cars and buses: 1 at noon (kuller/material.ts). */
export const figureLight = { value: new Color(1, 1, 1) };
