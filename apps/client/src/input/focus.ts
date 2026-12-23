// A hand controller in everything that has buttons: the d-pad or the left stick goes to the nearest one that way,
// A presses it, B closes, the right stick scrolls. It looks at what is on the page, so a new panel needs nothing;
// a new kind of screen is a line in SCREENS. A ring shows where one is. (A game's own cards: games/pad.ts.)
// main.tsx loads this file when there is a controller, and only then.
import { BUTTON } from './buttons.ts';
import { picture, rawPad, steerStick, stick, take } from './pad.ts';
import { playing, plays, seen, watchPlaying } from './playing.ts';

export type Way = 'up' | 'down' | 'left' | 'right';
export type Box = { left: number; top: number; right: number; bottom: number };

/** How much farther off something counts for each pixel it lies to the side of the way one goes. */
const ASIDE = 2.5;

/** The nearest of `boxes` that way from `at`; -1 when there is none. */
export function nextOf(at: Box, boxes: readonly Box[], way: Way): number {
    const up = way === 'up' || way === 'down', back = way === 'up' || way === 'left';
    // along the way (grows forwards) and across it
    const along = (b: Box) => { const [p, q] = up ? [b.top, b.bottom] : [b.left, b.right]; return back ? [-q, -p] as const : [p, q] as const; };
    const across = (b: Box) => (up ? [b.left, b.right] : [b.top, b.bottom]) as [number, number];
    const [a0, a1] = along(at), [c0, c1] = across(at);
    let best = -1, least = Infinity;
    boxes.forEach((b, i) => {
        const [b0, b1] = along(b), [d0, d1] = across(b);
        // it begins past our middle and its own middle lies past ours: beside us isn't that way
        if (b0 + b1 <= a0 + a1 + 2 || b0 < (a0 + a1) / 2 - 1) return;
        const aside = Math.max(0, d0 - c1, c0 - d1);
        if (aside && b0 < a1 - 2) return;   // over or under us, and not wholly past us
        const far = Math.max(0, b0 - a1) + aside * ASIDE + Math.abs(d0 + d1 - c0 - c1) * 0.05;
        if (far < least) { least = far; best = i; }
    });
    return best;
}

/** What one can go to. */
const CAN = 'button:not(:disabled), a[href], input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled)';
const TEXT = /^(text|email|search|tel|url|password|number)$/;
const isText = (el: Element) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && TEXT.test(el.type));
const isRange = (el: Element): el is HTMLInputElement => el instanceof HTMLInputElement && el.type === 'range';

function there(root: Element): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>(CAN)].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 1 && b.height > 1 && getComputedStyle(el).visibility !== 'hidden'; });
}

// ---- the ring: over the page, so no screen draws one of its own and none cuts it off ----
let ringEl: HTMLElement | null = null, ringAt: HTMLElement | null = null, ringSeen = 0, ringRaf = 0;
function drawRing() {
    const el = ringAt;
    if (!ringEl) return;
    const on = !!el?.isConnected && playing.by === 'pad' && performance.now() - ringSeen < 400;
    ringEl.style.display = on ? '' : 'none';
    if (!on) { ringRaf = 0; return; }
    const b = el!.getBoundingClientRect(), r = parseFloat(getComputedStyle(el!).borderTopLeftRadius) || 0;
    Object.assign(ringEl.style, { transform: `translate(${b.left - 5}px, ${b.top - 5}px)`, width: `${b.width + 10}px`, height: `${b.height + 10}px`, borderRadius: `${Math.min(r, b.height / 2) + 5}px` });
    ringRaf = requestAnimationFrame(drawRing);
}
function ring(el: HTMLElement | null) {
    // (a box to tick is small: its whole row)
    ringAt = el instanceof HTMLInputElement && el.type === 'checkbox' ? el.closest('label') ?? el : el; ringSeen = performance.now();
    if (!ringEl) {
        ringEl = document.createElement('div');
        ringEl.className = 'pad-ring';
        ringEl.setAttribute('aria-hidden', 'true');
        // white between two dark lines: seen on any colour, from a sofa
        ringEl.style.cssText = 'position:fixed;left:0;top:0;z-index:2000;pointer-events:none;box-sizing:border-box;border:4px solid #fff;box-shadow:0 0 0 3px #10131a,inset 0 0 0 2px #10131a;display:none';
        document.body.append(ringEl);
    }
    ringRaf ||= requestAnimationFrame(drawRing);
}

