// Dragging a card on the board to another column (docs/design/develop.md, "Dragging"): the gesture and
// the copy that follows the pointer are cardDrag.ts's; here the column under it lights up, and dropping
// the card on another column calls `drop`.
import { cardDrag } from '../cardDrag.ts';

/**
 * Cards are elements with `data-card` (their number) that `can(n)` says may move; columns are
 * elements with `data-status`. Returns the handler for a card's pointerdown, and a stop for the page's
 * listeners. `dropped()` tells a click that ends a drag not to open the card.
 */
export function boardDrag(can: (n: number) => boolean, drop: (n: number, status: string) => void) {
    let lit: HTMLElement | null = null;
    const columnAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest('[data-status]') as HTMLElement | null) ?? null;
    const light = (col: HTMLElement | null) => {
        if (lit === col) return;
        lit?.classList.remove('dv-over');
        col?.classList.add('dv-over');
        lit = col;
    };
    return cardDrag<number>({
        cls: 'dv', can,
        over: (at) => light(at && columnAt(at.x, at.y)),
        drop(n, x, y, el) {
            const to = columnAt(x, y)?.dataset.status, from = el.closest('[data-status]') as HTMLElement | null;
            if (to && to !== from?.dataset.status) drop(n, to);
        },
    });
}
