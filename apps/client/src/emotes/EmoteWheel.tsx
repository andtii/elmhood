// The emote wheel: E (or the button on touch screens) pops it up in the middle of the screen; a
// click on an emote plays it, a click outside the wheel or E again closes it. 1–4 pick too.
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { EMOTES, emotes, pick, toggleWheel } from './state.ts';
import './emotes.css';

export const EmoteWheel = component((ctx) => {
    const ui = ctx.signal({ hover: -1 });
    const onKey = (e: KeyboardEvent) => {
        const el = e.target as HTMLElement | null;
        if (e.repeat || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'))) return;
        if (e.code === 'KeyE') { toggleWheel(); ui.hover = -1; return; }
        if (!emotes.open) return;
        if (e.code === 'Escape') toggleWheel(false);
        const n = Number(e.key);
        if (n >= 1 && n <= EMOTES.length) pick(EMOTES[n - 1].id);
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => window.removeEventListener('keydown', onKey));

    const R = 92; // px from the centre to each emote
    return () => (
        <>
            <button class="emote-btn" title="Emotes (E)" onClick={() => toggleWheel()}>{TOUCH ? '😄 emotes' : 'E · emotes'}</button>
            {emotes.open && (
                <div class="em-backdrop" onPointerDown={(e: PointerEvent) => { if (e.target === e.currentTarget) toggleWheel(false); }}>
                    <div class="em-wheel">
                        <div class="em-centre">{ui.hover >= 0 ? EMOTES[ui.hover].label : 'Emotes'}</div>
                        {EMOTES.map((em, i) => {
                            const a = -Math.PI / 2 + (i * 2 * Math.PI) / EMOTES.length;
                            return (
                                <button
                                    class={'em-item' + (ui.hover === i ? ' hover' : '')}
                                    style={{ transform: `translate(${(R * Math.cos(a)).toFixed(1)}px, ${(R * Math.sin(a)).toFixed(1)}px)` }}
                                    onPointerEnter={() => { ui.hover = i; }}
                                    onPointerLeave={() => { if (ui.hover === i) ui.hover = -1; }}
                                    onClick={() => pick(em.id)}
                                >
                                    <span class="em-icon">{em.icon}</span>
                                    <span class="em-label">{em.label}</span>
                                    {!TOUCH && <span class="em-key">{i + 1}</span>}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </>
    );
});
