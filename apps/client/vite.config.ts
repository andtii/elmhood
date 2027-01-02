import { loadApi } from '../../packages/load/src/index.ts';
import { localLeader } from '../../tools/scripts/loadlocal.ts';
import { beside } from '../../tools/scripts/beside.ts';
import { buildLoadTown } from '../../tools/scripts/loadtown.ts';
import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import { copyFileSync, cpSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join, normalize, resolve, sep } from 'node:path';
import sigx from '@sigx/vite';
import { AddressLimiter } from '../../packages/protocol/src/addressLimiter.ts';
import { handleNotes, NOTE, NOTES_PATH, type Note, type NoteStore } from '../../packages/protocol/src/notes.ts';
import { handlePlays, PLAY, PLAYS_PATH, type PlayCount, type PlayStore } from '../../packages/protocol/src/plays.ts';
import { handleJoin, handleProfile, JOIN_PATH, PROFILE_PATH } from '../../packages/protocol/src/accounts.ts';
import { FRIENDS_PATH, handleFriends, memoryFriendStore } from '../../packages/protocol/src/friends.ts';
import { handleReport, handleReportList, memoryReportStore } from '../../packages/protocol/src/report.ts';
import { REPORT_PATH, REPORTS_ADMIN_PATH } from '../../packages/protocol/src/reportTypes.ts';
import { GROUPS_PATH, handleGroups, memoryGroupStore, passGroups } from '../../packages/protocol/src/groups.ts';
import { handleScores, memoryScoreStore, SCORES_PATH } from '../../packages/protocol/src/scores.ts';
import { WordFilter } from '../../packages/protocol/src/wordfilter.ts';
import { handleAccount } from '../../packages/protocol/src/signin.ts';
import { parseBlocklist } from '../../packages/protocol/src/names.ts';
import { findPoster } from '../../packages/protocol/src/poster.ts';
import { handleAdmin, memoryAdminStore, photoAdmin, type Town } from '../../packages/protocol/src/admin.ts';
import { keepRounds, type KeeperIo } from '../../packages/protocol/src/gameSave.ts';
import { ServerHistory, serverView } from '../../packages/protocol/src/serverKeep.ts';
import { ADMIN_PATH } from '../../packages/protocol/src/adminTypes.ts';
import { cachedGitHub, handleDevelop, memoryAssignments, READ_ONLY_CACHE_MS, restGitHub, routineClaude } from '../../packages/protocol/src/develop.ts';
import { sampleGitHub } from '../../packages/protocol/src/developSample.ts';
import { memoryRejects } from '../../packages/protocol/src/noteRequests.ts';
import { DEVELOP_PATH } from '../../packages/protocol/src/developTypes.ts';
import { ORDER_HEADER, ORDERS_PATH, signOrder } from '../../packages/protocol/src/jointoken.ts';
import { ACCOUNT_PATH, PRIVACY_PATH } from '../../packages/protocol/src/signinTypes.ts';
import { privacyPage } from '../../packages/protocol/src/privacy.ts';
import { renderAll } from '../../tools/scripts/mapimage.ts';
import { mountainBytes } from '../../tools/scripts/mountainFile.ts';
import { mapFiles } from '../../tools/scripts/mapCache.ts';
import { landBytes } from '../../tools/scripts/flygland.ts';
import { buildMid, midIds, readMidTiles, townTileIds } from '../../tools/scripts/midblocks.ts';
import { walkCoder } from '../../tools/scripts/walkCode.ts';
import { almhultTileIds, areaKey as areaKeyOf, townKeys, townTileIds as tilesOfTown } from '../../tools/pipeline/src/town-tiles.ts';
import { handleTurn, TURN_PATH } from '../../packages/protocol/src/turn.ts';
import { MEMBERS_ONLY_SETTING } from '../../packages/protocol/src/members.ts';
import { handlePhotos, memoryPhotoStore, PHOTO, PHOTOS_PATH } from '../../packages/protocol/src/photos.ts';
import { GREETING, GREETING_PATH, handleGreeting, memoryGreetingStore } from '../../packages/protocol/src/greeting.ts';
import { greetingAdmin } from '../../packages/protocol/src/greetingAdmin.ts';
import { WeatherCache, WEATHER_PATH } from '../../packages/protocol/src/weather.ts';
import { devFile, devList, oneAtATime } from '../../tools/scripts/devFile.ts';
import { silentMp3 } from '../../tools/scripts/silentMp3.ts';
import { prefetchList, type ChunkInfo } from '../../tools/scripts/prefetch.ts';
import { grown, packed, startFiles, type StartSize, weighed } from '../../tools/scripts/startSize.ts';
import { withoutWasm } from '../../tools/scripts/physicsFile.ts';
import { lyricsOf, songFrom, wordsHash } from '../../tools/scripts/radioContent.ts';
import { NEWS_DIR, readNews } from '../../tools/scripts/newsFiles.ts';
import { NEWS_PATH } from '../../packages/protocol/src/news.ts';
import { readBoard, WishesFeed, WISHES_PATH } from '../../packages/protocol/src/wishes.ts';
import { FolkanFeed, FOLKAN_PAGE, FOLKAN_PATH } from '../../packages/protocol/src/folkan.ts';
import { IssFeed, ISS_PATH, StarlinkFeed, STARLINK_PATH } from '../../packages/protocol/src/iss.ts';
import { DOTS_PATH, handleDots, memoryDotStore } from '../../packages/protocol/src/dots.ts';
import { FOUND_PATH, handleFound, memoryFoundStore } from '../../packages/protocol/src/found.ts';
import { GRAFFITI_PATH, handleGraffiti, memoryTagStore } from '../../packages/protocol/src/graffiti.ts';
import type { RadioManifest } from '../../packages/protocol/src/radio.ts';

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
    plugins: [sigx(), mountainFile(), watchTown(), devNotes(), devPlays(), devAccounts(), mapImage(), midBlocks(), flygLand(), farBlocks(), walkNet(), edgeWays(), loadTown(), tileLists(), radioFiles(), folkFiles(), devWeather(), devTurn(), devPhotos(), devGreeting(), devWishes(), devFolkan(), devIss(), devStarlink(), newsFiles(), physicsFile(), prefetchGame()],
    oxc: { jsx: { runtime: 'automatic', importSource: 'sigx' } },
    // town/ and packages/ import these too: always resolve them from this app (one copy of each)
    resolve: { alias: { '@town': root + 'town', '@elmhood/town-kit': root + 'packages/town-kit/src/index.ts', '@elmhood/protocol': root + 'packages/protocol/src/index.ts' }, dedupe: ['three', 'sigx', '@sigx/three', '@sigx/three-rapier', '@dimforge/rapier3d-compat'] },
    worker: { plugins: () => [physicsFile(true)] },
    server: { port: ports.client, proxy, fs: { allow: [root] } },
    preview: { port: ports.client, proxy },
    // an address that is no page or file is 404, as on elmhood.com (deploy/cloudflare/wrangler.jsonc)
    appType: 'mpa',
    // four pages: the game, /om (om.html, src/om/), the builders' photo page (foto/, src/foto/) and the admin page (admin/, src/admin/)
    build: { rolldownOptions: { input: { index: fileURLToPath(new URL('./index.html', import.meta.url)), om: fileURLToPath(new URL('./om.html', import.meta.url)), admin: fileURLToPath(new URL('./admin/index.html', import.meta.url)), foto: fileURLToPath(new URL('./foto/index.html', import.meta.url)) } } },
    // the dependency scan reads town/'s .tsx files too, which no tsconfig tells their JSX is sigx's
    optimizeDeps: { exclude: ['@dimforge/rapier3d-compat'], rolldownOptions: { transform: { jsx: { runtime: 'automatic', importSource: 'sigx' } } } },
});

