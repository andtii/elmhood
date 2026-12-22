import { Float32BufferAttribute, MeshStandardMaterial, type Group, type Mesh, type Scene, type WebGLRenderer } from 'three';
import type { Court } from '@elmhood/protocol';
import { FOTBOLL, type TeamEvent } from '@elmhood/sports';
import { print } from '../games/table/print.ts';
import { synth } from '../ambience/synth.ts';
import type { Frame } from './frame.ts';
import { action } from './action.ts';
import type { BuiltCourt } from './build.ts';
import './football.css';

const { hiss, tone } = synth({ tone: .006, hiss: .003 });

export function boot(e: TeamEvent) {
    switch (e.k) {
        case 'shot': tone(145, .15, .55, 'sine', 0, .45); hiss(.08, .42, 950, 1); break;
        case 'pass': tone(122, .09, .3, 'triangle', 0, .66); hiss(.04, .16, 750, 1); break;
        case 'save': hiss(.12, .5, 550, 1); tone(85, .12, .32, 'sine'); break;
        case 'tackle': hiss(.17, .24, 1200, 1); break;
        case 'goal': hiss(1.6, .48, 1050, .6, .04, .15); break;
        default: return false;
    }
    return true;
}

// The existing court mesh keeps its white markings, boards and shadow pass.
// Replace just its two shades of turf with a single painted map during play.
function grass() {
    return print(1024, 640, g => {
        g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 640);
        g.translate(8, 8);
        for (let i = 0; i < 14; i++) {
            g.fillStyle = i % 2 ? '#429650' : '#398853';
            g.fillRect(i * 72, 0, 72, 624);
        }
        for (const x of [49, 959, 504]) {
            const fade = g.createRadialGradient(x, 312, 0, x, 312, x === 504 ? 52 : 90);
            fade.addColorStop(0, '#dbb263a8'); fade.addColorStop(.45, '#a9a54c60'); fade.addColorStop(1, '#98903d00');
            g.fillStyle = fade; g.fillRect(0, 0, 1008, 624);
        }
        for (let i = 0; i < 52000; i++) {
            g.fillStyle = i % 2 ? '#fff78217' : '#00292026';
            g.fillRect(Math.random() * 1006, Math.random() * 622, 1, 2);
        }
        g.strokeStyle = '#eef4ce'; g.lineWidth = 2;
        g.beginPath(); g.roundRect(6, 6, 996, 612, 49); g.stroke();
    });
}

export type Pitch = BuiltCourt & { mesh: Mesh; field: Group; court: Court };
export function room(_gl: WebGLRenderer, _town: Scene, pitch: Pitch) {
    const { mesh, court, field } = pitch;
    const old = mesh.geometry, material = mesh.material, geo = old.clone();
    const pos = geo.getAttribute('position'), col = geo.getAttribute('color');
    const uv = new Float32BufferAttribute(new Float32Array(pos.count * 2), 2);
    const cs = Math.cos(court.yaw), sn = Math.sin(court.yaw);
    for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getY(i) - pitch.floor) > .003 || col.getY(i) < col.getX(i) * 2) continue;
        const x = pos.getX(i) - court.x, z = pos.getZ(i) - court.z;
        uv.setXY(i, .5 + (cs * x - sn * z) / court.len * 1008 / 1024, .5 - (sn * x + cs * z) / court.wid * 624 / 640);
        col.setXYZ(i, 1, 1, 1);
    }
    geo.setAttribute('uv', uv);
    const map = grass(), turf = new MeshStandardMaterial({ map, vertexColors: true, roughness: 1, emissive: '#0c2116' });
    mesh.geometry = geo; mesh.material = turf;
    const fx = action(field);
    const net = pitch.nets.geometry.getAttribute('position');
    const rest = net.clone();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let age = 1, sign = 1;
    function ripple(dt: number) {
        if (age >= 1) return;
        age = Math.min(1, age + dt / .65);
        const amplitude = sign * .48 * Math.sin(age * 11) * (1 - age) ** 2;
        for (let i = 0; i < rest.count; i++) {
            const x = rest.getX(i) - court.x, z = rest.getZ(i) - court.z;
            const h = rest.getY(i) - pitch.floor;
            const bulge = (cs * x - sn * z) * sign > 0 ? amplitude * Math.sin(h * Math.PI / FOTBOLL.goalH) : 0;
            net.setXYZ(i, rest.getX(i) + bulge * cs, rest.getY(i), rest.getZ(i) - bulge * sn);
        }
        net.needsUpdate = true;
    }
    return {
        fx, boot, ripple,
        events(events: TeamEvent[], frame: Frame) {
            fx.events(events, frame);
            for (const e of events) if (e.k === 'goal' && !reduce.matches) { age = 0; sign = e.team === 0 ? 1 : -1; }
        },
        dispose() {
            ripple(1);
            mesh.geometry = old; mesh.material = material;
            fx.dispose(); geo.dispose(); turf.dispose(); map.dispose();
        },
    };
}
