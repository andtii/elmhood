// "Anmälningar" on the admin page: what players have reported, the newest first, from
// /api/admin/reports (packages/protocol/src/report.ts). For moderators and admins; kept a year.
import { component } from 'sigx';
import { REASONS, REPORTS_ADMIN_PATH, type ReportShown } from '@elmhood/protocol';
import { call, type Got } from './api.ts';

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const why = (r: ReportShown['reason']) => REASONS.find((x) => x.value === r)?.label ?? r;
/** A player as staff see them: the name, else (gone) the public id. */
const who = (name: string, pid: string | null) => (pid ? (name ? <><b>{name}</b> ({pid})</> : <b>{pid}</b>) : <b>(borttaget konto)</b>);

export const Reports = component<{ lost: (r: Got<unknown>) => void }>((ctx) => {
    const ui = ctx.signal({ list: null as ReportShown[] | null, error: '' });
    void (async () => {
        const r = await call<{ reports: ReportShown[] }>(REPORTS_ADMIN_PATH);
        if (r.data) ui.list = r.data.reports;
        else if (r.code === 'sign-in' || r.status === 403) ctx.props.lost(r);
        else ui.error = r.error;
    })();
    return () => {
        if (ui.error) return <p class="ad-error" role="alert">{ui.error}</p>;
        if (!ui.list) return <p class="ad-none">Hämtar…</p>;
        if (!ui.list.length) return <p class="ad-none">Inga anmälningar.</p>;
        return (
            <ul class="ad-list">{ui.list.map((r) => (
                <li class="ad-item" key={r.id}>
                    <div class="ad-who">
                        <span>{who(r.reporterName, r.reporter)} anmälde {who(r.targetName, r.target)}: {why(r.reason)}</span>
                        <small>{day.format(r.at * 1000)}{r.nearby.length ? ` · ${r.nearby.length} till var nära: ${r.nearby.join(', ')}` : ''}</small>
                        {r.note && <p class="ad-text">{r.note}</p>}
                    </div>
                </li>
            ))}</ul>
        );
    };
});