/** Stops the build when what is fetched before the title screen, or before one can stand, has grown by a tenth (tools/scripts/startSize.ts). */
function weighStart(bundle: Record<string, { type: 'chunk'; code: string } | { type: 'asset'; source: string | Uint8Array }>, chunks: ChunkInfo[], entry: string) {
    const files = startFiles(chunks, entry, ['src/kuller/Preview.ts'], ['src/Game.tsx', PHYSICS]);
    const weigh = (list: string[]) => {
        const kB = list.map((f) => { const o = bundle[f]; return { f, n: o ? packed(o.type === 'chunk' ? o.code : o.source) / 1000 : 0 }; }).sort((a, b) => b.n - a.n);
        return { all: Math.round(kB.reduce((t, x) => t + x.n, 0)), largest: kB.slice(0, 5).map((x) => `${x.f} ${x.n.toFixed(0)}`).join(', ') };
    };
    const title = weigh(files.title), game = weigh(files.game);
    const was = JSON.parse(readFileSync(new URL('./start-size.json', import.meta.url), 'utf8')) as StartSize;
    const bad = grown({ title: title.all, game: game.all }, was, { title: title.largest, game: game.largest });
    if (bad.length) throw new Error(bad.join('\n'));
    console.log(weighed({ title: title.all, game: game.all }, was));
}

/** The physics engine's script, in its package. */
const PHYSICS = 'rapier3d-compat/dist/rapier.mjs';

/** The physics engine's WebAssembly as a file of its own, not as text inside its script (tools/scripts/physicsFile.ts); a worker's
 *  engine is given it by whoever made the worker (src/start/physics.worker.ts). Build only. */
function physicsFile(inWorker = false): Plugin {
    return {
        name: 'elmhood:physics-file',
        apply: 'build',
        transform(code, id) {
            const file = id.split('?')[0]!.replace(/\\/g, '/');
            if (!file.endsWith(PHYSICS)) return;
            const beside = file.replace(/rapier\.mjs$/, 'rapier_wasm3d_bg.wasm'), r = withoutWasm(code, inWorker ? 'self.physics()' : 'physicsFile(physicsUrl)');
            if (!r.wasm.equals(readFileSync(beside))) this.error(`${beside} is not the WebAssembly inside ${file}`);
            if (inWorker) return { code: r.code, map: null };
            const get = fileURLToPath(new URL('./src/start/physicsFile.ts', import.meta.url)).replace(/\\/g, '/');
            return { code: `import physicsUrl from ${JSON.stringify(`${beside}?url`)};\nimport { physicsFile } from ${JSON.stringify(get)};\n${r.code}`, map: null };
        },
    };
}

/**
 * The game's file (src/Game.tsx) and all it imports, and the physics engine, without which nobody stands, listed in the built index.html (`<meta
 * name="elmhood-game">`; tools/scripts/prefetch.ts) for src/start/load.ts, which fetches them ahead
 * at the lowest priority once the title screen is drawn: not run until the player walks in. Build only.
 */
function prefetchGame(): Plugin {
    let base = '/', whole = false;
    return {
        name: 'elmhood:prefetch-game',
        apply: 'build',
        configResolved(c) { base = c.base; whole = c.build.minify === false; },
        transformIndexHtml: {
            order: 'post',
            handler(_html, ctx) {
                // the game's page only (not /om, the photo or the admin page)
                const page = fileURLToPath(new URL('./index.html', import.meta.url)).replace(/\\/g, '/');
                if (!ctx.bundle || !ctx.chunk || ctx.filename.replace(/\\/g, '/') !== page) return;
                const chunks: ChunkInfo[] = Object.values(ctx.bundle).flatMap((o) => o.type === 'chunk'
                    ? [{ fileName: o.fileName, facadeModuleId: o.facadeModuleId, modules: o.moduleIds, imports: o.imports, css: [...(o.viteMetadata?.importedCss ?? [])],
                        assets: o.facadeModuleId?.replace(/\\/g, '/').endsWith(PHYSICS) ? [...(o.viteMetadata?.importedAssets ?? [])] : [] }] : []);
                // (one with its names whole, for a profile, weighs twice as much and nobody downloads it)
                if (!whole) weighStart(ctx.bundle, chunks, ctx.chunk.fileName);
                // a list for start/load.ts, which fetches them once the title screen is drawn (not before: they would
                // share the line with what the title screen needs)
                const files = prefetchList(chunks, ctx.chunk.fileName, ['src/Game.tsx', PHYSICS]).map((f) => base + f);
                return [{ tag: 'meta', attrs: { name: 'elmhood-game', content: files.join(' ') }, injectTo: 'head' as const }];
            },
        },
    };
}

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
                // the tile lists (tileLists) are made from the folders in town/tiles
                for (const m of server.moduleGraph.idToModuleMap.values()) if (m.id?.startsWith('\0virtual:tiles')) server.moduleGraph.invalidateModule(m);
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
    const store = devNoteStore(), limiter = new AddressLimiter(NOTE);
    // with JOIN_KEY, who posts is the session's player, as on elmhood.com (read from devAccounts' file)
    const playersFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-players.json', import.meta.url)));
    return devApi('elmhood:dev-notes', NOTES_PATH, async (r, who) => {
        const reads = r.method === 'GET' || r.method === 'HEAD';
        const poster = !reads && devSecret('JOIN_KEY') ? await findPoster(r.headers.get('cookie'), memoryAdminStore(playersFile.load()), Math.floor(Date.now() / 1000)) : undefined;
        return handleNotes(r, store, limiter, who, Date.now(), { poster, members: devSecret(MEMBERS_ONLY_SETTING) === '1', hidden: () => wishesFeed().hidden() });
    });
}

/**
 * /plays in dev and preview: how many times each song has been played (packages/protocol/src/plays.ts),
 * as the Worker's Durable Object counts them on elmhood.com, in a git-ignored file.
 */
function devPlays(): Plugin {
    const store = devPlayStore(), limiter = new AddressLimiter(PLAY);
    return devApi('elmhood:dev-plays', PLAYS_PATH, (r, who) => handlePlays(r, store, limiter, who));
}

function devNoteStore(): NoteStore {
    const list = devList<{ note: Note; token: string }>(fileURLToPath(new URL('./node_modules/.elmhood-notes.json', import.meta.url)), (x) => x.note.id);
    return {
        all: async () => list.all(),
        put: async (note, token) => list.put({ note, token }),
        remove: async (id) => list.remove(id),
    };
}

function devPlayStore(): PlayStore {
    const list = devList<PlayCount>(fileURLToPath(new URL('./node_modules/.elmhood-plays.json', import.meta.url)), (c) => c.song);
    return {
        get: async (song) => list.all().find((c) => c.song === song) ?? null,
        put: async (c) => list.put(c),
        all: async () => list.all(),
        size: async () => list.all().length,
    };
}

