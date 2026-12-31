# literate-lamp

## Development stack (campaign R-4)

Standardized, exact versions — do not substitute:

| Tool | Version |
|---|---|
| Node.js | 24.13.0 |
| Bun | 1.4.5 |
| TypeScript | 6.0.3 |

Pins are declared in `.nvmrc` / `.node-version` (Node), `.bun-version`
(Bun), `.tool-versions` (mise/asdf), and `package.json` (`engines`,
`packageManager`, `volta`, and the exact `typescript` devDependency).
Install with Bun 1.4.5:

```sh
bun install
```
