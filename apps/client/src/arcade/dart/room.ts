import * as T from 'three';
import { joined, painted, placed, rod } from '../../world/painted.ts';
import { CX, CY, drawFields, RB, type Rings, SECTORS } from '../games/dartCard.ts';
import { rng } from '../games/kit.ts';

const tau = Math.PI * 2;
const brass = '#da9c48', dark = '#162321';
const disk = (r: number, depth: number) => new T.CylinderGeometry(r, r, depth, 144).rotateX(Math.PI / 2);
const hoop = (r: number, width: number) => new T.TorusGeometry(r, width, 8, 160);
const polar = (a: number, r: number, z: number) => new T.Vector3(Math.sin(a) * r, Math.cos(a) * r, z);

// One texel grid for the sisal fibres and the painted numbers. The metal spider
// above the face uses the very same radii and angles as the scoring function.
function finish(rings?: Rings) {
    const wood = !rings;
    const canvas = document.createElement('canvas'), size = wood ? 1024 : 2048;
    canvas.width = canvas.height = size;
    const c = canvas.getContext('2d')!, random = rng(42);
    c.scale(size / 256, size / 256);
    c.translate(128, 128);
    if (wood) {
        for (let x = -128; x < 128; x += 32) {
            c.fillStyle = random() > .5 ? '#743c24' : '#61301e';
            c.fillRect(x, -128, 32, 256);
            c.fillStyle = '#281713';
            c.fillRect(x, -128, .8, 256);
            c.fillStyle = '#bc7c49';
            c.fillRect(x + .8, -128, .4, 256);
            for (let j = 0; j < 140; j++) {
                const u = x + random() * 32;
                c.strokeStyle = random() > .55 ? '#ffc57921' : '#210d0a40';
                c.lineWidth = random() * .48;
                c.beginPath(); c.moveTo(u, -128);
                c.bezierCurveTo(u + 6, -40, u - 7, 40, u, 128); c.stroke();
            }
        }
    } else {
        c.fillStyle = '#111a19'; c.fillRect(-128, -128, 256, 256);
        c.save(); c.translate(-CX, -CY); drawFields(c, 0, 1, rings); c.restore();
        SECTORS.forEach((n, i) => {
            const a = i * tau / 20 - tau / 4;
            c.fillStyle = '#fff1c8'; c.font = 'bold 12px Georgia, serif';
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(String(n), 110 * Math.cos(a), 110 * Math.sin(a));
        });
    }
    const pixels = c.getImageData(0, 0, size, size);
    for (let i = 0; i < pixels.data.length; i += 4) {
        const d = (random() - .5) * (wood ? 16 : 40);
        for (let k = i; k < i + 3; k++) pixels.data[k] = pixels.data[k]! + d;
    }
    c.putImageData(pixels, 0, 0);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    if (wood) { map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(4, 2); }
    return map;
}

function wires(rings: Rings) {
    const parts = [...Object.values(rings), 1].map(r => painted(hoop(RB * r, .38).translate(0, 0, .1), '#e6c797'));
    for (let i = 0; i < 20; i++) {
        const a = tau * (i + .5) / 20;
        parts.push(painted(rod(polar(a, RB * rings.outer, .15), polar(a, RB, .15), .36), '#e1cda8'));
    }
    return joined(parts);
}

