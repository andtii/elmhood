// The bar every game has (AGENTS.md section 36): the mic and whom one talks with, the sound, the menu
// and the way out, always in the top right corner and always there while a game is on. No game draws
// a leave, mic or sound button of its own. What is on, and how one leaves it: gameScreen.ts.
// While it is up the body has `in-game`, and gamebar.css puts the town's own corners away.
import { Key } from '../hud/Key.tsx';
import { hands } from '../input/playing.ts';
import { component, effect } from 'sigx';
import { isMatch } from '@elmhood/protocol';
import { ambience, setAmbience } from '../ambience/store.ts';
import { Icon } from '../hud/icons.tsx';
import { closePanel, gameKey, isOpen, panels, togglePanel } from '../hud/panels.ts';
import { toggleMic, voiceHud } from '../voice/mic.ts';
import { switchTalk, talk } from '../voice/talk.ts';
import { VOICE } from '../config.ts';
import { gameNow, isOn } from './gameScreen.ts';
import { myGame } from './state.ts';
import { pressLeave } from './Leave.tsx';
import './gamebar.css';

/** The key for all sound but voices, on or off: no game uses it. */
export const SOUND_KEY = 'Digit0';
export const toggleSound = () => setAmbience(!ambience.on);

/** Whom one talks with now (voice/talk.ts), in a word. */
const WHOM = { near: 'Nära', game: 'Spelet', call: 'Samtal' } as const;

// Listening from the start, so before the games' own keys: some keep every key for themselves.
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => {
    if (!gameKey(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const on = !!gameNow();
    if (e.code === SOUND_KEY) toggleSound();
    else if (on && e.code === VOICE.micKey) void toggleMic();
    else if (on && e.code === 'Escape' && panels.open) closePanel();
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
}, true);

const key = (k: string) => (hands() === 'keys' ? ` (${k})` : '');

/** A press is the bar's alone: no aim, no look round, and no focus, or Space would press it again. */
const mine = { onPointerDown: (e: Event) => e.stopPropagation(), onMouseDown: (e: Event) => e.preventDefault() };

export const GameBar = component((ctx) => {
    const ui = ctx.signal({ why: '' });
    let bar: HTMLElement | null = null, whyTimer = 0;
    const cls = document.body.classList;
    // how wide it is, for what a game has in the same row (`--bar-w`)
    const wide = new ResizeObserver(() => document.body.style.setProperty('--bar-w', `${bar ? Math.ceil(bar.offsetWidth) : 0}px`));
    const body = effect(() => {
        const g = gameNow();
        cls.toggle('in-game', !!g);
        cls.toggle('game-full', !!g?.full);
        const m = myGame();
        cls.toggle('court-play', isOn(m) && isMatch(m!.kind));   // its own touch buttons (court/court.css)
    });
    // why the mic doesn't work, for a while: it lies over the game
    const why = effect(() => {
        ui.why = voiceHud.message;
        clearTimeout(whyTimer);
        if (voiceHud.message) whyTimer = window.setTimeout(() => { ui.why = ''; }, 9000);
    });
    ctx.onUnmounted(() => { body.stop(); why.stop(); wide.disconnect(); clearTimeout(whyTimer); cls.remove('in-game', 'game-full', 'court-play'); });
    const seen = (el: HTMLElement | null) => {
        if (bar) wide.unobserve(bar);
        bar = el;
        if (el) wide.observe(el);
    };

    return () => {
        const g = gameNow();
        if (!g) return null;
        const v = voiceHud, who = talk.n > 0 ? `${WHOM[talk.to]} · ${talk.n}` : WHOM[talk.to], choice = talk.choice;
        const mic = v.mic === 'asking' ? 'Tillåt mikrofonen' : v.on ? 'Mikrofon på' : 'Mikrofon av';
        return (
            <nav class="game-bar" data-own-start={g.ownStart ? '' : undefined} aria-label="Spelets knappar" ref={seen} {...mine}>
                <button class={`gb-mic${v.on ? ' on' : ''}${v.speaking ? ' loud' : ''}`} aria-pressed={v.on} aria-label={`${mic} · ${who}`} title={`${mic}: ${who}${key('U')}`} onClick={() => void toggleMic()}>
                    <Icon name={v.on ? 'mic' : 'micOff'} />{(!choice || v.mic === 'asking') && <small>{v.mic === 'asking' ? 'Tillåt…' : who}</small>}
                </button>
                {choice && (
                    <button class="gb-whom" aria-label={`Du pratar med ${who}. Byt`} title={talk.to === 'call' ? 'Prata med spelet i stället' : 'Prata med samtalet i stället'} onClick={switchTalk}>
                        <Icon name="swap" /><small>{who}</small>
                    </button>
                )}
                <button class={ambience.on ? 'gb-sound' : 'gb-sound off'} aria-pressed={ambience.on} aria-label={ambience.on ? 'Ljud på' : 'Ljud av'} title={`${ambience.on ? 'Stäng av' : 'Slå på'} allt ljud utom röster${key('0')}`} onClick={toggleSound}>
                    <Icon name={ambience.on ? 'sound' : 'soundOff'} />
                </button>
                <button class={isOpen('menu') ? 'gb-menu open' : 'gb-menu'} aria-label="Meny" title="Meny" onClick={() => togglePanel('menu')}><Icon name="menu" />{!g.ownStart && <Key k="" pad="Start" />}</button>
                <button class="gb-leave" aria-label="Lämna spelet" title="Lämna spelet" onClick={() => pressLeave(g.leave)}><Icon name="leave" /><span>Lämna</span></button>
                {ui.why && <div class="gb-why" role="status" onClick={() => { ui.why = ''; }}>{ui.why}</div>}
            </nav>
        );
    };
});
