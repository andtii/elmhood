# Spike: join tokens checked by the Velt server (not built, not run by CI)

Throwaway code behind section 5.4 of `../accounts-and-profiles.md`. It answers one question:
can the Velt 0.6 game server check a token that a Cloudflare Worker signed with Web Crypto,
using std alone? (Yes.)

```sh
node sign.mjs > tokens.txt              # Node 22: HS256 good / expired / forged, ES256 token, ES256 public key
velt run verify.velt tokens.txt         # Velt 0.6.0
```

Not production code: the real check goes into `server/src/` with tests in stage 1.
