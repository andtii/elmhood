// The line at the top when a mushroom is found ("Du hittade en kantarell!").
import { component } from 'sigx';
import { svamp } from './store.ts';
import './svamp.css';

export const SvampLine = component((ctx) => {
    const tick = ctx.signal({ n: 0 });
    const timer = window.setInterval(() => { if (svamp.line) tick.n++; }, 250);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void tick.n;
        return performance.now() < svamp.lineUntil ? <div class="svamp-line" aria-live="polite">{svamp.line}</div> : null;
    };
});
