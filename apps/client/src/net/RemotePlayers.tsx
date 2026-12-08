// Draws other players from the network state. Objects are managed imperatively (no
// re-render per packet); positions are written every frame.
import { component } from 'sigx';
import { useFrame } from '@sigx/three';
import { Group } from 'three';
import { remotes, poseAt } from './net.ts';
import { type Avatar } from '../player/avatar.ts';
import { makeKullerAvatar, seedOf } from '../kuller/avatar.ts';
import { decodeLook } from '../kuller/lookCode.ts';
import { DEFAULT_LOOK, randomLook } from '../kuller/look.ts';

/** The player's own figure, or (older clients without one) a look picked from their name. */
function avatarFor(name: string, code: string): Avatar {
    let s = Math.floor(seedOf(name) * 2147483646) + 1;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const look = decodeLook(code) ?? (name ? randomLook(r) : DEFAULT_LOOK);
    return makeKullerAvatar(look, name, seedOf(name));
}

type Entry = { a: Avatar; look: string; x: number; z: number; vx: number; vz: number; fresh: boolean };

export const RemotePlayers = component((ctx) => {
    const root = new Group();
    root.name = 'remote-players';
    const avatars = new Map<number, Entry>();
    const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: 'idle' };

    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        const now = performance.now();
        for (const [id, r] of remotes) {
            let e = avatars.get(id);
            if (e && e.look !== r.look) { root.remove(e.a.group); e.a.dispose(); e.a = avatarFor(r.name, r.look); e.look = r.look; root.add(e.a.group); }
            if (!e) {
                e = { a: avatarFor(r.name, r.look), look: r.look, x: 0, z: 0, vx: 0, vz: 0, fresh: true };
                avatars.set(id, e); root.add(e.a.group);
            }
            poseAt(r, now, pose);
            e.a.group.position.set(pose.x, pose.y, pose.z);
            e.a.group.rotation.y = pose.yaw;
            // velocity from the interpolated motion, lightly smoothed (the animator smooths more);
            // a jump of > 150 m/s is a teleport, not motion
            if (!e.fresh && dt > 0) {
                const vx = (pose.x - e.x) / dt, vz = (pose.z - e.z) / dt;
                if (Math.hypot(vx, vz) > 150) { e.vx = 0; e.vz = 0; }
                else { const k = Math.min(1, dt * 15); e.vx += (vx - e.vx) * k; e.vz += (vz - e.vz) * k; }
            }
            e.x = pose.x; e.z = pose.z; e.fresh = false;
            const speed = Math.hypot(e.vx, e.vz);
            // direction of travel relative to facing, in rotation.y sense (forward = -z at yaw 0)
            const dir = speed > 0.05 ? Math.atan2(-e.vx, -e.vz) - pose.yaw : 0;
            e.a.update(dt, speed, pose.anim, dir);
        }
        for (const [id, e] of avatars) if (!remotes.has(id)) { root.remove(e.a.group); e.a.dispose(); avatars.delete(id); }
    });

    ctx.onUnmounted(() => { for (const e of avatars.values()) { root.remove(e.a.group); e.a.dispose(); } avatars.clear(); });
    return () => <primitive object={root} />;
});