/** A secret for dev: the environment, else a `<name>=` line in server/.env (the game server reads the same). */
function devSecret(name: string): string {
    const set = process.env[name]?.trim();
    if (set) return set;
    try {
        const line = readFileSync(root + 'server/.env', 'utf8').split('\n').find((l) => l.trim().startsWith(`${name}=`));
        return line ? line.trim().slice(name.length + 1).replace(/["']/g, '').trim() : '';
    } catch { return ''; }
}

/**
 * /api/join and /api/profile in dev and preview: the same handler the Worker runs on elmhood.com (packages/protocol/
 * src/accounts.ts), with players kept in a git-ignored file instead of D1. Only with a JOIN_KEY
 * (the game server must check tokens with the same key: the browser check sets it for both);
 * without one it answers `{ off: true }` and players join with the name they type, as before.
 * /api/account (signing in, packages/protocol/src/signin.ts) too: the mailed codes are printed
 * here instead (`[mail]`), and Google works with GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in
 * server/.env. Passkeys need the page at localhost, not 127.0.0.1.
 * /api/admin (the page at /admin/, packages/protocol/src/admin.ts) too: to be an admin here, set
 * your player's "role" to "admin" in node_modules/.elmhood-players.json.
 * /api/develop (the board at /develop/, packages/protocol/src/develop.ts) too: GitHub with
 * DEVELOP_GITHUB_TOKEN in server/.env, DEVELOP_GITHUB_READ=1 the real repository read without one, else
 * made-up issues in memory (developSample.ts); mails are
 * printed here (`[mail]`); Claude only with CLAUDE_ROUTINE_ID and CLAUDE_ROUTINE_TOKEN.
 */
function devAccounts(): Plugin {
    const playersFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-players.json', import.meta.url)));
    // friends (packages/protocol/src/friends.ts) beside the players, in a file of their own
    const friendsFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-friends.json', import.meta.url)));
    // groups and their kept lines (packages/protocol/src/groups.ts), another file
    const groupsFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-groups.json', import.meta.url)));
    // the dots on planned wishes (packages/protocol/src/dots.ts), another
    const dotsFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-dots.json', import.meta.url)));
    // who has found the secret place in the wood (packages/protocol/src/found.ts), another
    const foundFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-found.json', import.meta.url)));
    // the tags on the graffiti wall (packages/protocol/src/graffiti.ts), another
    const tagsFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-graffiti.json', import.meta.url)));
    // reports about players (packages/protocol/src/report.ts), another
    const reportsFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-reports.json', import.meta.url)));
    const planned = async () => readBoard(await (await wishesFeed().reply()).json())?.planned.map((w) => w.n) ?? [];
    // the arcade's top list (packages/protocol/src/scores.ts), one more file; one store, for its rate limit
    const scoresFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-scores.json', import.meta.url)));
    const scores = memoryScoreStore(scoresFile.load());
    // who the develop board's issues are assigned to, another
    const tasksFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-develop.json', import.meta.url)));
    // the notes an admin turned down in Dev, another
    const rejectsFile = devFile(fileURLToPath(new URL('./node_modules/.elmhood-develop-notes.json', import.meta.url)));
    let developGh: ReturnType<typeof cachedGitHub> | null = null;
    // one request at a time, from reading the files to writing them
    const turn = oneAtATime();
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        const key = devSecret('JOIN_KEY');
        const clientId = devSecret('GOOGLE_CLIENT_ID'), clientSecret = devSecret('GOOGLE_CLIENT_SECRET');
        const google = clientId && clientSecret ? { clientId, clientSecret } : undefined;
        const sendCode = async (to: string, code: string) => { console.log(`[mail] ${to}: ${code}`); };
        // talking, writing, the top lists and the wardrobe for members only (members.ts): in dev only with
        // MEMBERS_ONLY=1, which `pnpm run server` reads too (elmhood.com: on wherever sign-in is set up)
        const members = devSecret(MEMBERS_ONLY_SETTING) === '1';
        server.middlewares.use(PRIVACY_PATH, (_req, res) => {
            res.setHeader('content-type', 'text/html; charset=utf-8');
            res.end(privacyPage({ name: 'Elmhood (dev)', contact: 'dev@example.com' }, !!google));
        });
        const notes = devNoteStore();
        const order: KeeperIo['order'] = async (o) => {
            try {
                const r = await fetch(`http://127.0.0.1:${ports.server}${ORDERS_PATH}`, { method: 'POST', headers: { [ORDER_HEADER]: await signOrder(o, key, Math.floor(Date.now() / 1000)) } });
                return { status: r.status, text: await r.text() };
            } catch { return null; }
        };
        // a day of the server's minutes, in memory only
        const kept = new Map<string, string>();
        const keeper: KeeperIo = { order, sign: async () => '', get: async (k) => kept.get(k), put: async (k, v) => { kept.set(k, v); }, delete: async (k) => { kept.delete(k); } };
        const history = new ServerHistory(keeper);
        // the scores the game server worked out, fetched as somebody looks at the lists (elmhood.com: with the rounds, every 20 s)
        const hearScores = () => keepRounds(keeper, async (results) => {
            scores.hear(results, Math.floor(Date.now() / 1000), members);
            scoresFile.save(scores.rows);
        });
        const town: Omit<Town, 'tags'> = {
            order: async (o) => {
                const r = await order(o);
                return r?.status === 200 ? JSON.parse(r.text) as { online?: string[] } : null;
            },
            // as the Worker's Durable Object, but a server that is not there is asleep
            server: async (since) => {
                const answered = !!await history.hear(Date.now());
                return serverView(history, { running: answered, starting: false, answered, feeds: [], commit: 'dev', size: 'dev', colo: null }, since);
            },
            load: loadApi(localLeader({ port: ports.server, key, town: () => buildLoadTown(root) }), 'dev'),
            notes: async () => (await notes.all()).map((x) => x.note),
            plays: () => devPlayStore().all(),
            removeNote: async (id) => {
                const n = (await notes.all()).find((x) => x.note.id === id)?.note ?? null;
                if (n) await notes.remove(id);
                return n;
            },
        };
        const words = new WordFilter(devSecret('NAME_BLOCKLIST') ?? '');
        const ghToken = devSecret('DEVELOP_GITHUB_TOKEN'), routine = devSecret('CLAUDE_ROUTINE_ID'), routineToken = devSecret('CLAUDE_ROUTINE_TOKEN');
        // DEVELOP_GITHUB_READ=1: the real repository without a token, reading only, as the site does then
        const repo = devSecret('DEVELOP_GITHUB_REPO') || 'andtii/elmhood';
        developGh ??= ghToken ? cachedGitHub(restGitHub(repo, ghToken))
            : devSecret('DEVELOP_GITHUB_READ') ? cachedGitHub(restGitHub(repo, ''), Date.now, READ_ONLY_CACHE_MS)
            : cachedGitHub(sampleGitHub());
        const developCfg = {
            gh: developGh, claude: routine && routineToken ? routineClaude(routine, routineToken) : null,
            mail: async (to: string, m: { subject: string }) => { console.log(`[mail] ${to}: ${m.subject}`); },
        };
        for (const path of [JOIN_PATH, PROFILE_PATH, ACCOUNT_PATH, ADMIN_PATH, FRIENDS_PATH, GROUPS_PATH, DOTS_PATH, FOUND_PATH, GRAFFITI_PATH, SCORES_PATH, DEVELOP_PATH, REPORT_PATH]) server.middlewares.use(path, (req, res) => {
            let body = '';
            req.on('data', (c) => { body += c; });
            req.on('end', () => void turn(async () => {
                if (!key) {
                    res.setHeader('content-type', 'application/json');
                    res.end(JSON.stringify({ off: true }));
                    return;
                }
                const store = memoryAdminStore(playersFile.load());
                const headers = new Headers();
                for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
                const request = new Request(`http://${req.headers.host ?? 'localhost'}${(req as { originalUrl?: string }).originalUrl ?? path}`, { method: req.method, headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body });
                const friends = memoryFriendStore(() => store.rows.players, friendsFile.load());
                const groups = memoryGroupStore(() => store.rows.players, groupsFile.load());
                const dots = memoryDotStore(() => store.rows.players, dotsFile.load());
                const found = memoryFoundStore(foundFile.load());
                const tags = memoryTagStore(() => store.rows.players, tagsFile.load());
                const tasks = memoryAssignments(tasksFile.load() ?? []);
                const rejects = memoryRejects(rejectsFile.load() ?? []);
                const reports = memoryReportStore(() => store.rows.players, reportsFile.load());
                const listing = path === ADMIN_PATH && new URL(request.url).pathname === REPORTS_ADMIN_PATH;
                if (path === SCORES_PATH) await hearScores();
                const r = path === REPORT_PATH ? await handleReport(request, store, reports) : listing ? await handleReportList(request, store, reports) : path === DEVELOP_PATH ? await handleDevelop(request, { ...store, ...tasks }, { ...developCfg, requests: { notes: town.notes, ...rejects } }) : path === SCORES_PATH ? await handleScores(request, store, scores, { members }) : path === DOTS_PATH ? await handleDots(request, store, dots, { planned }) : path === FOUND_PATH ? await handleFound(request, store, found) : path === GRAFFITI_PATH ? await handleGraffiti(request, store, tags) : path === FRIENDS_PATH ? await handleFriends(request, store, friends, { key, groups: (pid) => passGroups(groups, pid) })
                    : path === GROUPS_PATH ? await handleGroups(request, store, groups, friends, { key, blocked: (t) => words.hit(t) })
                    : path === ADMIN_PATH ? await handleAdmin(request, store, { ...town, tags }) : path === ACCOUNT_PATH ? await handleAccount(request, store, { key, sendCode, google, blocklist: parseBlocklist(devSecret('NAME_BLOCKLIST')), members, scores, tags }, req.socket.remoteAddress ?? 'dev')
                    : path === PROFILE_PATH ? await handleProfile(request, store, { key, members }) : await handleJoin(request, store, { key, members }, req.socket.remoteAddress ?? 'dev');
                playersFile.save(store.rows);
                if (path === FRIENDS_PATH) friendsFile.save(friends.rows);
                if (path === DOTS_PATH) dotsFile.save(dots.rows);
                if (path === FOUND_PATH) foundFile.save(found.rows);
                if (path === GRAFFITI_PATH || path === ADMIN_PATH || path === ACCOUNT_PATH) tagsFile.save(tags.rows);
                if (path === REPORT_PATH) reportsFile.save(reports.rows);
                if (path === GROUPS_PATH) groupsFile.save(groups.rows);
                if (path === DEVELOP_PATH && req.method === 'POST') { tasksFile.save(tasks.rows); rejectsFile.save(rejects.rows); }
                if ((path === SCORES_PATH || path === ACCOUNT_PATH) && req.method === 'POST') scoresFile.save(scores.rows);
                res.statusCode = r.status;
                r.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
                res.setHeader('set-cookie', r.headers.getSetCookie());
                res.end(await r.text());
            }).catch((err) => {
                console.error(err);
                res.statusCode = 500;
                res.end();
            }));
        });
    };
    return { name: 'elmhood:dev-accounts', configureServer: mw, configurePreviewServer: mw };
}

/**
 * The town map's picture (src/map/, drawn by tools/scripts/mapimage.ts from town/tiles): written
 * into the build under map/, and served from memory by `pnpm dev` (drawn on the first request,
 * again after a tile.gen.json changes). Nothing is committed; CI's builds keep it (tools/scripts/mapCache.ts).
 */
function mapImage(): Plugin {
    let files: Promise<Map<string, Buffer>> | null = null;
    return {
        name: 'elmhood:map-image',
        configureServer(server) {
            server.watcher.on('change', (f) => { if (f.endsWith('.gen.json')) files = null; });
            server.middlewares.use('/map/', async (req, res, next) => {
                const name = (req.url ?? '').replace(/^\//, '').replace(/\?.*$/, '');
                const made = (files ??= renderAll(root));
                made.catch(() => { if (files === made) files = null; });
                let buf: Buffer | undefined;
                try { buf = (await made).get(name); } catch (e) { return next(e); }
                if (!buf) return next();
                res.setHeader('content-type', name.endsWith('.json') ? 'application/json' : 'image/png');
                res.setHeader('cache-control', 'no-cache');
                res.end(buf);
            });
        },
        async generateBundle() {
            for (const [name, source] of await mapFiles(root)) this.emitFile({ type: 'asset', fileName: `map/${name}`, source });
        },
    };
}

/**
 * Paradisfjället's mountain (src/berget/), worked out here so no tablet has to: `virtual:mountain` is its
 * address, a file of the build with its fingerprint in the name. `pnpm dev` makes it the first time it is
 * asked for (start it again after a change to the mountain's shape). Nothing is committed.
 */
function mountainFile(): Plugin {
    const id = 'virtual:mountain', path = '/berget/mountain.bin'; let made: Uint8Array | null = null, build: Promise<Uint8Array> | null = null, building = false;
    return {
        name: 'elmhood:mountain',
        configResolved(c) { building = c.command === 'build'; },
        buildStart() { if (building) build ??= beside('mountain', root); },
        resolveId(s) { return s === id ? `\0${id}` : null; },
        async load(s) {
            if (s !== `\0${id}`) return null;
            if (!build) return `export default ${JSON.stringify(path)};`;
            return `export default import.meta.ROLLUP_FILE_URL_${this.emitFile({ type: 'asset', name: 'mountain.bin', source: await build })};`;
        },
        configureServer(server) {
            server.middlewares.use(path, (_req, res) => { res.setHeader('content-type', 'application/octet-stream'); res.setHeader('cache-control', 'no-cache'); res.end(made ??= mountainBytes()); });
        },
    };
}

/**
 * The kommun for the flying game (src/flyg/), packed: `virtual:flygland` is its address, a file of the build with its
 * fingerprint in the name (tools/scripts/flygland.ts). `pnpm dev` makes it the first time it is asked for. Nothing is committed.
 */
function flygLand(): Plugin {
    const id = 'virtual:flygland', path = '/flyg/kommun.bin'; let made: Uint8Array | null = null, build: Promise<Uint8Array> | null = null, building = false;
    const bytes = () => (made ??= gzipSync(landBytes(root), { level: 5 }));
    return {
        name: 'elmhood:flygland',
        configResolved(c) { building = c.command === 'build'; },
        buildStart() { if (building) build ??= beside('flygland', root); },
        resolveId(s) { return s === id ? `\0${id}` : null; },
        async load(s) {
            if (s !== `\0${id}`) return null;
            if (!build) return `export default ${JSON.stringify(path)};`;
            return `export default import.meta.ROLLUP_FILE_URL_${this.emitFile({ type: 'asset', name: 'kommun.bin', source: await build })};`;
        },
        configureServer(server) { server.middlewares.use(path, (_req, res) => { res.setHeader('content-type', 'application/octet-stream'); res.setHeader('cache-control', 'no-cache'); res.end(bytes()); }); },
    };
}

/**
 * The mid layer's blocks (src/world/mid/, made by tools/scripts/midblocks.ts from town/tiles): written
 * into the build under mid/, and made one at a time on request by `pnpm dev` (again after a
 * .gen.json changes). Nothing is committed.
 */
function midBlocks(): Plugin {
    const made = new Map<string, Uint8Array | null>();
    let build: ReturnType<typeof beside<'mid'>> | null = null, building = false;
    return {
        name: 'elmhood:mid-blocks',
        configResolved(c) { building = c.command === 'build'; },
        buildStart() { if (building) build ??= beside('mid', root); },
        configureServer(server) {
            server.watcher.on('change', (f) => { if (f.endsWith('.gen.json')) made.clear(); });
            server.middlewares.use('/mid/', (req, res, next) => {
                const name = (req.url ?? '').replace(/^\//, '').replace(/\?.*$/, '');
                let body: Uint8Array | null = null;
                if (name === 'index.json') {
                    body = new TextEncoder().encode(JSON.stringify({ blocks: midIds(townTileIds(root).map((d) => d.replace(/\+/g, ''))), hash: 'dev' }));
                } else {
                    const m = /^m(-?\d+)_(-?\d+)\.bin$/.exec(name);
                    if (!m) return next();
                    if (!made.has(name)) made.set(name, buildMid(Number(m[1]), Number(m[2]), readMidTiles(root, Number(m[1]), Number(m[2]))));
                    body = made.get(name) ?? null;
                }
                if (!body) return next();
                res.setHeader('content-type', name.endsWith('.json') ? 'application/json' : 'application/octet-stream');
                res.setHeader('cache-control', 'no-cache');
                res.end(body);
            });
        },
        async generateBundle() {
            for (const [name, source] of await build!) this.emitFile({ type: 'asset', fileName: `mid/${name}`, source });
        },
    };
}

/**
 * The far layer's blocks (src/world/mid/): the region round the town in 5 km blocks, made by the
 * pipeline from OpenStreetMap and committed in town/far/ (tools/pipeline/src/build-far.ts), and their
 * roads and houses for the light ground (r<bx>_<by>.json, build-far-roads.ts; h<bx>_<by>.json,
 * build-far-houses.ts). Copied into the build under far/ with an index of the blocks, whose hash covers
 * the roads and houses too; served from town/far by `pnpm dev`.
 */
function farBlocks(): Plugin {
    const dir = root + 'town/far';
    const names = () => (existsSync(dir) ? readdirSync(dir).filter((f) => /^f-?\d+_-?\d+\.bin$/.test(f)).sort() : []);
    // the roads (r) and the houses (h) of each block for the light ground
    const roadNames = () => (existsSync(dir) ? readdirSync(dir).filter((f) => /^[rh]-?\d+_-?\d+\.json$/.test(f)).sort() : []);
    const index = () => {
        const h = createHash('sha256'), files = names();
        for (const f of [...files, ...roadNames()]) h.update(f).update(readFileSync(`${dir}/${f}`));
        return JSON.stringify({ blocks: files.map((f) => f.replace(/\.bin$/, '')), hash: h.digest('hex').slice(0, 12) });
    };
    return {
        name: 'elmhood:far-blocks',
        configureServer(server) {
            server.middlewares.use('/far/', (req, res, next) => {
                const name = (req.url ?? '').replace(/^\//, '').replace(/\?.*$/, '');
                if (name === 'index.json') { res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-cache'); res.end(index()); return; }
                const road = roadNames().includes(name);
                if (!road && !names().includes(name)) return next();
                res.setHeader('content-type', road ? 'application/json' : 'application/octet-stream');
                res.setHeader('cache-control', 'no-cache');
                res.end(readFileSync(`${dir}/${name}`));
            });
        },
        generateBundle() {
            for (const f of [...names(), ...roadNames()]) this.emitFile({ type: 'asset', fileName: `far/${f}`, source: readFileSync(`${dir}/${f}`) });
            this.emitFile({ type: 'asset', fileName: 'far/index.json', source: index() });
        },
    };
}

/** The town for a load test's players (tools/scripts/loadtown.ts), a file that only a test started from the
 *  admin page reads (deploy/cloudflare/src/loadTest.ts). Build only: `pnpm dev`'s tests make it themselves. */
function loadTown(): Plugin {
    let build: Promise<string> | null = null;
    return {
        name: 'elmhood:load-town',
        apply: 'build',
        buildStart() { build ??= beside('loadTown', root); },
        async generateBundle() { this.emitFile({ type: 'asset', fileName: 'load-town.json', source: await build! }); },
    };
}

/**
 * `virtual:walknet`: the townsfolk's walking and cycling networks (src/townsfolk/, built by
 * tools/scripts/walknet.ts and ridenet.ts from town/), imported lazily, so it is a chunk of its own. Built on
 * the first request in dev, again after a .gen.json changes. Nothing is committed.
 * `virtual:walknet/<key>`: a town of the region's (town/areas/<key>/), with how many live there (as many to
 * its homes as Älmhult's 6000 to its), and `virtual:walknets` the loaders of those: a town's chunk is
 * fetched only near it (src/world/stream/towns.ts).
 */
function walkNet(): Plugin {
    const id = 'virtual:walknet', list = 'virtual:walknets';
    const code = new Map<string, string>();
    let one = walkCoder(root), build: ReturnType<typeof beside<'walk'>> | null = null, building = false;
    return {
        name: 'elmhood:walk-net',
        configResolved(c) { building = c.command === 'build'; },
        buildStart() { if (building) build ??= beside('walk', root); },
        resolveId: (s) => (s === id || s === list || s.startsWith(id + '/') ? '\0' + s : undefined),
        async load(s) {
            if (s === '\0' + list) {
                return `export default {${townKeys(root).map((k) => `${JSON.stringify(k)}: () => import(${JSON.stringify(`${id}/${k}`)})`).join(', ')}};`;
            }
            if (s !== '\0' + id && !s.startsWith('\0' + id + '/')) return;
            const key = s === '\0' + id ? '' : s.slice(id.length + 2);
            if (build) return (await build).get(key);
            if (!code.has(key)) code.set(key, one(key));
            return code.get(key);
        },
        configureServer(server) {
            server.watcher.on('change', (f) => { if (f.endsWith('.gen.json')) { code.clear(); one = walkCoder(root); } });
        },
    };
}

/**
 * `virtual:edge-ways`: the gardens' ways that go on over their tile's edge (src/world/gardens/overEdges.ts), a chunk fetched with the
 * first tile. Every garden is laid out for it (tools/scripts/edgeWays.ts), so it is made from the start, beside
 * the rest (tools/scripts/beside.ts). Nothing is committed; in dev it is made again when asked for after a .gen.json or a looks.ts has changed.
 * `/post.json`: the post's rounds by those gardens' mailboxes (src/townsfolk/post.ts), fetched on a weekday morning.
 */
function edgeWays(): Plugin {
    const id = 'virtual:edge-ways', LATER = '"__EDGE_WAYS__"';
    let build = false, made: Record<'ways' | 'post', Promise<string>> | null = null;
    /** Both, from one thread: the ways come first. */
    const make = () => {
        const { promise: ways, resolve, reject } = Promise.withResolvers<string>(), post = beside('edgeWays', root, resolve), now = { ways, post };
        post.catch((e) => { reject(e); if (made === now) made = null; });   // (whoever loads it hears of it)
        ways.catch(() => {});
        return now;
    };
    const ask = (what: 'ways' | 'post') => (made ??= make())[what];
    return {
        name: 'elmhood:edge-ways',
        configResolved(c) { build = c.command === 'build'; },
        buildStart() { if (build) made ??= make(); },
        resolveId: (s) => (s === id ? '\0' + s : undefined),
        // (a build doesn't wait for it to read the rest: it is put in last, before the file gets its name)
        async load(s) { if (s === '\0' + id) return `export default JSON.parse(${build ? LATER : JSON.stringify(await ask('ways'))});`; },
        renderChunk: { filter: { code: /__EDGE_WAYS__/ }, async handler(code) {
            const json = JSON.stringify(await ask('ways'));
            return { code: code.replace(/(["'`])__EDGE_WAYS__\1/, () => json), map: null };
        } },
        // (after all the rest is bundled and named: nothing waits for the post)
        async generateBundle() { this.emitFile({ type: 'asset', fileName: 'post.json', source: await ask('post') }); },
        configureServer(server) {
            if (!process.env.VITEST) made ??= make();
            server.watcher.on('change', (f) => { if (/\.gen\.json$|[\\/]looks\.ts$/.test(f)) made = null; });
            server.middlewares.use('/post.json', (_req, res, next) => {
                res.setHeader('content-type', 'application/json');
                ask('post').then((json) => res.end(json), next);
            });
        },
    };
}

/**
 * The tiles the client can load (src/world/tileIndex.ts), made from the folders in town/tiles: each
 * tile's tile.gen.json and streets.gen.json, a chunk each, fetched when the tile is. `virtual:tiles`
 * lists Älmhult's (every tile in no other town's box: tools/pipeline/src/town-tiles.ts), in the first
 * download; `virtual:tiles/<key>` a town of the region's (town/region.json), a chunk of its own that
 * is fetched only when a tile of that town is wanted, and `virtual:tiles-towns` the loaders of those.
 * So a player who stays in Älmhult never downloads the list of another town's tiles.
 */
function tileLists(): Plugin {
    const id = 'virtual:tiles', list = 'virtual:tiles-towns';
    const keys = () => {
        const region = JSON.parse(readFileSync(root + 'town/region.json', 'utf8')) as { towns: { name: string }[] };
        const grid = JSON.parse(readFileSync(root + 'town/grid.json', 'utf8')) as { name: string };
        const home = areaKeyOf(grid.name);
        return region.towns.map((t) => areaKeyOf(t.name)).filter((k) => k !== home).sort();
    };
    const listOf = (ids: string[]) => {
        const at = (tile: string, f: string) => `${root}town/tiles/${tile}/${f}`;
        const rows = ids.filter((t) => existsSync(at(t, 'tile.gen.json'))).map((t) => {
            const streets = existsSync(at(t, 'streets.gen.json')) ? `() => import(${JSON.stringify(at(t, 'streets.gen.json'))}).then((m) => m.default)` : 'null';
            return `${JSON.stringify(t)}: [() => import(${JSON.stringify(at(t, 'tile.gen.json'))}).then((m) => m.default), ${streets}]`;
        });
        return `export default {\n${rows.join(',\n')}\n};`;
    };
    return {
        name: 'elmhood:tile-lists',
        resolveId: (s) => (s === id || s === list || s.startsWith(id + '/') ? '\0' + s : undefined),
        load(s) {
            if (s === '\0' + list) return `export default {${keys().map((k) => `${JSON.stringify(k)}: () => import(${JSON.stringify(`${id}/${k}`)})`).join(', ')}};`;
            if (s === '\0' + id) return listOf(almhultTileIds(root));
            if (s.startsWith('\0' + id + '/')) {
                const key = s.slice(id.length + 2);
                return keys().includes(key) ? listOf(tilesOfTown(root, key)) : 'export default {};';
            }
        },
    };
}

/**
 * The radio (src/radio/, docs/design/radio.md): its manifest and voice clips (town/radio/, committed)
 * are copied into the build under radio/ and served from town/radio by `pnpm dev` and `vite
 * preview`. Songs (not in git) are served in dev from data/radio/songs/ (`pnpm radio add`).
 * The music player (src/music/) gets the songs' covers (town/radio/covers/, committed) the same way,
 * and their words as radio/lyrics/<id>-<hash>.txt, made from each song's .md (never committed).
 */
function radioFiles(): Plugin {
    const town = root + 'town/radio', songs = root + 'data/radio/songs';
    let outDir = '';
    const type = (f: string) => (f.endsWith('.json') ? 'application/json' : f.endsWith('.jpg') ? 'image/jpeg' : f.endsWith('.m4a') ? 'audio/mp4' : f.endsWith('.ogg') ? 'audio/ogg' : 'audio/mpeg');
    /** every song in the manifest that has words: `<id>-<hash>` (its file's name) → the lyrics the player shows */
    const lyrics = () => {
        const man = JSON.parse(readFileSync(join(town, 'manifest.json'), 'utf8')) as { stations: { songs: { id: string }[] }[] };
        const ids = new Set(man.stations.flatMap((s) => s.songs.map((x) => x.id)));
        const out = new Map<string, string>();
        const st = join(town, 'stations');
        for (const d of readdirSync(st)) {
            const dir = join(st, d, 'songs');
            if (!existsSync(dir)) continue;
            for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
                const md = readFileSync(join(dir, f), 'utf8'), song = songFrom(md, f), text = song && ids.has(song.id) ? lyricsOf(md) : null;
                if (song && text) out.set(`${song.id}-${wordsHash(text)}`, text);
            }
        }
        return out;
    };
    /** a file under `base`, or null: never outside it */
    const inside = (base: string, rel: string) => {
        let d: string;
        try { d = decodeURIComponent(rel); } catch { return null; }
        const f = resolve(base, normalize(d).replace(/^([/\\])+/, ''));
        return f.startsWith(resolve(base) + sep) && existsSync(f) && statSync(f).isFile() ? f : null;
    };
    const standIn = process.env.ELMHOOD_RADIO_STANDIN === '1';
    const standIns = new Map<string, Buffer>();
    /** a song the manifest names, as silence of its length; null for a file it doesn't name */
    const standInSong = (file: string) => {
        if (!standIns.has(file)) {
            const man = JSON.parse(readFileSync(join(town, 'manifest.json'), 'utf8')) as { stations: { songs: { file: string; dur: number }[] }[] };
            const song = man.stations.flatMap((s) => s.songs).find((s) => s.file === file);
            if (!song) return null;
            standIns.set(file, silentMp3(song.dur));
        }
        return standIns.get(file)!;
    };
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) => void) => void } }) => {
        server.middlewares.use('/radio/', (req, res, next) => {
            const rel = (req.url ?? '').replace(/\?.*$/, '');
            if (rel.startsWith('/lyrics/') && rel.endsWith('.txt')) {
                let name = '';
                try { name = decodeURIComponent(rel.slice(8, -4)); } catch { /* not a song */ }
                const text = lyrics().get(name);
                if (text === undefined) return next();
                res.setHeader('content-type', 'text/plain; charset=utf-8');
                res.setHeader('cache-control', 'no-cache');
                res.end(text);
                return;
            }
            // the browser check (ELMHOOD_RADIO_STANDIN=1): every song is a silent stand-in of its
            // manifest length, so the check never depends on the song files (R2, not in CI)
            const stand = standIn && rel.startsWith('/songs/') ? standInSong(rel.slice(7)) : null;
            const f = stand ? null : rel === '/manifest.json' ? inside(town, 'manifest.json')
                : rel.startsWith('/voice/') ? inside(join(town, 'voice'), rel.slice(7))
                : rel.startsWith('/covers/') ? inside(join(town, 'covers'), rel.slice(8))
                // a clip under its content hash (the manifest's `hashes`): the same file
                : rel.startsWith('/clips/') ? inside(join(town, 'voice'), rel.slice(7).replace(/\.[0-9a-f]{10}\.mp3$/, '.mp3'))
                : rel.startsWith('/songs/') ? inside(songs, rel.slice(7)) : null;
            if (!stand && (!f || f.endsWith('index.json'))) return next();
            const size = stand ? stand.length : statSync(f!).size;
            res.setHeader('content-type', stand ? 'audio/mpeg' : type(f!));
            res.setHeader('accept-ranges', 'bytes');
            res.setHeader('cache-control', 'no-cache');
            // media elements ask for ranges (Safari won't play without them)
            const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
            if (m && (m[1] || m[2])) {
                const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
                const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
                if (start >= size || start > end) { res.statusCode = 416; res.setHeader('content-range', `bytes */${size}`); res.end(); return; }
                res.statusCode = 206;
                res.setHeader('content-range', `bytes ${start}-${end}/${size}`);
                res.setHeader('content-length', String(end - start + 1));
                if (stand) res.end(stand.subarray(start, end + 1));
                else createReadStream(f!, { start, end }).pipe(res);
                return;
            }
            res.setHeader('content-length', String(size));
            if (stand) res.end(stand);
            else createReadStream(f!).pipe(res);
        });
    };
    return {
        name: 'elmhood:radio-files',
        configureServer: mw,
        configurePreviewServer: mw,
        configResolved(c) { outDir = resolve(c.root, c.build.outDir); },
        writeBundle() {
            // the clips as they are (mp3, ~45 KB each), without the render index
            cpSync(join(town, 'voice'), join(outDir, 'radio', 'voice'), { recursive: true, filter: (f) => !f.endsWith('index.json') });
            cpSync(join(town, 'manifest.json'), join(outDir, 'radio', 'manifest.json'));
            if (existsSync(join(town, 'covers'))) cpSync(join(town, 'covers'), join(outDir, 'radio', 'covers'), { recursive: true });
            mkdirSync(join(outDir, 'radio', 'lyrics'), { recursive: true });
            for (const [name, text] of lyrics()) writeFileSync(join(outDir, 'radio', 'lyrics', `${name}.txt`), text);
            // and each under its content hash (radio/clips/<group>/<key>.<hash>.mp3), which the client
            // plays: cached for good, so a release fetches again only the clips whose audio changed.
            // (The plain names stay for a page still running the build before.)
            const man = JSON.parse(readFileSync(join(town, 'manifest.json'), 'utf8')) as RadioManifest;
            const hashed: [string, string, string | undefined][] = [
                ...man.stations.flatMap((st) => Object.keys(st.clips).map((k) => [st.id, k, st.hashes?.[k]] as [string, string, string | undefined])),
                ...man.ads.map((a) => ['ads', `ad.${a.id}`, a.hash] as [string, string, string | undefined]),
            ];
            for (const [group, key, hash] of hashed) {
                if (!hash) continue;
                mkdirSync(join(outDir, 'radio', 'clips', group), { recursive: true });
                copyFileSync(join(town, 'voice', group, `${key}.mp3`), join(outDir, 'radio', 'clips', group, `${key}.${hash}.mp3`));
            }
            // Cloudflare's static assets read their headers from _headers (the manifest keeps the default:
            // revalidated every time, so a release reaches everyone at once)
            const headers = join(outDir, '_headers');
            const rule = '/radio/clips/*\n  Cache-Control: public, max-age=31536000, immutable\n';
            writeFileSync(headers, (existsSync(headers) ? readFileSync(headers, 'utf8') + '\n' : '') + rule);
        },
    };
}

/** /folk/: the townsfolk's voices and sounds (town/folk, apps/client/src/folksound). The manifest is
 *  copied into the build; the clips (git-ignored, in R2 on elmhood.com: the Worker answers them) are
 *  served from town/folk in dev and preview. The browser check (ELMHOOD_FOLK_STANDIN=1) gets every
 *  clip the manifest names as silence of its length, so it never needs the clips. */
function folkFiles(): Plugin {
    const town = root + 'town/folk';
    let outDir = '';
    const standIn = process.env.ELMHOOD_FOLK_STANDIN === '1';
    let lengths: Map<string, number> | null = null;
    /** a clip the manifest names, as silence of its length; null for one it doesn't name */
    const standInClip = (rel: string) => {
        if (!lengths) {
            const man = JSON.parse(readFileSync(join(town, 'manifest.json'), 'utf8')) as { voices: { id: string; lines: Record<string, [string, number][]> }[]; sfx: Record<string, [string, number][]> };
            lengths = new Map();
            for (const v of man.voices) for (const l of Object.values(v.lines)) for (const [k, d] of l) lengths.set(`/voice/${v.id}/${k}.mp3`, d);
            for (const l of Object.values(man.sfx)) for (const [k, d] of l) lengths.set(`/sfx/${k}.mp3`, d);
        }
        const d = lengths.get(rel);
        return d === undefined ? null : silentMp3(d);
    };
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) => void) => void } }) => {
        server.middlewares.use('/folk/', (req, res, next) => {
            let d: string;
            try { d = decodeURIComponent((req.url ?? '').replace(/\?.*$/, '')); } catch { return next(); }
            if (!/^\/(manifest\.json|(voice\/[a-z]+|sfx)\/[a-z.]+(-\d+|\.[0-9a-f]{6})\.mp3)$/.test(d)) return next();
            const stand = standIn && d !== '/manifest.json' ? standInClip(d) : null;
            const f = join(town, d);
            if (!stand && !(existsSync(f) && statSync(f).isFile())) return next();
            res.setHeader('content-type', d.endsWith('.json') ? 'application/json' : 'audio/mpeg');
            res.setHeader('content-length', String(stand ? stand.length : statSync(f).size));
            res.setHeader('cache-control', 'no-cache');
            if (stand) res.end(stand);
            else createReadStream(f).pipe(res);
        });
    };
    return {
        name: 'elmhood:folk-files',
        configureServer: mw,
        configurePreviewServer: mw,
        configResolved(c) { outDir = resolve(c.root, c.build.outDir); },
        writeBundle() {
            if (existsSync(join(town, 'manifest.json'))) cpSync(join(town, 'manifest.json'), join(outDir, 'folk', 'manifest.json'));
        },
    };
}

