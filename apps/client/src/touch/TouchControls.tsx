// On-screen controls for phones and iPads: a floating joystick on the left half of the screen,
// drag anywhere else to look around, and four buttons round the bottom right corner: Hoppa,
// Spring, Prata (hold) and Hälsa (zone K in the HUD design), with a small Öppen mikrofon switch
// above Prata (while it is on, Prata is a tap that mutes). Pick up / throw appears as a prompt
// when something is in reach; fly and the camera are in the menu (hud/Menu.tsx).
import { component, effect } from 'sigx';
import { hud } from '../state.ts';
import { touch } from './input.ts';
import { setHeld, toggleMute, toggleOpenMic, voiceHud } from '../voice/mic.ts';
import { toggleWheel } from '../emotes/state.ts';
import { bikeUi } from '../bikes/ui.ts';
import { Icon } from '../hud/icons.tsx';
import { golfMode } from '../discgolf/store.ts';
import { hintsDone, view } from '../hud/view.ts';
import './touch.css';

const R = 56; // joystick travel radius, CSS px

export const TouchControls = component((ctx) => {
    const ui = ctx.signal({ stick: false, bx: 0, by: 0, kx: 0, ky: 0 });
    let stickId = -1, lookId = -1, lx = 0, ly = 0, sx = 0, sy = 0;

    const aiming = () => golfMode() === 'aim' || golfMode() === 'pull';
    const drop = () => { stickId = -1; ui.stick = false; touch.moveX = 0; touch.moveY = 0; };
    // there with the thumb on the stick: it looks around from here on
    const offAim = effect(() => { if (aiming() && stickId >= 0) { if (lookId < 0) { lookId = stickId; lx = sx; ly = sy; } drop(); } });
    const down = (e: PointerEvent) => {
        if (e.pointerType === 'mouse') return;
        // the left 45 % starts the joystick where the thumb lands; the rest looks around
        // (at my lie in disc golf all of it looks around: discgolf/)
        if (stickId < 0 && e.clientX < innerWidth * 0.45 && !aiming()) {
            stickId = e.pointerId;
            hintsDone();
            sx = e.clientX; sy = e.clientY;
            ui.stick = true; ui.bx = e.clientX; ui.by = e.clientY; ui.kx = 0; ui.ky = 0;
        } else if (lookId < 0) {
            lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
        } else return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        e.preventDefault();
    };
    const move = (e: PointerEvent) => {
        if (e.pointerId === stickId) {
            sx = e.clientX; sy = e.clientY;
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
        if (e.pointerId === stickId) drop(); else if (e.pointerId === lookId) lookId = -1;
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

    // push-to-talk: sends while held (voice/mic.ts); with open mic on, a tap mutes and unmutes
    const talk = {
        onPointerDown: (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); if (voiceHud.openMic) toggleMute(); else setHeld(true); },
        onPointerUp: () => setHeld(false),
        onPointerCancel: () => setHeld(false),
        onPointerLeave: () => setHeld(false),
    };

    // iOS Safari: no pinch-zoom or double-tap zoom of the page while playing
    const noGesture = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', noGesture);
    document.addEventListener('dblclick', noGesture);
    ctx.onUnmounted(() => {
        offAim.stop();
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
            {!ui.stick && view.hints && <div class="stick-hint">Dra här för att gå</div>}
            {hud.carry && <button class="tprompt" {...tap(() => { touch.grabPressed = true; })}><Icon name="hand" />{hud.carry === 'held' ? 'Kasta' : 'Plocka upp'}</button>}
            <button class={voiceHud.talking ? 'tbtn tb-talk on' : 'tbtn tb-talk'} aria-label={voiceHud.openMic ? (voiceHud.muted ? 'Slå på mikrofonen' : 'Stäng av mikrofonen') : 'Prata (håll)'} {...talk}><Icon name={voiceHud.muted ? 'micOff' : 'mic'} size={22} /></button>
            <button class={voiceHud.openMic ? 'tbtn tb-open on' : 'tbtn tb-open'} aria-label="Öppen mikrofon" aria-pressed={voiceHud.openMic} {...tap(() => toggleOpenMic())}>Öppen</button>
            {hud.flying
                ? <button class="tbtn tb-alt" aria-label="Ner" {...hold('down')}><Icon name="down" size={22} /></button>
                : <button class="tbtn tb-alt" aria-label="Hälsa" {...tap(() => toggleWheel())}><Icon name="smile" size={22} /></button>}
            <button class={hud.running ? 'tbtn tb-run on' : 'tbtn tb-run'} aria-label="Spring" {...tap(() => { touch.run = !touch.run; hud.running = touch.run; })}><Icon name="run" size={22} /></button>
            <button class="tbtn tb-jump" aria-label={hud.flying ? 'Upp' : bikeUi.riding ? 'Bromsa' : 'Hoppa'} {...hold('jump')}>{hud.flying ? <Icon name="up" size={26} /> : bikeUi.riding ? 'Broms' : 'Hoppa'}</button>
        </div>
    );
});
