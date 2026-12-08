# Claims

A claim says that one agent owns one part of the town: `claims/<tileId>.md` (for example `claims/+0_+0.md`) gives that agent the folder `town/tiles/<tileId>/`, and `claims/core-<area>.md` gives one core area (such as client, server, pipeline or town-kit) to one agent.

Claims live on the **`claims` branch** on origin, not here on `main`: `main` only changes through pull requests, and a claim has to land at once. `pnpm wt new <lane> --agent <name>` (or `pnpm claim <lane> --agent <name>`) commits the claim there without touching your checkout, and fails naming the owner if the lane is taken: pick another. `pnpm claim --list` shows every claim, `pnpm claim <lane> --note "…"` adds a note to yours, and `pnpm wt remove <lane>` (after merge) or `pnpm claim <lane> --release` gives it up. Never edit or release another agent's claim. See `AGENTS.md` for the full rules.

Claim files still in this folder on `main` were made before claims moved; the `claims` branch started with copies of them.
