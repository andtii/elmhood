// The hand controller's other button for prompts, Y: whatever is offered on screen beside X's own prompt (to sit
// down, to talk to somebody, to take a chat, a note on the wall). It presses the button there is, or the key that
// a hint names, so a new prompt needs nothing here.

/** By their keys, the first that is shown: to sit goes before a chat one may be offered all the time. */
const PROMPTS = ['.adv-btn.go', '.lk-join .lk-btn', ...['Z', 'N', 'J', '', 'C'].map((k) => `.chat-prompt[data-k="${k}"]`)];
const seen = (el: Element) => { const b = el.getBoundingClientRect(); return b.width > 1 && b.height > 1; };

/** Does it; false when nothing is offered. */
export function pressSecond(root: ParentNode = document): boolean {
    for (const s of PROMPTS) for (const el of root.querySelectorAll<HTMLButtonElement>(s)) if (seen(el) && !el.disabled) { el.click(); return true; }
    for (const el of root.querySelectorAll<HTMLElement>('.hall-hint [data-k]')) {
        const k = el.dataset.k ?? '';
        if (!/^[NO]$/.test(k) || !seen(el)) continue;
        document.body.dispatchEvent(new KeyboardEvent('keydown', { code: `Key${k}`, key: k.toLowerCase(), bubbles: true, cancelable: true }));
        return true;
    }
    return false;
}
