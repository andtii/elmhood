import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import sigx from '@sigx/vite';

const root = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig({
    plugins: [sigx(), watchTown()],
    oxc: { jsx: { runtime: 'automatic', importSource: 'sigx' } },
    // town/ and packages/ import these too: always resolve them from this app (one copy of each)
    resolve: { alias: { '@town': root + 'town', '@elmhood/town-kit': root + 'packages/town-kit/src/index.ts', '@elmhood/protocol': root + 'packages/protocol/src/index.ts' }, dedupe: ['three', 'sigx', '@sigx/three', '@sigx/three-rapier', '@dimforge/rapier3d-compat'] },
    server: { port: 5180, fs: { allow: [root] } },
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
