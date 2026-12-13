// Two Guys' rooms, drawn unlit in the light of their own lamps (town-kit's lamplight.ts).
import { Color } from 'three';
import { bakeLamps, frameBox, LocalFrame, MeshBuilder, type RoomLamp } from '@elmhood/town-kit';
import { CEIL, CELLAR_CEIL, FLOOR, RAILS, shell } from './pub.ts';

const C = {
    floor: new Color('#a98a66'), wall: new Color('#8e4146'), ceil: new Color('#d8cfc0'),
    cFloor: new Color('#6a645f'), cWall: new Color('#57504d'), cCeil: new Color('#b5a997'),
    step: new Color('#8a6a48'), rise: new Color('#4a3a2c'), rail: new Color('#24262a'),
};

const WARM = [1.0, 0.86, 0.66] as const;

export function pubInside(f: LocalFrame) {
    const m = new MeshBuilder();
    shell(m, f, C);
    for (const [u0, u1, v0, v1] of RAILS) frameBox(m, f, u0, u1, v0, v1, FLOOR + 0.94, FLOOR + 1.0, C.rail);
    const lamps: RoomLamp[] = [];
    for (const u of [-28.6, -23.6]) for (const v of [15, 18.5, 22]) lamps.push({ at: f.P(u, v, CEIL - 0.5), reach: 5.5, light: WARM });
    for (const u of [-35, -31, -23, -18.5]) for (const v of [15, 18.5, 22]) lamps.push({ at: f.P(u, v, CELLAR_CEIL - 0.4), reach: 5, light: WARM });
    lamps.push({ at: f.P(-26.6, 16, CELLAR_CEIL - 0.4), reach: 5, light: WARM });
    return bakeLamps(m.geometry(), lamps, [0.34, 0.31, 0.29]);
}
