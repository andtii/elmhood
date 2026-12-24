// Cows as grazers (grazers.ts). Plain data.
import { Color } from 'three';
import type { Grazer } from './grazers.ts';

/** As the model is, darker, paler, and nearly brown. */
const COATS = [new Color(1, 1, 1), new Color(0.78, 0.74, 0.72), new Color(1.12, 1.1, 1.06), new Color(0.6, 0.58, 0.58)];
/** Out from the end of April to the middle of November, as cattle for meat are here. */
export const COW: Grazer = { name: 'cow', many: [5, 9], young: 0.3, youngScale: 0.58, out: ['04-25', '11-15'], room: 11, coats: COATS };
