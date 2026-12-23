// The admin page's way about: a menu down the left side with its sub-menus; on a narrower screen a
// rail of icons whose sub-menus fly out; on a phone a bar at the top and the bottom, and the whole
// menu as a drawer. Which is which is admin.css's (700 and 1100 px); here only what is open.
import { component, effect } from 'sigx';
import type { AdminView } from '@elmhood/protocol';
import { icon } from './icons.tsx';
import { PAGES, sectionsFor, type Page, type Section } from './pages.ts';
import { server, STATES } from './serverFeed.ts';
import { OtherDevice } from './OtherDevice.tsx';
import { nextTheme, pickTheme, theme, THEMES } from './theme.ts';

export type Counts = Partial<Record<Page, number>>;
/** The sections in a phone's bottom bar; the rest are under Meny. */
const IN_BAR = ['home', 'players', 'order', 'server'];
const RAIL = matchMedia('(min-width: 700px) and (max-width: 1099.98px)');

const logo = (size: number) => (
    <svg class="ad-logo" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#C9503A" /><path d="M6.5 16.5L16 8l9.5 8.5M9.5 14.5V24h13v-9.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" /><rect x="14" y="18" width="4" height="6" fill="#F2C14E" /></svg>
);

/** How many a section has to tell of: who is in town, or (in red) what players reported today. */
const badge = (s: Section, counts: Counts) => {
    const n = s.id === 'players' ? counts.online : s.id === 'order' ? counts.reports : 0;
    return n ? <span class={s.id === 'order' ? 'ad-n red' : 'ad-n'}>{n}</span> : null;
};

export const Menu = component<{ page: Page; me: AdminView['me']; owner: boolean; counts: Counts }>((ctx) => {
    const p = ctx.props;
    const admin = () => p.me.role === 'admin';
    const home = (page: Page) => sectionsFor(admin()).find((s) => s.pages.includes(page))!.id;
    // the rail shows no sub-menu until one is asked for; the others that of the page one is on
    const ui = ctx.signal({ rail: RAIL.matches, open: RAIL.matches ? '' : home(p.page), drawer: false, other: false });
    const rest = () => { ui.open = ui.rail ? '' : home(p.page); };
    // (the page can change without the address: it isn't known who one is until the server has said so)
    let at = home(p.page);
    const follow = effect(() => { const now = home(p.page); if (now !== at) { at = now; rest(); } });
    const resized = () => { ui.rail = RAIL.matches; ui.drawer = false; rest(); };
    const gone = () => { ui.drawer = false; rest(); };
    const away = (e: Event) => { if (ui.rail && ui.open && !(e.target as HTMLElement).closest('.ad-sec')) ui.open = ''; };
    const key = (e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        if (ui.drawer) shut(); else if (ui.rail) ui.open = '';
    };
    const shut = () => { ui.drawer = false; document.querySelector<HTMLElement>('.ad-more')?.focus(); };
    const draw = () => {
        ui.drawer = true;
        ui.open = home(p.page);
        requestAnimationFrame(() => document.querySelector<HTMLElement>('.ad-shut')?.focus());
    };
    RAIL.addEventListener('change', resized);
    addEventListener('hashchange', gone);
    addEventListener('pointerdown', away);
    addEventListener('keydown', key);
    ctx.onUnmounted(() => {
        follow.stop();
        RAIL.removeEventListener('change', resized);
        removeEventListener('hashchange', gone);
        removeEventListener('pointerdown', away);
        removeEventListener('keydown', key);
    });

    const link = (s: Section) => {
        const to = s.pages[0]!, on = p.page === to;
        return <a class={on ? 'ad-it on' : 'ad-it'} href={PAGES[to].hash} aria-current={on ? 'page' : undefined} onClick={gone}>{icon(s.icon)}<span>{s.title}</span></a>;
    };
    const section = (s: Section) => {
        const open = ui.open === s.id, on = s.pages.includes(p.page);
        return (
            <div class="ad-sec">
                <button type="button" class={on ? 'ad-it on' : 'ad-it'} aria-expanded={String(open)} onClick={() => { ui.open = open ? '' : s.id; }}>
                    {icon(s.icon)}<span>{s.title}</span>{badge(s, p.counts)}{icon('next', 16)}
                </button>
                {open && <div class="ad-sub"><b>{s.title}</b>{s.pages.map((x) => (
                    <a key={x} class={x === p.page ? 'on' : ''} href={PAGES[x].hash} aria-current={x === p.page ? 'page' : undefined} onClick={gone}>{PAGES[x].title}{p.counts[x] ? <i>{p.counts[x]}</i> : null}</a>
                ))}</div>}
            </div>
        );
    };

    return () => {
        const list = sectionsFor(admin()), state = server.view && STATES[server.view.state];
        const [, name, sign] = THEMES.find(([t]) => t === theme.pick)!;
        const inBar = IN_BAR.includes(home(p.page));
        return (
            <div class={ui.drawer ? 'ad-menu drawn' : 'ad-menu'}>
                <div class="ad-topbar">{logo(30)}<b>Elmhood</b>{state && <a href={PAGES.server.hash} class={`ad-light ${state[1]}`}><i aria-hidden="true" />{state[0]}</a>}</div>
                <nav class="ad-side" aria-label="Huvudmeny">
                    <div class="ad-brand">{logo(36)}<div><b>Elmhood</b><small>Admin</small></div></div>
                    <div class="ad-items">{list.map((s) => (s.pages.length > 1 ? section(s) : link(s)))}</div>
                    <div class="ad-foot">
                        {admin() && <a class="ad-it" href="/foto/">{icon('camera')}<span>Fotojobb</span></a>}
                        <button type="button" class="ad-it" onClick={() => { ui.drawer = false; ui.other = true; }}>{icon('phone')}<span>Lägg till en annan enhet</span></button>
                        <a class="ad-it" href="/">{icon('out')}<span>Till Älmhult</span></a>
                        <div class="ad-theme" role="group" aria-label="Utseende">{THEMES.map(([t, label, i]) => (
                            <button key={t} type="button" aria-pressed={String(theme.pick === t)} onClick={() => pickTheme(t)}>{icon(i, 15)}{label}</button>
                        ))}</div>
                        <button type="button" class="ad-it ad-cycle" aria-label={`Byt utseende, nu ${name}`} onClick={nextTheme}>{icon(sign)}<span>{name}</span></button>
                        <div class="ad-me"><span aria-hidden="true">{[...p.me.name][0]?.toUpperCase()}</span><div><b>{p.me.name}</b><small>{p.me.role}{p.owner ? ', ägare' : ''}</small></div></div>
                    </div>
                </nav>
                {ui.other && <OtherDevice shut={() => { ui.other = false; }} />}
                {ui.drawer && <div class="ad-veil" onClick={shut}><button type="button" class="ad-shut" aria-label="Stäng menyn">{icon('shut', 22)}</button></div>}
                <nav class="ad-bar" aria-label="Snabbmeny">
                    {list.filter((s) => IN_BAR.includes(s.id)).map((s) => {
                        const on = s.pages.includes(p.page);
                        return <a key={s.id} class={on ? 'on' : ''} href={PAGES[s.pages[0]!].hash} aria-current={on ? 'true' : undefined}>{icon(s.icon, 22)}{s.id === 'order' && badge(s, p.counts)}<span>{s.title}</span></a>;
                    })}
                    <button type="button" class={inBar ? 'ad-more' : 'ad-more on'} aria-expanded={String(ui.drawer)} onClick={draw}>{icon('menu', 22)}<span>Meny</span></button>
                </nav>
            </div>
        );
    };
});
