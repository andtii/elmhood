// The light in kommunhuset's lobby: the scene's own light is the sky's, blue and through the walls,
// so the room works out its own from where a surface is: eight lamps in the ceiling, what the white
// walls throw back, corners a little darker, and daylight by the windows. No light sources, no
// shadow map: it costs the pixels of the room only.
import { Matrix4, MeshBasicMaterial, Vector2, Vector3 } from 'three';
import type { LocalFrame } from '@elmhood/town-kit';
import { environment } from '../../../../../apps/client/src/sky/environment.ts';
import { ROOM } from './hall.ts';

/** The ceiling's lamps (x, z in the room). */
export const LAMPS = [[-5.6, 0.6], [-5.6, -2.4], [-2.2, 2.6], [-1.6, -2.6], [2.2, -2.6], [2.6, 2.6], [5.6, -2.4], [5.6, 1.6]] as const;

/** How light it is by the windows: 1 on a bright day. */
const day = { value: 1 };

/** A room's lamps and size: the lobby's, or Historiken's (historiken.ts). */
export type RoomLight = { lamps: readonly (readonly [number, number])[]; hw: number; hd: number; key: string };
const LOBBY: RoomLight = { lamps: LAMPS, hw: ROOM.hw, hd: ROOM.hd, key: 'idéverkstan' };

/** For the room's own surfaces: vertex colours, lit by the room (r: the room's frame, its middle at the floor's). */
export function roomMaterial(r: LocalFrame, room: RoomLight = LOBBY): MeshBasicMaterial {
    const { lamps } = room;
    const mat = new MeshBasicMaterial({ vertexColors: true });
    // world -> room: x along the front, y above the floor, z towards the square
    const [ox, oy, oz] = r.P(0, 0, ROOM.floor), ax = r.N(1, 0, 0), az = r.N(0, 1, 0);
    const toRoom = new Matrix4().makeBasis(new Vector3(...ax), new Vector3(0, 1, 0), new Vector3(...az)).setPosition(ox, oy, oz).invert();
    mat.onBeforeCompile = (s) => {
        s.uniforms.uRoom = { value: toRoom };
        s.uniforms.uLamps = { value: lamps.map(([x, z]) => new Vector2(x, z)) };
        s.uniforms.uDay = day;
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nuniform mat4 uRoom;\nvarying vec3 vRoom;\nvarying vec3 vRoomN;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = (uRoom * modelMatrix * vec4(position, 1.0)).xyz;\nvRoomN = mat3(uRoom) * mat3(modelMatrix) * normal;');
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>
uniform vec2 uLamps[${lamps.length}];
uniform float uDay;
varying vec3 vRoom;
varying vec3 vRoomN;
vec3 roomLight() {
    vec3 n = normalize(vRoomN), p = vRoom;
    float lamps = 0.0;
    for (int i = 0; i < ${lamps.length}; i++) {
        vec3 d = vec3(uLamps[i].x, ${ROOM.height.toFixed(2)}, uLamps[i].y) - p;
        float l = length(d);
        lamps += max(0.0, dot(n, d) / l) * smoothstep(0.1, 0.9, d.y / l) / (1.0 + 0.55 * l * l);
    }
    // what comes back from the walls: less by the floor, and less close to where two meet
    vec3 e = vec3(${room.hw.toFixed(2)} - abs(p.x), min(p.y, ${ROOM.height.toFixed(2)} - p.y), ${room.hd.toFixed(2)} - abs(p.z));
    vec3 k = mix(1.0 - 0.2 * exp(-max(e, 0.0) * 2.6), vec3(1.0), abs(n));
    float back = (0.6 + 0.06 * n.y + 0.05 * n.x) * k.x * k.y * k.z;
    // daylight through the front: on what faces it, and on the floor by it
    float front = uDay * (0.3 * max(0.0, n.z) + 0.16 * max(0.0, n.y)) * smoothstep(-6.0, 4.5, p.z);
    return 1.75 * (vec3(1.0, 0.975, 0.94) * (back + 0.62 * lamps) + vec3(0.92, 0.97, 1.0) * front);
}`)
            .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= roomLight();');
    };
    mat.customProgramCacheKey = () => room.key;
    return mat;
}

/** Once a frame while the room is drawn. */
export function followDay() { day.value = environment.daylight; }
