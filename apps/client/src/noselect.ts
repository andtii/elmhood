// The page is a game, not a document: holding a finger down (walking with the joystick, pressing
// a button) must never start iOS's text selection, its loupe or its callout, and pinching or
// double-tapping must never zoom the page (Safari ignores `user-scalable=no`). styles.css makes
// everything unselectable; this catches what CSS alone doesn't on iPadOS: a selection started
// from text nearby, the long-press menu and the pinch that zooms the whole page.

/** Where text may still be selected and copied: fields, and the lines meant to be read (chat, events). */
const SELECTABLE = 'input, textarea, [contenteditable], [contenteditable] *, .chat-line, .ev-view';

function selectable(node: Node | null): boolean {
    const el = node instanceof Element ? node : node?.parentElement;
    return !!el?.closest(SELECTABLE);
}

export function installNoSelect(): void {
    if (typeof document === 'undefined') return;
    document.addEventListener('selectstart', (e) => {
        if (!selectable(e.target as Node)) e.preventDefault();
    });
    // a selection that started anyway (a long press next to text) is let go at once
    document.addEventListener('selectionchange', () => {
        const sel = document.getSelection();
        if (sel && !sel.isCollapsed && !selectable(sel.anchorNode)) sel.removeAllRanges();
    });
    // the long-press callout and the right-click menu, except in fields and readable text
    document.addEventListener('contextmenu', (e) => {
        if (!selectable(e.target as Node)) e.preventDefault();
    });
    // Safari's own page zoom; pinch on the map still works (it reads pointer events)
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
        document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
    }
}
