// What the games behind a portal hear: keys held and keys pressed (caught before the town hears them), a gamepad, and a
// stick and buttons on a touch screen. Each game says which keys and buttons it has, and makes them into its own steering.
// A key let go is heard by the town too: one walks in with W down, and else the town would think it still is on coming back.
import { typingIn } from '../hud/typing.ts';

const connected = () => navigator.getGamepads?.().find((g) => g?.connected) ?? null;
/** A gamepad's stick: nothing near the middle. */
export const stick = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) / 0.88;
/** The same for steering: finer near the middle than at the edge. */
export const steerStick = (v: number) => { const k = stick(v); return Math.sign(k) * Math.abs(k) ** 1.35; };

export type Controls<A extends string, P extends string> = {
    /** by the key's place (KeyboardEvent.code): what it does while held, and what a press of it does */
    hold: Record<string, A>; press: Record<string, P>;
    /** by the gamepad's button: what a press of it does */
    pad: [number, P][];
    on: (p: P) => void;
    /** all was let go of (the window lost its focus, a pause) */
    cleared?: () => void;
};
export type TouchButton<A extends string, P extends string> = { label: string; big?: boolean } & ({ hold: A } | { press: P });

export function listen<A extends string, P extends string>({ hold, press, pad, on, cleared }: Controls<A, P>) {
    const held = new Set<A>(), touch = { x: 0, y: 0 }; let was: boolean[] = [];
    // (Space and Enter on a button press that button)
    const onButton = (e: KeyboardEvent) => e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space');
    const down = (e: KeyboardEvent) => {
        e.stopPropagation(); if (typingIn(e.target) || e.metaKey || e.ctrlKey) return;
        const a = hold[e.code], p = press[e.code];
        if (a) { held.add(a); if (!onButton(e)) e.preventDefault(); } else if (p && !e.repeat && !onButton(e)) { e.preventDefault(); on(p); }
    };
    const up = (e: KeyboardEvent) => { const a = hold[e.code]; if (a) held.delete(a); };
    const clear = () => { held.clear(); touch.x = touch.y = 0; cleared?.(); };
    addEventListener('keydown', down, true); addEventListener('keyup', up, true); addEventListener('blur', clear);
    return {
        held, /** the touch stick, -1..1 each way, up is + */ touch, clear,
        /** one of two opposite keys: -1, 0 or 1 */
        axis: (less: A, more: A) => (held.has(more) ? 1 : 0) - (held.has(less) ? 1 : 0),
        /** The gamepad there is, once a picture: its new presses are told first. */
        gamepad(): Gamepad | null {
            const p = connected(); if (!p) return null;
            const now = pad.map(([n]) => !!p.buttons[n]?.pressed), old = was; was = now; now.forEach((v, i) => { if (v && !old[i]) on(pad[i]![1]); }); return p;
        },
        /** A shake in the hands, on a gamepad that can: k 0..1. */
        shake(k: number) { void connected()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90 + 220 * k, strongMagnitude: k, weakMagnitude: k * 0.6 }).catch(() => {}); },
        /** The stick and the buttons, put into `into`; the game's css draws them (`<cls>-touch`, `-stick`, `-btns`, `.big`). */
        touchPad(into: HTMLElement, cls: string, buttons: TouchButton<A, P>[]): HTMLElement {
            const root = document.createElement('div'); root.className = `${cls}-touch`; root.innerHTML = `<div class="${cls}-stick"><i></i></div><div class="${cls}-btns"></div>`; into.append(root);
            const st = root.firstElementChild as HTMLElement, knob = st.querySelector('i')!; let id = -1, cx = 0, cy = 0;
            st.addEventListener('pointerdown', (e) => { id = e.pointerId; cx = e.clientX; cy = e.clientY; st.setPointerCapture(id); });
            st.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const dx = (e.clientX - cx) / 56, dy = (e.clientY - cy) / 56, l = Math.max(1, Math.hypot(dx, dy)); touch.x = dx / l; touch.y = -dy / l; knob.style.transform = `translate(${(dx / l) * 42}px,${(dy / l) * 42}px)`; });
            const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; touch.x = touch.y = 0; knob.style.transform = ''; }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
            for (const q of buttons) {
                const b = document.createElement('button'); b.textContent = q.label; if (q.big) b.className = 'big'; root.lastElementChild!.append(b);
                b.addEventListener('pointerdown', (e) => { e.preventDefault(); if ('press' in q) on(q.press); else held.add(q.hold); });
                if ('hold' in q) for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => { held.delete(q.hold); });
            }
            return root;
        },
        close() { removeEventListener('keydown', down, true); removeEventListener('keyup', up, true); removeEventListener('blur', clear); },
    };
}
