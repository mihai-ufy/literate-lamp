# literate-lamp

literate-lamp is a small TypeScript greeting utility. Its entry point,
`src/index.ts`, exports a `greet(name)` function that returns
`` `Hello, <name>!` ``. When run directly, the entry point prints
`greet("world")`.

## Layout

| Path | Purpose |
|---|---|
| `src/` | Source code — `src/index.ts` exports `greet(name)` and prints `greet("world")` when run directly. |
| `test/` | Tests — `test/greet.test.ts` checks `greet` using `node:test` and `node:assert`. |

## Install

Install with Bun `1.4.5` (declared as `packageManager: bun@1.4.5` in
`package.json`):

```sh
bun install
```

## Run

```sh
bun run start
```

This runs the `start` script from `package.json`, `node src/index.ts`,
which prints:

```text
Hello, world!
```

## Test

```sh
bun run test
```

This runs the `test` script from `package.json`,
`tsx --test test/greet.test.ts`, which checks that `greet("world")`
returns `"Hello, world!"` and `greet("Ada")` returns `"Hello, Ada!"`.
