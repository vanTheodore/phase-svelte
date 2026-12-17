# Engine layer — Svelte port

## What lives here

- `types.ts` — the ported subset of the React client's
  `client/src/adapter/types.ts` (7,469 lines). Same wire contract: `GameState`,
  `GameObject`, `Player`, `WaitingFor`, `GameAction`, `LegalActionsResult`,
  `EngineSnapshot`, `EngineAdapter`. When wiring the real engine, widen this
  file from the original rather than inventing fields — the Rust engine is the
  single authority on state shape (CLAUDE.md).
- `demo-engine.ts` — `DemoEngine implements EngineAdapter`. A self-contained
  playable engine so the Svelte app runs end-to-end without WASM.

## Why a demo engine

This sandbox has no Rust toolchain (`cargo`/`wasm-bindgen` absent), so
`scripts/build-wasm.sh` cannot run here and `client/src/wasm/*.wasm` (gitignored,
built by CI/local) cannot be regenerated. The demo engine keeps the port honest:
the store, viewmodel and components all talk to the **`EngineAdapter`
interface** — the same seam the React client uses for WASM / worker / ws / P2P
transports.

## Demo scope (simplifications, on purpose)

- 2 players (0 = human, 1 = AI), 40-card vanilla creature decks (see
  `lib/cards/demoDeck.ts`).
- Mana: auto-tap lands for generic cost; no instants/sorceries/targeting/X.
- Combat: attacks players only; attacker's full power hits its first blocker,
  every blocker deals power back; no banding/trample/first strike.
- Priority: active player only (no opponent responses outside blockers).
- London mulligan without bottoming.
- Draw from an empty library loses (CR 704.5b).

## Wiring the real WASM engine

1. Build: `scripts/build-wasm.sh release` (needs cargo, wasm32 target,
   wasm-bindgen) → `client/src/wasm/engine_wasm.{js,wasm}` + card DB.
2. Port the React transport seam from `client/src/adapter/`:
   `wasm-adapter.ts` (worker + main-thread fallback), `engine-worker-client.ts`,
   `main-thread-engine.ts`. They depend only on `@wasm/engine` (the JS glue),
   `adapter/types`, and tiny helpers — no React imports — so they port by
   moving files and adjusting paths.
3. Implement `EngineAdapter` against that transport (the React
   `WasmAdapter` already satisfies this exact interface) and swap it in
   `lib/store/game.svelte.ts`:

   ```ts
   // instead of `new DemoEngine()`
   const engine = new WasmAdapter();
   await engine.initialize();
   await engine.initializeGame(deck, formatConfig, 2, matchConfig, 0);
   ```

4. Delete `demo-engine.ts` + `demoDeck.ts`, or keep them behind a dev flag.

The store (`game.svelte.ts`), viewmodel (`lib/viewmodel/board.ts`) and all
components require no changes for the swap — they only see `EngineSnapshot`s.
