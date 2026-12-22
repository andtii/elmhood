// Works out the island beside the page: a job in, its numbers out (bake.ts).
import { work, type Fineness, type Job } from './bake.ts';

const me = self as unknown as { onmessage: (e: MessageEvent<{ n: number; job: Job; fine: Fineness }>) => void; postMessage(m: unknown, give: Transferable[]): void };
me.onmessage = ({ data: { n, job, fine } }) => {
    const baked = work(job, fine);
    me.postMessage({ n, baked }, [...baked.sheets.flatMap((s) => [s.pos.buffer, s.nor.buffer, s.cover.buffer, s.idx.buffer]), ...baked.grass.flatMap((g) => [g.at.buffer, g.tint.buffer])]);
};