/** Moving about in one screen: which of its buttons one is on. */
export function mover() {
    let at: HTMLElement | null = null, was: Box | null = null;
    const list = (root: Element) => there(root);
    const go = (el: HTMLElement | undefined) => {
        if (!el) return;
        if (at && at !== el && at === document.activeElement) at.blur();
        at = el;
        // a field is written in only once it is pressed: some devices put their keyboard over the page at once
        if (!isText(el)) el.focus({ preventScroll: true });
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        was = el.getBoundingClientRect();
        ring(el);
    };
    const first = (root: Element, wanted: readonly string[]) => {
        const all = list(root);
        for (const w of wanted) { const el = all.find((e) => e.matches(w)); if (el) return el; }
        return all.find((e) => !e.matches('.x, [aria-label="Stäng"], [title="Stäng"]')) ?? all[0];
    };
    /** Where one is; when that is gone (it was drawn anew), what lies nearest to where it was. */
    const here = (root: Element) => {
        if (at?.isConnected && root.contains(at) && !at.matches(':disabled')) return at;
        at = null;
        if (!was) return null;
        const { left, top } = was, off = (e: HTMLElement) => { const b = e.getBoundingClientRect(); return Math.hypot(b.left - left, b.top - top); };
        go(list(root).sort((a, b) => off(a) - off(b))[0]);
        return at;
    };
    return {
        reset() { at = null; was = null; if (ringAt) ring(null); },
        on: (root: Element) => !!here(root),
        /** On the first button there is, unless on one already. */
        begin(root: Element, wanted: readonly string[]) { if (!here(root)) go(first(root, wanted)); },
        /** Keeps the ring there. */
        stay(root: Element) { const el = here(root); if (el) { was = el.getBoundingClientRect(); ring(el); } },
        move(root: Element, way: Way, wanted: readonly string[]) {
            const el = here(root);
            if (!el) { go(first(root, wanted)); return; }
            if (isRange(el) && (way === 'left' || way === 'right')) {
                const lo = Number(el.min || 0), hi = Number(el.max || 100), step = Math.max(Number(el.step) || 1, (hi - lo) / 20);
                el.value = String(Math.max(lo, Math.min(hi, Number(el.value) + (way === 'right' ? step : -step))));
                el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
                return;
            }
            const others = list(root).filter((e) => e !== el), k = nextOf(el.getBoundingClientRect(), others.map((e) => e.getBoundingClientRect()), way);
            if (k >= 0) go(others[k]); else if (way === 'up' || way === 'down') scroll(root, way === 'up' ? -90 : 90);
        },
        press(root: Element, wanted: readonly string[]) {
            const el = here(root);
            if (!el) { go(first(root, wanted)); return; }
            if (isText(el)) el.focus(); else if (!isRange(el)) el.click();
        },
        /** Out of the field one writes in; false when there is none. */
        leave() { const el = document.activeElement; if (!el || !isText(el)) return false; (el as HTMLElement).blur(); return true; },
    };
}

/** What of a screen can be scrolled: what lies round the ring, else the first there is in it. */
function scroll(root: Element, by: number) {
    const can = (e: Element) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY);
    for (let e: Element | null = ringAt; e && root.contains(e); e = e.parentElement) if (can(e)) { e.scrollTop += by; return; }
    const el = can(root) ? root : [...root.querySelectorAll('*')].find(can);
    if (el) el.scrollTop += by;
}

