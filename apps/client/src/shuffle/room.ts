import * as T from 'three';
import { SHUF_HW, SHUF_PUCKS, SHUF_R, SHUF_START, type ShufRun, type ShufSpot } from '@elmhood/protocol';
import { Parts, lit, material } from '../games/table/parts.ts';
import { showRoom, timber } from '../games/table/room.ts';
import { print } from '../games/table/print.ts';
import { markings, SIDE_COLOUR } from './model.ts';
import { guideLength } from './shot.ts';
import { shuf } from './store.ts';

// Hand-painted glassworks panorama on the cellar wall.
function mural() {
    return print(2048, 512, g => {
        const sky = g.createLinearGradient(0, 0, 0, 512);
        sky.addColorStop(0, '#11152f'); sky.addColorStop(.58, '#66458d'); sky.addColorStop(1, '#ff8156');
        g.fillStyle = sky; g.fillRect(0, 0, 2048, 512);
        g.fillStyle = '#ffcb78';
        g.beginPath(); g.arc(1024, 272, 179, 0, 2 * Math.PI); g.fill();
        for (let i = 0; i < 250; i++) g.fillRect(i * 113 % 2048, i * i % 230, 2, 2);
        for (let row = 0; row < 3; row++) {
            g.fillStyle = ['#553879', '#233960', '#10233c'][row]!;
            for (let i = 0; i < 95; i++) {
                const x = i * 22, y = 285 + row * 60 + 31 * Math.sin(i / 6 + row) - (i * 43 % 74);
                g.beginPath(); g.moveTo(x, y); g.lineTo(x - 53, 512); g.lineTo(x + 53, 512); g.fill();
            }
        }
        g.textAlign = 'center'; g.fillStyle = '#322347'; g.font = '900 62px Georgia';
        g.fillText('TWO GUYS', 1024, 248, 292);
    });
}

