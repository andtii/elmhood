# Claim: core region-ids

- owner: c618
- branch: core/region-ids
- claimed: 2026-12-13T19:00:17.584Z
- scope: apps/, server/, packages/, tools/ (this area only)

Notes:
- Widens tile ids to 8 bits a coordinate (-128..127) in physics/props (spawn.ts, server bodies.velt), bikes (protocol bikes.ts) and traffic (traffic graph.ts tileKey), for Osby and Lönsboda (tiles beyond ±64). Touches the physics, bikes and traffic areas; nobody holds them now (coordinator, 2026-12-13).
