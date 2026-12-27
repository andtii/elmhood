// Keys, mouse, touch and a gamepad made into one steering (flight.ts: Input) and the few presses the game has.
// Up is up. A key comes on over a moment, so a tap is a small turn.
import { BUTTON } from '../input/buttons.ts';
import { steerStick, stick } from '../input/pad.ts';
import { FLYG, holds } from '../input/games.ts';
import { listen } from '../portalgame/controls.ts';
import type { Input } from './flight.ts';

export type Press = 'act' | 'pause' | 'roll';
type Act = 'left' | 'right' | 'up' | 'down' | 'fast' | 'slow';
const HOLD: Record<string, Act> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', ShiftLeft: 'fast', ShiftRight: 'fast', KeyQ: 'slow', KeyC: 'slow' };
const PRESS: Record<string, Press> = { Space: 'act', KeyX: 'act', KeyE: 'act', Enter: 'act', KeyR: 'roll', KeyF: 'roll', Escape: 'pause', KeyP: 'pause' };
const PAD: [number, Press][] = [[BUTTON.A, 'act'], [BUTTON.Y, 'roll'], [BUTTON.Start, 'pause']];
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

export function makeControls(canvas: HTMLElement, on: (p: Press) => void) {
    const mouse = { x: 0, y: 0 }, now = { x: 0, y: 0 }, c = listen<Act, Press>({ hold: HOLD, press: PRESS, pad: PAD, on, cleared: () => { mouse.x = mouse.y = 0; } }), { held, touch } = c; let own = false, had = false, pad: HTMLElement | null = null;
    const locked = () => document.pointerLockElement === canvas, move = (e: MouseEvent) => { if (locked()) { mouse.x = clamp(mouse.x + e.movementX / 260); mouse.y = clamp(mouse.y - e.movementY / 260); } };
    const press = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; if (!locked()) { try { void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {}); } catch { /* not here: the keys do */ } } else if (e.button === 0) held.add('fast'); else if (e.button === 2) held.add('slow'); }, lift = (e: PointerEvent) => { if (e.pointerType === 'mouse') { held.delete(e.button === 2 ? 'slow' : 'fast'); } }, menu = (e: Event) => e.preventDefault();
    // (Esc with the mouse held only lets the mouse go: that is a pause too)
    const letGo = () => { if (locked()) had = true; else if (had) { had = false; if (!own) on('pause'); own = false; } };
    if (document.pointerLockElement) document.exitPointerLock(); // (the town had it)
    addEventListener('mousemove', move); canvas.addEventListener('pointerdown', press); addEventListener('pointerup', lift); canvas.addEventListener('contextmenu', menu); document.addEventListener('pointerlockchange', letGo);
    return {
        read(dt: number): Input {
            let x = c.axis('left', 'right'), y = c.axis('down', 'up'), fast = held.has('fast'), slow = held.has('slow'), fine = false;
            const p = c.gamepad();
            if (p) {
                const b = (n: number) => !!p.buttons[n]?.pressed, ax = steerStick(p.axes[0] ?? 0), ay = stick(p.axes[1] ?? 0); if (ax || ay) { x = ax; y = -ay; fine = true; } if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = 1; if (b(13)) y = -1; fast ||= (p.buttons[BUTTON.RT]?.value ?? 0) > 0.2 || holds(p, FLYG.fast); slow ||= (p.buttons[BUTTON.LT]?.value ?? 0) > 0.2 || holds(p, FLYG.slow);
            }
            if (touch.x || touch.y) { x = touch.x; y = touch.y; fine = true; }
            const back = Math.exp(-dt * 1.5); mouse.x *= back; mouse.y *= back; if (!fine) { x = clamp(x + mouse.x); y = clamp(y + mouse.y); }
            const r = (fine ? 14 : 5.5) * dt; now.x += Math.max(-r, Math.min(r, x - now.x)); now.y += Math.max(-r, Math.min(r, y - now.y)); return { x: now.x, y: now.y, fast, slow };
        },
        shake: c.shake,
        touchPad(into: HTMLElement) { pad = c.touchPad(into, 'fk', [{ label: 'Rulle', press: 'roll' }, { label: 'Sakta', hold: 'slow' }, { label: 'Fart', hold: 'fast' }, { label: 'Hoppa', press: 'act', big: true }]); },
        /** What the big touch button does now; '' hides it. */
        name(t: string) { const b = pad?.querySelector<HTMLElement>('.big'); if (b && b.textContent !== t) { b.textContent = t; b.style.visibility = t ? '' : 'hidden'; } },
        clear: c.clear, free() { if (locked()) { own = true; document.exitPointerLock(); } },
        close() { this.free(); document.removeEventListener('pointerlockchange', letGo); c.close(); removeEventListener('mousemove', move); canvas.removeEventListener('pointerdown', press); removeEventListener('pointerup', lift); canvas.removeEventListener('contextmenu', menu); },
    };
}
