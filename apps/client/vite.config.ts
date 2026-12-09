import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import sigx from '@sigx/vite';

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
    '/health': { target: `http://127.0.0.1:${ports.server}` },
};

export default defineConfig({
    plugins: [sigx(), watchTown()],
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
