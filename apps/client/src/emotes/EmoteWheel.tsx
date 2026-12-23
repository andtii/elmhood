// The emote wheel: E (or the button on touch screens) pops it up in the middle of the screen; a
// click on an emote plays it, a click outside the wheel or E again closes it. 1–N pick too.
import { hands } from '../input/playing.ts';
import { component } from 'sigx';
import { emotes, pick, toggleWheel, wheelEmotes } from './state.ts';
import { openSelfie } from '../selfie/state.ts';
import './emotes.css';
import { gameKey } from '../hud/panels.ts';

/** What the wheel offers: the emotes, and last a selfie (selfie/). */
const items = () => [...wheelEmotes().map((e) => ({ label: e.label, icon: e.icon, go: () => pick(e.id) })), { label: 'Selfie', icon: '🤳', go: () => { toggleWheel(false); openSelfie(); } }];

export const EmoteWheel = component((ctx) => {
    const ui = ctx.signal({ hover: -1 });
    const onKey = (e: KeyboardEvent) => {
        if (!gameKey(e)) return;
        if (e.code === 'KeyE') { toggleWheel(); ui.hover = -1; return; }
        if (!emotes.open) return;
        if (e.code === 'Escape') toggleWheel(false);
        const list = items(), n = Number(e.key);
        if (n >= 1 && n <= list.length) list[n - 1].go();
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => window.removeEventListener('keydown', onKey));

    const R = 92; // px from the centre to each emote
    return () => {
        const EMOTES = items();
        return (
        <>
            {emotes.open && (
                <div class="em-backdrop" onPointerDown={(e: PointerEvent) => { if (e.target === e.currentTarget) toggleWheel(false); }}>
                    <div class="em-wheel">
                        <div class="em-centre">{ui.hover >= 0 ? EMOTES[ui.hover].label : 'Hälsa'}</div>
                        {EMOTES.map((em, i) => {
                            const a = -Math.PI / 2 + (i * 2 * Math.PI) / EMOTES.length;
                            return (
                                <button
                                    class={'em-item' + (ui.hover === i ? ' hover' : '')}
                                    style={{ transform: `translate(${(R * Math.cos(a)).toFixed(1)}px, ${(R * Math.sin(a)).toFixed(1)}px)` }}
                                    onPointerEnter={() => { ui.hover = i; }}
                                    onPointerLeave={() => { if (ui.hover === i) ui.hover = -1; }}
                                    onFocus={() => { ui.hover = i; }}
                                    onClick={em.go}
                                >
                                    <span class="em-icon">{em.icon}</span>
                                    <span class="em-label">{em.label}</span>
                                    {hands() === 'keys' && <span class="em-key">{i + 1}</span>}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </>
        );
    };
});