export function room(scene: T.Scene, initial: Rings) {
    const wood = finish();
    let current = initial, face = finish(initial);
    const panel = new T.Mesh(new T.PlaneGeometry(1200, 600), new T.MeshStandardMaterial({ map: wood }));
    panel.position.z = -36;
    // Clip the square print to the rim.
    const circle = new T.CircleGeometry(119, 160);
    const uv = circle.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - .5) * 119 / 128 + .5, (uv.getY(i) - .5) * 119 / 128 + .5);
    const print = new T.Mesh(circle, new T.MeshStandardMaterial({ map: face }));
    print.receiveShadow = panel.receiveShadow = true;
    scene.add(panel, print);
    const metal: T.BufferGeometry[] = [], bulbs: T.BufferGeometry[] = [];
    function part(shape: T.BufferGeometry, colour: string, z: number, x = 0, y = 0) {
        metal.push(painted(shape.translate(x, y, z), colour));
    }
    part(disk(153, 10), '#332219', -30);
    part(disk(147, 6), '#075146', -22);
    part(disk(123, 18), dark, -10);
    for (const r of [152, 147, 126, 120]) part(hoop(r, r === 120 ? 2 : 1.4), brass, r === 120 ? -1 : -18);
    const spider = new T.Mesh(wires(initial), new T.MeshStandardMaterial({ vertexColors: true, metalness: .48, roughness: .32 }));
    spider.castShadow = true;
    scene.add(spider);
    const lamps = new T.InstancedMesh(new T.SphereGeometry(2, 10, 8), new T.MeshBasicMaterial(), 60);
    const matrix = new T.Matrix4(), tint = new T.Color();
    scene.add(lamps);
    for (let i = 0; i < lamps.count; i++) {
        const p = polar(tau * i / 60, 136, -17);
        part(new T.SphereGeometry(3, 10, 8), brass, p.z, p.x, p.y);
        lamps.setMatrixAt(i, matrix.makeTranslation(p.x, p.y, -14.8));
    }
    for (const y of [-167, 167]) {
        part(new T.BoxGeometry(1100, 12, 9), '#39231b', -31, 0, y);
        part(new T.BoxGeometry(1100, 1.5, 2), brass, -26, 0, y);
    }
    for (const side of [-1, 1]) {
        const x = side * 199;
        part(new T.BoxGeometry(24, 126, 9), dark, -31, x);
        for (const k of [-1, 1]) {
            part(new T.BoxGeometry(1, 126, 2), brass, -26, x + k * 11);
            part(new T.CylinderGeometry(11, 11, 10), brass, -14, x, k * 44);
            part(new T.SphereGeometry(6), brass, -14, x, k * 51);
        }
        bulbs.push(painted(new T.CylinderGeometry(8, 8, 80).translate(x, 0, -14), '#ffdf95'));
        for (let j = -2; j <= 2; j++) part(new T.CylinderGeometry(9, 9, 1), brass, -14, x, j * 15);
        const light = new T.PointLight(0xff943a, 9700, 204);
        light.position.set(x, 15, 17); scene.add(light);
    }
    const frame = new T.Mesh(joined(metal), new T.MeshStandardMaterial({ vertexColors: true, metalness: .48, roughness: .32 }));
    frame.castShadow = frame.receiveShadow = true;
    scene.add(frame, new T.Mesh(joined(bulbs), new T.MeshBasicMaterial({ vertexColors: true })));
    const sun = new T.DirectionalLight(0xffedd5, 2.25);
    sun.position.set(-120, 200, 320);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -175, right: 175, top: 175, bottom: -175, far: 680 });
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.00035;
    scene.add(sun, new T.HemisphereLight(0xfff6e5, 0xacc7d9, 1.38));
    return {
        setRings(rings: Rings) {
            if (current === rings) return;
            current = rings;
            face.dispose();
            print.material.map = face = finish(rings);
            spider.geometry.dispose();
            spider.geometry = wires(rings);
        },
        light(time: number, power: number, impact: number) {
            for (let i = 0; i < lamps.count; i++) {
                const chase = Math.pow(.5 + .5 * Math.cos(i * tau / 15 - time * 4), 5);
                tint.set(power > 0 && i < power * lamps.count ? '#58ffcf' : '#ffcb77');
                lamps.setColorAt(i, tint.multiplyScalar(.42 + chase * .93 + impact));
            }
            lamps.instanceColor!.needsUpdate = true;
        },
        dispose() { lamps.dispose(); sun.shadow.dispose(); wood.dispose(); face.dispose(); },
    };
}

// Local +Z runs from the steel point to the flights.
export function arrow(colour: string) {
    const parts: T.BufferGeometry[] = [];
    function lathe(a: number, b: number, z: number, length: number, c: string) {
        parts.push(painted(new T.CylinderGeometry(b, a, length, 16).rotateX(Math.PI / 2).translate(0, 0, z + length / 2), c));
    }
    lathe(.06, .69, 0, 11, '#c6d3cf');
    lathe(.7, 2.25, 11, 5, brass);
    lathe(2.2, 1.6, 16, 18, '#2b3437');
    for (let i = 0; i < 9; i++) lathe(2.35 - i * .07, 2.35 - i * .07, 16 + i * 2, 1.15, brass);
    lathe(1.6, .9, 34, 24, '#eee7cc');
    lathe(1.65, 1.55, 35, 4, colour);
    for (let j = 0; j < 4; j++) {
        const shape = new T.Shape();
        shape.moveTo(0, 46); shape.lineTo(9, 54); shape.lineTo(8, 65); shape.lineTo(0, 62);
        shape.closePath();
        const fin = new T.ExtrudeGeometry(shape, { depth: .28, bevelEnabled: false }).rotateX(Math.PI / 2);
        parts.push(painted(fin.rotateZ(j * tau / 4), colour));
        parts.push(painted(placed(new T.BoxGeometry(8, .36, 1), [4, 0, 60]).rotateZ(j * tau / 4), '#ffe6ad'));
    }
    const mesh = new T.Mesh(joined(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .23 }));
    mesh.castShadow = true;
    return mesh;
}
