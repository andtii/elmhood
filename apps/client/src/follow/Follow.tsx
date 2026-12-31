// The follow button (follow.ts, state.ts): standing beside a friend, "Följ <namn>" shows in the
// buttons round the jump button; pressed, one walks after them wherever they go, without touching the
// stick. "Sluta följa" (or walking oneself) ends it. Not during a game, nor with the map or a panel open.
import { component } from 'sigx';
import { me } from '../state.ts';
import { poseAt, remotes } from '../net/net.ts';
import { mapState } from '../map/store.ts';
import { panels } from '../hud/panels.ts';
import { Icon } from '../hud/icons.tsx';
import { canFollow, nearest, type Other } from './follow.ts';
import { follow, gateOf, startFollow, stopFollow } from './state.ts';
import { bikes } from '../bikes/store.ts';
import { isCarId } from '../taxi/carIds.ts';
import { carIn } from '../taxi/taxis.ts';
import './follow.css';

const EVERY_MS = 250;
const press = (e: PointerEvent, run: () => void) => { e.stopPropagation(); e.preventDefault(); run(); };

export const Follow = component((ctx) => {
    const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
    const look = () => {
        const now = performance.now(), others: Other[] = [];
        // (nobody walks after anybody out of a car, one's own or a friend's)
        if (isCarId(bikes.mine) || carIn.id) { if (follow.near) follow.near = null; return; }
        for (const [id, r] of remotes) {
            if (r.kind !== 'player' || !r.samples.length || !canFollow(gateOf(id))) continue;
            poseAt(r, now, pose);
            others.push({ id, name: r.name || 'någon', x: pose.x, y: pose.y, z: pose.z });
        }
        const n = nearest(me.position, others), was = follow.near;
        if (n?.id !== was?.id || n?.name !== was?.name) follow.near = n ? { id: n.id, name: n.name } : null;
    };
    const timer = setInterval(look, EVERY_MS);
    ctx.onUnmounted(() => { clearInterval(timer); stopFollow(); });

    return () => {
        const t = follow.target, n = follow.near;
        // the map or a panel (chat, trains, games …) covers this corner: no button meanwhile, the following goes on
        if (mapState.open || panels.open) return null;
        if (t) return <div class="hud follow"><button class="follow-btn on" aria-label={`Sluta följa ${t.name}`} onPointerDown={(e: PointerEvent) => press(e, () => stopFollow())}><Icon name="close" size={18} /><span>Sluta följa {t.name}</span></button></div>;
        if (!n) return null;
        return <div class="hud follow"><button class="follow-btn" aria-label={`Följ ${n.name}`} onPointerDown={(e: PointerEvent) => press(e, () => startFollow(n))}><Icon name="friends" size={18} /><span>Följ {n.name}</span></button></div>;
    };
});
