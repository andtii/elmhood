// The kinds that graze (grazers.ts). Plain data: another one is a line here, its model, and its species values (Grazers.tsx).
import { Color } from 'three';
import type { Grazer } from './grazers.ts';

const rgb = (r: number, g: number, b: number) => new Color(r, g, b);

export const COW: Grazer = {
    name: 'cow', share: 0.4, many: [5, 9], room: 11,
    // from the end of April to the middle of November, as cattle for meat are here
    out: ['04-25', '11-15'], young: { share: 0.3, scale: 0.58 },
    // as the model is, darker, paler, and nearly brown
    coats: [rgb(1, 1, 1), rgb(0.78, 0.74, 0.72), rgb(1.12, 1.1, 1.06), rgb(0.6, 0.58, 0.58)],
};
export const HORSE: Grazer = {
    name: 'horse', share: 0.3, many: [2, 4], room: 16,
    young: { share: 0.2, scale: 0.62, from: '05-10', to: '10-31' },
    // bay, dark bay, chestnut, dun, grey
    coats: [rgb(1, 1, 1), rgb(0.5, 0.47, 0.48), rgb(1.95, 1.4, 0.95), rgb(3.4, 4.4, 4), rgb(4, 8.6, 14.5)],
};
export const SHEEP: Grazer = {
    name: 'sheep', share: 0.3, many: [7, 12], room: 8,
    young: { share: 0.5, scale: 0.55, from: '04-10', to: '09-15' },
    // most of them white, a grey and a brown one among them
    coats: [rgb(1, 1, 1), rgb(1, 1, 1), rgb(0.94, 0.95, 0.97), rgb(1.02, 1, 0.95), rgb(0.42, 0.43, 0.46), rgb(0.27, 0.2, 0.16)],
};
export const GRAZERS: readonly Grazer[] = [COW, HORSE, SHEEP];
