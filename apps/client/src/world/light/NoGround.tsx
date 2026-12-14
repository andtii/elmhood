// A line under the banner where the world ends: for somebody who walks or rides up to the kommun's border
// (world/border.ts), for a link (?pos=) to a place outside it or where no far block is (lightPlan.ts landsAt: the
// jump isn't made), and for somebody whose saved place lies outside.
import { component, signal } from 'sigx';
import './noground.css';

type Line = [string, string];
const LINES = {
    link: ['Dit kan man inte gå', 'Älmhults kommun slutar före dit'] as Line,
    border: ['Här slutar Älmhults kommun', 'Längre går det inte att gå'] as Line,
    saved: ['Du är tillbaka i Älmhult', 'Platsen där du var ligger utanför kommunen, som inte är med längre'] as Line,
};
export const noGround = signal({ until: 0, what: 'link' as keyof typeof LINES });

/** Says so for a few seconds (the border's line for as long as one stands at it, and a little more). */
export function sayNoGround(what: keyof typeof LINES = 'link') {
    if (what === 'border' && noGround.what !== 'border' && performance.now() < noGround.until) return;
    noGround.what = what;
    noGround.until = performance.now() + (what === 'border' ? 2500 : 7000);
}

export const NoGround = component((ctx) => {
    const s = ctx.signal({ on: false });
    const tick = setInterval(() => { s.on = performance.now() < noGround.until; }, 500);
    ctx.onUnmounted(() => clearInterval(tick));
    return () => s.on ? <div class="no-ground"><b>{LINES[noGround.what][0]}</b><small>{LINES[noGround.what][1]}</small></div> : null;
});
