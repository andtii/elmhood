// What a bus shelter's frame, roof, bench and timetable are drawn with: as other things in the streets, but without snow under its roof, and with
// a lamp there in the dark. Its panes: shelterGlass.ts.
import { SHELTER_LAMP, UNDER_ROOF } from '@elmhood/town-kit';
import { litProp } from './litProp.ts';

const [low, high] = SHELTER_LAMP;
/** Each shelter's floor at y = 0 in its own frame (an InstancedMesh). */
export const shelterMaterial = litProp('shelter', `at.y > ${(low - 0.002).toFixed(3)} && at.y < ${(high + 0.002).toFixed(3)} && abs( at.z ) < 0.051 ? 1.0 : 0.0`, `if ( at.y < ${UNDER_ROOF.toFixed(2)} ) wxSnow = 0.0;`);
