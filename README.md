# KurdaBoard

> Offline-first Kanban & project workspace — zero dependencies, zero build step.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![No Dependencies](https://img.shields.io/badge/dependencies-none-brightgreen.svg)]()
[![PWA Ready](https://img.shields.io/badge/PWA-ready-orange.svg)]()
[![Live Demo](https://img.shields.io/badge/demo-live-success.svg)](https://RamanAhmad.github.io/kurdaboard)

**[→ Live Demo](https://RamanAhmad.github.io/kurdaboard)**

---

## Preview

![Dashboard — all boards at a glance](docs/preview-dashboard.png)

![Kanban Board — drag & drop between columns](docs/preview-board.png)

<details>
<summary>Dark Mode</summary>

![Dark Mode](docs/preview-dark.png)

</details>

---

## Features

| | |
|---|---|
| 📋 Kanban | Drag & drop tasks across To Do / In Progress / Done |
| ✅ Tasks | Checklists, priorities, due dates, assignees, comments |
| 🌙 Dark Mode | Toggle in settings, state is persisted |
| 📊 Dashboard | All boards at a glance with progress bars |
| 💾 Backup | JSON export/import with Merge and Replace modes |
| 📱 PWA | Installable as a standalone app |
| ♿ Accessible | Full keyboard navigation, ARIA labels, focus management |

---

## Quick Start

```bash
git clone git@github.com:RamanAhmad/kurdaboard.git
cd kurdaboard
python3 -m http.server 3000
```

→ Open in browser: **http://localhost:3000**

Alternatively: install the VS Code **Live Server** extension → click *Go Live*.

> **Note:** Opening `index.html` directly via `file://` works for the core app — however, the Service Worker (PWA/offline cache) only registers when served over a local server.

---

## Project Structure

```
kurdaboard/
├── index.html      # Full UI: CSS, SVG icons, HTML structure
├── app.js          # App engine: DB, state, rendering, events
├── sw.js           # Service Worker (offline cache)
├── manifest.json   # PWA manifest
├── icon.svg        # App icon
├── diagnose.html   # Browser compatibility check
├── docs/           # Screenshots for README
├── CHANGELOG.md
├── CONTRIBUTING.md
└── LICENSE
```

No `node_modules`. No build step. No framework.

---

## Data Storage

All data lives in **IndexedDB** in the browser — nothing is ever sent to a server.

| Store | Contents |
|---|---|
| `boards` | Boards, profile, preferences |
| `tasks` | Tasks (indexed by `boardId`) |
| `comments` | Comments (indexed by `taskId`) |

---

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `N` | New task |
| `D` | Dashboard |
| `B` | Kanban board |
| `S` | Settings |
| `P` | Profile |
| `Esc` | Go back |

---

## Tech Stack

- **Vanilla JavaScript** ES2022, `'use strict'`
- **IndexedDB** — thin Promise wrapper
- **CSS Custom Properties** — full light/dark mode system
- **40+ inline SVG icons** — no external font dependencies

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for details on architecture, code style, and how to add new features or icons.

Quick summary:

```bash
# 1. Fork → Clone
git clone git@github.com:RamanAhmad/kurdaboard.git

# 2. Create a feature branch
git checkout -b feature/my-feature

# 3. Make changes, test on desktop + mobile + offline

# 4. Commit using Conventional Commits
git commit -m "feat: describe your change"

# 5. Push and open a Pull Request
git push origin feature/my-feature
```

---

## Roadmap

- [ ] Board templates
- [ ] Task labels / tags
- [ ] Calendar view for due dates
- [ ] CSV export
- [ ] Backend sync (Firebase / Supabase) for team collaboration

---

## License

MIT — see [LICENSE](LICENSE).
