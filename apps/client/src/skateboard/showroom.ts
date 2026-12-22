// The same meshes that stand at the rack, in the town's WebGL context.
import { Color, DirectionalLight, Group, HemisphereLight, Mesh, OrthographicCamera, Scene, type WebGLRenderer } from 'three';
import { showRoom } from '../games/table/room.ts';
import { boardOf } from './rig.ts';
import { HALF } from './model.ts';
import { BOARDS, type BoardKind } from './kinds.ts';
import { PRINTS } from './finishes.ts';

export function room(gl: WebGLRenderer, town: Scene, _rack: boolean) {
    const scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, .1, 30);
    camera.position.z = 6;
    const navy = new Color('#172337'), pale = new Color('#94a9bb');
    const key = new DirectionalLight('#fff4e2', 2.4), rim = new DirectionalLight('#c3eaff', 3.1);
    key.position.set(-4, 5, 6); rim.position.set(3, 2, -2);
    scene.add(key, rim, new HemisphereLight('#fffaff', '#c3c4db', 1.65));
    const restore = showRoom(gl, town, scene, camera);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const stands = PRINTS.map(() => {
        const g = new Group();
        scene.add(g);
        return g;
    });
    let last = '', time = 0;
    return {
        update(kind: BoardKind, design: number, dt: number) {
            const aspect = innerWidth / innerHeight, tall = aspect < 1;
            const bars = BOARDS[kind].bars;
            scene.background = bars ? pale : navy;
            if (last !== kind + design) {
                last = kind + design;
                time = 0;
                for (let n = 0; n < stands.length; n++) {
                    const stand = stands[n], slot = (design + n) % PRINTS.length;
                    const { parked, material } = boardOf(kind, slot);
                    stand.clear();
                    const mesh = new Mesh(parked, material);
                    if (bars) mesh.position.y = kind === 'bmx' ? -.5 : -.43;
                    else mesh.rotation.x = Math.PI / 2;
                    stand.add(mesh);
                }
            }
            if (!reduced.matches) time += dt;
            camera.left = -aspect; camera.right = aspect; camera.updateProjectionMatrix();
            const w = tall ? aspect * 1.85 : aspect * 1.18;
            const h = tall ? 1 : 1.58;
            const x = tall ? 0 : -aspect * .32, y = tall ? .32 : -.05;
            for (let n = 0; n < stands.length; n++) {
                const g = stands[n], side = n === 1 ? -1 : n === 2 ? 1 : 0;
                // Linger on the print, then turn past the laminated edge and grip.
                const turn = time * .83;
                const angle = n ? side * .36 : -.24 + turn - .7 * Math.sin(turn);
                const size = Math.min(h, w / (bars ? 1.65 : 1.12));
                g.position.set(x + side * size * (bars ? .53 : .32), y - (n ? .075 : 0), n ? -.72 : 0);
                g.rotation.set(.08, (bars ? 1.25 : Math.PI) + angle, bars ? -.1 : -.28, 'ZXY');
                g.scale.setScalar(size / (bars ? 1.3 : 2 * HALF[kind]) * (n ? .68 : 1));
                g.visible = !bars || !n;
            }
        },
        dispose: restore,
    };
}
