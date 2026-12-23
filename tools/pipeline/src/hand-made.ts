// Builds the hand-made content (a building.tsx, a tile.tsx) without a browser, for the tools that ask where its doors are
// (hand-doors.ts) or how it stands (tools/scripts/town-audit.ts): a component is called as the client mounts it, its parts
// all run at once (world/steps.ts), and what it drew comes back as triangles in the world. Nothing is painted: a canvas
// takes everything and gives nothing.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './paths.ts';
import type { HandDoor } from '../../../packages/town-kit/src/doors.ts';

/** What one mesh of it drew, in world coordinates. */
export type Drawn = { name: string; position: Float32Array; index: ArrayLike<number> };
export type HandMade = { meshes: Drawn[]; doors: HandDoor[] };

/** Anything asked of it is itself: the canvas a building paints its signs on. */
function nothing(): unknown {
  const p: unknown = new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : p),
    set: () => true, apply: () => p, construct: () => p as object,
  });
  return p;
}

const STUBS: Record<string, string> = {
  '\0sigx': 'export const component = (f) => f; export const effect = () => {}; export const signal = (v) => v;',
  '\0jsx': 'export const jsx = (type, props) => ({ type, props }), jsxs = jsx, jsxDEV = jsx, Fragment = null;',
  '\0none': 'export default null; export const Collider = null, RigidBody = null, TrimeshCollider = null, CuboidCollider = null, useFrame = () => {}, useThree = () => ({});',
};

type Component = (ctx: object) => (() => unknown) | void;
/** What of three.js is asked of what is drawn. */
type Matrix = { elements: number[]; premultiply(m: Matrix): Matrix };
type Node3 = {
  name: string; isMesh?: boolean; isInstancedMesh?: boolean; count: number; matrixWorld: Matrix; getMatrixAt(i: number, m: Matrix): void;
  material?: { isMeshBasicMaterial?: boolean; isShaderMaterial?: boolean };
  geometry?: { attributes: { position?: { array: ArrayLike<number>; count: number } }; index: { array: ArrayLike<number> } | null };
  updateMatrixWorld(force: boolean): void; traverse(f: (o: Node3) => void): void;
};

/** The objects a component's JSX hands to three.js. */
function objectsOf(n: unknown): Node3[] {
  if (Array.isArray(n)) return n.flatMap(objectsOf);
  const v = n as { type?: unknown; props?: { object?: Node3; children?: unknown } } | null;
  if (!v || typeof v !== 'object') return [];
  return v.type === 'primitive' && v.props?.object ? [v.props.object] : objectsOf(v.props?.children);
}

/** Its triangles, but for what only shines (halos, lit signs, neon). */
function drawn(root: Node3, matrix: () => Matrix): Drawn[] {
  const out: Drawn[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const p = o.geometry?.attributes.position;
    if (!o.isMesh || !p || o.material?.isMeshBasicMaterial || o.material?.isShaderMaterial) return;
    const index = o.geometry!.index?.array ?? Uint32Array.from({ length: p.count }, (_, i) => i);
    const at = ({ elements: e }: Matrix) => {
      const position = new Float32Array(p.count * 3), a = p.array;
      for (let i = 0; i < position.length; i += 3) for (let k = 0; k < 3; k++) position[i + k] = e[k]! * a[i]! + e[4 + k]! * a[i + 1]! + e[8 + k]! * a[i + 2]! + e[12 + k]!;
      out.push({ name: o.name, position, index });
    };
    if (!o.isInstancedMesh) return at(o.matrixWorld);
    for (let i = 0; i < o.count; i++) { const m = matrix(); o.getMatrixAt(i, m); at(m.premultiply(o.matrixWorld)); }
  });
  return out;
}

export type Workshop = {
  /** Any file of the client's or a tile's, as a module. */
  load<T>(file: string): Promise<T>;
  /** Builds the component a file has as its default export. */
  build(file: string, props: object): Promise<HandMade>;
  close(): Promise<void>;
};

/** Opens the client's files for building (a second or two). Close it when done. */
export async function openWorkshop(): Promise<Workshop> {
  const client = join(ROOT, 'apps/client'), vite = createRequire(join(client, 'package.json')).resolve('vite/package.json');
  const { createServer } = await import(pathToFileURL(join(vite, '../dist/node/index.js')).href);
  const server = await createServer({
    root: client, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
    oxc: { jsx: { runtime: 'automatic', importSource: 'sigx' } },
    ssr: { noExternal: true },
    // the tiles' files have no node_modules above them
    resolve: { alias: { three: join(client, 'node_modules/three'), '@elmhood/town-kit': join(ROOT, 'packages/town-kit/src/index.ts'), '@elmhood/protocol': join(ROOT, 'packages/protocol/src/index.ts') } },
    plugins: [{
      name: 'workshop', enforce: 'pre',
      resolveId: (id: string) => id === 'sigx' ? '\0sigx' : id.startsWith('sigx/jsx') ? '\0jsx' : id.startsWith('@sigx/') ? '\0none' : undefined,
      load: (id: string) => STUBS[id],
    }],
  });
  // what the client's own files ask a browser for as they load, and a tile that draws itself anew every so often
  const page = globalThis as { document?: unknown; location?: unknown; window?: unknown; addEventListener?: unknown };
  page.document ??= nothing();
  page.addEventListener ??= () => {};
  page.location ??= new URL('http://localhost/');
  // one that asks our server every so often (a poster wall) doesn't keep the tool from ending
  const every = globalThis.setInterval;
  globalThis.setInterval = ((...a: Parameters<typeof every>) => every(...a).unref()) as typeof every;
  const load = <T>(file: string) => server.ssrLoadModule(file) as Promise<T>;
  const { Matrix4 } = await load<{ Matrix4: new () => Matrix }>('three');
  page.window ??= { setInterval: () => 0, setTimeout: () => 0, clearInterval() {}, clearTimeout() {}, addEventListener() {}, removeEventListener() {} };
  const kit = await load<{ handDoors: Map<string, HandDoor> }>(join(ROOT, 'packages/town-kit/src/doors.ts'));
  const slots = await load<{ runSlots(ms: number): void }>(join(client, 'src/world/slots.ts')), steps = await load<{ handBuilt: { pending: number } }>(join(client, 'src/world/steps.ts'));
  return {
    load,
    async build(file, props) {
      const { default: make } = await load<{ default: Component }>(file), gone: (() => void)[] = [];
      kit.handDoors.clear();
      const render = make({ props, signal: <T>(v: T) => v, onMounted() {}, onUnmounted: (f: () => void) => { gone.push(f); } });
      // the parts it is built in, one a frame in the game
      do { slots.runSlots(Infinity); await Promise.resolve(); await Promise.resolve(); } while (steps.handBuilt.pending > 0);
      const made = { meshes: objectsOf(render?.()).flatMap((o) => drawn(o, () => new Matrix4())), doors: [...kit.handDoors.values()] };
      for (const f of gone) f();
      return made;
    },
    close() { globalThis.setInterval = every; return server.close(); },
  };
}
