// The arcade in the HUD: zone E's prompt by a machine ("Spela Rälsrusch", X), and the machine
// full screen: its game (session.ts, loaded when the player opens it) on a glowing screen
// in a cabinet's frame. Esc or the bar's door (games/GameBar.tsx) walks away. Best scores are kept on this device (store.ts).
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { gameScreen } from '../games/gameScreen.ts';
import { fingers } from '../input/playing.ts';
import { howTo } from './words.ts';
import type { Pad } from './games/types.ts';
import { PROBE } from '../physics/debug.ts';
import { arcadePress, arcadeUi } from './store.ts';
import type { Practice, Session } from './session.ts';
import './arcade.css';
import { watched } from '../version/watch.ts';
import { myTurn } from '../hud/xTurn.ts';

const press = () => { arcadePress.pressed = true; };
const close = () => { arcadeUi.open = false; };
gameScreen({ on: () => arcadeUi.open, full: true, leave: close });
const stop = (e: Event) => e.stopPropagation();

function TouchPad(props: { s: Session }) {
    const hold = (k: keyof Pad) => ({
        onPointerDown: (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); props.s.pressTouch(k); },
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

export const ArcadeHud = component<{ practice?: Practice }>((ctx) => {
    // the session lives outside the signal (a canvas mustn't be proxied); `v` redraws
    const st = ctx.signal({ v: 0 });
    let session: Session | null = null;
    const loadSession = watched(() => import('./session.ts'));
    let requested = '', generation = 0;
    const escape = (e: KeyboardEvent) => {
        if (e.code === 'Escape' && arcadeUi.open && !session) close();
    };
    const cleanup = () => {
        generation++;
        session?.dispose();
        session = null;
        if (PROBE) Object.assign((window as unknown as { __arcade?: object }).__arcade ?? {}, { session });
    };
    const sync = () => {
        const id = arcadeUi.open ? arcadeUi.game : '';
        if (id === requested) return;
        requested = id;
        cleanup();
        st.v++;
        if (!id) return;
        document.exitPointerLock?.();
        const token = generation;
        const active = () => generation === token && arcadeUi.open && arcadeUi.game === id;
        loadSession().then(lib => active() ? lib.prepareSession(id, ctx.props.practice) : null).then(create => {
            if (!create || !active()) return;
            session = create();
            session.onClose = close;
            if (PROBE) Object.assign((window as unknown as { __arcade?: object }).__arcade ?? {}, { session });
            st.v++;
        }).catch(error => {
            if (!active()) return;
            console.error('Could not open arcade game', id, error);
            close();
        });
    };
    window.addEventListener('keydown', escape, true);
    const timer = setInterval(sync, 50);
    ctx.onUnmounted(() => {
        clearInterval(timer);
        window.removeEventListener('keydown', escape, true);
        cleanup();
    });

    return () => {
        void st.v;
        const a = arcadeUi, s = session, def = s?.def;
        return (
            <>
                {a.near && !a.open && myTurn('arcade') && a.title && <PromptButton cls="arc-prompt" text={<>🕹 Spela {a.title} <i class="arc-tag">{a.tag}</i></>} k="X" press={press} />}
                {a.open && !s && (
                    <div class="arc-over" data-game data-hud-free onPointerDown={stop} onClick={stop}>
                        <span class="arc-how" role="status">Laddar {a.title}…</span>
                    </div>
                )}
                {a.open && s && def && (
                    <div class="arc-over" data-game data-fullscreen={s.display !== s.canvas ? 'yes' : undefined} data-game-type={s.display === s.canvas ? def.tag : def.tag === 'FLIPPER' ? 'PINBALL' : def.id} data-hud-free onPointerDown={stop} onClick={stop} style={{ '--arc-c': def.colour }}>
                        <div class="arc-cab">
                            <div class="arc-marquee"><b>{def.title}</b><span>{def.tag}</span></div>
                            <div class="arc-glass" ref={(el: HTMLElement | null) => { if (el && !el.contains(s.display)) el.appendChild(s.display); }} />
                            <div class="arc-how">{howTo(def)}</div>
                        </div>
                        {fingers() && <TouchPad s={s} />}
                    </div>
                )}
            </>
        );
    };
});
