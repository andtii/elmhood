// Whether somebody is writing: a key pressed in a text field is a letter, not the game's.

type Field = { tagName?: string; isContentEditable?: boolean };

/** Is it a field one writes in? A key press's `target`, or what has the focus. */
export function typingIn(target: EventTarget | Field | null): boolean {
    const el = target as Field | null;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || !!el.isContentEditable);
}
