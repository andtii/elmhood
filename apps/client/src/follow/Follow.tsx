// The follow button (follow.ts, state.ts): standing beside another player, "Följ <namn>" shows above
// the jump button; pressed, one walks after them wherever they go, without touching the stick.
// "Sluta följa" (or walking oneself) ends it. On a computer the same button shows, at the same place.
import { component } from 'sigx';
import { me } from '../state.ts';
import { poseAt, remotes } from '../net/net.ts';
import { isBlockedId } from '../safety/store.ts';
import { Icon } from '../hud/icons.tsx';
import { nearest, type Other } from './follow.ts';
import { follow, said, startFollow, stopFollow } from './state.ts';
import './follow.css';

const EVERY_MS = 250;

export const Follow = component((ctx) => {
    const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
    const look = () => {
        const now = performance.now(), others: Other[] = [];
        for (const [id, r] of remotes) {
            if (r.kind !== 'player' || !r.samples.length || isBlockedId(id)) continue;
            poseAt(r, now, pose);
            others.push({ id, name: r.name || 'någon', x: pose.x, y: pose.y, z: pose.z });
        }
        const n = nearest(me.position, others);
        const was = follow.near;
        if (n?.id !== was?.id || n?.name !== was?.name) follow.near = n ? { id: n.id, name: n.name } : null;
        if (follow.said && !said()) follow.said = '';
    };
    const timer = setInterval(look, EVERY_MS);
    ctx.onUnmounted(() => { clearInterval(timer); stopFollow(); });
    const press = (e: PointerEvent, run: () => void) => { e.stopPropagation(); e.preventDefault(); run(); };

    return () => {
        const t = follow.target, n = follow.near, word = said();
        return <>
            {t
                ? <button class="follow-btn on" aria-label={`Sluta följa ${t.name}`} onPointerDown={(e: PointerEvent) => press(e, () => stopFollow())}><Icon name="close" size={18} /><span>Sluta följa {t.name}</span></button>
                : n && <button class="follow-btn" aria-label={`Följ ${n.name}`} onPointerDown={(e: PointerEvent) => press(e, () => startFollow(n))}><Icon name="friends" size={18} /><span>Följ {n.name}</span></button>}
            {word && <div class="follow-said" role="status">{word}</div>}
        </>;
    };
});
