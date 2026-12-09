// Where the HUD's pieces are on screen, for the overlap check (`hud` in tools/scripts/browser-check.ts,
// read through `__elmhood.hud()` in probe.ts). A piece is an outermost absolutely or fixed positioned
// element inside the HUD (`.hud`) or the touch controls (`.touch`) that is visible. A positioned layer
// that covers (almost) the whole screen, like the HUD itself, the town map or the emote wheel's
// backdrop, is not a piece: the pieces inside it are. `data-hud-free` keeps an element out (a tag
// that follows something in the world, which may pass behind a button).

export type HudBox = { name: string; x: number; y: number; w: number; h: number };

const ROOTS = ['.hud', '.touch'];

function visible(el: Element, cs: CSSStyleDeclaration) {
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 1 && r.height >= 1;
}

/** A short name for a piece: its classes, else its tag, and the start of its text. */
function nameOf(el: Element) {
    const cls = [...el.classList].join('.');
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
    return `${cls ? `.${cls}` : el.tagName.toLowerCase()}${text ? ` "${text}"` : ''}`;
}

export function hudBoxes(): { vw: number; vh: number; boxes: HudBox[] } {
    const vw = window.innerWidth, vh = window.innerHeight;
    const boxes: HudBox[] = [];
    const walk = (el: Element) => {
        for (const c of el.children) {
            if (c.hasAttribute('data-hud-free')) continue;
            const cs = getComputedStyle(c);
            if (cs.display === 'none') continue;
            const positioned = cs.position === 'absolute' || cs.position === 'fixed';
            if (!positioned) { walk(c); continue; }
            const r = c.getBoundingClientRect();
            if (r.width >= vw * 0.9 && r.height >= vh * 0.9) { walk(c); continue; } // a full-screen layer
            if (!visible(c, cs)) continue;
            boxes.push({ name: nameOf(c), x: r.left, y: r.top, w: r.width, h: r.height });
        }
    };
    for (const sel of ROOTS) for (const root of document.querySelectorAll(sel)) walk(root);
    return { vw, vh, boxes };
}
