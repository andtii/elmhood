// On-screen controls for phones and iPads: a floating joystick on the left half of the screen,
// drag anywhere else to look around, and four buttons round the bottom right corner: Hoppa,
// Spring, the mic (a tap: on or off) and Hälsa (zone K in the HUD design), and in the dark the flashlight. Pick up / throw appears as a prompt
// when something is in reach; fly and the camera are in the menu (hud/Menu.tsx).
import { fingers } from '../input/playing.ts';
import { component, effect } from 'sigx';
import { CAR_SCREEN, TOUCH } from '../device.ts';
import { swimUi } from '../swim/state.ts';
import { hud } from '../state.ts';
import { touch } from './input.ts';
import { toggleMic, voiceHud } from '../voice/mic.ts';
import { selfie } from '../selfie/state.ts';
import { toggleWheel } from '../emotes/state.ts';
import { bikeUi } from '../bikes/ui.ts';
import { Icon } from '../hud/icons.tsx';
import { golfAiming } from '../discgolf/store.ts';
import { hintsDone, view } from '../hud/view.ts';
import { asked, rideView } from '../rideview/state.ts';
import { flashlight, toggleFlashlight } from '../flashlight/state.ts';
import './touch.css';

const R = 56; // joystick travel radius, CSS px

export const TouchControls = component((ctx) => {
    const ui = ctx.signal({ stick: false, bx: 0, by: 0, kx: 0, ky: 0 });
    let stickId = -1, lookId = -1, lx = 0, ly = 0, sx = 0, sy = 0;

    // seen from outside the bus or the train (rideview/) all of the screen looks around, and two fingers zoom
    let pinchId = -1, qx = 0, qy = 0;
    const aiming = () => golfAiming() || rideView.on || selfie.on;
    const drop = () => { stickId = -1; ui.stick = false; touch.moveX = 0; touch.moveY = 0; };
    const down = (e: PointerEvent) => {
        // a mouse doesn't steer, but a car's browser may give a finger as a mouse (device.ts)
        if (e.pointerType === 'mouse' && (e.button !== 0 || !(golfAiming() || CAR_SCREEN))) return;
        // the left 45 % starts the joystick where the thumb lands; the rest looks around
        // (at my lie in disc golf all of it looks around: discgolf/)
        if (stickId < 0 && e.clientX < innerWidth * 0.45 && !aiming()) {
            stickId = e.pointerId;
            hintsDone();
            sx = e.clientX; sy = e.clientY;
            ui.stick = true; ui.bx = e.clientX; ui.by = e.clientY; ui.kx = 0; ui.ky = 0;
        } else if (lookId < 0) {
            lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
        } else if (pinchId < 0 && rideView.on) {
            pinchId = e.pointerId; qx = e.clientX; qy = e.clientY;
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
        } else if (pinchId >= 0 && (e.pointerId === lookId || e.pointerId === pinchId)) {
            const was = Math.hypot(lx - qx, ly - qy);
            if (e.pointerId === lookId) { lx = e.clientX; ly = e.clientY; } else { qx = e.clientX; qy = e.clientY; }
            asked.zoom *= was / Math.max(20, Math.hypot(lx - qx, ly - qy)) || 1;
        } else if (e.pointerId === lookId) {
            touch.lookX += e.clientX - lx; touch.lookY += e.clientY - ly;
            lx = e.clientX; ly = e.clientY;
        }
    };
    const up = (e: PointerEvent) => {
        if (e.pointerId === stickId) drop();
        else if (e.pointerId === pinchId) pinchId = -1;
        // (of two fingers the one that stays looks on)
        else if (e.pointerId === lookId) { lookId = pinchId; lx = qx; ly = qy; pinchId = -1; }
    };

    // On desktop only the aiming surface is needed. It sits behind the HUD so a
    // drag starting on the disc belongs to the throw, even across the scenery.
    const surface = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };
    if (!TOUCH) {
        return () => {
            if (golfAiming()) return <div class="touch dg-look" {...surface} />;
            lookId = -1;
            return null;
        };
    }

    // there with the thumb on the stick: it looks around from here on
    const offPad = effect(() => { if (!fingers()) { drop(); touch.jump = touch.down = false; } });
    const offAim = effect(() => { if (aiming() && stickId >= 0) { if (lookId < 0) { lookId = stickId; lx = sx; ly = sy; } drop(); } });

    // buttons: held ones set a flag while pressed, tap ones raise a one-shot
    const hold = (key: 'jump' | 'down') => ({
        onPointerDown: (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); touch[key] = true; if (key === 'jump') touch.jumpPressed = true; },
        onPointerUp: () => { touch[key] = false; },
        onPointerCancel: () => { touch[key] = false; },
        onPointerLeave: () => { touch[key] = false; },
    });
    const tap = (fn: () => void) => ({
        onPointerDown: (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); fn(); },
    });

    // iOS Safari: no pinch-zoom or double-tap zoom of the page while playing
    const noGesture = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', noGesture);
    document.addEventListener('dblclick', noGesture);
    ctx.onUnmounted(() => {
        offAim.stop(); offPad.stop();
        document.removeEventListener('gesturestart', noGesture);
        document.removeEventListener('dblclick', noGesture);
        Object.assign(touch, { moveX: 0, moveY: 0, lookX: 0, lookY: 0, jump: false, jumpPressed: false, down: false });
    });

    // a hand controller is used: they are away until a finger touches the screen (input/playing.ts), and only the disc is still pulled
    return () => !fingers() ? golfAiming() && <div class="touch dg-look" {...surface} /> : (
        <div class="touch" {...surface}>
            {ui.stick && (
                <div class="stick" style={{ left: `${ui.bx}px`, top: `${ui.by}px` }}>
                    <div class="knob" style={{ transform: `translate(${ui.kx}px, ${ui.ky}px)` }} />
                </div>
            )}
            {!ui.stick && view.hints && !rideView.on && <div class="stick-hint">Dra här för att gå</div>}
            {hud.carry && <button class="tprompt" {...tap(() => { touch.grabPressed = true; })}><Icon name="hand" />{hud.carry === 'held' ? 'Kasta' : 'Plocka upp'}</button>}
            <button class={voiceHud.on ? 'tbtn tb-mic on' : 'tbtn tb-mic'} aria-label={voiceHud.on ? 'Mikrofon på: tryck för att stänga av' : 'Mikrofon av: tryck för att slå på'} aria-pressed={voiceHud.on} {...tap(() => toggleMic())}><Icon name={voiceHud.on ? 'mic' : 'micOff'} size={22} /><span class="tb-mic-word">{voiceHud.on ? 'På' : 'Av'}</span></button>
            {flashlight.dark && <button class={flashlight.on ? 'tbtn tb-torch on' : 'tbtn tb-torch'} aria-label={flashlight.on ? 'Ficklampa på: tryck för att släcka' : 'Ficklampa av: tryck för att tända'} aria-pressed={flashlight.on} {...tap(toggleFlashlight)}><Icon name="torch" size={22} /></button>}
            {hud.flying
                ? <button class="tbtn tb-alt" aria-label="Ner" {...hold('down')}><Icon name="down" size={22} /></button>
                : <button class="tbtn tb-alt" aria-label="Hälsa" {...tap(() => toggleWheel())}><Icon name="smile" size={22} /></button>}
            <button class={hud.running ? 'tbtn tb-run on' : 'tbtn tb-run'} aria-label="Spring" {...tap(() => { touch.run = !touch.run; hud.running = touch.run; })}><Icon name="run" size={22} /></button>
            <button class="tbtn tb-jump" aria-label={hud.flying ? 'Upp' : bikeUi.riding ? 'Bromsa' : jumpLabel()} {...hold('jump')}>{hud.flying ? <Icon name="up" size={26} /> : bikeUi.riding ? 'Broms' : jumpLabel()}</button>
        </div>
    );
});

const jumpLabel = () => swimUi.swimming ? swimUi.down ? 'Upp' : 'Dyk' : 'Hoppa';