function cabinet(p: Parts, len: number) {
    const f = p.fixed, end = len / 2, oak = timber('#763732'), glass = material('#118da3', .38, .14);
    const fire = lit('#ff8040'), ice = lit('#52ffe8');
    p.scene.background = new T.Color('#13152b');
    p.scene.add(new T.HemisphereLight('#fff2ed', '#765290', 1.35));
    p.place(p.scene, new T.DirectionalLight('#ffdec0', 1.45), 1, -2, 4);
    p.box(f, p.ink, 0, 0, -.84, 9, 10, .05);
    p.mesh(f, new T.PlaneGeometry(8, 2), new T.MeshBasicMaterial({ map: mural() }), 0, -end - 1.65, .07);
    for (const sign of [-1, 1]) {
        // Kilns with concentric brick reveals and glowing fireboxes.
        const x = sign * 1.56;
        for (const [i, mat] of [oak, p.brass, p.dark, fire, p.amber, p.white].entries()) {
            p.drum(f, mat, x, -end - 1.51 + i * .044, -.08, .68 - .067 * i, .09).rotation.x = Math.PI / 2;
        }
        for (let i = -4; i <= 4; i++) p.box(f, p.ink, x + i * .098, -end - 1.21, -.19, .022, .04, .42);
        p.flare(f, '#ff6617', x, -end - 1.14, -.04, 2.8);
        p.box(f, p.dark, sign * 2.15, 0, 0, .12, len + 3, 3);
        for (let i = 0; i < 29; i++) {
            const z = -end - 1.2 + i * .24;
            p.drum(f, i % 4 ? glass : p.brass, sign * 2, z, .1, .085, 2, .085, 12);
            p.drum(f, i % 4 ? ice : fire, sign * 1.91, z, .1, .009, 1.9, .009, 6);
        }
        for (const z of [-end, 0, end]) {
            p.box(f, p.dark, sign * 1.41, z, -.59, .08, .08, .46);
            p.box(f, oak, sign * .96, z, -.35, 1.05, .025, .06, .01);
            for (let i = 0; i < 8; i++) {
                const bx = sign * (.6 + i * .108), h = .07 + .05 * Math.sin(i * 3.9);
                p.drum(f, glass, bx, z, -.26, .041, .125);
                p.drum(f, glass, bx, z, -.17, .041, .055, .018);
                p.drum(f, glass, bx, z, -.143 + h / 2, .018, h);
                p.ring(f, p.brass, bx, z, -.143 + h, .019, .003);
            }
        }
        p.box(f, oak, sign * .352, 0, -.038, .064, len + .32, .14, .012);
        p.box(f, p.brass, sign * .33, 0, .031, .005, len + .29, .004);
        p.box(f, ice, sign * .37, 0, .032, .003, len + .29, .002);
        p.box(f, oak, 0, sign * (end + .132), -.04, .66, .05, .138, .009);
        for (let i = 0; i <= len * 10; i++) {
            p.box(f, i % 5 ? p.brass : p.white, sign * .348, -end + i / 10, .033, i % 5 ? .012 : .026, .004, .002);
        }
    }
    p.box(f, p.ink, 0, 0, -.119, .72, len + .25, .118);
    p.box(f, oak, 0, 0, -.033, SHUF_HW * 2, len, .063, .004);
    const maple = timber('#e1a968');
    const map = print(512, 4096, g => {
        g.save(); g.rotate(Math.PI / 2);
        for (let i = 0; i < 8; i++) {
            g.drawImage(maple.map!.image as HTMLCanvasElement, 0, -512 + i * 64, 4096, 64);
            g.fillStyle = i % 2 ? '#ffebbe39' : '#7830100a';
            g.fillRect(0, -512 + i * 64, 4096, 64);
            g.fillStyle = '#4d302744'; g.fillRect(0, -512 + i * 64, 4096, 1);
        }
        g.restore();
        markings(g, len, 5);
        for (let i = 0; i < 42000; i++) {
            g.fillStyle = i % 3 ? '#fffcdfac' : '#77371761';
            g.fillRect(Math.random() * 512, Math.random() * 4096, 1.6, 1.6);
        }
    });
    maple.map!.dispose(); maple.map = map; maple.roughness = .24;
    p.mesh(f, new T.PlaneGeometry(SHUF_HW * 2, len), maple, 0, 0, 0).rotation.x = -Math.PI / 2;
    p.batch();
}

