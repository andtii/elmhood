# client

A client-rendered SignalX app on Vite. Scaffolded by `npm create @sigx` (spa + testing).

## Getting started

```sh
pnpm install
pnpm dev
```

## Scripts

- `pnpm build` — production build
- `pnpm preview` — preview the production build
- `pnpm test` — run tests
- `pnpm lint` — lint

## Project layout

- `src/main.tsx` — mounts the app (`defineApp(<App />).mount('#app')`)
- `src/App.tsx` — the root component; edit it and watch HMR update the page
- `src/styles.css` — global styles

## Testing & linting

`pnpm test` runs Vitest in a happy-dom environment (`vitest.config.ts`); components mount into a real DOM and you assert on it — see the sample test under `src/`. `pnpm lint` runs oxlint (`.oxlintrc.json`).

## Learn more

- [SignalX docs](https://sigx.dev)
- [GitHub](https://github.com/signalxjs)
