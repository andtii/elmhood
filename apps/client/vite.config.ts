import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import sigx from '@sigx/vite';
import { handleNotes, PostLimiter, type Note, type NoteStore } from '../../packages/protocol/src/notes.ts';
import { handleJoin, handleProfile, memoryPlayerStore, JOIN_PATH, PROFILE_PATH } from '../../packages/protocol/src/accounts.ts';
import { renderTown } from '../../tools/scripts/mapimage.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));

/**
 * Dev ports of this checkout: 5180/8080 in the main checkout, 5180+slot/8080+slot in a worktree
 * made by `pnpm wt new` (its .worktree.json). ELMHOOD_CLIENT_PORT / ELMHOOD_SERVER_PORT override.
 */
function devPorts(): { client: number; server: number } {
    let client = 5180, server = 8080;
    const f = root + '.worktree.json';
    if (existsSync(f)) {
        try {
            const j = JSON.parse(readFileSync(f, 'utf8'));
            if (typeof j.clientPort === 'number') client = j.clientPort;
            if (typeof j.serverPort === 'number') server = j.serverPort;
        } catch { /* keep the defaults */ }
    }
    return {
        client: Number(process.env.ELMHOOD_CLIENT_PORT ?? client),
        server: Number(process.env.ELMHOOD_SERVER_PORT ?? server),
    };
}

const ports = devPorts();
// The client talks to its own origin (src/config.ts); in dev, forward the game server's paths.
const proxy = {
    '/ws': { target: `ws://127.0.0.1:${ports.server}`, ws: true },
    '/trains': { target: `http://127.0.0.1:${ports.server}` },
    '/planes': { target: `http://127.0.0.1:${ports.server}` },
    '/buses': { target: `http://127.0.0.1:${ports.server}` },
    '/events': { target: `http://127.0.0.1:${ports.server}` },
    '/health': { target: `http://127.0.0.1:${ports.server}` },
};

export default defineConfig({
    plugins: [sigx(), watchTown(), devNotes(), devAccounts(), mapImage()],
    oxc: { jsx: { runtime: 'automatic', importSource: 'sigx' } },
    // town/ and packages/ import these too: always resolve them from this app (one copy of each)
    resolve: { alias: { '@town': root + 'town', '@elmhood/town-kit': root + 'packages/town-kit/src/index.ts', '@elmhood/protocol': root + 'packages/protocol/src/index.ts' }, dedupe: ['three', 'sigx', '@sigx/three', '@sigx/three-rapier', '@dimforge/rapier3d-compat'] },
    server: { port: ports.client, proxy, fs: { allow: [root] } },
    preview: { port: ports.client, proxy },
    optimizeDeps: { exclude: ['@dimforge/rapier3d-compat'] },
});

/**
 * town/ lives outside this app, so Vite doesn't watch it for new files. Watch it, and when a
 * tile or building file is added/removed, re-evaluate the glob in tileIndex.ts and reload.
 */
function watchTown(): Plugin {
    return {
        name: 'elmhood:watch-town',
        configureServer(server) {
            server.watcher.add(root + 'town');
            const onChange = (file: string) => {
                if (!file.startsWith(root + 'town/') || !/\.(tsx|json)$/.test(file)) return;
                for (const m of server.moduleGraph.getModulesByFile(fileURLToPath(new URL('./src/world/tileIndex.ts', import.meta.url))) ?? [])
                    server.moduleGraph.invalidateModule(m);
                server.ws.send({ type: 'full-reload' });
            };
            server.watcher.on('add', onChange);
            server.watcher.on('unlink', onChange);
        },
    };
}

/**
 * /notes in dev and preview: the same API the Worker's Durable Object answers on elmhood.com
 * (packages/protocol/src/notes.ts), kept in a git-ignored file so notes survive a restart.
 */
