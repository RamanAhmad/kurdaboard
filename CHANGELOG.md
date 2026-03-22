# Changelog

All notable changes to KurdaBoard are documented here.

Format: [Semantic Versioning](https://semver.org)

---

## [5.1.0] — 2026-03-19

### Added
- **Import Data** — Load a JSON backup in Settings → Data → Import.
  Preview modal shows board/task/comment counts and export timestamp.
  Two modes: **Merge** (keep existing + add imported) or **Replace** (wipe all, load backup).
  Profile and preferences are preserved even in Replace mode.
- **Auto-Export on Close** toggle in Settings → Data.
  Downloads a backup automatically on tab close, browser exit, or app backgrounding (mobile).
- Import validates file structure — invalid files are rejected with a clear error.
- Export filters internal keys (`__profile__`, `__prefs__`) — clean portable output.
- Export includes `version` and `exportedAt` timestamp.
- Export filename: `kurdaboard-backup-YYYY-MM-DD.json`

### Changed
- Project renamed from **Velocity Flux** to **KurdaBoard**
- DB store renamed to `kurdaboard-v5`
- All meta tags, manifest, and UI strings updated

---

## [5.0.0] — 2026-03-19

### Added
- **Profile Page** — Editable name, role, department, avatar color (12 choices)
- **Keyboard Shortcuts** — `N` New Task · `D` Dashboard · `B` Board · `Esc` Back
- **Loading Screen** — Animated bar while IndexedDB initializes
- **Featured Hero Card** on Dashboard for pinned boards
- **Settings Persistence** — All preferences survive page reload via IndexedDB
- **PWA Manifest** — Installable as standalone app
- Open Graph and Twitter Card meta tags

### Fixed
- `seedIfEmpty()` misidentified `__profile__` key as a real board
- `goBack()` missing handler for profile view
- `renderCreate()` hardcoded due date `'Oct 24'` → now uses today's date
- `saveTask(silent)` debounced — no longer writes on every keystroke
- `searchBoards()` debounced — no re-render on every keystroke
- Profile edit state not reset on view change
- Settings toggles not synced to persisted state after reload

---

## [4.0.0] — 2026-03-18

### Added
- **100% Offline** — System fonts + 35 inline SVG icons, zero external dependencies
- XSS hardening — `escColor()`, `escId()` sanitizers on all dynamic HTML
- Accessible modals — `role="dialog"`, `aria-modal`, focus trap, Escape key
- `type="button"` on all generated buttons
- `crypto.randomUUID()` with fallback for secure IDs
- Bulk `IDBObjectStore.clear()` for data reset

### Fixed
- Comment author hardcoded to `u3` (John Doe)
- `_idb()` delete returned undefined
- `createTask()` had setTimeout race condition
- `toggleCheck()` used fragile `span:last-child` DOM traversal

---

## [3.0.0] — 2026-03-17

### Added
- Featured hero board card with gradient and team avatar cluster
- Loading animation
- Mobile horizontal snap-scroll Kanban columns

---

## [2.0.0] — 2026-03-16

### Added
- Full IndexedDB persistence (boards, tasks, comments)
- Drag & drop between Kanban columns
- Task detail with checklist, comments, assignee, due date
- Export JSON + Reset in Settings
- Mobile bottom nav + hamburger sidebar

---

## [1.0.0] — 2026-03-15

### Added
- Initial release: Dashboard, Kanban board, Create Task
- 3 seed boards, 11 tasks, 3 comments

---

## [5.1.1] — 2026-03-21

### Fixed
- **Critical: `#app-loader` unclosed** — `#shell` was nested inside `#app-loader`, causing the entire app to become invisible and non-interactive after the loading screen faded out (`opacity:0; pointer-events:none` propagated to all children)
- **`#modal-overlay` unclosed** — Missing `</div>` caused invalid DOM nesting
- **`#shell` unclosed** — Missing `</div>` before `</body>`
- **Version inconsistency** — `sw.js` cache key `kurdaboard-v5.2` aligned to `kurdaboard-v5.1`; `manifest.json` version corrected to `5.1.0`
- **Double auto-export** — `visibilitychange` + `beforeunload` both triggered export on tab close; de-duplicated with `_exportedOnHide` flag
- **README warning corrected** — `file://` does not block classic `<script src>` tags; actual limitation is Service Worker registration

---

## [5.2.0] — 2026-03-22

### Added
- **Dark Mode** — vollständiges CSS-Variable-System, Toggle in Einstellungen, wird in localStorage gespeichert
- **Sidebar Collapse** — Hamburger-Button klappt Sidebar auf Desktop ein/aus, Zustand wird gespeichert
- **Board wiederherstellen** — Archivierte Boards haben jetzt „Wiederherstellen" im Kontextmenü
- **Board bearbeiten** — Emoji, Farbe und Featured-Status nachträglich änderbar
- **Checklist Edit/Delete** — Einzelne Einträge können bearbeitet und gelöscht werden
- **Sign Out** — Löscht alle lokalen Daten und lädt die App neu

### Fixed
- `quickDeleteTask` hat jetzt denselben Undo-Toast wie `deleteTask` (inkl. Kommentar-Wiederherstellung)
- Spalten-Badge aktualisiert sich korrekt beim Filtern im Board
- Notifications-Toggle fragt jetzt nach echter Browser-Berechtigung
- Interaktive Elemente (Inputs, Pills, Rows) haben im Dark Mode sichtbaren Kontrast via `--surf-input`
- Drop-Zone im Kanban ist jetzt ein eigener Bereich — nicht mehr der „+ Add Task" Button
- `--surf-hi` im Dark Mode angehoben für klarere Borders

### Changed
- `--surf-input` neue CSS-Variable für interaktive Feldhintergründe (Light + Dark)
- `add-dashed` Button außerhalb von `.k-body`, visuell angebunden
- `.k-drop-zone` als dedizierter unsichtbarer Drop-Bereich in `.k-body`
