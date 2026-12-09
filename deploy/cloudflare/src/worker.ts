// elmhood.com on Cloudflare: one Worker.
//   - Static assets (the built client, apps/client/dist) are served by Cloudflare directly.
//   - /ws, /trains, /planes, /buses and /health go to the game server: the Velt binary in a Cloudflare Container,
//     owned by one Durable Object instance ("town"), so every player shares one world.
//   - /notes (the waiting hall's sticky notes) is answered by that Durable Object itself and kept in
//     its storage, so notes outlive deploys and the container's sleep, and need no running container.
import { DurableObject } from 'cloudflare:workers';
import { handleNotes, PostLimiter, type Note, type NoteStore } from '../../../packages/protocol/src/notes.ts';

interface Env {
    GAME: DurableObjectNamespace<GameServer>;
    ASSETS: Fetcher;
    /** optional secret: `wrangler secret put TRAFIKVERKET_API_KEY` (live train timetable) */
    TRAFIKVERKET_API_KEY?: string;
    /** optional secret: `wrangler secret put TRAFIKLAB_RT_KEY` (live bus positions, GTFS Regional Realtime) */
    TRAFIKLAB_RT_KEY?: string;
    /** id of the deployed game-server build (`wrangler deploy --var SERVER_BUILD:…`, see build.sh) */
    SERVER_BUILD?: string;
}

const PORT = 8080;
const GAME_PATHS = new Set(['/ws', '/trains', '/planes', '/buses', '/health']);
/** paths the Worker's Durable Object answers itself (no container needed) */
const WORKER_PATHS = new Set(['/notes']);

export class GameServer extends DurableObject<Env> {
    private starting: Promise<void> | null = null;
    private limiter = new PostLimiter();

    override async fetch(request: Request): Promise<Response> {
        if (WORKER_PATHS.has(new URL(request.url).pathname)) return this.notes(request);
        try {
            this.starting ??= this.start().finally(() => { this.starting = null; });
            await this.starting;
        } catch (e) {
            return new Response(`game server is starting, try again shortly (${(e as Error).message})`, { status: 503 });
        }
        const url = new URL(request.url);
        url.protocol = 'http:';
        url.host = 'container';
        const forwarded = new Request(url, request);
        forwarded.headers.delete('host');
        // returned as is, so WebSocket upgrades pass straight through
        return this.ctx.container!.getTcpPort(PORT).fetch(forwarded);
    }

    private notes(request: Request): Promise<Response> {
        const storage = this.ctx.storage;
        const store: NoteStore = {
            all: async () => [...(await storage.list<{ note: Note; token: string }>({ prefix: 'note:' })).values()],
            put: (note, token) => storage.put(`note:${note.id}`, { note, token }),
            remove: async (id) => { await storage.delete(`note:${id}`); },
        };
        return handleNotes(request, store, this.limiter, request.headers.get('cf-connecting-ip') ?? 'unknown');
    }

    private async start() {
        const c = this.ctx.container!;
        // A running container keeps the image and environment it started with: restart it when
        // the deployed server build or the secret changed since. Without this a deploy that
        // changes the server never reaches players while anyone stays connected. Only a SHA-256
        // fingerprint is stored, never the key.
        const fp = await fingerprint(`${this.env.SERVER_BUILD ?? ''}\n${this.env.TRAFIKVERKET_API_KEY ?? ''}\n${this.env.TRAFIKLAB_RT_KEY ?? ''}`);
        if (c.running && (await this.ctx.storage.get<string>('keyFingerprint')) !== fp) {
            await c.destroy();
            for (let i = 0; i < 40 && c.running; i++) await new Promise((ok) => setTimeout(ok, 250));
        }
        if (!c.running) {
            await this.ctx.storage.put('keyFingerprint', fp);
            const env: Record<string, string> = {};
            if (this.env.TRAFIKVERKET_API_KEY) env.TRAFIKVERKET_API_KEY = this.env.TRAFIKVERKET_API_KEY;
            if (this.env.TRAFIKLAB_RT_KEY) env.TRAFIKLAB_RT_KEY = this.env.TRAFIKLAB_RT_KEY;
            // lite: 1/16 vCPU, 256 MiB (raise to 'basic' for more players); internet: Trafikverket and Trafiklab APIs
            c.start({ image: c.images.base, instance: 'lite', enableInternet: true, env });
        }
        // sleep when nobody is connected for a while (billing stops while asleep)
        await c.setInactivityTimeout(10 * 60 * 1000);
        // wait until the server answers
        for (let i = 0; i < 60; i++) {
            try {
                const r = await c.getTcpPort(PORT).fetch('http://container/health');
                if (r.ok) return;
            } catch { /* not listening yet */ }
            await new Promise((ok) => setTimeout(ok, 500));
        }
        throw new Error('no answer on /health');
    }
}

async function fingerprint(s: string): Promise<string> {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        if (url.hostname === 'www.elmhood.com') {
            url.hostname = 'elmhood.com';
            return Response.redirect(url.toString(), 301);
        }
        if (GAME_PATHS.has(url.pathname) || WORKER_PATHS.has(url.pathname)) return env.GAME.getByName('town').fetch(request);
        return env.ASSETS.fetch(request);
    },
} satisfies ExportedHandler<Env>;