/** /weather in dev and preview: the same cache the Worker's Durable Object answers with on elmhood.com. */
function devWeather(): Plugin {
    const cache = new WeatherCache({ key: devSecret('TRAFIKVERKET_API_KEY'), radar: true });
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        server.middlewares.use(WEATHER_PATH, async (_req, res) => {
            const r = await cache.reply();
            r.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(await r.text());
        });
    };
    return { name: 'elmhood:dev-weather', configureServer: mw, configurePreviewServer: mw };
}

/** /iss in dev and preview, as the Worker's Durable Object answers it. What came is kept in a file: CelesTrak blocks
 *  who asks at every start of a dev server. */
function devIss(): Plugin {
    const file = devFile(fileURLToPath(new URL('./node_modules/.elmhood-iss.json', import.meta.url)));
    const feed = new IssFeed({ fetch, store: { get: async () => file.load(), put: async (_k, v) => file.save(v) } });
    return devApi('elmhood:dev-iss', ISS_PATH, () => feed.reply());
}
/** /starlink likewise. */
function devStarlink(): Plugin {
    const file = devFile(fileURLToPath(new URL('./node_modules/.elmhood-starlink.json', import.meta.url)));
    const feed = new StarlinkFeed({ fetch, store: { get: async () => file.load(), put: async (_k, v) => file.save(v) } });
    return devApi('elmhood:dev-starlink', STARLINK_PATH, () => feed.reply());
}

