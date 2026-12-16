// Hjältedagen's switch (day.ts): put the red and gold armour on your figure, or take it off. Shown
// only while the day lasts; the others see it too (EntityState.costume).
import { component, signal } from 'sigx';
import { serverNow } from '../net/clock.ts';
import { heroDayAt } from './day.ts';
import { setSuit, suit } from './suit.ts';
import './heroes.css';

export const SuitButton = component((ctx) => {
    const day = signal({ on: heroDayAt(serverNow()) });
    const tick = setInterval(() => { const on = heroDayAt(serverNow()); if (on !== day.on) day.on = on; }, 15000);
    ctx.onUnmounted(() => clearInterval(tick));
    const stop = (e: Event) => e.stopPropagation(); // don't start mouse look / the joystick
    return () => day.on ? (
        <button class={suit.on ? 'suit-btn on' : 'suit-btn'} aria-pressed={suit.on} onPointerDown={stop}
            title={suit.on ? 'Ta av rustningen' : 'Hjältedagen: ta på dig den röda och gyllene rustningen'}
            onClick={() => setSuit(!suit.on)}>
            <span class="suit-dot" />{suit.on ? 'Ta av rustningen' : 'Rustning'}
        </button>
    ) : null;
});
