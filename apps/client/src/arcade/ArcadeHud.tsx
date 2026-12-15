// The arcade in the HUD: zone E's prompt by a machine ("Spela Rälsrusch", X), and the machine
// full screen: its game (session.ts, loaded when a machine is first in reach) on a glowing screen
// in a cabinet's frame. Esc or ✕ walks away. Best scores are kept on this device (store.ts).
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import type { Pad } from './games/types.ts';
import { arcadePress, arcadeUi } from './store.ts';
import type { Session } from './session.ts';
import './arcade.css';
import { watched } from '../version/watch.ts';

const press = () => { arcadePress.pressed = true; };
const stop = (e: Event) => e.stopPropagation();

function TouchPad(props: { s: Session }) {
    const hold = (k: keyof Pad) => ({
        onPointerDown: (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); props.s.touch[k] = true; },
        onPointerUp: () => { props.s.touch[k] = false; },
        onPointerCancel: () => { props.s.touch[k] = false; },
        onPointerLeave: () => { props.s.touch[k] = false; },
    });
    return (
        <div class="arc-touch">
            <div class="arc-dpad">
                <button class="u" {...hold('up')}>▲</button>
                <button class="l" {...hold('left')}>◀</button>
                <button class="r" {...hold('right')}>▶</button>
                <button class="d" {...hold('down')}>▼</button>
            </div>
            <div class="arc-ab">
                <button class="b" {...hold('b')}>B</button>
                <button class="a" {...hold('a')}>A</button>
            </div>
        </div>
    );
}

export const ArcadeHud = component((ctx) => {
    // the session lives outside the signal (a canvas mustn't be proxied); `v` redraws
    const st = ctx.signal({ v: 0 });
    let session: Session | null = null;
    let lib: typeof import('./session.ts') | null = null, fetching = false;
    const close = () => { arcadeUi.open = false; };
    // open and close follow arcadeUi.open (Arcade.tsx opens it on X); the games come with the
    // first machine in reach
    let was = false;
    const sync = () => {
        if (!lib && !fetching && (arcadeUi.near || arcadeUi.open)) {
            fetching = true;
            watched(() => import('./session.ts'))().then((m) => { lib = m; }, () => { fetching = false; });
        }
        if (arcadeUi.open === was || (arcadeUi.open && !lib)) return;
        was = arcadeUi.open;
        session?.dispose(); session = null;
        if (was && lib?.hasGame(arcadeUi.game)) {
            document.exitPointerLock?.();
            session = new lib.Session(arcadeUi.game);
            session.onClose = close;
            if (import.meta.env.DEV) Object.assign((window as unknown as { __arcade?: object }).__arcade ?? {}, { session });
        } else if (was) { arcadeUi.open = false; was = false; }
        st.v++;
    };
    const timer = setInterval(sync, 50);
    ctx.onUnmounted(() => { clearInterval(timer); session?.dispose(); });

    return () => {
        void st.v;
        const a = arcadeUi, s = session, def = s?.def;
        return (
            <>
                {a.near && !a.open && a.title && (
                    <button class="chat-prompt arc-prompt" onClick={press} onPointerDown={stop}>
                        <span>🕹 Spela {a.title} <i class="arc-tag">{a.tag}</i></span>{!TOUCH && <kbd>X</kbd>}
                    </button>
                )}
                {a.open && s && def && (
                    <div class="arc-over" data-hud-free onPointerDown={stop} onClick={stop} style={{ '--arc-c': def.colour }}>
                        <div class="arc-cab">
                            <div class="arc-marquee"><b>{def.title}</b><span>{def.tag}</span></div>
                            <div class="arc-glass" ref={(el: HTMLElement | null) => { if (el && !el.contains(s.canvas)) el.appendChild(s.canvas); }} />
                            <div class="arc-how">{def.howto}{!TOUCH && ' · Esc går därifrån'}</div>
                        </div>
                        <button class="arc-x" onClick={close}>Lämna</button>
                        {TOUCH && <TouchPad s={s} />}
                    </div>
                )}
            </>
        );
    };
});
