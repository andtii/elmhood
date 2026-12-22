import * as T from 'three';
import { POOL_HW as W, POOL_HL as L, POOL_HEAD_Y, POOL_POCKETS, poolRails, type Board, type PoolRun, type PoolSpot } from '@elmhood/protocol';
import { Parts, material } from '../games/table/parts.ts';
import { print } from '../games/table/print.ts';
import { showRoom, timber } from '../games/table/room.ts';
import { BED_Y as H } from './frame.ts';
import { LAMP_Z, type BallSet, type AimLine } from './model.ts';
import { pool } from './store.ts';

function wool(red: boolean) {
    const map = print(1024, 2048, g => {
        g.fillStyle = red ? '#74192a' : '#07514c';
        g.fillRect(0, 0, 1024, 2048);
        for (const z of LAMP_Z) {
            const y = 1024 + z * 1024;
            const light = g.createRadialGradient(512, y, 0, 512, y, 630);
            light.addColorStop(0, red ? '#ff8b6866' : '#68ffbb66');
            light.addColorStop(1, red ? '#b1282a00' : '#11bf8700');
            g.fillStyle = light;
            g.fillRect(0, 0, 1024, 2048);
        }
        // Woven nap, then the shadow just under the cushion noses.
        for (let i = 0; i < 2048; i += 3) {
            g.fillStyle = '#0017201c';
            g.fillRect(i, 0, 1, 2048);
            g.fillRect(0, i, 1024, 1);
        }
        for (let i = 0; i < 42; i++) {
            g.strokeStyle = '#0010180b';
            g.strokeRect(i, i, 1024 - i * 2, 2048 - i * 2);
        }
        g.fillStyle = '#e5fbd780';
        g.fillRect(0, 1024 + POOL_HEAD_Y * 1024 / L, 1024, 2);
        // A faint woven mill mark. The trees point across the short axis.
        g.translate(512, 1024);
        g.rotate(-Math.PI / 2);
        g.fillStyle = '#032e322d';
        for (const x of [-62, 0, 62]) {
            for (let i = 0; i < 3; i++) {
                const y = i * 26 - (x ? 54 : 86);
                g.beginPath(); g.moveTo(x, y); g.lineTo(x - 25 - i * 6, y + 56);
                g.lineTo(x + 25 + i * 6, y + 56); g.fill();
            }
        }
        g.font = 'bold 34px Georgia'; g.textAlign = 'center';
        g.fillText('Ä L M H U L T', 0, 102);
    });
    return new T.MeshBasicMaterial({ map });
}

