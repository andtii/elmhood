# server

Elmhood's multiplayer server, in Velt. How to run it and what each feature does: `AGENTS.md` in the
repository root.

```sh
pnpm run server  # from the repository root: on this checkout's port
velt test        # here: the tests, some with clients against a server on port 0
```

| File | What |
|---|---|
| `src/main.velt` | command line options |
| `src/server.velt` | HTTP paths, WebSocket sessions, the tick loop |
| `src/protocol.velt` | decodes the messages |
| `src/world.velt` | who is in the town and where, what each client hears (behind a `Mutex`) |
| `src/bodies.velt`, `chat.velt`, `hideseek.velt`, `bikes.velt` | one feature each, kept inside `World` |
| `src/traffic.velt` | finds the road graph and starts the car traffic |
| `src/trains.velt`, `buses.velt`, `planes.velt`, `events.velt` | the outside world: fetched (always with `askFeed` in `feeds.velt`, which has a time limit), kept, served over HTTP |
| `src/token.velt` | join tokens and keys |

## Shared with the client

The messages, their limits, the grid and the traffic simulation are TypeScript in `packages/`,
which Velt compiles: import them (`from "../../packages/protocol/src/messages"`), never write them
again here. Such a file must be TypeScript that Velt understands: no browser or Node API, no
`unknown`, no regular expressions. No generic bound by a structure
(`T extends { x: number }`) either: Velt 0.6 may compile it wrong (`tools/scripts/veltbounds.test.ts`).

A TypeScript `number` is an f64. Ids are `i64` inside the server: convert where a message comes in
(`as i64`) or goes out (`as number`). `decodeClient` lets only whole numbers through as ids.
