// One of the sawmill's halls east of Eneryda (OSM w430160683): sheet metal under a flat roof, drawn from the
// data; colours guessed. See refs.md.
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { hall, hallCollider } from '../../sawmill.ts';

export const collider = hallCollider;

export default detail('sawmill w430160683', (s) => hall(s, [13609.8, -16741.3]));