function furniture(p: Parts, pub: string, red: boolean) {
    const f = p.fixed, oak = timber('#914929'), boards = timber('#4e2c22');
    const lip = material(red ? '#962435' : '#137260'), leather = material('#241516'), hole = material('#060409');
    const bed = p.mesh(f, new T.PlaneGeometry(W * 2, L * 2), wool(red), 0, 0, H);
    bed.rotation.x = -Math.PI / 2;
    for (let i = -16; i <= 16; i++) p.box(f, boards, i * .2, 0, 0, .198, 7, .04);
    const sign = new T.MeshBasicMaterial({ map: print(1024, 192, g => {
        g.fillStyle = '#0a2521'; g.fillRect(0, 0, 1024, 192);
        g.strokeStyle = '#bb935b'; g.lineWidth = 6; g.strokeRect(12, 12, 1000, 168);
        g.fillStyle = '#ffdda1'; g.font = 'bold 98px Georgia'; g.textAlign = 'center';
        g.fillText(pub.toUpperCase(), 512, 132, 920);
    }) });
    for (const s of [-1, 1]) {
        const plaque = p.mesh(f, new T.PlaneGeometry(1.42, .27), sign, 0, s * 2.865, .95);
        plaque.rotation.y = s === 1 ? Math.PI : 0;
        for (const x of [-1, 1]) {
            p.drum(f, p.brass, x, s * 2.78, 1.01, .16, .15, .065);
            p.drum(f, p.white, x, s * 2.78, .93, .12, .02);
            p.ring(f, p.brass, x, s * 2.78, .92, .148, .009);
        }
        p.box(f, leather, s * 3, 0, 1, .1, 6, 3);
        p.box(f, leather, 0, s * 3, 1, 6, .1, 3);
        for (let i = -15; i <= 15; i++) {
            p.box(f, boards, s * 2.93, i * .19, 1, .06, .18, 3);
            p.box(f, boards, i * .19, s * 2.93, 1, .18, .06, 3);
        }
        p.box(f, p.amber, s * 2.89, 0, 1.15, .02, 6, .014);
        p.box(f, p.amber, 0, s * 2.89, 1.15, 6, .02, .014);
    }
    p.box(f, leather, 0, 0, H - .1, W * 2 + .21, L * 2 + .21, .19, .06);
    for (const [x0, z0, x1, z1] of poolRails() as [number, number, number, number][]) {
        const side = x0 === x1, sign = Math.sign(side ? x0 : z0);
        const len = Math.hypot(x1 - x0, z1 - z0);
        const rail = (mat: T.Material, offset: number, width: number, y: number, height: number, extra: number, radius: number) => {
            const m = p.box(f, mat, (x0 + x1) / 2 + (side ? sign * offset : 0), (z0 + z1) / 2 + (side ? 0 : sign * offset), H + y, len + extra, width, height, radius);
            if (side) m.rotation.y = Math.PI / 2;
        };
        rail(lip, .022, .046, .016, .043, 0, .012);
        rail(oak, .087, .09, .006, .08, .045, .013);
        rail(p.brass, .053, .004, .046, .002, .023, .001);
        rail(p.brass, .12, .003, .046, .002, .023, .001);
        for (const k of [-1, 0, 1]) {
            const x = side ? sign * (W + .086) : k * W / 2;
            const z = side ? (z0 + z1) / 2 + k * L / 4 : sign * (L + .086);
            p.box(f, p.ivory, x, z, H + .047, .016, .016, .003).rotation.y = Math.PI / 4;
        }
    }
    for (const [x, z] of POOL_POCKETS as [number, number][]) {
        p.drum(f, leather, x, z, H + .01, .094, .061);
        p.ring(f, p.brass, x, z, H + .041, .082, .004);
        p.drum(f, hole, x, z, H + .039, .066, .006);
        p.ring(f, leather, x, z, H + .041, .068, .006);
    }
    const chalk = material('#58bce3');
    p.box(f, p.ivory, W + .09, -.35, H + .061, .031, .031, .03, .003);
    p.box(f, chalk, W + .09, -.35, H + .076, .03, .03, .006, .002);
    p.ring(f, p.ink, W + .09, -.35, H + .079, .006, .001);
    for (const z of LAMP_Z) {
        const light = new T.PointLight(0xffefd1, 1.2, 2.4);
        light.position.set(0, H + .88, z);
        p.scene.add(light);
    }
    p.scene.add(new T.HemisphereLight(0xffedd9, 0x684b43, 1.25));
    p.scene.environmentIntensity = .38;
    p.batch();
}