function devNotes(): Plugin {
    const file = fileURLToPath(new URL('./node_modules/.elmhood-notes.json', import.meta.url));
    type Row = { note: Note; token: string };
    const load = (): Row[] => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return []; } };
    const store: NoteStore = {
        all: async () => load(),
        put: async (note, token) => writeFileSync(file, JSON.stringify([...load().filter((x) => x.note.id !== note.id), { note, token }])),
        remove: async (id) => writeFileSync(file, JSON.stringify(load().filter((r) => r.note.id !== id))),
    };
    const limiter = new PostLimiter();
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        server.middlewares.use('/notes', (req, res) => {
            let body = '';
            req.on('data', (c) => { body += c; });
            req.on('end', async () => {
                const r = await handleNotes(new Request('http://dev/notes', { method: req.method, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body }), store, limiter, req.socket.remoteAddress ?? 'dev');
                res.statusCode = r.status;
                r.headers.forEach((v, k) => res.setHeader(k, v));
                res.end(await r.text());
            });
        });
    };
    return { name: 'elmhood:dev-notes', configureServer: mw, configurePreviewServer: mw };
}

/** JOIN_KEY for dev: the environment, else a `JOIN_KEY=` line in server/.env (the game server reads the same). */
function devJoinKey(): string {
    if (process.env.JOIN_KEY?.trim()) return process.env.JOIN_KEY.trim();
    try {
        const line = readFileSync(root + 'server/.env', 'utf8').split('\n').find((l) => l.trim().startsWith('JOIN_KEY='));
        return line ? line.trim().slice('JOIN_KEY='.length).replace(/["']/g, '').trim() : '';
    } catch { return ''; }
}

/**
 * /api/join and /api/profile in dev and preview: the same handler the Worker runs on elmhood.com (packages/protocol/
 * src/accounts.ts), with players kept in a git-ignored file instead of D1. Only with a JOIN_KEY
 * (the game server must check tokens with the same key: the browser check sets it for both);
 * without one it answers `{ off: true }` and players join with the name they type, as before.
 */
function devAccounts(): Plugin {
    const file = fileURLToPath(new URL('./node_modules/.elmhood-players.json', import.meta.url));
    const load = () => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return undefined; } };
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        const key = devJoinKey();
        for (const path of [JOIN_PATH, PROFILE_PATH]) server.middlewares.use(path, (req, res) => {
            let body = '';
            req.on('data', (c) => { body += c; });
            req.on('end', async () => {
                if (!key) {
                    res.setHeader('content-type', 'application/json');
                    res.end(JSON.stringify({ off: true }));
                    return;
                }
                const store = memoryPlayerStore(load());
                const headers = new Headers();
                for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
                const request = new Request(`http://${req.headers.host ?? 'localhost'}${path}`, { method: req.method, headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body });
                const r = path === PROFILE_PATH ? await handleProfile(request, store, { key }) : await handleJoin(request, store, { key }, req.socket.remoteAddress ?? 'dev');
                writeFileSync(file, JSON.stringify(store.rows));
                res.statusCode = r.status;
                r.headers.forEach((v, k) => res.setHeader(k, v));
                res.end(await r.text());
            });
        });
    };
    return { name: 'elmhood:dev-accounts', configureServer: mw, configurePreviewServer: mw };
}

/**
 * The town map's picture (src/map/, drawn by tools/scripts/mapimage.ts from town/tiles): written
 * into the build under map/, and served from memory by `pnpm dev` (drawn on the first request,
 * again after a tile.gen.json changes). Nothing is committed.
 */
function mapImage(): Plugin {
    let files: Map<string, Buffer> | null = null;
    return {
        name: 'elmhood:map-image',
        configureServer(server) {
            server.watcher.on('change', (f) => { if (f.endsWith('.gen.json')) files = null; });
            server.middlewares.use('/map/', (req, res, next) => {
                const name = (req.url ?? '').replace(/^\//, '').replace(/\?.*$/, '');
                files ??= renderTown(root);
                const buf = files.get(name);
                if (!buf) return next();
                res.setHeader('content-type', name.endsWith('.json') ? 'application/json' : 'image/png');
                res.setHeader('cache-control', 'no-cache');
                res.end(buf);
            });
        },
        generateBundle() {
            for (const [name, source] of renderTown(root)) this.emitFile({ type: 'asset', fileName: `map/${name}`, source });
        },
    };
}
