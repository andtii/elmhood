// Zone C, top right: search, the map and the menu, plus one button for what is here: the
// chat you are in, the departures at the station, the buses at a stop. Everything else is in the menu (Menu.tsx).
import { Key } from '../hud/Key.tsx';
import { component } from 'sigx';
import { me, HOME } from '../state.ts';
import { rail } from '../world/rail/railData.ts';
import { busPlan, BUSES_OFF } from '../buses/store.ts';
import { mapState, mapToggle } from '../map/store.ts';
import { searchUi } from '../search/Search.tsx';
import { isHide, play } from '../games/state.ts';
import { chat, openChat } from '../chat/store.ts';
import { whenHere } from '../start/later.tsx';
import { Icon } from './icons.tsx';
import { closePanel, isOpen, togglePanel } from './panels.ts';
import { atStation, nearStop } from './context.ts';

/** Someone is gathering players for a game you are not in, or your own game is on. */
export function gamesNews(): boolean {
    return play.games.some((g) => (isHide(g) && g.phase === 'lobby' && !g.players.includes(play.myId)) || (g.players.includes(play.myId) && g.phase !== 'over'));
}

export const Dock = component((ctx) => {
    const ui = ctx.signal({ here: '' as '' | 'station' | 'stop', stop: '' });
    const look = () => {
        const x = me.position.x, z = me.position.z;
        if (atStation(x, z, rail.stops, [HOME.x, HOME.z])) { ui.here = 'station'; return; }
        const p = BUSES_OFF ? null : busPlan();
        const s = p ? nearStop(x, z, p.tt.stops) : '';
        ui.here = s ? 'stop' : ''; ui.stop = s;
    };
    look();
    const timer = window.setInterval(look, 1000);
    ctx.onUnmounted(() => clearInterval(timer));

    return () => (
        <nav class="hud-tr" aria-label="Verktyg">
            {chat.mine && (
                <button class={isOpen('chat') ? 'chip ctx dock-chat on' : 'chip ctx dock-chat'} title="Chatten (C)" aria-label={chat.unread ? `Chatten: ${chat.unread} nya` : 'Chatten'} onClick={() => (isOpen('chat') ? closePanel('chat') : openChat())}>
                    <Icon name="chat" /><span class="lbl">Chatt</span>{chat.unread > 0 ? <span class="count">{chat.unread > 99 ? '99+' : chat.unread}</span> : <Key k="C" />}
                </button>
            )}
            {!chat.mine && ui.here === 'station' && (
                <button class={isOpen('trains') ? 'chip ctx on' : 'chip ctx'} title="Avgångar härifrån (T)" aria-label="Avgångar härifrån" onClick={() => togglePanel('trains')}>
                    <Icon name="train" /><span class="lbl">Avgångar</span><Key k="T" />
                </button>
            )}
            {!chat.mine && ui.here === 'stop' && (
                <button class={isOpen('buses') ? 'chip ctx on' : 'chip ctx'} title={`Bussar från ${ui.stop} (B)`} aria-label={`Bussar från ${ui.stop}`} onClick={() => togglePanel('buses')}>
                    <Icon name="bus" /><span class="lbl">Bussar</span><Key k="B" />
                </button>
            )}
            <button class="chip icon dock-search" title="Sök adress (Enter)" aria-label="Sök adress" onClick={() => whenHere(() => searchUi.open())}><Icon name="search" /></button>
            <button class={mapState.open ? 'chip dock-map on' : 'chip dock-map'} title="Karta (M)" aria-label="Karta" onClick={() => whenHere(() => mapToggle.fn?.(true))}>
                <Icon name="map" /><span class="lbl">Karta</span><Key k="M" />
            </button>
            <button class={isOpen('menu') ? 'chip dock-menu on' : 'chip dock-menu'} title="Meny" aria-label="Meny: tåg, buss, spel, figur, inställningar, hjälp" onClick={() => togglePanel('menu')}>
                <Icon name="menu" /><span class="lbl">Meny</span><Key k="" pad="Start" />
                {gamesNews() && <span class="news" aria-label="något händer i Spel" />}
            </button>
        </nav>
    );
});
