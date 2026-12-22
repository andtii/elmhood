import * as T from 'three';
import type { SportRules, TeamEvent } from '@elmhood/sports';
import { Model } from '../world/model.ts';
import { halo } from '../games/table/print.ts';
import { showRoom } from '../games/table/room.ts';
import { surface, type Pitch } from './pitch.ts';

function goalie(ice: boolean) {
    const m = new Model();
    for (const side of [-1, 1]) {
        m.oval('#142436', [side * .19, .48, -.16], [.19, .2, .28]);
        m.oval('#47bdb9', [side * .19, .51, -.355], [.16, .15, .09]);
        m.oval('#142436', [side * .38, .84, -.12], [.12, .14, .14]);
    }
    m.oval('#152e41', [0, 1.57, .025], [.3, .31, .3], undefined, 1);
    m.oval('#293746', [0, 1.53, -.215], [.25, .22, .1]);
    for (let i = -2; i <= 2; i++) {
        m.stick('#e3ebe3', [-.21, 1.51 + i * .06, -.31], [.21, 1.51 + i * .06, -.31], .012);
        m.stick('#e3ebe3', [i * .08, 1.35, -.31], [i * .08, 1.68, -.31], .01);
    }
    if (ice) {
        for (const side of [-1, 1]) {
            m.block('#edf5ff', [side * .28, .58, -.37], [.43, .52, .22], [0, 0, side * .28]);
            m.block('#26448c', [side * .28, .55, -.49], [.39, .09, .04], [0, 0, side * .28]);
        }
        m.stick('#2b3544', [.43, 1.15, -.16], [.55, .4, -.62], .04);
        m.block('#fff4d8', [.27, .42, -.62], [.65, .12, .07]);
    }
    return m.mesh();
}

export function indoor(gl: T.WebGLRenderer, town: T.Scene, pitch: Pitch, rules: SportRules,
    map: T.Texture, shell: ReturnType<Model['mesh']>, blade: ReturnType<Model['mesh']>, hit: (e: TeamEvent) => boolean) {
    const ice = !!rules.glide;
    const { mesh, nets, field } = pitch;
    const parent = field.parent!;
    const hall = new T.Scene();
    hall.name = 'courts';
    hall.background = new T.Color(ice ? '#08112c' : '#bfe9f3');
    const light = new T.DirectionalLight(ice ? '#dbf3ff' : '#fff0d6', 1.75);
    light.position.set(-4, 9, 3);
    const mask = goalie(ice);
    hall.add(mesh, nets, field, new T.HemisphereLight('#f0ffff', ice ? '#b9bbfa' : '#ffdec6', 1.85), light);
    field.add(shell);
    const restore = showRoom(gl, town, hall);
    const game = surface(pitch, map, rules.goalH, hit, true, ice);
    const shade = new T.InstancedMesh(new T.PlaneGeometry(1.7, 1.25).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ map: halo(), color: '#001828', transparent: true, depthWrite: false }), rules.team * 2 + 2);
    shade.frustumCulled = false;
    field.add(shade);
    const matrix = new T.Matrix4();
    return {
        ...game,
        kit(keeper: boolean) { return (keeper ? mask : blade).clone(); },
        shadow(i: number, x: number, z: number) {
            shade.setMatrixAt(i, matrix.makeTranslation(x, .011, z));
            if (i === 0) shade.instanceMatrix.needsUpdate = true;
        },
        dispose() {
            restore();
            game.dispose();
            field.remove(shell, shade);
            for (const part of [shell, mask, blade]) { part.geometry.dispose(); part.material.dispose(); }
            shade.geometry.dispose(); shade.material.map?.dispose(); shade.material.dispose(); shade.dispose();
            parent.add(field, mesh, nets);
        },
    };
}
