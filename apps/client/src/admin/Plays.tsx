// "Lyssningar" on the admin page: how many times each song has been played, in the music player and
// on the radio (/api/admin/plays, packages/protocol/src/plays.ts). A count per song and nothing about
// who. The songs' names come from the radio's manifest, as the game has it.
import { component } from 'sigx';
import type { AdminPlays, PlayCount, RadioManifest } from '@elmhood/protocol';
import { poll } from '../net/poll.ts';
import { get, type Got } from './api.ts';
import { playRows, type PlayRow } from './playRows.ts';
import { dayOf } from './when.ts';

const EVERY = 30_000;
const num = new Intl.NumberFormat('sv-SE');

export const Plays = component<{ lost: (r: Got<unknown>) => void }>((ctx) => {
    const ui = ctx.signal({ counts: null as PlayCount[] | null, manifest: null as RadioManifest | null, station: '', error: '' });
    const load = async () => {
        const r = await get<AdminPlays>('/plays');
        if (!r.data) { if (r.code === 'sign-in' || r.status === 403) ctx.props.lost(r); else ui.error = r.error ?? ''; return; }
        ui.error = '';
        ui.counts = r.data.plays;
    };
    void fetch('/radio/manifest.json').then((r) => (r.ok ? r.json() : null)).then((m: RadioManifest | null) => { ui.manifest = m; }).catch(() => undefined);
    const poller = poll(load, EVERY);
    ctx.onUnmounted(() => poller.stop());

    const row = (r: PlayRow) => (
        <tr key={r.song}>
            <th scope="row">{r.title}{r.artist && <small>{r.artist}</small>}<small class="ad-narrow">{r.station && `${r.station}, `}spelaren {num.format(r.player)}, radion {num.format(r.radio)}</small></th>
            <td class="ad-wide">{r.station}</td>
            <td class="ad-wide">{num.format(r.player)}</td>
            <td class="ad-wide">{num.format(r.radio)}</td>
            <td class="ad-wide">{dayOf(r.first)}</td>
            <td><b>{num.format(r.player + r.radio)}</b></td>
        </tr>
    );

    return () => {
        const counts = ui.counts;
        if (!counts) return <p class={ui.error ? 'ad-error' : 'ad-none'} role={ui.error ? 'alert' : undefined}>{ui.error || 'Hämtar …'}</p>;
        const all = playRows(counts, ui.manifest);
        const stations = [...new Set(all.map((r) => r.station).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'sv'));
        const shown = ui.station ? all.filter((r) => r.station === ui.station) : all;
        const total = shown.reduce((s, r) => s + r.player + r.radio, 0);
        return <>
            {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
            {stations.length > 1 && <select aria-label="Station" value={ui.station} onChange={(e: Event) => { ui.station = (e.target as HTMLSelectElement).value; }}>
                <option value="" selected={!ui.station}>Alla stationer</option>
                {stations.map((s) => <option value={s} selected={s === ui.station}>{s}</option>)}
            </select>}
            {shown.length ? <>
                <p class="ad-sub-text">{num.format(total)} {total === 1 ? 'spelning' : 'spelningar'} av {num.format(shown.length)} {shown.length === 1 ? 'låt' : 'låtar'}.</p>
                <section class="ad-card ad-table"><table>
                    <thead><tr><th scope="col">Låt</th>{['Station', 'Spelaren', 'Radion', 'Sedan'].map((t) => <th scope="col" class="ad-wide" key={t}>{t}</th>)}<th scope="col">Totalt</th></tr></thead>
                    <tbody>{shown.map(row)}</tbody>
                </table></section>
            </> : <section class="ad-card"><p class="ad-none">Ingen låt har spelats än.</p></section>}
        </>;
    };
});
