// What a crossing's posts and booms are painted with: the red and the yellow are the road signs' sheet and shine back at one's own lamps, the grey isn't.
import { reflective } from '../sky/reflex.ts';
import { propMaterial } from '../world/nature/materials.ts';

/** The grey, the black and the white have no colour of their own: how far a pixel's strongest is from its weakest tells them apart. */
export const crossingPaint = () => reflective(propMaterial(0.45), 'step( 0.3, max( vColor.r, max( vColor.g, vColor.b ) ) - min( vColor.r, min( vColor.g, vColor.b ) ) )');