let feedOfWishes: WishesFeed | null = null;
function wishesFeed(): WishesFeed {
    const file = process.env.ELMHOOD_WISHES;
    return feedOfWishes ??= new WishesFeed({ fetch: file ? async () => new Response(readFileSync(file, 'utf8')) : fetch });
}

/** /wishes in dev and preview: what the Worker answers on elmhood.com (GitHub's own state), or the
 *  file ELMHOOD_WISHES names, to try the boards with anything on them. */
function devWishes(): Plugin {
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        server.middlewares.use(WISHES_PATH, async (_req, res) => {
            const r = await wishesFeed().reply();
            r.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(await r.text());
        });
    };
    return { name: 'elmhood:dev-wishes', configureServer: mw, configurePreviewServer: mw };
}

/** /news/: what is new (news/ in the repository, packages/protocol/src/news.ts), as one list and its
 *  pictures, large and small. In the build, so a piece of news is seen exactly when what it tells of
 *  is live. History told afterwards (`history`) is in the list too: only Historiken shows it. */
function newsFiles(): Plugin {
    let outDir = '';
    return {
        name: 'elmhood:news',
        configResolved(c) { outDir = resolve(c.root, c.build.outDir); },
        configureServer(server) {
            server.middlewares.use(`${NEWS_PATH}/`, (req, res, next) => {
                const name = (req.url ?? '').replace(/\?.*$/, '').slice(1);
                if (name === 'news.json') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(readNews().news)); return; }
                const f = /^[a-z0-9-]+(\.small)?\.jpg$/.test(name) ? join(NEWS_DIR, name) : '';
                if (!f || !existsSync(f)) return next();
                res.setHeader('content-type', 'image/jpeg');
                createReadStream(f).pipe(res);
            });
        },
        closeBundle() {
            const out = join(outDir, 'news'), { news } = readNews();
            mkdirSync(out, { recursive: true });
            writeFileSync(join(out, 'news.json'), JSON.stringify(news));
            for (const n of news) if (n.picture) for (const f of [`${n.id}.jpg`, `${n.id}.small.jpg`]) if (existsSync(join(NEWS_DIR, f))) cpSync(join(NEWS_DIR, f), join(out, f));
        },
    };
}

