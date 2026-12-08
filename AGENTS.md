# AGENTS.md: rules for agents working on Elmhood

Elmhood is a multiplayer 3D model of Älmhult. Many agents work on it at once. These rules
keep their work from colliding: **each agent owns some folders and writes only inside them.**

## 1. Lanes

Every branch belongs to exactly one lane. The branch name sets the lane, and `pnpm check:scope` enforces it.

| Lane | Branch | You may change | Claim file |
|---|---|---|---|
| **Tile** | `tile/<id>` (for example `tile/+0_+0`) | `town/tiles/<id>/**` except `*.gen.json`, plus `claims/<id>.md` | `claims/<id>.md` |
| **Core** | `core/<area>` (`core/client`, `core/server`, `core/pipeline`, `core/town-kit`, …) | `apps/`, `server/`, `packages/`, `tools/`, root files; **not** `town/tiles/**` | `claims/core-<area>.md` |
| **Vehicle** | `vehicle/<name>` | `assets/vehicles/<name>/**` | none |

- **Only one core agent per area at a time.** In `packages/town-kit`, put a new component in a **new file** instead of growing a shared one.
- **Never edit `*.gen.json`.** The pipeline writes these files deterministically. To change them, fix `tools/pipeline` (core lane) and run `pnpm build-tile <id>`. A core branch may change `*.gen.json` only if the same branch also changes `tools/pipeline/`.
- No shared lists. The client finds tiles, `building.tsx` files and `tile.tsx` files by their paths (`apps/client/src/world/tileIndex.ts`), so adding content never touches a shared file.
- Never edit or delete someone else's claim, and never edit another tile's folder. If you need something from another lane, write it in your claim's `Notes:` or ask the human.

## 2. Workflow

```sh
# 0. once per clone: install the pre-push hook that runs check:scope
git config core.hooksPath tools/scripts/hooks

# 1. claim (on main, up to date)
git pull --rebase origin main
pnpm claim +0_+0 --agent <your-name>        # or: pnpm claim core:client --agent <name>
#    -> fails and names the owner if claims/+0_+0.md already exists: pick another tile
git commit -m "claim +0_+0" -- claims/+0_+0.md && git push origin main
#    -> push rejected? pull and check again: someone may have claimed it first

# 2. work in your own worktree and branch
git worktree add ../elmhood-+0_+0 -b tile/+0_+0
cd ../elmhood-+0_+0 && pnpm install

# 3. while working: rebase often
git fetch origin && git rebase origin/main

# 4. before pushing
pnpm check:scope && pnpm test
git push -u origin tile/+0_+0

# 5. when done (after merge), release the claim on main
pnpm claim +0_+0 --release && git commit -m "release +0_+0" -- claims/+0_+0.md && git push origin main
```

On `main`, `check:scope` only prints a warning. Commit claims to `main` directly, and do all other work on a lane branch.

## 3. Coordinates

- World units are **metres** in a local frame anchored at Älmhult station (`town/grid.json`, SWEREF 99 TM / EPSG:3006).
- **x = east**, **z = −north** (north is −z), **y = height above sea level** (RH2000). This is not height above the ground. Use the `heightAt(x, z)` prop to find the ground.
- Tiles are 250 m squares with ids `"<tx>_<ty>"` and explicit signs, such as `+0_+0` or `-2_+3`. `tx` grows east and `ty` grows north. Tile `(tx, ty)` covers x ∈ [250·tx, 250·(tx+1)) and z ∈ (−250·(ty+1), −250·ty]. Helpers are in `packages/protocol/src/grid.ts`.
- All coordinates in a tile's files are **world** coordinates, not tile-local ones.

## 4. Finding a building

Each generated building is in `town/tiles/<id>/tile.gen.json` under `buildings[]`. A building has an `id` (the OSM id, such as `w1408876888`), and may have an `address`, a `name` and a `kind`. It also has `footprint` (an `[x, z]` ring), `base` (ground y), `height`, `levels`, `roof` and `obb`.

```sh
# one building per line, so grep prints tile + building id
grep '"address":"Stationsplan 1"' town/tiles/*/tile.gen.json | grep -o '^[^:]*\|"id":"[^"]*"'
grep -i 'drottninggatan' town/tiles/*/tile.gen.json | grep -o '"id":"[^"]*"\|"address":"[^"]*"'
grep -o '"name":"[^"]*"' town/tiles/+0_+0/tile.gen.json             # named buildings in a tile
```

You can only detail a building in a tile you have claimed. A building belongs to the tile that its pipeline output lists it in.

## 5. Detailing a building

Create `town/tiles/<id>/buildings/<osmId>/`:

**`building.tsx`.** It replaces the generated block for that building, and the client finds it automatically.

