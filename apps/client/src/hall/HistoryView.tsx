// Historiken's kiosk, full screen (AGENTS.md section 41): every piece of news there has been, by day
// (or by month once there are many), filtered by kind and by words, each with its picture and "Ta mig
// dit". In front of the kiosk "Öppna Historiken" shows at the bottom centre (zone E): O, the
// gamepad's B, or a tap. Inside: type to search (/ goes there), the arrows move between the cards,
// Enter opens one, O takes you there, Esc goes back and closes; on a gamepad the d-pad moves, A
// presses, B closes. The player stands still while it is open (player/Player.tsx).
import { component } from 'sigx';
import { NEWS_PATH, type News, type NewsKind } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { padNav } from '../games/pad.ts';
import { hud } from '../state.ts';
import { browse, dayLabel, KINDS, KIND_ORDER, kindOf, shortDay } from './history.ts';
import { closeHistory, goToNews, historyUi, openHistory } from './historyUi.ts';
import { wishes } from './wishes.ts';
import './history.css';
import { gamepad } from '../input/pad.ts';

const Clock = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2" />
    </svg>
);

const prompt = () => historyUi.near && !historyUi.open && !(TOUCH && hud.carry) && (
    <button class={TOUCH ? 'hi-prompt touch' : 'hi-prompt chip'} aria-label="Öppna Historiken" onClick={openHistory} onPointerDown={(e: Event) => e.stopPropagation()}>
        <Clock /><span>Öppna Historiken</span>{!TOUCH && <kbd>O</kbd>}
    </button>
);

const small = (n: News) => (n.picture ? `${NEWS_PATH}/${n.id}${n.small ? '.small' : ''}.jpg` : '');

