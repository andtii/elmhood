// The keys, a gamepad and touch, made into what the rider does (sim.ts: Input). A key is all or nothing,
// so the steering comes on over a moment: a tap is a small turn, held it goes all the way over.
import { typingIn } from '../hud/typing.ts';
import type { Input } from './sim.ts';

type Act = 'left' | 'right' | 'up' | 'down' | 'jump' | 'g1' | 'g2' | 'g3' | 'g4' | 'look';
export type Press = 'pause' | 'again' | 'top' | 'gear' | 'mute' | 'next' | 'go' | 'map' | 'back' | 'up' | 'down';
const HOLD: Record<string, Act> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'g1', KeyK: 'g2', KeyL: 'g3', KeyI: 'g4', Digit1: 'g1', Digit2: 'g2', Digit3: 'g3', Digit4: 'g4', ShiftLeft: 'g1', ShiftRight: 'g1', KeyQ: 'look', KeyC: 'look' };
const PRESS: Record<string, Press> = { Escape: 'pause', KeyP: 'pause', KeyR: 'again', KeyT: 'top', KeyG: 'gear', KeyM: 'mute', KeyN: 'next', KeyF: 'map', Enter: 'go' };

export function makeControls(on: (p: Press) => void) {
    const held = new Set<Act>(), touch = { x: 0, y: 0, jump: false, grab: false, look: false }; let steer = 0, pads: boolean[] = [];
    const down = (e: KeyboardEvent) => {
        e.stopPropagation(); if (typingIn(e.target) || e.metaKey || e.ctrlKey) return;
        const a = HOLD[e.code], p = PRESS[e.code]; if (a) { held.add(a); if (!(e.target instanceof HTMLButtonElement && e.code === 'Space')) e.preventDefault(); } else if (p && !e.repeat) { if (!(e.code === 'Enter' && e.target instanceof HTMLButtonElement)) { e.preventDefault(); on(p); } }
    };
    const up = (e: KeyboardEvent) => { e.stopPropagation(); const a = HOLD[e.code]; if (a) held.delete(a); }, clear = () => { held.clear(); touch.x = touch.y = 0; touch.jump = touch.grab = touch.look = false; };
    addEventListener('keydown', down, true); addEventListener('keyup', up, true); addEventListener('blur', clear);
    return {
        read(dt: number): Input {
            let x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), y = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0), jump = held.has('jump'), grab = held.has('g1') ? 1 : held.has('g2') ? 2 : held.has('g3') ? 3 : held.has('g4') ? 4 : 0, fine = false;
            const p = navigator.getGamepads?.().find((g) => g?.connected);
            if (p) {
                const b = (n: number) => !!p.buttons[n]?.pressed, ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0, dead = (v: number) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88);
                if (dead(ax)) { x = dead(ax); x = Math.sign(x) * Math.abs(x) ** 1.35; fine = true; } if (Math.abs(ay) > 0.3) y = -ay;
                if (b(14)) x = -1; if (b(15)) x = 1;
                const rt = p.buttons[7]?.value ?? 0, lt = p.buttons[6]?.value ?? 0; if (rt > 0.1) y = rt; if (lt > 0.1) y = -lt;
                jump ||= b(0); grab ||= b(2) ? 1 : b(1) ? 2 : b(3) ? 3 : b(5) ? 4 : 0;
                const now = [b(9), b(8), b(4), b(1), b(12), b(13), b(0)], acts: Press[] = ['pause', 'again', 'gear', 'back', 'up', 'down', 'go'], was = pads; pads = now; now.forEach((v, i) => { if (v && !was[i]) on(acts[i]!); });
            }
            if (touch.x || touch.y) { x = touch.x; y = touch.y; fine = true; } jump ||= touch.jump; if (touch.grab) grab = 1;
            // quickly back, a little slower over
            const rate = fine ? 30 : x === 0 || x * steer < 0 ? 12 : 5.6; steer += Math.max(-rate * dt, Math.min(rate * dt, x - steer));
            return { steer: Math.max(-1, Math.min(1, steer)), lean: Math.max(-1, Math.min(1, y)), jump, grab };
        },
        /** Looking behind one: held down (on a gamepad the right stick, pressed or pulled back). */
        back() { const p = navigator.getGamepads?.().find((g) => g?.connected); return held.has('look') || touch.look || !!p && (!!p.buttons[11]?.pressed || (p.axes[3] ?? 0) > 0.6); },
        /** A shake in the hands, on a gamepad that can: k 0..1. */
        shake(k: number) { const p = navigator.getGamepads?.().find((g) => g?.connected); void p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90 + 220 * k, strongMagnitude: k, weakMagnitude: k * 0.6 }).catch(() => {}); },
        /** The touch controls, put into `into`. */
        touchPad(into: HTMLElement) {
            const pad = document.createElement('div'); pad.className = 'bg-touch';
            pad.innerHTML = '<div class="bg-stick"><i></i></div><button class="bg-back" data-k="look">Titta bakåt</button><div class="bg-btns"><button data-k="grab">Grepp</button><button data-k="jump" class="big">Hopp</button></div>'; into.append(pad);
            const st = pad.querySelector('.bg-stick') as HTMLElement, knob = st.querySelector('i')!; let id = -1, cx = 0, cy = 0;
            st.addEventListener('pointerdown', (e) => { id = e.pointerId; cx = e.clientX; cy = e.clientY; st.setPointerCapture(id); });
            st.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const dx = (e.clientX - cx) / 56, dy = (e.clientY - cy) / 56, l = Math.max(1, Math.hypot(dx, dy)); touch.x = dx / l; touch.y = Math.abs(dy / l) > 0.35 ? -dy / l : 0; knob.style.transform = `translate(${(dx / l) * 42}px,${(dy / l) * 42}px)`; });
            const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; touch.x = touch.y = 0; knob.style.transform = ''; }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
            pad.querySelectorAll('button').forEach((b) => { const k = b.dataset.k as 'jump' | 'grab' | 'look'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); touch[k] = true; }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => { touch[k] = false; }); });
        },
        clear,
        close() { removeEventListener('keydown', down, true); removeEventListener('keyup', up, true); removeEventListener('blur', clear); },
    };
}