export function room(gl: T.WebGLRenderer, town: T.Scene, { len }: { len: number }) {
    const p = new Parts('#59ffff'), cam = new T.PerspectiveCamera(42, 1, .008, 15);
    cabinet(p, len);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const restore = showRoom(gl, town, p.scene, cam);
    const end = len / 2, start = end - SHUF_START;
    const steel = material('#eeeeff', .74, .22);
    const enamel = SIDE_COLOUR.map(c => new T.Color(c));
    const stripe = lit('#bde6f8');
    const shade = new T.MeshBasicMaterial({ color: '#260f08', transparent: true, opacity: .48, depthWrite: false });
    // Six draws for the full rack. The caps alone have per-instance colour.
    const body = new T.Group();
    function repeat(mesh: T.Mesh) {
        mesh.updateMatrix();
        const batch = new T.InstancedMesh(mesh.geometry.applyMatrix4(mesh.matrix), mesh.material, 2 * SHUF_PUCKS);
        batch.frustumCulled = false;
        p.scene.add(batch);
        return batch;
    }
    const lids = repeat(p.drum(body, material('#ffffff', .12, .16), 0, 0, .021, SHUF_R - .002, .009, SHUF_R - .005));
    const layers = [
        lids,
        repeat(p.drum(body, shade, .001, .002, .0005, SHUF_R * 1.06, .0003)),
        repeat(p.drum(body, steel, 0, 0, .009, SHUF_R, .016)),
        repeat(p.ring(body, stripe, 0, 0, .006, SHUF_R, .0008)),
        repeat(p.ring(body, p.chrome, 0, 0, .016, SHUF_R - .002, .002)),
        repeat(p.ring(body, p.white, 0, 0, .0255, .019, .00065)),
    ];
    const guide = p.box(p.scene, lit('#efffff'), 0, 0, .001, .006, 1, .001);
    const dust = new T.InstancedMesh(new T.SphereGeometry(.0019, 5, 3), p.white, 72);
    p.scene.add(dust); dust.frustumCulled = false;
    const matrix = new T.Matrix4();
    const spark = p.flare(p.scene, '#ffcb73', 0, 0, .04, .32, 0);
    let flash = -1000, follow = 0;
    return {
        point(ray: T.Raycaster, ndc: T.Vector2, plane: T.Plane, hit: T.Vector3): [number, number] | null {
            ray.setFromCamera(ndc, cam);
            plane.constant = 0;
            return ray.ray.intersectPlane(plane, hit) ? [hit.x, -hit.z] : null;
        },
        impact(run: ShufRun) {
            const puck = run.pucks.at(-1)!;
            spark.position.set(puck.x, .035, -puck.y);
            flash = performance.now();
        },
        frame(run: ShufRun | null, spots: ShufSpot[], aiming: boolean, side: number) {
            const now = performance.now(), puck = run?.pucks.at(-1);
            const aspect = innerWidth / innerHeight;
            // Keep the horizon level. The puck itself eases the dolly to rest.
            if (reduced.matches || aiming) follow = 0;
            else if (puck) follow = T.MathUtils.clamp((puck.y + start) / (len - SHUF_START), 0, 1);
            else if (!shuf.sentAt || performance.now() - shuf.sentAt > 5000) follow = 1;
            cam.aspect = aspect;
            cam.fov = Math.max(42, 2 * Math.atan(.38 / aspect) * 180 / Math.PI);
            cam.updateProjectionMatrix();
            cam.position.set(0, .54 + follow * .04, end + .83 - follow * (len - .03));
            cam.rotation.x = -.274 - .429 * T.MathUtils.smoothstep(follow, .15, .97);
            cam.updateMatrixWorld();
            guide.visible = aiming;
            if (aiming) {
                const d = guideLength(len, shuf.x, shuf.dx, shuf.dy);
                guide.scale.z = d;
                guide.position.set(shuf.x + d * shuf.dx / 2, .001, start - d * shuf.dy / 2);
                guide.rotation.y = -Math.atan2(shuf.dx, shuf.dy);
            }
            const list = run ? run.pucks : spots;
            let count = 0;
            for (let i = 0; i < list.length + Number(aiming); i++) {
                if (run && !run.pucks[i]?.on) continue;
                const s = list[i];
                matrix.makeTranslation(s?.x ?? shuf.x, 0, s ? -s.y : start);
                for (const layer of layers) layer.setMatrixAt(count, matrix);
                lids.setColorAt(count++, enamel[s?.side ?? side]!);
            }
            for (const layer of layers) {
                layer.count = count;
                layer.instanceMatrix.needsUpdate = true;
            }
            if (lids.instanceColor) lids.instanceColor.needsUpdate = true;
            spark.material.opacity = reduced.matches ? 0 : Math.max(0, 1 - (now - flash) / 220);
            dust.count = 0;
            if (!reduced.matches && puck?.on) {
                for (let i = 0; i < 72; i++) {
                    const t = (i / 72 + now / 310) % 1;
                    const x = puck.x - puck.vx * t * .24 + (i % 2 ? 1 : -1) * (.024 + .023 * t * Math.sin(i));
                    const z = -puck.y + puck.vy * t * .24;
                    if (z > start) continue;
                    const r = (1 - t) * Math.min(1, puck.vy * 2);
                    dust.setMatrixAt(dust.count++, matrix.makeScale(r, r, r).setPosition(x, .003 + r * t * .035, z));
                }
                dust.instanceMatrix.needsUpdate = true;
            }
        },
        dispose() {
            restore();
            for (const layer of layers) layer.dispose();
            dust.dispose(); p.dispose();
        },
    };
}
