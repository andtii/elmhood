// Dragging a card on the board to another column (docs/design/develop.md, "Dragging"). With a
// mouse or a pen a card is dragged once it has moved a few pixels; with a finger only after it is
// held still for a moment, so that a swipe still scrolls the page. A press that never became a drag
// is a click, and opens the card. The gesture is pure (`gesture`, tested); `boardDrag` puts it on the
// page: a copy of the card follows the pointer, the column under it lights up, and dropping it on
// another column calls `drop`.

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

type Press = { n: number; id: number; x: number; y: number; t: number; mouse: boolean; state: Gesture; el: HTMLElement; ghost?: HTMLElement; over?: HTMLElement | null; timer?: number };

/**
 * Cards are elements with `data-card` (their number) that `can(n)` says may move; columns are
 * elements with `data-status`. Returns the handler for a card's pointerdown, and a stop for the page's
 * listeners. `dropped()` tells a click that ends a drag not to open the card.
 */
export function boardDrag(can: (n: number) => boolean, drop: (n: number, status: string) => void) {
    let p: Press | null = null;
    let justDropped = 0;
    const columnAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest('[data-status]') as HTMLElement | null) ?? null;
    const light = (col: HTMLElement | null) => {
        if (!p || p.over === col) return;
        p.over?.classList.remove('dv-over');
        col?.classList.add('dv-over');
        p.over = col;
    };
    const start = (e: PointerEvent) => {
        if (!p) return;
        p.state = 'drag';
        const r = p.el.getBoundingClientRect(), g = p.el.cloneNode(true) as HTMLElement;
        g.classList.add('dv-ghost');
        Object.assign(g.style, { width: `${r.width}px`, left: `${r.left}px`, top: `${r.top}px` });
        g.dataset.dx = String(e.clientX - r.left); g.dataset.dy = String(e.clientY - r.top);
        document.body.append(g);
        p.ghost = g;
        p.el.classList.add('dv-lifted');
    };
    const follow = (e: PointerEvent) => {
        if (!p?.ghost) return;
        p.ghost.style.left = `${e.clientX - Number(p.ghost.dataset.dx)}px`;
        p.ghost.style.top = `${e.clientY - Number(p.ghost.dataset.dy)}px`;
        light(columnAt(e.clientX, e.clientY));
    };
    const end = (e: PointerEvent | null) => {
        if (!p) return;
        clearTimeout(p.timer);
        if (p.state === 'drag') {
            justDropped = Date.now();
            const col = e ? columnAt(e.clientX, e.clientY) : null, to = col?.dataset.status;
            const from = p.el.closest('[data-status]') as HTMLElement | null;
            if (to && to !== from?.dataset.status) drop(p.n, to);
        }
        p.ghost?.remove();
        p.over?.classList.remove('dv-over');
        p.el.classList.remove('dv-lifted', 'dv-holding');
        p = null;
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
        down(e: PointerEvent, n: number) {
            if (p || e.button > 0 || !can(n)) return;
            const el = (e.currentTarget as HTMLElement).closest('[data-card]') as HTMLElement | null;
            if (!el) return;
            const mouse = e.pointerType !== 'touch';
            p = { n, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, mouse, state: 'press', el };
            if (!mouse) p.timer = window.setTimeout(() => { if (p?.state === 'press') { p.state = 'held'; p.el.classList.add('dv-holding'); } }, HOLD);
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
