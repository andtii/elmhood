// One projected surface for the whole slab, including the banks. Drawing the
// cuts in the mipmapped colour map avoids thin strips fighting the concrete.
import { seededRandom } from '@elmhood/protocol';
import { CanvasTexture, Float32BufferAttribute, MeshStandardMaterial, SRGBColorSpace, type BufferGeometry, type Color } from 'three';
import { PAD, RADIUS, TURNS } from './circuit.ts';
import { quarterDepth, type Park } from './park.ts';

export function poured(g: BufferGeometry, p: Park, tones: Color[]) {
    const [x0, z0] = p.slab[0], w = p.slab[1][0] - x0, h = p.slab[2][1] - z0;
    const canvas = document.createElement('canvas'), scale = 48;
    canvas.width = w * scale; canvas.height = h * scale;
    const c = canvas.getContext('2d')!, random = seededRandom(p.id);
    c.scale(scale, scale);
    const line = (x: number, z: number, X: number, Z: number, ink: string, width: number) => {
        c.beginPath(); c.moveTo(x, z); c.lineTo(X, Z); c.strokeStyle = ink; c.lineWidth = width; c.stroke();
    };
    // Small changes in cement colour from one pour to the next.
    for (let i = 0; i < 4; i++) for (let j = 0; j < 12; j++) {
        const n = Math.round(181 + random() * 14);
        c.fillStyle = `rgb(${n + 4},${n + 1},${n - 8})`;
        c.fillRect(i * w / 4, j * h / 12, w / 4, h / 12);
    }
    const stain = (x: number, z: number, rx: number, rz: number, ink: string) => {
        c.save(); c.translate(x, z); c.scale(rx, rz);
        const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        grad.addColorStop(0, ink); grad.addColorStop(1, ink.slice(0, 7) + '00');
        c.fillStyle = grad; c.fillRect(-1, -1, 2, 2); c.restore();
    };
    for (let i = 0; i < 1100; i++) {
        const r = .02 + random() ** 3 * 1.65;
        stain(w * random(), h * random(), r, r * (.4 + random()), i % 4 ? '#4c4a4117' : '#fffcea3e');
    }
    const teal = '#136561', ochre = '#edb640', ivory = '#fff6db';
    // The turns carry a double pinstripe and a rubbed patch under the wheels.
    for (const b of TURNS) {
        const x = b.x - x0, z = b.z - z0;
        c.save(); c.translate(x, z); c.scale(1, b.sign);
        const arc = (r: number, start: number, end: number, ink: string, width: number) => {
            c.beginPath(); c.arc(0, 0, r, start, end); c.strokeStyle = ink; c.lineWidth = width; c.stroke();
        };
        arc(RADIUS, .02, Math.PI - .02, '#644d3625', .85);
        arc(RADIUS + .54, 0, Math.PI, teal, .17);
        arc(RADIUS + .74, 0, Math.PI, ochre, .095);
        for (let i = 0; i < 48; i++) {
            const a = random() * 2.6, r = RADIUS + (random() - .5) * .8;
            arc(r, a, a + .52, '#30282427', .023 + random() * .04);
        }
        c.restore();
    }
    for (const q of p.quarters) {
        const x = q.x - x0, z = q.z - z0, sign = Math.cos(q.yaw);
        c.save(); c.translate(x, z); c.scale(sign, sign);
        const d = quarterDepth(q);
        c.fillStyle = teal; c.fillRect(-q.w / 2, d + .05, q.w, .99);
        c.fillStyle = ivory; c.font = '900 .56px system-ui'; c.textAlign = 'center';
        c.fillText('Ä L M H U L T', 0, d + .76);
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
            const a = (2.65 + i * .55) * s;
            line(a, d + .24, a + s * .3, d + .83, ochre, .21);
        }
        for (let i = 0; i < 120; i++) {
            const a = (random() - .5) * q.w;
            line(a, d, a + random() * .4 - .2, d - random() ** 2 * d, '#2b272335', random() * .065 + .015);
        }
        for (let i = 0; i < 3; i++) line(-q.w / 2, d - i * .055, q.w / 2, d - i * .055, '#3e332a46', .065);
        c.restore();
    }
    for (const box of p.funboxes) {
        const x = box.x - x0, z = box.z - z0, a = box.w / 2, b = box.d / 2;
        c.save(); c.translate(x, z);
        c.strokeStyle = '#493f3260'; c.lineWidth = .09;
        c.strokeRect(-a - box.bank, -b - box.bank, 2 * (a + box.bank), 2 * (b + box.bank));
        c.fillStyle = '#49443C45';
        c.fillRect(-a, -b, a * 2, b * 2);
        for (const s of [-1, 1]) {
            line(-a, s * (b + .11), a, s * (b + .11), teal, .21);
            line(-a, s * (b + .27), a, s * (b + .27), ochre, .07);
            for (const r of [-1, 1]) {
                line(s * a, r * b, s * (a + box.bank), r * (b + box.bank), '#163938a6', .055);
                line(s * (a - .09), r * (b - .06), s * (a - .09), 0, ivory, .095);
            }
            // Two short stencilled spruce boughs, facing the approaches.
            for (let i = 0; i < 3; i++) {
                const dz = -.36 + i * .29;
                line(0, dz - .27, s * (.32 + .15 * i), dz, ivory, .13);
            }
        }
        c.restore();
    }
    for (const [x, z] of [[PAD.x - x0, PAD.top - z0]]) {
        for (let n = -1; n <= 1; n++) line(x - .5, z + n * .28, x + .5, z + n * .28, teal, .105);
    }
    for (const r of p.rails) {
        const x = r.a[0] - x0, z = (r.a[1] + r.b[1]) / 2 - z0;
        stain(x, z, .72, Math.abs(r.a[1] - r.b[1]) * .72, '#3b302364');
        for (const s of [-1, 1]) stain(x, z + s * (Math.abs(r.a[1] - r.b[1]) / 2 - .4), .45, .45, '#76481891');
    }
    for (let i = 0; i < 400; i++) {
        const x = random() * w, z = random() * h, dx = random() - .5;
        line(x, z, x + dx * .5, z + random() - .5, '#433f3835', .012 + .027 * random());
    }
    // A shadow on the cut, a light bevel and occasional spalled edges.
    for (let axis = 0; axis < 2; axis++) {
        c.save();
        if (axis) c.transform(0, 1, 1, 0, 0, 0);
        const l = axis ? h : w, count = axis ? 4 : 12;
        for (let k = 0; k <= count; k++) {
            const z = k * (axis ? w : h) / count;
            line(0, z, l, z, '#625a4d49', .09);
            line(0, z + .032, l, z + .032, '#fff7ddda', .026);
            line(0, z, l, z, '#574f43ba', .032);
            for (let j = 0; j < l * 2; j++) {
                const x = random() * l;
                line(x, z, x + .12 * random(), z + .045 * (random() - .5), '#4a3e3187', random() * .075);
            }
        }
        c.restore();
    }
    const image = c.getImageData(0, 0, canvas.width, canvas.height), pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
        const n = (random() - .5) * 32;
        pixels[i] += n; pixels[i + 1] += n; pixels[i + 2] += n;
    }
    c.putImageData(image, 0, 0);
    c.fillStyle = '#fff'; c.fillRect(0, 0, .35, .35);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
    const { position: pos, color, normal } = g.attributes;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
        if (normal.getY(i) > .05 && tones.some(t => Math.abs(color.getX(i) - t.r) + Math.abs(color.getY(i) - t.g) + Math.abs(color.getZ(i) - t.b) < .002)) {
            uv[i * 2] = (pos.getX(i) - x0) / w;
            uv[i * 2 + 1] = 1 - (pos.getZ(i) - z0) / h;
            color.setXYZ(i, 1, 1, 1);
        } else { uv[i * 2] = .01; uv[i * 2 + 1] = .995; }
    }
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    return new MeshStandardMaterial({ vertexColors: true, roughness: .88, map: tex });
}
