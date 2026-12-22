import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { useTableRoom } from '../games/table/lazy.ts';
import { bad, badFrame } from './session.ts';

export const Hall = component(ctx => {
    const view = useTableRoom(() => import('./room.ts'), message => { bad.error = message; }, 'Hallen kunde inte laddas');
    ctx.onUnmounted(() => view(null));
    useTimedFrame('badminton', (_, dt) => {
        const v = badFrame(performance.now());
        const hall = view(v?.board ?? null);
        if (v && hall) hall.draw(v.frame, dt, v.seat);
    });
    return () => <></>;
});
