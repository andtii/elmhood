// Figures that some layer has out near the player for a while, by name (those who work in their gardens, the children at a playground): made one a
// frame at most, let go when they aren't asked for any more, their shadows, their bodies, who hears them, and the wave to a player who comes close.
import type { Group, SkinnedMesh } from 'three';
import { wrapAngle } from '@elmhood/protocol';
import { LITE } from '../device.ts';
import { nearPush, says } from '../folksound/near.ts';
import type { makeKullerAvatar } from '../kuller/avatar.ts';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { HEIGHT, RADIUS } from '../physics/playerBody.ts';
import { me } from '../state.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { figureOf } from './company.ts';

/** Within this one throws a shadow (m). */
export const SHADOW = LITE ? 22 : 40;
/** They see a player who comes so near (m), wave for so long, and not again for so long (ms). */
const SEES = 7, WAVES = 1900, AGAIN = 45_000;

type Figure = ReturnType<typeof makeKullerAvatar>;
export type Member = {
    key: string; a: Figure; mesh: SkinnedMesh | null;
    /** 0..1: come in sight; their turn to the player; m from them; waves now */
    seen: number; turn: number; d: number; hello: boolean;
    wave: number; used: number;
};

export class Cast {
    readonly here = new Map<string, Member>();
    private frame = 0; private made = false; private ms = 0;
    private readonly solid;
    /** `gone`: called when one is let go. */
    constructor(private readonly root: Group, name: string, private readonly gone: (key: string) => void = () => {}) { this.solid = feed(name); }
    /** A frame begins, at `ms` (performance.now()). */
    begin(ms: number) { this.solid.n = 0; this.solid.t = this.ms = ms; this.frame++; this.made = false; }
    /** The one called `key`, made if there is time for it now; else null. */
    get(key: string, make: () => Figure): Member | null {
        let m = this.here.get(key);
        if (!m) {
            if (this.made) return null;
            this.made = true;
            const a = make();
            this.root.add(a.group);
            this.here.set(key, m = { key, a, mesh: figureOf(a), seen: 0, turn: 0, d: 0, hello: false, wave: -Infinity, used: 0 });
        }
        m.used = this.frame;
        m.hello = this.ms < m.wave + WAVES;
        return m;
    }
    /** Puts them at (x, y, z) looking `yaw`, `size` (0..1) of their own; `greets`: they look at a player who comes close, and wave. `id`: whose voice they have. */
    stand(m: Member, x: number, y: number, z: number, yaw: number, size: number, dt: number, { greets, speed, id, child = false }: { greets: boolean; speed: number; id: number; child?: boolean }) {
        const { ms } = this, p = me.position, d = m.d = Math.hypot(x - p.x, z - p.z), g = m.a.group;
        const sees = greets && d < SEES && Math.abs(p.y - y) < 3 && me.anim !== RIDE_ANIM, to = sees || m.hello ? wrapAngle(Math.atan2(x - p.x, z - p.z) - yaw) : 0;
        if (sees && ms > m.wave + AGAIN && size === 1) m.wave = ms;
        m.turn += ((m.hello ? to : Math.max(-0.5, Math.min(0.5, to))) - m.turn) * Math.min(1, dt * 5);
        m.seen = Math.min(1, m.seen + dt * 1.5);
        const s = Math.max(0.02, Math.min(size, m.seen));
        g.position.set(x, y, z); g.rotation.set(0, yaw + m.turn, 0); g.scale.setScalar(s);
        if (m.mesh) m.mesh.castShadow = d < SHADOW;
        m.a.talk(says(m.key, ms));
        if (d < FEED_RANGE && s > 0.9) feedPush(this.solid, m.key, x, y, z, RADIUS, child ? HEIGHT * 0.7 : HEIGHT);
        // (they say a word to who comes by, as everybody does: folksound/)
        if (d < 45) nearPush(m.key, id % 5000, x, y, z, d, yaw, speed, child, null, false, false, m.wave > 0 ? m.wave : 0, 50, 100);
    }
    /** The frame is over: who wasn't asked for goes. */
    end() { for (const m of this.here.values()) if (m.used !== this.frame) this.drop(m); }
    drop(m: Member) { this.root.remove(m.a.group); m.a.dispose(); this.here.delete(m.key); this.gone(m.key); }
    dispose() { this.solid.n = 0; for (const m of this.here.values()) this.drop(m); }
}