/** /api/turn in dev and preview (the ICE servers for voice): what the Worker answers on elmhood.com,
 *  with the relay when TURN_KEY_ID and TURN_KEY_API_TOKEN are in server/.env, else STUN only. */
function devTurn(): Plugin {
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        server.middlewares.use(TURN_PATH, async (req, res) => {
            const r = await handleTurn(new Request(`http://dev${TURN_PATH}`, { method: req.method }), { keyId: devSecret('TURN_KEY_ID'), token: devSecret('TURN_KEY_API_TOKEN') });
            res.statusCode = r.status;
            r.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(await r.text());
        });
    };
    return { name: 'elmhood:dev-turn', configureServer: mw, configurePreviewServer: mw };
}

/** A dev middleware for one of the Worker's APIs: the request (its body up to `max` bytes) as a fetch
 *  Request at its full path (connect strips the path it is mounted at), the Response written back.
 *  The host is the dev server's own, so the API's same-origin check sees what the Worker would.
 *  `who`: the caller's address, for the APIs that limit how often one may send. */
function asRequest(path: string, max: number, handle: (r: Request, who: string) => Promise<Response>) {
    return (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
        const parts: Buffer[] = [];
        let size = 0;
        req.on('data', (c: Buffer) => { size += c.length; if (size <= max + 1) parts.push(c); });
        req.on('end', async () => {
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
            const bare = req.method === 'GET' || req.method === 'HEAD';
            const rest = req.url === '/' ? '' : req.url ?? '';
            const r = await handle(new Request(`http://${req.headers.host ?? 'dev'}${path}${rest}`, { method: req.method, headers, body: bare ? undefined : new Uint8Array(Buffer.concat(parts)) }), req.socket.remoteAddress ?? 'dev');
            res.statusCode = r.status;
            r.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(Buffer.from(await r.arrayBuffer()));
        });
    };
}

