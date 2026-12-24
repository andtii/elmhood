// Fishing on the HUD: the prompt at a jetty's end (zone E, X), and while fishing a card in its place
// (what happens, time left, points, the best) with Dra! and Sluta; no other prompt shows meanwhile. Space / Enter / A pulls, Esc / B stops.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn, tapX } from '../hud/xTurn.ts';
import { Key } from '../hud/Key.tsx';
import { typingIn } from '../hud/typing.ts';
import { panels } from '../hud/panels.ts';
import { FISH, fishOf, line, ROUND_S } from './game.ts';
import { fiske, fiskeBest, fiskePress, stopFishing } from './state.ts';
import './fiske.css';

const stop = (e: Event) => e.stopPropagation();

export const FiskePrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => fiske.spot && !fiske.round && myTurn('fiske') && ui.free
        ? <PromptButton cls="glide-prompt" text="Fiska" k="X" press={tapX('fiske')} data={{ 'data-fiske': 'start' }} />
        : null;
});

export const FiskeHud = component((ctx) => {
    const onKey = (e: KeyboardEvent) => {
        // (a letter in the chat is a letter, and an open panel gets its own Esc)
        if (!fiske.round || e.repeat || typingIn(e.target) || typingIn(document.activeElement)) return;
        if (e.code === 'Escape' && panels.open) return;
        if (e.code === 'Space' || e.code === 'Enter') { fiskePress.pull = true; e.preventDefault(); e.stopPropagation(); }
        else if (e.code === 'Escape') { stopFishing(); e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('keydown', onKey, true);
    ctx.onUnmounted(() => window.removeEventListener('keydown', onKey, true));
    const pull = () => { fiskePress.pull = true; };
    return () => {
        const g = fiske.round;
        if (!g) return null;
        const best = fiskeBest(), left = Math.ceil(ROUND_S - g.t), over = g.phase === 'over';
        return (
            <div class="fiske" onPointerDown={stop}>
                <div class={`fiske-card fiske-${g.phase}`} data-fiske={g.phase}>
                    <div class="fiske-top">
                        <span class="fiske-title">Fiske</span>
                        <span class="fiske-time">{over ? '0' : left} s</span>
                        <span class="fiske-score">{g.score} p</span>
                    </div>
                    <div class="fiske-line">{line(g)}</div>
                    {over && <div class="fiske-sub">
                        {fiske.record ? 'Nytt rekord på den här enheten! ' : ''}
                        {fiske.place ? `Plats ${fiske.place} på topplistan.` : ''}
                        {g.best ? ` Största fångsten: ${fishOf(g.best).name}.` : ''}
                    </div>}
                    <div class="fiske-sub fiske-best">{best ? `Rekord: ${best.score} p, ${best.name}` : FISH.map((f) => `${f.name} ${f.pts}`).join(' · ')}</div>
                    <div class="fiske-buttons">
                        <button class="fiske-pull" data-fiske="pull" disabled={over && !fiske.again} onClick={pull}>{over ? 'Fiska igen' : 'Dra!'}<Key k="Mellanslag" /></button>
                        <button class="fiske-stop" data-fiske="stop" onClick={stopFishing}>Sluta<Key k="Esc" /></button>
                    </div>
                </div>
            </div>
        );
    };
});