export const HistoryView = component((ctx) => {
    const ui = ctx.signal({ kind: '' as NewsKind | '', q: '', section: '', narrow: window.innerWidth < 760 });
    const pad = padNav('.hi', '.hi-card');
    let search: HTMLInputElement | null = null;

    const cards = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.hi .hi-card'));
    const step = (k: number) => {
        const l = cards();
        if (!l.length) return;
        const i = l.indexOf(document.activeElement as HTMLButtonElement);
        const next = l[i < 0 ? 0 : Math.max(0, Math.min(l.length - 1, i + k))]!;
        next.focus();
        next.scrollIntoView({ block: 'nearest' });
    };
    const selected = () => wishes.all.find((n) => n.id === historyUi.sel);

    const onKey = (e: KeyboardEvent) => {
        if (!historyUi.open) return;
        const typing = e.target === search;
        if (e.code === 'Escape') {
            e.preventDefault(); e.stopPropagation();
            if (typing && ui.q) { ui.q = ''; return; }
            if (typing) { search?.blur(); return; }
            if (ui.narrow && historyUi.sel) historyUi.sel = '';
            else closeHistory();
            return;
        }
        if (typing) {
            if (e.code === 'ArrowDown' || e.code === 'Enter') { e.preventDefault(); search?.blur(); step(0); }
            return;
        }
        if (e.repeat && e.code !== 'ArrowDown' && e.code !== 'ArrowUp' && e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
        if (e.code === 'Slash') { e.preventDefault(); search?.focus(); }
        else if (e.code === 'ArrowDown' || e.code === 'ArrowRight') { e.preventDefault(); step(1); }
        else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') { e.preventDefault(); step(-1); }
        else if (e.code === 'KeyO') {
            e.preventDefault(); e.stopPropagation();
            const n = selected();
            if (n?.at) goToNews(n.id); else closeHistory();
        }
    };
    const onResize = () => { ui.narrow = window.innerWidth < 760; };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    let was = false;
    const timer = window.setInterval(() => {
        if (historyUi.open !== was) { was = historyUi.open; pad.reset(); }
        const p = gamepad();
        if (p && historyUi.open) pad.step(p, () => { if (ui.narrow && historyUi.sel) historyUi.sel = ''; else closeHistory(); });
    }, 100);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', onResize); clearInterval(timer); });

    const pick = (n: News) => { historyUi.sel = n.id; };

    const detail = (n: News) => {
        const kind = KINDS[kindOf(n)];
        return (
            <article class="hi-detail" style={`--c:${kind.colour}`} aria-label={n.title}>
                {ui.narrow && <button class="hi-back" onClick={() => { historyUi.sel = ''; }}>‹ Alla</button>}
                {n.picture && <img class="hi-hero" src={`${NEWS_PATH}/${n.id}.jpg`} alt="" decoding="async" />}
                <p class="hi-meta"><span class="hi-kind">{kind.label}</span>{dayLabel(n.date)} {n.date.slice(0, 4)}</p>
                <h2>{n.title}</h2>
                <p class="hi-text">{n.text}</p>
                {n.wish !== undefined && <p class="hi-wish">Önskat på idéväggen <b>#{n.wish}</b></p>}
                {n.at && (
                    <button class="hi-go" onClick={() => goToNews(n.id)}>
                        Ta mig dit{!TOUCH && <kbd>O</kbd>}
                    </button>
                )}
            </article>
        );
    };

    return () => {
        if (!historyUi.open) return prompt() || null;
        const { all, shown, counts } = browse(wishes.all, { kind: ui.kind, q: ui.q, section: ui.section });
        const items = shown.flatMap((s) => s.items);
        const sel = items.find((n) => n.id === historyUi.sel) ?? (ui.narrow ? undefined : items[0]);
        const oldest = wishes.all.length ? wishes.all.reduce((a, n) => (n.date < a ? n.date : a), wishes.all[0]!.date) : '';
        let i = 0;
        return (
            <section class={`hi${ui.narrow ? ' narrow' : ''}${ui.narrow && sel ? ' reading' : ''}`} role="dialog" aria-modal="true" aria-label="Historiken"
                onPointerDown={(e: Event) => e.stopPropagation()}>
                <header class="hi-head">
                    <div class="hi-title">
                        <small>Kommunhuset · Stortorget</small>
                        <h1>Historiken</h1>
                        <p>{wishes.all.length ? `${wishes.all.length} nyheter sedan ${dayLabel(oldest)}` : 'Laddar…'}</p>
                    </div>
                    <button class="hi-x" aria-label="Stäng" title="Stäng (Esc)" onClick={closeHistory}>
                        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                        {!TOUCH && <kbd>Esc</kbd>}
                    </button>
                </header>
                <div class="hi-tools">
                    <label class="hi-search">
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
                        <input ref={(el: HTMLInputElement) => { search = el; }} type="search" enterKeyHint="search" placeholder="Sök: buss, radio, discgolf…" aria-label="Sök i historiken"
                            value={ui.q} onInput={(e: Event) => { ui.q = (e.target as HTMLInputElement).value; ui.section = ''; historyUi.sel = ''; }} />
                        {!TOUCH && !ui.q && <kbd>/</kbd>}
                    </label>
                    <nav class="hi-kinds" aria-label="Slag">
                        <button class={ui.kind === '' ? 'on' : ''} aria-pressed={ui.kind === ''} onClick={() => { ui.kind = ''; ui.section = ''; historyUi.sel = ''; }}>Allt<span>{counts[''] ?? 0}</span></button>
                        {KIND_ORDER.map((k) => (
                            <button class={ui.kind === k ? 'kind on' : 'kind'} aria-pressed={ui.kind === k} style={`--c:${KINDS[k].colour}`} disabled={!counts[k]}
                                onClick={() => { ui.kind = ui.kind === k ? '' : k; ui.section = ''; historyUi.sel = ''; }}>
                                {KINDS[k].label}<span>{counts[k] ?? 0}</span>
                            </button>
                        ))}
                    </nav>
                </div>
                {all.length > 1 && (
                    <nav class="hi-time" aria-label="När">
                        <button class={ui.section === '' ? 'on' : ''} aria-pressed={ui.section === ''} onClick={() => { ui.section = ''; historyUi.sel = ''; }}><i aria-hidden="true" /><b>Hela tiden</b><span>{all.reduce((t, x) => t + x.items.length, 0)}</span></button>
                        {all.map((s) => (
                            <button class={ui.section === s.key ? 'on' : ''} aria-pressed={ui.section === s.key} onClick={() => { ui.section = ui.section === s.key ? '' : s.key; historyUi.sel = ''; }}>
                                <i aria-hidden="true" /><b>{s.short}</b><span>{s.items.length}</span>
                            </button>
                        ))}
                    </nav>
                )}
                <div class="hi-body">
                    <ol class="hi-list" aria-label="Nyheter">
                        {!items.length && <li class="hi-empty">{wishes.all.length ? <><b>Inget hittades.</b><span>Prova ett annat ord, eller visa allt.</span></> : <b>Laddar historiken…</b>}</li>}
                        {shown.map((s) => (
                            <li class="hi-day">
                                <h3>{s.label}<span>{s.items.length}</span></h3>
                                <div class="hi-grid">
                                    {s.items.map((n) => {
                                        const kind = KINDS[kindOf(n)];
                                        return (
                                            <button class={sel && sel.id === n.id ? 'hi-card on' : 'hi-card'} style={`--c:${kind.colour};--i:${Math.min(i++, 16)}`} onClick={() => pick(n)}>
                                                {small(n) ? <img src={small(n)} alt="" loading="lazy" decoding="async" width="320" height="180" /> : <span class="hi-nopic" />}
                                                <span class="hi-card-text">
                                                    <em>{kind.label}</em>
                                                    <b>{n.title}</b>
                                                    <small>{shortDay(n.date)}</small>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </li>
                        ))}
                    </ol>
                    {sel && detail(sel)}
                </div>
            </section>
        );
    };
});
