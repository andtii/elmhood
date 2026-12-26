import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { useTableRoom } from '../games/table/lazy.ts';
import { live3, liveFrame } from './session.ts';

/** The basketball match while we play one: its arena is fetched then, and let go after. */
export const Match = component((ctx) => {
    const view = useTableRoom(() => import('./room.ts'), (message) => { live3.error = message; }, 'Hallen kunde inte laddas');
    ctx.onUnmounted(() => view(null));
    useTimedFrame('basketmatch', (_, dt) => {
        const v = liveFrame(performance.now());
        const hall = view(v?.board ?? null);
        if (v && hall) hall.draw(v.frame, Math.min(dt, .1), v.seat);
    });
    return () => <></>;
});
