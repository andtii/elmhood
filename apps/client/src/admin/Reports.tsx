// "Anmälningar" on the admin page: what players have reported, the newest first, from
// /api/admin/reports (packages/protocol/src/report.ts). For moderators and admins; kept a year.
import { REASONS, type ReportShown } from '@elmhood/protocol';
import { clock, upper, dayOf, when } from './when.ts';

export const whyOf = (r: ReportShown['reason']) => REASONS.find((x) => x.value === r)?.label ?? r;
/** A player as staff see them: the name, else (gone) the public id. */
export const nameOf = (name: string, pid: string | null) => (pid ? name || pid : '(borttaget konto)');

export function reports(list: ReportShown[], find: (pid: string) => void) {
    if (!list.length) return <section class="ad-card"><p class="ad-none">Inga anmälningar.</p></section>;
    const now = Date.now(), today = (r: ReportShown) => dayOf(r.at * 1000, now) === 'i dag';
    const item = (r: ReportShown) => (
        <li class="ad-card ad-item" key={r.id}>
            <div>
                <p class="ad-title"><b>{nameOf(r.targetName, r.target)}</b><span class="ad-tag">{whyOf(r.reason)}</span></p>
                {r.note && <p class="ad-text">{r.note}</p>}
                <p class="ad-sub-text">Anmäld av {nameOf(r.reporterName, r.reporter)}, {today(r) ? `kl. ${clock(r.at * 1000)}` : when(r.at * 1000, now)}. {r.nearby.length ? '' : 'Ingen annan var nära.'}</p>
                {r.nearby.length > 0 && <details class="ad-sub-text"><summary>{r.nearby.length} till var nära</summary><p>{r.nearby.map((pid, i) => <>{i ? ', ' : ''}<button class="ad-link" onClick={() => find(pid)}>{pid}</button></>)}</p></details>}
            </div>
            <button class="ad-btn" onClick={() => find(r.target)}>Visa spelaren</button>
        </li>
    );
    const part = (title: string, some: ReportShown[]) => some.length ? <section class="ad-part"><h2>{upper(title)}</h2><ul class="ad-list">{some.map(item)}</ul></section> : null;
    return <>{part('i dag', list.filter(today))}{part('tidigare', list.filter((r) => !today(r)))}</>;
}