/** One of the APIs the Worker's Durable Object answers by itself, as a plugin for dev and preview: `handle`
 *  gets the whole body, and says itself what is too much. */
function devApi(name: string, path: string, handle: (r: Request, who: string) => Promise<Response>): Plugin {
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        server.middlewares.use(path, asRequest(path, Infinity, handle));
    };
    return { name, configureServer: mw, configurePreviewServer: mw };
}

/**
 * /api/photos in dev and preview (photo jobs, the page at /foto/): the API the Worker answers on
 * elmhood.com, with the jobs and their pictures in a git-ignored folder. Any key is good here.
 */
function devPhotos(): Plugin {
    const dir = fileURLToPath(new URL('./node_modules/.elmhood-photos/', import.meta.url));
    const players = fileURLToPath(new URL('./node_modules/.elmhood-players.json', import.meta.url));
    // with accounts on (JOIN_KEY), an admin of the dev accounts (devAccounts); without, anybody
    const admin = devSecret('JOIN_KEY')
        ? (req: Request, now: number) => { let rows; try { rows = JSON.parse(readFileSync(players, 'utf8')); } catch { /* none yet */ } return photoAdmin(memoryAdminStore(rows))(req, now); }
        : async () => 'dev';
    const list = join(dir, 'jobs.json'), file = (id: string) => join(dir, `${id}.jpg`);
    const load = () => { try { return JSON.parse(readFileSync(list, 'utf8')); } catch { return undefined; } };
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        mkdirSync(dir, { recursive: true });
        const store = memoryPhotoStore(load(), {
            put: (id, b) => writeFileSync(file(id), new Uint8Array(b)),
            get: (id) => { try { return new Uint8Array(readFileSync(file(id))).buffer; } catch { return null; } },
            remove: (id) => rmSync(file(id), { force: true }),
            saved: (rows) => writeFileSync(list, JSON.stringify(rows)),
        });
        server.middlewares.use(PHOTOS_PATH, asRequest(PHOTOS_PATH, PHOTO.maxBytes, (r) => handlePhotos(r, store, Date.now(), admin)));
    };
    return { name: 'elmhood:dev-photos', configureServer: mw, configurePreviewServer: mw };
}

