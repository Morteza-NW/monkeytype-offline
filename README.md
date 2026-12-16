# Monkeytype Offline

![Monkeytype Offline](docs/banner.png)

A desktop edition of [Monkeytype](https://monkeytype.com) that runs entirely on your own machine. Same minimal typing test, same themes and stats — but no internet connection, no account, no ads, and your results are saved locally.

Monkeytype Offline is a fork of the GPL-3.0 licensed Monkeytype source. The typing-test frontend is kept intact and paired with a small local API server and an Electron desktop shell, so everything you do stays on your computer.

## Screenshots

| Typing test | Result screen |
| --- | --- |
| ![Home](docs/screenshots/home.png) | ![Result](docs/screenshots/result.png) |

## Features

- **Works without internet** — the app starts a tiny local server on a loopback port; it makes no external requests.
- **Local profile, no sign-up** — you are automatically signed in as a local user. Nothing to register, nothing to log in to.
- **Your results are saved** — every test is written to a data file on your disk: results history, personal bests, XP, streaks, typing stats, tags, presets, custom themes and settings.
- **All the typing modes** — time, words, quote, zen and custom tests; punctuation, numbers, languages and layouts; funboxes; themes, sounds, caret and smooth animations; command line.
- **No ads, no tracking** — the ad slots, merch banner, analytics, Sentry, reCAPTCHA, cookie modal and service worker are gone.
- **No online-only sections** — leaderboards, friends, public profiles, inbox, quote submission/reporting and account sign-in are removed. Network-based funboxes (Wikipedia / poetry) are hidden.

## Download & install (Windows)

Builds are published on the [Releases](https://github.com/Morteza-NW/monkeytype-offline/releases) page:

1. Download `Monkeytype-Offline-Setup-<version>.exe`.
2. Run it and follow the installer.
3. Launch **Monkeytype Offline** from the Start Menu or desktop shortcut.

There is also a portable build, `Monkeytype-Offline-<version>-Portable.zip`, in the release assets if you prefer not to install: extract it anywhere and run `win-unpacked\Monkeytype Offline.exe`.

Your data is stored in:

```
%APPDATA%\monkeytype-offline-desktop\data\monkeytype-offline-data.json
```

Keep a copy of that file if you want to back up or move your results between machines.

## Development

Requirements: Node.js 24 and pnpm 11 for the frontend toolchain; npm for the Electron wrapper.

### Build the frontend

```bash
cd frontend
pnpm install
pnpm exec vite build        # or ./node_modules/.bin/vite build
```

This generates `frontend/dist/`.

### Run the local server (browser mode)

```bash
node server/src/index.mjs --data-dir=./.data --dist=./frontend/dist --port=8080
```

Then open <http://127.0.0.1:8080>.

| Option | Default | Description |
| --- | --- | --- |
| `--data-dir` | `./.data` | Folder where the JSON data file is stored |
| `--dist` | `./frontend/dist` | Built frontend to serve |
| `--port` | `8080` | Port to listen on (`0` picks a random free port) |

### Run the desktop app (Electron)

```bash
cd desktop
npm install
node node_modules/electron/install.js   # downloads the Electron binary
npm start
```

### Package the desktop app

```bash
cd desktop
npm run dist    # NSIS installer + unpacked build in desktop/release/
```

`npm run pack` produces only the unpacked folder. Before packaging, `copy-runtime.mjs` copies `server/` and `frontend/dist/` into `desktop/runtime/`, so the app directory is self-contained.

### Useful root scripts

```bash
pnpm offline:build    # build the frontend
pnpm offline:server   # run the local server on http://127.0.0.1:8080
pnpm offline:dist     # package the desktop app
```

## How it works

The upstream frontend talks to a REST API at `backendUrl` (default `/api`).

- `frontend/vite-plugins/env-config.ts` points `backendUrl` at the same-origin `/api`, so no remote server is involved.
- `server/src/api.mjs` implements the API endpoints the frontend uses, backed by a single JSON file instead of MongoDB/Firebase/Redis.
- `server/src/pb.mjs` and `server/src/scoring.mjs` reproduce the personal-best, XP and streak logic.
- `desktop/main.mjs` starts that server on a random free loopback port and opens the app window at that URL.

### Project layout

| Path | Description |
| --- | --- |
| `frontend/` | Monkeytype frontend (SolidJS + Vite), adapted for offline use |
| `frontend/src/ts/auth/providers/local.ts` | Local auth provider (single local profile, always signed in) |
| `packages/` | Shared workspace packages (schemas, contracts, funbox, …) |
| `server/` | Zero-dependency local API + static file server (Node ESM) |
| `server/src/store.mjs` | Atomic JSON-file data store |
| `server/src/api.mjs` | Local implementation of the `/api` contract |
| `desktop/` | Electron wrapper and electron-builder packaging |
| `desktop/main.mjs` | Starts the local server and opens the app window |
| `docs/` | Banner and screenshots |

## Data & privacy

Nothing leaves your machine. The local server only listens on `127.0.0.1`, and the app does not talk to any remote service. All results and settings live in the single JSON file under the app-data folder listed above; delete that file to start from scratch.

## Attribution & license

Monkeytype Offline is a fork of [Monkeytype](https://github.com/monkeytypegame/monkeytype) and is distributed under the **GNU General Public License v3.0** — see [`LICENSE`](LICENSE).

All original Monkeytype code, names, themes and assets belong to their respective authors. This fork adds the offline adaptation, the local API server and the desktop wrapper, and remains under the same license.