type Table = { board: Board; balls: BallSet; lines: AimLine; cue: T.Mesh; run: PoolRun | null };
export function room(gl: T.WebGLRenderer, town: T.Scene, table: Table) {
    const p = new Parts('#ffe3a2'), cam = new T.PerspectiveCamera(36, 1, .01, 12);
    furniture(p, table.board.name.replace(/^Biljard på /, ''), new T.Color(table.board.table?.cloth ?? '#1f6b45').r > .25);
    // Borrow the rolling atlas and guide buffers. Their lifetime belongs to the town.
    const porcelain = new T.MeshStandardMaterial({ map: (table.balls.mesh.material as T.MeshStandardMaterial).map, roughness: .12 });
    const balls = new T.Mesh(table.balls.mesh.geometry, porcelain);
    balls.frustumCulled = false;
    const guide = table.lines.group.clone(), cue = table.cue.clone();
    p.scene.add(balls, guide, cue);
    const shadow = new T.InstancedMesh(new T.PlaneGeometry(.145, .145).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0x001410, map: p.glow, transparent: true, depthWrite: false }), 16);
    shadow.frustumCulled = false;
    p.scene.add(shadow);
    const flash = p.flare(p.scene, '#ffd180', 0, 0, H + .06, .2, 0);
    const matrix = new T.Matrix4(), focus = new T.Vector3(), aim = new T.Vector3();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const restore = showRoom(gl, town, p.scene, cam);
    return {
        hit({ x, y: z, k, v }: PoolRun['hits'][number]) {
            const pot = k === 2;
            const jaw = k === 1 && POOL_POCKETS.some(([px, pz]) => Math.hypot(x - px!, z - pz!) < .15);
            if (!pot && !jaw && v < .7) return;
            flash.material.color.set(jaw ? '#ff9060' : pot ? '#ffe390' : '#b4ffed');
            if (reduced.matches) return;
            flash.position.set(x, H + .06, z);
            flash.scale.setScalar(pot ? .36 : jaw ? .25 : .14);
            flash.material.opacity = pot ? 1 : .55;
        },
        frame(dt: number, spots: PoolSpot[], cx: number, cy: number) {
            flash.material.opacity = Math.max(0, flash.material.opacity - dt * 3);
            cue.visible = guide.visible = table.cue.visible;
            cue.position.copy(table.cue.position); cue.quaternion.copy(table.cue.quaternion);
            let count = 0;
            for (const s of spots) shadow.setMatrixAt(count++, matrix.makeTranslation(s.x, H + .001, s.y));
            shadow.count = count; shadow.instanceMatrix.needsUpdate = true;
            cam.aspect = innerWidth / innerHeight;
            cam.updateProjectionMatrix();
            if (pool.aiming && !pool.top) {
                cam.up.set(0, 1, 0);
                cam.position.set(cx - pool.dx * .72, H + .29, cy - pool.dy * .72);
                cam.lookAt(cx + pool.dx * .34, H, cy + pool.dy * .34);
                return;
            }
            const upright = cam.aspect < 1;
            // Reserve the right rail for the power pull, including on narrow phones.
            const span = upright ? Math.max(1.76, .64 / (cam.aspect * (1 - 100 / innerWidth))) : Math.max(.9, 1.38 / cam.aspect);
            const distance = span / Math.tan(cam.fov * Math.PI / 360);
            const rolling = table.run?.balls.filter(b => b.hole < 0 && Math.hypot(b.vx, b.vy) > .05);
            const b = rolling?.length === 1 ? rolling[0] : null;
            aim.set(b ? b.x * .09 : 0, 0, b ? b.y * .08 : 0);
            if (pool.aiming || reduced.matches) focus.setScalar(0);
            else focus.lerp(aim, 1 - Math.exp(-dt * 5));
            cam.up.set(upright ? 0 : -1, 0, upright ? 1 : 0);
            cam.position.set(focus.x + (upright ? 0 : .18) * distance, H + distance, focus.z - (upright ? .12 : 0) * distance);
            cam.lookAt(focus.x, H, focus.z);
            cam.updateMatrixWorld();
        },
        point(ray: T.Raycaster, ndc: T.Vector2, plane: T.Plane, hit: T.Vector3): [number, number] | null {
            ray.setFromCamera(ndc, cam);
            plane.constant = -H;
            return ray.ray.intersectPlane(plane, hit) ? [hit.x, hit.z] : null;
        },
        dispose() {
            restore();
            p.scene.remove(balls, guide, cue);
            porcelain.dispose();
            shadow.dispose();
            p.dispose();
        },
    };
}
