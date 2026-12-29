# AGENTS.md
- Do not preserve backward compatibility. Remove obsolete paths instead of adding compatibility layers, fallbacks, or migrations.
- Choose the simplest implementation that fully meets the current requirements. Avoid speculative abstractions, configuration, and indirection.
- Grow the system in layers. Start from the smallest version that works end to end, and add each new capability on top of a product that already works. Never trade a working product for unfinished complexity.
- Keep components modular and concerns clearly separated.
- Prefer established, well-maintained libraries when they reduce overall complexity or improve reliability. Do not reimplement common functionality without a clear reason.
- Lean on the dependencies already in the project before writing your own implementation or adding packages. Do not assume a library lacks a capability without checking its documentation and types.
- Make architectural decisions for the long term. Do not accept a stopgap that only works for now and is meant to be replaced later.
- Prefer E2E tests with repeatable evidence; keep isolated tests only for concrete bugs E2E misses.
- Never write unit tests after implementation; list failure modes and write any required isolated tests first.

## Commands

- **Develop:** `pnpm dev`
- **Check (format, lint, types, E2E):** `pnpm check`
- **Fix format and lint:** `pnpm fix`
- **Types:** `pnpm typecheck`
- **E2E, web only:** `pnpm test --web-only`
- **E2E, iOS only:** `pnpm test --native-only`
- **Web unit tests:** `moon run web:testIsolated`
