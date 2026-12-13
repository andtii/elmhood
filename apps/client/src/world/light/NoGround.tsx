// A line under the banner when a link (?pos=) points between the towns, where there is no ground to
// stand on yet (the light ground is drawn only: lightPlan.ts landsAt). The jump isn't made.
import { component, signal } from 'sigx';
import './noground.css';

export const noGround = signal({ until: 0 });

/** Says so for a few seconds. */
export function sayNoGround() { noGround.until = performance.now() + 7000; }

export const NoGround = component((ctx) => {
    const s = ctx.signal({ on: false });
    const tick = setInterval(() => { s.on = performance.now() < noGround.until; }, 500);
    ctx.onUnmounted(() => clearInterval(tick));
    return () => s.on ? <div class="no-ground"><b>Dit kan man inte gå än</b><small>Marken mellan orterna syns från tåget</small></div> : null;
});
