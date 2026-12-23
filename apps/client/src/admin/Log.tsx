// What staff have done, for admins: "Logg", and the last of it on the overview.
import type { LogEntry } from '@elmhood/protocol';
import { byDay, clock, dayOf } from './when.ts';

const ACTS: Record<LogEntry['act'], string> = { ban: 'stängde av', unban: 'släppte in', rename: 'bytte namn på', note: 'tog ner en lapp av', tag: 'suddade en tagg av', role: 'ändrade rollen för', load: 'startade belastningstestet', 'load-stop': 'stoppade belastningstestet' };

/** `short`: with its day when that isn't today, and without the detail. */
export const logLine = (l: LogEntry, short = false) => (
    <li><time>{short && dayOf(l.at * 1000) !== 'i dag' ? dayOf(l.at * 1000) : clock(l.at * 1000)}</time><div><b>{l.byName}</b> {ACTS[l.act]} <b>{l.name}</b>{!short && l.detail && <p class="ad-text">{l.detail}</p>}</div></li>
);

export const log = (list: LogEntry[]) => list.length
    ? <>{byDay(list, (l) => l.at * 1000).map((d) => <section class="ad-card" key={d.title}><h2>{d.title}</h2><ul class="ad-log">{d.list.map((l) => logLine(l))}</ul></section>)}</>
    : <section class="ad-card"><p class="ad-none">Inget har hänt än.</p></section>;