/** Presses of the d-pad or the stick, again and again while held. */
export function ways() {
    let held: Way | null = null, next = 0;
    return (pad: Gamepad, now: number, withStick: boolean, fresh = false): Way | null => {
        const b = (k: keyof typeof BUTTON) => !!pad.buttons[BUTTON[k]]?.pressed, x = withStick ? pad.axes[0] ?? 0 : 0, y = withStick ? pad.axes[1] ?? 0 : 0;
        const way: Way | null = b('Up') ? 'up' : b('Down') ? 'down' : b('Left') ? 'left' : b('Right') ? 'right'
            : Math.max(Math.abs(x), Math.abs(y)) < 0.55 ? null : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';
        if (way !== held) { held = way; next = now + 420; return fresh ? null : way; }
        if (!way || now < next) return null;
        next = now + 130;
        return way;
    };
}

/** Whatever takes the controller while it is up, what lies uppermost first. `first`: where one begins (else its
 *  first button that doesn't close it). `esc` false: B does nothing. `walk`: one goes on walking with the left stick.
 *  `cross`: a picture (pad.ts): the left stick moves it, the triggers zoom and A chooses what is under the cross, until the
 *  d-pad goes to a button. `close`: the button B presses, where Esc doesn't close it.
 *  `late`: it comes by itself in the middle of a game, so what one was pressing then isn't meant for it.
 *  `start`: Start closes it, as it opened it. */
type Screen = { at: string; first?: readonly string[]; esc?: false; walk?: true; cross?: true; close?: string; late?: true; start?: true };
const SCREENS: readonly Screen[] = [
    { at: '.trouble', first: ['.go'], esc: false },
    { at: '.join.over', esc: false },
    { at: '.lv-ask' },
    { at: '.kc', first: ['.kc-shuffle'] },
    { at: '.em-wheel' },
    { at: '.note-writer', first: ['textarea'], close: '.note-cancel' },
    { at: '.hud .hud-menu, .hud .hud-help', first: ['.menu-grid .menu-tile', '.board-start button'], start: true },
    { at: '.hi', first: ['.hi-card'] },
    { at: '.ev-view' },
    // (its waiting room is a screen of its own: one begins on Starta or Redo, not where the button one pressed was)
    { at: '.gl:has(.lb-me)', first: ['.lb-go'] },
    { at: '.gl', first: ['.gl-main'] },
    { at: '.hub', first: ['.hub-tile, .hub-place, .tl-on'] },
    { at: '.map', cross: true, first: ['.map-go', '.map-sel button', '.map-person', '.map-zoom button'] },
    // the cards of the games behind a portal: their menus, the pause, how it went
    { at: '.bg-paused, .fj-pause, .fk-pause', first: ['.bg-go', '.fj-resume'], start: true },
    { at: '.bg-menu, .bg-map, .fj-menu, .fj-done', first: ['.bg-go', '.fj-go'] },
    { at: '.fk-card:has(button)', esc: false },
    // how a match or a hole went
    { at: '.ct-end, .pg-end', walk: true, late: true, close: '.ct-btn, .pg-btn' },
    { at: '.mg-card', first: ['.mg-hit'], walk: true, late: true, close: '.mg-x' },
    { at: '.dg-result:has(.dg-btn:not(:disabled))', walk: true, late: true, close: '.dg-btn' },
    { at: '.hud .panel', walk: true },
    // after a match: to the lobby, or stay
    { at: '.hub-after:has(button)', first: ['.lk-btn:not(.lk-ghost)'], walk: true, late: true, close: '.lk-btn:last-child' },
    // a name is thrown with the dice, so nobody has to write to get in
    { at: '.join', first: ['.tk-form:has(input:placeholder-shown) .tk-dice', '.tk-go', '.sign-go'], esc: false },
];
export function screenNow() {
    for (const s of SCREENS) {
        const root = [...document.querySelectorAll<HTMLElement>(s.at)].find((el) => el.offsetWidth > 0);
        if (root) return { s, root };
    }
    return null;
}

/** A game's bar (games/GameBar.tsx: the mic, the sound, the menu, out of it): Start goes to it and back to the game. */
const BAR: Screen = { at: '.game-bar:not([data-own-start])', first: ['.gb-menu'] };
const barNow = () => { const root = document.querySelector<HTMLElement>(BAR.at); return root && root.offsetWidth > 0 ? { s: BAR, root } : null; };

