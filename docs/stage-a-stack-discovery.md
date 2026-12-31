# Stage A discovery — shared development stack (R-3)

Status: **Stage A — discovery only.** No stack has been implemented in any of
the three repositories. No pin in this document is adopted by any repository
until a later, per-repository implementation stage lands it there.
Audit date: 2026-12-31 (UTC). Auditor: hub sandbox on branch `hub/next`.

## The single decision submitted

Exactly one decision, of kind `plan_campaign`, is recorded by this document.
No `plan_request` was submitted and nothing was verified.

```text
decision:      plan_campaign
request:       R-3
stage:         A — discovery
title:         Shared development stack across supreme-parakeet,
               literate-lamp, and miniature-train
scope:         supreme-parakeet, literate-lamp, miniature-train
requirements:
  - node:        runtime, exact version (single shared version)
  - typescript:  npm package, exact version (single shared version)
  - bun:         package manager, exact version (single shared version)
status:        discovery complete; version selection and implementation
               deferred to later stages (see "Evidence needed to choose")
```

Submission channel note: this sandbox exposes no `plan_campaign` tool
(available MCP servers: `files`, `shots`, `brain`, `shared`, `factory`).
The decision is therefore submitted as this committed document in
`literate-lamp` and reported via `factory/finish_task`. Do not read the
absence of a tool call as absence of the decision.

## Method

- `literate-lamp` audited in place (`/data/workspace`, branch `hub/next`).
- `supreme-parakeet` and `miniature-train` audited from read-only shallow
  clones (`git clone --depth 1 --branch hub/next`) under `/tmp`. No branch,
  file, or remote in those repositories was modified.
- For each repository: `git ls-files`, `git status --short --ignored`,
  `git for-each-ref`, `git ls-remote --heads --tags`, presence test for every
  pin-bearing file, and `git grep -nEi` over all tracked files for
  `node|typescript|bun|engines|packageManager|volta|nvm|fnm|mise`.
- Registry/release metadata was probed read-only (`npm view`, nodejs.org
  `dist/index.json` and the v26.15.1 download directory, GitHub Releases API
  for `oven-sh/bun`) to record *what could be chosen*, not to choose it.
- Sandbox ambient tooling (`node`, `npm`, `bun` under `/usr/local/bin`) was
  recorded separately and is **not** a repository pin. It is not evidence
  about any repository.

## Findings: current pinning per repository

All three repositories are empty scaffolds. Each has exactly one tracked
file, a one-line `README.md` naming the repository, one commit, and only
`hub/next` + `main` branches (identical HEADs, no tags).

| | literate-lamp | supreme-parakeet | miniature-train |
|---|---|---|---|
| Remote | `https://github.com/mihai-ufy/literate-lamp.git` | `https://github.com/mihai-ufy/supreme-parakeet.git` | `https://github.com/mihai-ufy/miniature-train.git` |
| HEAD (`hub/next`) | `00474e539137f32fba764f225446a7eed75c9887` ("Initial commit") | `1a4d919c9a83c2484f34e40a71a8a1d0acc4d6c7` ("Initial commit") | `aa49f4e51625bdb4510213e0a1ed12d8d18a4888` ("Initial commit") |
| Tracked files | `README.md` only | `README.md` only | `README.md` only |
| Branches / tags | `hub/next`, `main`; no tags | `hub/next`, `main`; no tags | `hub/next`, `main`; no tags |
| Node pin | **None** | **None** | **None** |
| TypeScript pin | **None** | **None** | **None** |
| Bun pin | **None** | **None** | **None** |
| Lockfile / manifest | None | None | None |
| CI / tooling config | None | None | None |

### Negative evidence (absence, not oversight)

For each repository, all of the following were absent (explicit file test)
and a case-insensitive grep of every tracked file for
`node|typescript|bun|engines|packageManager|volta|nvm|fnm|mise` returned
**no matches**:

`package.json`, `bun.lock`, `bun.lockb`, `package-lock.json`,
`pnpm-lock.yaml`, `yarn.lock`, `deno.json`, `deno.jsonc`, `tsconfig.json`,
`.nvmrc`, `.node-version`, `.tool-versions`, `.bun-version`, `volta.json`,
`.github/workflows/` (directory absent).

Therefore: **no exact or range pin for Node, TypeScript, or Bun exists in
any of the three repositories.** There is no version to preserve, migrate,
or reconcile — the shared stack would be created from nothing.

### Ambient sandbox tooling (not repo evidence)

Observed on the audit machine only (`/usr/local/bin`, aarch64 Linux):
Node `v24.22.3`, npm `11.19.1`, Bun `1.4.5`. These are the sandbox image's
provisioned binaries. No repository references them, and they must not be
copied into a pin without the selection evidence in the next section.

## Candidate versions observed 2026-12-31 — NOT adopted

These are the current registry/release heads observed during discovery.
They are recorded so the next stage does not re-probe from zero. **None is
selected or pinned here.** A shared exact version must be chosen on the
evidence below, and the choice may legitimately differ (e.g. Node 24 LTS
instead of 26 LTS; an older TypeScript for compatibility).

