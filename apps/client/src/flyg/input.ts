// Keys, mouse, touch and a gamepad made into one steering (flight.ts: Input) and the few presses the game has.
// Up is up. A key comes on over a moment, so a tap is a small turn.
import { typingIn } from '../hud/typing.ts';
import type { Input } from './flight.ts';

export type Press = 'act' | 'pause' | 'mute';
type Act = 'left' | 'right' | 'up' | 'down' | 'fast' | 'slow';
const HOLD: Record<string, Act> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', ShiftLeft: 'fast', ShiftRight: 'fast', KeyQ: 'slow', KeyC: 'slow' };
const PRESS: Record<string, Press> = { Space: 'act', KeyX: 'act', KeyE: 'act', Enter: 'act', Escape: 'pause', KeyP: 'pause', KeyM: 'mute' };
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

export function makeControls(canvas: HTMLElement, on: (p: Press) => void) {
    const held = new Set<Act>(), touch = { x: 0, y: 0, fast: false, slow: false }, mouse = { x: 0, y: 0 }, now = { x: 0, y: 0 }; let was: boolean[] = [], own = false, had = false, pad: HTMLElement | null = null;
    const down = (e: KeyboardEvent) => { e.stopPropagation(); if (typingIn(e.target) || e.metaKey || e.ctrlKey) return; const a = HOLD[e.code], p = PRESS[e.code]; if (a) { held.add(a); e.preventDefault(); } else if (p && !e.repeat && !(e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space'))) { e.preventDefault(); on(p); } };
    const up = (e: KeyboardEvent) => { e.stopPropagation(); const a = HOLD[e.code]; if (a) held.delete(a); }, clear = () => { held.clear(); Object.assign(touch, { x: 0, y: 0, fast: false, slow: false }); mouse.x = mouse.y = 0; };
    const locked = () => document.pointerLockElement === canvas, move = (e: MouseEvent) => { if (locked()) { mouse.x = clamp(mouse.x + e.movementX / 260); mouse.y = clamp(mouse.y - e.movementY / 260); } };
    const press = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; if (!locked()) { try { void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {}); } catch { /* not here: the keys do */ } } else if (e.button === 0) held.add('fast'); else if (e.button === 2) held.add('slow'); }, lift = (e: PointerEvent) => { if (e.pointerType === 'mouse') { held.delete(e.button === 2 ? 'slow' : 'fast'); } }, menu = (e: Event) => e.preventDefault();
    // (Esc with the mouse held only lets the mouse go: that is a pause too)
    const letGo = () => { if (locked()) had = true; else if (had) { had = false; if (!own) on('pause'); own = false; } };
    if (document.pointerLockElement) document.exitPointerLock(); // (the town had it)
    addEventListener('keydown', down, true); addEventListener('keyup', up, true); addEventListener('blur', clear); addEventListener('mousemove', move); canvas.addEventListener('pointerdown', press); addEventListener('pointerup', lift); canvas.addEventListener('contextmenu', menu); document.addEventListener('pointerlockchange', letGo);
    return {
        read(dt: number): Input {
            let x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), y = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0), fast = held.has('fast') || touch.fast, slow = held.has('slow') || touch.slow, fine = false;
            const p = navigator.getGamepads?.().find((g) => g?.connected);
            if (p) {
                const b = (n: number) => !!p.buttons[n]?.pressed, dead = (v: number) => (Math.abs(v) < 0.13 ? 0 : (v - Math.sign(v) * 0.13) / 0.87), ax = dead(p.axes[0] ?? 0), ay = dead(p.axes[1] ?? 0); if (ax || ay) { x = Math.sign(ax) * Math.abs(ax) ** 1.3; y = -ay; fine = true; } if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = 1; if (b(13)) y = -1; fast ||= (p.buttons[7]?.value ?? 0) > 0.2; slow ||= (p.buttons[6]?.value ?? 0) > 0.2;
                const n = [b(0), b(9)], acts: Press[] = ['act', 'pause'], old = was; was = n; n.forEach((v, i) => { if (v && !old[i]) on(acts[i]!); });
            }
            if (touch.x || touch.y) { x = touch.x; y = touch.y; fine = true; }
            const back = Math.exp(-dt * 1.5); mouse.x *= back; mouse.y *= back; if (!fine) { x = clamp(x + mouse.x); y = clamp(y + mouse.y); }
            const r = (fine ? 14 : 5.5) * dt; now.x += Math.max(-r, Math.min(r, x - now.x)); now.y += Math.max(-r, Math.min(r, y - now.y)); return { x: now.x, y: now.y, fast, slow };
        },
        shake(k: number) { const p = navigator.getGamepads?.().find((g) => g?.connected); void p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 100 + 250 * k, strongMagnitude: k, weakMagnitude: k * 0.6 }).catch(() => {}); },
        touchPad(into: HTMLElement) {
            pad = document.createElement('div'); pad.className = 'fk-touch'; pad.innerHTML = '<div class="fk-stick"><i></i></div><div class="fk-btns"><button data-k="slow">Sakta</button><button data-k="fast">Fart</button><button data-k="act" class="big">Hoppa</button></div>'; into.append(pad);
            const st = pad.querySelector('.fk-stick') as HTMLElement, knob = st.querySelector('i')!; let id = -1, cx = 0, cy = 0;
            st.addEventListener('pointerdown', (e) => { id = e.pointerId; cx = e.clientX; cy = e.clientY; st.setPointerCapture(id); }); st.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const dx = (e.clientX - cx) / 58, dy = (e.clientY - cy) / 58, l = Math.max(1, Math.hypot(dx, dy)); touch.x = dx / l; touch.y = -dy / l; knob.style.transform = `translate(${(dx / l) * 44}px,${(dy / l) * 44}px)`; });
            const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; touch.x = touch.y = 0; knob.style.transform = ''; }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
            pad.querySelectorAll('button').forEach((b) => { const k = b.dataset.k!; b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (k === 'act') on('act'); else touch[k as 'fast' | 'slow'] = true; }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => { if (k !== 'act') touch[k as 'fast' | 'slow'] = false; }); });
        },
        /** What the big touch button does now; '' hides it. */
        name(t: string) { const b = pad?.querySelector<HTMLElement>('.big'); if (b && b.textContent !== t) { b.textContent = t; b.style.visibility = t ? '' : 'hidden'; } },
        clear, free() { if (locked()) { own = true; document.exitPointerLock(); } },
        close() { this.free(); document.removeEventListener('pointerlockchange', letGo); removeEventListener('keydown', down, true); removeEventListener('keyup', up, true); removeEventListener('blur', clear); removeEventListener('mousemove', move); canvas.removeEventListener('pointerdown', press); removeEventListener('pointerup', lift); canvas.removeEventListener('contextmenu', menu); },
    };
}