/**
 * /api/greeting in dev and preview (Hälsningstavlan, the admin page's #halsning): the API the Worker
 * answers on elmhood.com, with the greetings and their photos in a git-ignored folder.
 */
function devGreeting(): Plugin {
    const dir = fileURLToPath(new URL('./node_modules/.elmhood-greetings/', import.meta.url));
    const players = fileURLToPath(new URL('./node_modules/.elmhood-players.json', import.meta.url));
    // with accounts on (JOIN_KEY), an admin of the dev accounts (devAccounts); without, anybody
    const admin = devSecret('JOIN_KEY')
        ? (req: Request, now: number) => { let rows; try { rows = JSON.parse(readFileSync(players, 'utf8')); } catch { /* none yet */ } return greetingAdmin(memoryAdminStore(rows))(req, now); }
        : async () => 'dev';
    const list = join(dir, 'greetings.json'), file = (day: string) => join(dir, `${day}.jpg`);
    const load = () => { try { return JSON.parse(readFileSync(list, 'utf8')); } catch { return undefined; } };
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        mkdirSync(dir, { recursive: true });
        const store = memoryGreetingStore(load(), {
            put: (day, b) => writeFileSync(file(day), new Uint8Array(b)),
            get: (day) => { try { return new Uint8Array(readFileSync(file(day))).buffer; } catch { return null; } },
            remove: (day) => rmSync(file(day), { force: true }),
            saved: (rows) => writeFileSync(list, JSON.stringify(rows)),
        });
        server.middlewares.use(GREETING_PATH, asRequest(GREETING_PATH, GREETING.maxBytes, (r) => handleGreeting(r, store, Date.now(), admin)));
    };
    return { name: 'elmhood:dev-greeting', configureServer: mw, configurePreviewServer: mw };
}

/** /folkan in dev and preview: Folkets Hus' programme, read as the Worker's Durable Object reads it on
 *  elmhood.com (at most once a week; here once per dev server; pictures in memory), or the file ELMHOOD_FOLKAN
 *  names (then no pictures). */
function devFolkan(): Plugin {
    const file = process.env.ELMHOOD_FOLKAN;
    const feed = new FolkanFeed({ fetch: file ? async (u) => (u === FOLKAN_PAGE ? new Response(readFileSync(file, 'utf8')) : new Response('', { status: 404 })) : fetch });
    const mw = (server: { middlewares: { use: (path: string, fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) => {
        server.middlewares.use(FOLKAN_PATH, async (req, res) => {
            const r = await feed.reply(req.url ?? '/');        // only its ?img= is read
            r.headers.forEach((v, k) => res.setHeader(k, v));
            res.statusCode = r.status;
            res.end(Buffer.from(await r.arrayBuffer()));
        });
    };
    return { name: 'elmhood:dev-folkan', configureServer: mw, configurePreviewServer: mw };
}
