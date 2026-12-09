// On-screen controls for phones and iPads: a floating joystick on the left half of the screen,
// drag anywhere else to look around, and buttons for jump, run, fly and camera (and pick up /
// throw when something is in reach).
import { component } from 'sigx';
import { hud } from '../state.ts';
import { touch } from './input.ts';
import { setHeld, voiceHud } from '../voice/mic.ts';
import './touch.css';

const R = 56; // joystick travel radius, CSS px

export const TouchControls = component((ctx) => {
    const ui = ctx.signal({ stick: false, bx: 0, by: 0, kx: 0, ky: 0 });
    let stickId = -1, lookId = -1, lx = 0, ly = 0;

    const down = (e: PointerEvent) => {
        if (e.pointerType === 'mouse') return;
        // the left 45 % starts the joystick where the thumb lands; the rest looks around
        if (stickId < 0 && e.clientX < innerWidth * 0.45) {
            stickId = e.pointerId;
            ui.stick = true; ui.bx = e.clientX; ui.by = e.clientY; ui.kx = 0; ui.ky = 0;
        } else if (lookId < 0) {
            lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
        } else return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        e.preventDefault();
    };
    const move = (e: PointerEvent) => {
        if (e.pointerId === stickId) {
            let dx = e.clientX - ui.bx, dy = e.clientY - ui.by;
            const d = Math.hypot(dx, dy);
            if (d > R) { dx *= R / d; dy *= R / d; }
            ui.kx = dx; ui.ky = dy;
            // small dead zone, then a curve that makes slow walking easy
            const m = Math.min(d, R) / R, k = m < 0.12 ? 0 : ((m - 0.12) / 0.88) ** 1.4 / (m || 1);
            touch.moveX = (dx / R) * k;
            touch.moveY = (-dy / R) * k;
        } else if (e.pointerId === lookId) {
            touch.lookX += e.clientX - lx; touch.lookY += e.clientY - ly;
            lx = e.clientX; ly = e.clientY;
        }
    };
    const up = (e: PointerEvent) => {
        if (e.pointerId === stickId) {
            stickId = -1; ui.stick = false; touch.moveX = 0; touch.moveY = 0;
        } else if (e.pointerId === lookId) lookId = -1;
    };

    // buttons: held ones set a flag while pressed, tap ones raise a one-shot
    const hold = (key: 'jump' | 'down') => ({
        onPointerDown: (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); touch[key] = true; },
        onPointerUp: () => { touch[key] = false; },
        onPointerCancel: () => { touch[key] = false; },
        onPointerLeave: () => { touch[key] = false; },
    });
    const tap = (fn: () => void) => ({
        onPointerDown: (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); fn(); },
    });

    // push-to-talk: sends while held (voice/mic.ts)
    const talk = {
        onPointerDown: (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); setHeld(true); },
        onPointerUp: () => setHeld(false),
        onPointerCancel: () => setHeld(false),
        onPointerLeave: () => setHeld(false),
    };

    // iOS Safari: no pinch-zoom or double-tap zoom of the page while playing
    const noGesture = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', noGesture);
    document.addEventListener('dblclick', noGesture);
    ctx.onUnmounted(() => {
        document.removeEventListener('gesturestart', noGesture);
        document.removeEventListener('dblclick', noGesture);
        Object.assign(touch, { moveX: 0, moveY: 0, lookX: 0, lookY: 0, jump: false, down: false });
    });

    return () => (
        <div class="touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            {ui.stick && (
                <div class="stick" style={{ left: `${ui.bx}px`, top: `${ui.by}px` }}>
                    <div class="knob" style={{ transform: `translate(${ui.kx}px, ${ui.ky}px)` }} />
                </div>
            )}
            {!ui.stick && <div class="stick-hint">drag to walk</div>}
            <div class="tbtns">
                <button class={voiceHud.talking && !voiceHud.openMic ? 'tbtn talk on' : 'tbtn talk'} {...talk}>Talk</button>
                <button class={hud.flying ? 'tbtn on' : 'tbtn'} {...tap(() => { touch.flyPressed = true; })}>{hud.flying ? 'Land' : 'Fly'}</button>
                <button class="tbtn" {...tap(() => { touch.viewPressed = true; })}>{hud.view === 'first' ? '3rd' : '1st'}</button>
                {hud.carry && <button class={hud.carry === 'held' ? 'tbtn on' : 'tbtn'} {...tap(() => { touch.grabPressed = true; })}>{hud.carry === 'held' ? 'Throw' : 'Pick up'}</button>}
                <button class={hud.running ? 'tbtn on' : 'tbtn'} {...tap(() => { touch.run = !touch.run; hud.running = touch.run; })}>Run</button>
                {hud.flying && <button class="tbtn big" {...hold('down')}>▼</button>}
                <button class="tbtn big" {...hold('jump')}>{hud.flying ? '▲' : 'Jump'}</button>
            </div>
        </div>
    );
});
