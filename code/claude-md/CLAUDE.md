# Lumen web

## Commands
- Install: `pnpm install`
- Tests: `pnpm test -- --run` (Vitest; without --run it watches for changes and never ends)
- One file: `pnpm test -- --run src/cart/cart.test.ts`
- Types: `pnpm typecheck`

## Rules
- Run the tests of the files you changed before you say a task is done.
- Money is in cents, as integers. Never floats.

How the parts fit: @docs/architecture.md