/** Closes what is up, as Esc does. */
function escape() {
    const on = document.activeElement ?? document.body;
    on.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }));
    plays('pad');   // (no key was pressed)
}

const FAST = 900, LATE = 700;
/** How fast the map goes by (px a second) and is zoomed (times a second), with the stick and the triggers all the way out. */
const PAN = 900, ZOOM = 5;
type Btn = 'A' | 'B' | 'Start' | 'Back';
/** One look at the controller: `step(pad, now, dt)`. */
export function walker() {
    const m = mover(), way = ways(), down: Partial<Record<Btn, boolean>> = {};
    let root: Element | null = null, was: Screen | null = null, chosen = 0, bar = false, since = 0;
    const pressed = (pad: Gamepad, b: Btn) => { const is = !!pad.buttons[BUTTON[b]]?.pressed, w = !!down[b]; down[b] = is; return is && !w; };
    return (pad: Gamepad, now: number, dt: number) => {
        const over = screenNow();
        if (over) bar = false;
        const up = over ?? (bar ? barNow() : null), fresh = (up?.root ?? null) !== root || (up?.s ?? null) !== was;
        if (fresh) { root = up?.root ?? null; was = up?.s ?? null; m.reset(); since = now; }
        take(!up ? '' : up.s.walk ? 'buttons' : 'all');
        const a = pressed(pad, 'A'), b = pressed(pad, 'B'), start = pressed(pad, 'Start'), back = pressed(pad, 'Back'), to = way(pad, now, !!up && !up.s.walk && !up.s.cross, fresh);
        // (at once: a throw held just now is not let go)
        if (!up) { bar = start && !!barNow(); if (bar) take('all'); return; }
        const wanted = up.s.first ?? [];
        if (playing.by === 'pad' && !up.s.cross) m.begin(up.root, wanted);
        if (fresh || (up.s.late && now - since < LATE)) return;   // what opened it is still held
        m.stay(up.root);
        if (to) m.move(up.root, to, wanted);
        const y = stick(pad.axes[3] ?? 0);
        if (y) scroll(up.root, y * FAST * dt);
        if (up.s.cross && picture.by) {
            const x = steerStick(pad.axes[0] ?? 0), z = steerStick(pad.axes[1] ?? 0), k = (pad.buttons[BUTTON.RT]?.value ?? 0) - (pad.buttons[BUTTON.LT]?.value ?? 0);
            if (x || z) { m.reset(); picture.by.pan(-x * PAN * dt, -z * PAN * dt); }
            if (k) picture.by.zoom(ZOOM ** (k * dt));
            if (back) { escape(); return; }
            // a card has come up for what was under the cross: on its button at once, so A goes there
            if (a && !m.on(up.root)) { picture.by.tap(); chosen = 6; return; }
            if (chosen && !--chosen) { const go = up.root.querySelector('.map-go'); if (go) m.begin(up.root, wanted); }
        }
        if (a) m.press(up.root, wanted);
        else if (bar && (b || start)) bar = false;
        else if (b) { if (m.leave()) return; if (up.s.close) up.root.querySelector<HTMLElement>(up.s.close)?.click(); else if (up.s.esc !== false) escape(); }
        else if (start && up.s.start) escape();
    };
}

/** From now on, while there is a controller. */
export function startFocus() {
    let raf = 0, last = 0;
    const step = walker();
    const frame = (now: number) => {
        const pad = rawPad();
        if (!pad) { raf = 0; take(''); return; }
        raf = requestAnimationFrame(frame);
        seen(pad);   // (at once, so the first press shows the ring too)
        step(pad, now, Math.min(0.05, (now - last) / 1000)); last = now;
    };
    const go = () => { raf ||= requestAnimationFrame(frame); };
    const stop = watchPlaying();
    addEventListener('gamepadconnected', go);
    go();
    return () => { stop(); cancelAnimationFrame(raf); raf = 0; removeEventListener('gamepadconnected', go); take(''); };
}
