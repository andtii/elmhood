// What the HUD shows of the game at Vattentornet: the prompt (zone E: the lift, the gear), a line
// under the banner (zone B: the lift's floor, height and speed in the air, what to do on the roof),
// and the dark of the lift's doors over everything.
import { hands, told, fingers } from '../input/playing.ts';
import { keyName } from '../hud/Key.tsx';
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn, tapX } from '../hud/xTurn.ts';
import { glideUi } from './ui.ts';
import './glide.css';

const TEXT = { up: 'Ta hissen upp', down: 'Ta hissen ner', chute: 'Ta fallskärmen', wings: 'Byt till vingarna', none: 'Häng tillbaka vingarna' };
const ICON = { up: 'lift', down: 'lift', chute: 'chute', wings: 'chute', none: 'chute' } as const;
const NAME = { chute: 'Fallskärm', wings: 'Vingar' };
const HOW = {
    touch: { chute: 'Spaken: fram fortare, bak bromsa, åt sidan sväng', wings: 'Spaken: fram dyk, bak stig, åt sidan sväng' },
    keys: { chute: 'W fortare · S bromsa · A/D eller musen svänger', wings: 'W dyk · S stig · A/D eller musen svänger' },
    pad: { chute: 'Vänster spak: fram fortare, bak bromsa, åt sidan sväng', wings: 'Vänster spak: fram dyk, bak stig, åt sidan sväng' },
};

const FALLS = { touch: 'Hoppa öppnar fallskärmen · Spaken: fram fortare, åt sidan sväng', keys: 'Mellanslag öppnar fallskärmen · W fortare · S långsammare · A/D eller musen svänger', pad: 'Hopp-knappen öppnar fallskärmen · Vänster spak: fram fortare, åt sidan sväng' };

const press = tapX('glide');

export const GlideHud = component((ctx) => {
    const ui = promptFree(ctx);
    return () => {
        const g = glideUi, p = g.prompt, over = g.lake ? 'vattnet' : 'marken';
        const line = g.lift ? `Hissen ${g.lift === 'up' ? 'upp' : 'ner'} · ${g.floor} m${told({ touch: '', keys: ' · X hoppar över', pad: ` · ${keyName('X')} hoppar över` })}`
            : g.falling ? `Fritt fall · ${g.height} m över ${over} · ${g.speed} km/h`
            : g.flying && g.gear ? `${NAME[g.gear]} · ${g.height} m över ${over} · ${g.speed} km/h`
            : g.gear && !p ? `${NAME[g.gear]} på · ta sats och hoppa från kanten` : '';
        const how = g.falling ? told(FALLS) : (g.flying || (g.gear && !p)) && g.gear ? HOW[hands()][g.gear] : '';
        return (
            <>
                {g.black > 0.001 && <div class="glide-dark" data-hud-free style={{ opacity: String(g.black) }} />}
                {line && (
                    <div class="glide-line">
                        <b>{line}</b>
                        {how && <small>{how}</small>}
                    </div>
                )}
                {p && !g.lift && myTurn('glide') && ui.free && <PromptButton cls="glide-prompt" icon={ICON[p]} text={TEXT[p]} k="X" press={press} />}
                {g.lift && fingers() && <PromptButton cls="glide-prompt" icon="lift" text="Hoppa över" press={press} />}
            </>
        );
    };
});
