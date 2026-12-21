// "Dags att jobba!": the banner (zone B) an admin gets in the game when an issue has been assigned to
// them on the develop board (/develop/, packages/protocol/src/develop.ts). Asked once the account is
// known and then every few minutes, only for admins; the server answers nobody else anything.
// "Öppna" opens the issue on the board, both buttons mark it as seen.
import { component } from 'sigx';
import { DEVELOP_PATH, type MyTasks, type Task } from '@elmhood/protocol';
import { account } from '../account/store.ts';
import './tasks.css';

const EVERY = 5 * 60_000;

async function mine(): Promise<Task[]> {
    try {
        const r = await fetch(`${DEVELOP_PATH}/mine`, { credentials: 'same-origin' });
        return r.ok ? ((await r.json()) as MyTasks).tasks ?? [] : [];
    } catch { return []; }
}

async function seen(n: number): Promise<void> {
    try { await fetch(`${DEVELOP_PATH}/seen`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ n }) }); } catch { /* it comes again next time */ }
}

export const TaskNotice = component((ctx) => {
    const ui = ctx.signal({ tasks: [] as Task[], asked: false });
    const ask = async () => {
        if (account.info?.kind !== 'account' || account.info.role !== 'admin' || document.hidden) return;
        ui.tasks = await mine();
    };
    const timer = window.setInterval(() => void ask(), EVERY);
    ctx.onUnmounted(() => clearInterval(timer));
    const done = (t: Task, open: boolean) => {
        if (open) window.open(`/develop/#${t.n}`, '_blank', 'noopener');
        ui.tasks = ui.tasks.filter((x) => x.n !== t.n);
        void seen(t.n);
    };
    return () => {
        // the first asking as soon as the account is known to be an admin's
        if (!ui.asked && account.info?.role === 'admin') { ui.asked = true; void ask(); }
        const t = ui.tasks[0];
        if (!t) return null;
        return (
            <div class="task-notice" role="status">
                <span><b>Dags att jobba!</b> Issue #{t.n} är tilldelat dig{t.by ? ` av ${t.by}` : ''}: {t.title}</span>
                <button class="tn-open" onClick={() => done(t, true)}>Öppna</button>
                <button class="tn-close" aria-label="Okej" onClick={() => done(t, false)}>✕</button>
            </div>
        );
    };
});