| Component | Observed candidate | Source (probed 2026-12-31) | Notes |
|---|---|---|---|
| Node | `26.15.1` (LTS "Lithium", released 2026-12-17) | nodejs.org `dist/index.json` (latest LTS entry; current release line is the 27.0.0 alphas) | Ships `linux-arm64` tarballs (verified in the v26.15.1 directory listing) plus darwin/win/arm64. |
| TypeScript | `7.1.2` (`latest` dist-tag) | `npm view typescript dist-tags` | Declares `engines.node >= 16.20.0`, so either Node 24 or 26 satisfies it. |
| Bun | `1.5.0` (`bun-v1.5.0`, published 2026-12-18) | GitHub Releases API, `oven-sh/bun` | Ships `bun-linux-aarch64.zip` (plus musl/android variants) and `x64` builds. |
| (context only) | npm `11.19.1` ambient; npm `12.2.3` announced as available | sandbox `npm --version` / `npm view` notice | npm is not one of the three required pins; do not pin it by accident. Bun, not npm, is the required package manager. |

## Evidence needed to choose the shared exact versions

Before any pin is written, the selecting stage must record:

1. **Node LTS line** — 24 vs 26 LTS (or a specific patch). Inputs: whether
   any future code depends on Node 26 features, the age/support window the
   team accepts, and the CI matrix targets. The `linux-arm64` artifact
   check above rules out a blocker for 26.15.1, but does not decide it.
2. **TypeScript major/minor** — `7.1.2` vs the newest 5.x/6.x line.
   Inputs: whether the TS 7 native-preview toolchain is acceptable for all
   three repos, and whether any planned library targets a lower floor
   (the observed `>=16.20.0` engine floor is loose and not discriminating).
3. **Bun** — `1.5.0` vs an older patch. Inputs: Bun's lockfile format
   stability for `bun.lock`, and whether `bun run`/`bunx` script semantics
   the repos will use are present in the chosen version.
4. **Version-manager mechanism** — which file(s) actually enforce the pins
   (see per-repository maps). Node and Bun both need a mechanism; pinning
   only `package.json` `engines` does not enforce anything.
5. **CI** — there is no CI in any repo; the selecting stage must decide
   whether the first implementation stage adds `.github/workflows/` that
   installs the exact pins, and on which OS/arch matrix.
6. **Re-confirm at implementation time** — re-run `npm view` /
   `dist/index.json` / the Bun releases API on the day pins are written.
   Versions above are a 2026-12-31 snapshot, not a reservation.

## Per-repository change map (what adopting the pins touches)

Because all three repos are identical in shape (single `README.md`, no
manifest), the map is the same for each, with the repository name changed.
Every file below is **new** — nothing is edited, nothing is deleted. No
existing file would be modified by the stack adoption itself.

### literate-lamp (`/data/workspace`)

| File | Action | Purpose |
|---|---|---|
| `package.json` | Create | `packageManager: "bun@<exact>"`, `engines.node: "<exact>"`, `devDependencies.typescript: "<exact>"` (exact, no `^`/`~`/`>=`). |
| `bun.lock` | Create (via `bun install`) | Lockfile generated from the exact pins; commit it. |
| `.nvmrc` | Create | Exact Node version for nvm users. |
| `.node-version` | Create (optional, pick one mechanism) | Exact Node version for fnm/mise/nodeenv-style tools. |
| `.tool-versions` | Create (optional, pick one mechanism) | Exact Node + Bun for mise/asdf, if that manager is chosen. |
| `tsconfig.json` | Create (if/when TypeScript is used) | Compiler config; no pin itself. |
| `.github/workflows/ci.yml` | Create (if CI is adopted) | Installs the exact Node and Bun, runs `bun install --frozen-lockfile`. |

### supreme-parakeet

Identical map, in its own repository: create `package.json` (same three
exact pins), `bun.lock`, one Node version-file mechanism (`.nvmrc` and/or
`.node-version` and/or `.tool-versions`), optionally `tsconfig.json`, and
optionally `.github/workflows/ci.yml`. Its `README.md` (`1a4d919…`) is
untouched.

### miniature-train

Identical map, in its own repository: create `package.json` (same three
exact pins), `bun.lock`, one Node version-file mechanism, optionally
`tsconfig.json`, and optionally `.github/workflows/ci.yml`. Its `README.md`
(`aa49f4e…`) is untouched.

### Cross-repository rules for the implementation stage

- The three exact version strings must be **identical** in all three
  `package.json` files and version files — one source of truth, copied
  verbatim, not re-derived per repo.
- Do not introduce `package-lock.json`, `pnpm-lock.yaml`, or `yarn.lock`:
  Bun is the sole package manager, so one lockfile (`bun.lock`) per repo.
- Do not add range specifiers anywhere (`^`, `~`, `*`, `latest`); exact
  means exact, including the `packageManager` field.
- No stack file is created in this Stage A commit. This document only.

## What Stage A deliberately did not do

- No `package.json`, lockfile, version file, `tsconfig.json`, or CI file was
  created in any repository.
- No Node, TypeScript, or Bun version was selected or pinned.
- No dependency was installed; registry probes were metadata-only.
- `supreme-parakeet` and `miniature-train` were read-only clones; nothing
  was pushed, branched, or edited there. Note that `supreme-parakeet`
  already has an active claim (`R-4`, another sandbox) — its stack work
  must coordinate with that holder.
- There is no project test command in any repository (no `package.json`),
  so no test suite exists to run. Verification of this discovery is the
  re-runnable audit above (tracked-file inventory + pin-file presence +
  `git grep`), recorded in the `finish_task` evidence for this ticket.

## Next stage (not started)

Stage B (per-repository implementation, one repo at a time, starting with
the repo whose holder is free): record the version-selection evidence in
§"Evidence needed to choose", then apply the change map, install with the
chosen exact Bun, commit the lockfile, and re-audit with the same
presence + grep checks to prove the pins exist and are exact.
