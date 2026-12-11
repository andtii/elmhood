// "Cykla", "Ställ cykeln" and "Kliv av": the HUD's prompt (zone E), by a bicycle and on one.
import { component } from 'sigx';
import { promptTaken } from '../chat/Chat.tsx';
import { TOUCH } from '../device.ts';
import { Icon } from '../hud/icons.tsx';
import { hud } from '../state.ts';
import { bikePress, bikeUi } from './ui.ts';

const TEXT = { take: 'Cykla', park: 'Ställ cykeln', off: 'Kliv av' };

export const BikePrompt = component((ctx) => {
    // (what else is up isn't all reactive)
    const ui = ctx.signal({ free: true });
    const timer = window.setInterval(() => { const f = !promptTaken(); if (f !== ui.free) ui.free = f; }, 250);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => bikeUi.prompt && ui.free && !(TOUCH && hud.carry) ? (
        <button class="chat-prompt bike-prompt" onClick={() => { bikePress.pressed = true; }} onPointerDown={(e: Event) => e.stopPropagation()}>
            <Icon name="bike" /><span>{TEXT[bikeUi.prompt]}</span>{!TOUCH && <kbd>X</kbd>}
        </button>
    ) : null;
});
