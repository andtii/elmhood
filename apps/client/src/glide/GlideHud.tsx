// What the HUD shows of the game at Vattentornet: the prompt (zone E: the lift, the gear), a line
// under the banner (zone B: the lift's floor, height and speed in the air, what to do on the roof),
// and the dark of the lift's doors over everything.
import { component } from 'sigx';
import { promptTaken } from '../chat/Chat.tsx';
import { TOUCH } from '../device.ts';
import { Icon } from '../hud/icons.tsx';
import { glidePress, glideUi } from './ui.ts';
import './glide.css';

const TEXT = { up: 'Ta hissen upp', down: 'Ta hissen ner', chute: 'Ta fallskärmen', wings: 'Byt till vingarna', none: 'Häng tillbaka vingarna' };
const ICON = { up: 'lift', down: 'lift', chute: 'chute', wings: 'chute', none: 'chute' } as const;
const NAME = { chute: 'Fallskärm', wings: 'Vingar' };
const HOW = TOUCH
    ? { chute: 'Spaken: fram fortare, bak bromsa, åt sidan sväng', wings: 'Spaken: fram dyk, bak stig, åt sidan sväng' }
    : { chute: 'W fortare · S bromsa · A/D eller musen svänger', wings: 'W dyk · S stig · A/D eller musen svänger' };

const press = () => { glidePress.pressed = true; };

export const GlideHud = component((ctx) => {
    // (what else is up isn't all reactive)
    const ui = ctx.signal({ free: true });
    const timer = window.setInterval(() => { const f = !promptTaken(); if (f !== ui.free) ui.free = f; }, 250);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        const g = glideUi, p = g.prompt;
        const line = g.lift ? `Hissen ${g.lift === 'up' ? 'upp' : 'ner'} · ${g.floor} m${TOUCH ? '' : ' · X hoppar över'}`
            : g.flying && g.gear ? `${NAME[g.gear]} · ${g.height} m över marken · ${g.speed} km/h`
            : g.gear && !p ? `${NAME[g.gear]} på · ta sats och hoppa från kanten` : '';
        const how = (g.flying || (g.gear && !p)) && g.gear ? HOW[g.gear] : '';
        return (
            <>
                {g.black > 0.001 && <div class="glide-dark" data-hud-free style={{ opacity: String(g.black) }} />}
                {line && (
                    <div class="glide-line">
                        <b>{line}</b>
                        {how && <small>{how}</small>}
                    </div>
                )}
                {p && !g.lift && ui.free && (
                    <button class="chat-prompt glide-prompt" onClick={press} onPointerDown={(e: Event) => e.stopPropagation()}>
                        <Icon name={ICON[p]} /><span>{TEXT[p]}</span>{!TOUCH && <kbd>X</kbd>}
                    </button>
                )}
                {g.lift && TOUCH && <button class="chat-prompt glide-prompt" onClick={press} onPointerDown={(e: Event) => e.stopPropagation()}><Icon name="lift" /><span>Hoppa över</span></button>}
            </>
        );
    };
});
