import { Float32BufferAttribute, MeshLambertMaterial, MeshStandardMaterial, type Group, type Mesh, type Texture } from 'three';
import type { Court } from '@elmhood/protocol';
import type { TeamEvent } from '@elmhood/sports';
import type { Frame } from './frame.ts';
import { action } from './action.ts';
import type { BuiltCourt } from './build.ts';

export type Pitch = BuiltCourt & { mesh: Mesh; field: Group; court: Court };
export function surface(pitch: Pitch, map: Texture, goalH: number, boot: (event: TeamEvent) => boolean, hall = false, ice = false) {
    const { mesh, court, field } = pitch;
    const old = mesh.geometry, material = mesh.material, geo = old.clone();
    const pos = geo.getAttribute('position'), col = geo.getAttribute('color');
    const uv = new Float32BufferAttribute(new Float32Array(pos.count * 2), 2);
    const cs = Math.cos(court.yaw), sn = Math.sin(court.yaw);
    for (let i = 0; i < pos.count; i++) {
        // Cut down only the near dasher in this view. A puck tight to the
        // wall must stay visible. The collider and town keep the full height.
        const x = pos.getX(i) - court.x, z = pos.getZ(i) - court.z;
        const across = sn * x + cs * z;
        if (ice && across > court.wid * .25 && pos.getY(i) > pitch.floor + .1) {
            const cut = Math.min(1, (across / court.wid - .25) * 5);
            pos.setY(i, pitch.floor + (pos.getY(i) - pitch.floor) * (1 - .9 * cut));
        }
        if (hall && col.getY(i) > col.getX(i) * 2 && pos.getY(i) < pitch.floor - .003) col.setXYZ(i, .09, .12, .17);
        if (Math.abs(pos.getY(i) - pitch.floor) > .003 || (!ice && col.getY(i) < col.getX(i) * 2)) continue;
        uv.setXY(i, .5 + (cs * x - sn * z) / court.len * 1008 / 1024, .5 - across / court.wid * 624 / 640);
        col.setXYZ(i, 1, 1, 1);
    }
    geo.setAttribute('uv', uv);
    // The gym's strip lights are baked into the vinyl.
    const turf = hall
        ? new MeshLambertMaterial({ map, vertexColors: true, emissive: '#031826' })
        : new MeshStandardMaterial({ map, vertexColors: true, roughness: 1, emissive: '#0c2116' });
    mesh.geometry = geo; mesh.material = turf;
    const fx = action(field, hall, ice);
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
            const bulge = (cs * x - sn * z) * sign > 0 ? amplitude * Math.sin(h * Math.PI / goalH) : 0;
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
