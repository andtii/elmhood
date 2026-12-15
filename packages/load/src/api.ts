// What the admin page asks of the load tests (/api/admin/load, packages/protocol/src/admin.ts, which
// has seen to who asks). The same for the Durable Object and `pnpm dev`.
import type { LoadApi } from '../../protocol/src/admin.ts';
import type { Leader } from './leader.ts';
import { readSetup, whereText, type Setup } from './setup.ts';

const told = (s: Setup) => ({ name: s.name, detail: `${s.players} spelare, ${s.minutes} min, ${whereText(s.at)}${s.guard ? '' : ', stannar inte när servern är ansträngd'}` });

export function loadApi(leader: Leader, commit: string): LoadApi {
    return {
        view: async (run) => (run ? await leader.kept(run) : await leader.view()),
        act: async (what, body) => {
            if (what === 'forget') { await leader.forget(String(body.name ?? '')); return {}; }
            if (what === 'stop') {
                const { run, going } = await leader.view();
                if (!going) return { error: 'Inget test är i gång.' };
                await leader.end('asked', 'Stoppat på admin-sidan.');
                return { log: told(run!.setup) };
            }
            const setup = readSetup(body.setup, what === 'keep');
            if (typeof setup === 'string') return { error: setup };
            if (what === 'keep') { await leader.keep(setup); return {}; }
            const error = await leader.start(setup, commit);
            return error ? { error } : { log: told(setup) };
        },
    };
}
