// Lifting a card on a page of cards and putting it down somewhere else, as on the Dev board
// (develop/drag.ts). With a mouse or a pen a card is dragged once it has moved a few pixels; with a
// finger only after it is held still for a moment, so that a swipe still scrolls the page. A press
// that never became a drag is a click. The gesture is pure (`gesture`, tested); `cardDrag` puts it on
// the page: a copy of the card follows the pointer, and the page that uses it says what lies under it
// and what a drop does.

/** A mouse drags after this many pixels; a finger that moves this far before it is held, scrolls. */
export const MOVE = 6;
/** A finger holds this long (ms) to pick a card up. */
export const HOLD = 280;

export type Gesture = 'press' | 'held' | 'drag' | 'scroll';

/** What a press has become after moving `dist` px in `ms` ms (with a mouse or pen when `mouse`). */
export function gesture(was: Gesture, mouse: boolean, dist: number, ms: number): Gesture {
    if (was === 'drag' || was === 'scroll') return was;
    if (mouse) return dist >= MOVE ? 'drag' : 'press';
    if (was === 'held') return dist >= 2 ? 'drag' : 'held';
    if (dist >= MOVE) return 'scroll';
    return ms >= HOLD ? 'held' : 'press';
}

type Press<K> = { n: K; id: number; x: number; y: number; t: number; mouse: boolean; state: Gesture; el: HTMLElement; ghost?: HTMLElement; timer?: number };

/**
 * Cards are elements with `data-card`; `cls` begins the classes given to the copy (`-ghost`), the card
 * it was made from (`-lifted`) and one a finger holds (`-holding`). `can` says whether a card may move,
 * `over` hears where the pointer is while it drags (null when it is over), `drop` where it was let go.
 * Returns the handler for a card's pointerdown and a stop for the page's listeners; `dropped()` tells
 * a click that ends a drag.
 */
export function cardDrag<K>(o: { cls: string; can: (n: K) => boolean; over: (at: { x: number; y: number; n: K; el: HTMLElement } | null) => void; drop: (n: K, x: number, y: number, el: HTMLElement) => void }) {
    let p: Press<K> | null = null;
    let justDropped = 0;
    const start = (e: PointerEvent) => {
        if (!p) return;
        p.state = 'drag';
        const r = p.el.getBoundingClientRect(), g = p.el.cloneNode(true) as HTMLElement;
        g.classList.add(`${o.cls}-ghost`);
        Object.assign(g.style, { width: `${r.width}px`, left: `${r.left}px`, top: `${r.top}px` });
        g.dataset.dx = String(e.clientX - r.left); g.dataset.dy = String(e.clientY - r.top);
        document.body.append(g);
        p.ghost = g;
        p.el.classList.add(`${o.cls}-lifted`);
    };
    const follow = (e: PointerEvent) => {
        if (!p?.ghost) return;
        p.ghost.style.left = `${e.clientX - Number(p.ghost.dataset.dx)}px`;
        p.ghost.style.top = `${e.clientY - Number(p.ghost.dataset.dy)}px`;
        o.over({ x: e.clientX, y: e.clientY, n: p.n, el: p.el });
    };
    const end = (e: PointerEvent | null) => {
        if (!p) return;
        const was = p;
        p = null;
        clearTimeout(was.timer);
        was.ghost?.remove();
        was.el.classList.remove(`${o.cls}-lifted`, `${o.cls}-holding`);
        if (was.state !== 'drag') return;
        justDropped = Date.now();
        o.over(null);
        if (e) o.drop(was.n, e.clientX, e.clientY, was.el);
    };
    const move = (e: PointerEvent) => {
        if (!p || e.pointerId !== p.id) return;
        const was = p.state;
        p.state = gesture(was, p.mouse, Math.hypot(e.clientX - p.x, e.clientY - p.y), e.timeStamp - p.t);
        if (p.state === 'scroll') { end(null); return; }
        if (p.state === 'drag' && was !== 'drag') start(e);
        if (p.state === 'drag') { e.preventDefault(); follow(e); }
    };
    const up = (e: PointerEvent) => { if (p && e.pointerId === p.id) end(e); };
    const cancel = () => end(null);
    // a finger that holds a card mustn't scroll the page meanwhile (Safari scrolls unless told not to)
    const touch = (e: TouchEvent) => { if (p && (p.state === 'held' || p.state === 'drag')) e.preventDefault(); };
    addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    addEventListener('touchmove', touch, { passive: false });

    return {
        down(e: PointerEvent, n: K) {
            if (p || e.button > 0 || !o.can(n)) return;
            const el = (e.currentTarget as HTMLElement).closest('[data-card]') as HTMLElement | null;
            if (!el) return;
            const mouse = e.pointerType !== 'touch';
            p = { n, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, mouse, state: 'press', el };
            if (!mouse) p.timer = window.setTimeout(() => { if (p?.state === 'press') { p.state = 'held'; p.el.classList.add(`${o.cls}-holding`); } }, HOLD);
        },
        /** a click right after a drag is the drop, not a press on the card */
        dropped: () => Date.now() - justDropped < 400,
        stop() {
            cancel();
            removeEventListener('pointermove', move);
            removeEventListener('pointerup', up);
            removeEventListener('pointercancel', cancel);
            removeEventListener('touchmove', touch);
        },
    };
}