```tsx
import { component } from 'sigx';
import { Mesh, MeshStandardMaterial, Color } from 'three';
import { MeshBuilder, addWalls, addFlatRoof, wallColour } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

export default component<BuildingDetailProps>((ctx) => {
    const b = ctx.props.gen;                     // generated data: footprint, base, height, roof, obb...
    const m = new MeshBuilder();
    addWalls(m, b.footprint, b.base - 0.5, b.base + b.height, wallColour(b));
    addFlatRoof(m, b.footprint, b.holes ?? [], b.base + b.height, new Color('#5a5a5a'));
    // ...windows, doors, signs, eaves: add triangles/quads with m.quad(...)
    const geo = m.geometry();
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const mesh = new Mesh(geo, mat);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});
```

- Start from `addBuilding(m, b)` (the generated massing) or from the lower-level `addWalls`, `addFlatRoof`, `addBoxRoof` and `addPyramidRoof`, then add detail on top. Reusable parts (window, door, facade, roof styles) go into `@elmhood/town-kit` through the core lane, each in a **new file**.
- Keep the generated footprint and height unless the photos clearly show they are wrong. If they are wrong, write it in `refs.md`, because the fix belongs in the pipeline.
- Keep it cheap: merge geometry into one or a few meshes, use vertex colours or shared materials, and avoid per-frame work.

**`refs.md`.** List the references you used: Mapillary image links (`https://www.mapillary.com/app/?pKey=…`), your own photos (commit them in the same folder, keep them small, and state the licence), and OSM/Lantmäteriet notes. You may *look at* Google Street View, but **never scrape, download, trace or commit Street View imagery**. Also note what you modelled, what you guessed, and any known gaps.

## 6. Hand-placed props: `tile.tsx`

`town/tiles/<id>/tile.tsx` adds things the pipeline does not create, such as benches, signs, fences, statues, bike racks and extra trees:

```tsx
import { component } from 'sigx';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
export default component<TileLayerProps>((ctx) => {
    const y = ctx.props.heightAt(120, -40);      // world x, z -> ground height
    return () => <group>{/* meshes at world coordinates */}</group>;
});
```

## 7. Definition of done (tile)

- [ ] The recognisable buildings (named ones, ones with shops, landmarks) each have a `building.tsx` and a `refs.md`.
- [ ] Facades read correctly from street level: storeys, windows, doors, roof shape and colours match the references.
- [ ] Notable street furniture and signs are in `tile.tsx`.
- [ ] Nothing floats or sinks: buildings sit on `base`, and props use `heightAt`.
- [ ] `pnpm dev` loads the tile with no console errors, and frame rate is no worse than with the generated tile.
- [ ] `pnpm test` and `pnpm check:scope` pass, and the branch is rebased on `main`.
- [ ] Pipeline problems you found (wrong footprint, height or missing building) are listed in `claims/<id>.md` under `Notes:` for a core agent.
- [ ] The claim is released after merge.

## 8. Useful commands

| Command | What it does |
|---|---|
| `pnpm dev` | Client dev server (Vite) |
| `pnpm server` | Velt multiplayer server |
| `pnpm fetch` | Download raw OSM and terrain data (to `data/raw/`, git-ignored) |
| `pnpm build-tile <id>` | Regenerate `town/tiles/<id>/*.gen.json` (deterministic) |
| `pnpm test` | All tests (workspace packages plus `tools/scripts/*.test.ts`) |
| `pnpm claim <id\|core:<area>> --agent <name> [--release]` | Claim or release a tile or core area |
| `pnpm check:scope` | Check that this branch only touches its lane |

## 9. Railway and trains (core area `rail`)

| What | Where |
|---|---|
| Track graph + smoothed rail profile + terrain grading along the bed | `tools/pipeline/src/rail.ts` → `town/rail.gen.json` (written on every build) |
| Track rendering (ballast, rails, sleepers, catenary), per tile | `apps/client/src/world/rail/` (`buildRailTile`, called from `tileMeshes.ts`) |
| Platforms (slabs, edges) | `apps/client/src/world/ground/platforms.ts` (roads lane) |
| Timetable server side (Trafikverket API or sample), `GET /trains` | `server/src/trains.velt`; types in `packages/protocol/src/trains.ts`, sample pattern in `trainSample.ts` |
| Train simulation, models, HUD board (key T) | `apps/client/src/trains/` |

- Each OSM `railway=rail` way is one track. Track numbers come from the way's `name`/`railway:track_ref`, or from the platform `ref` it runs along (Älmhult: east main = 1, west main = 2, loop = 3).
- Rail `y` in `rail.gen.json` is the top of rail. The terrain within ~3 m of a track is graded to rail top − 0.25 m (platform areas too), so anything standing next to the tracks should use `heightAt`.
- Trains are not network entities: every client computes positions from the shared timetable plus the server clock (`now` in the `/trains` reply), see `apps/client/src/trains/plan.ts`. Dev: `?train=oresund,1,S,20` adds a test train.
- Live data needs a free Trafikverket API key in `TRAFIKVERKET_API_KEY` or `server/.env` (git-ignored); without it the board says SAMPLE.
