# Contributing to KurdaBoard

Thank you for your interest! Here's everything you need to get started.

## Development Setup

No build step needed:

```bash
git clone git@github.com:RamanAhmad/kurdaboard.git
cd kurdaboard
python3 -m http.server 3000
# Open http://localhost:3000
```

## Project Architecture

Everything lives in two files:

**`index.html`** contains:
- All CSS (design tokens, layout, components, responsive breakpoints)
- Inline SVG icon system (`<symbol>` defs in `<svg style="display:none">`)
- All HTML structure (view panels, modals, navigation)

**`app.js`** contains:
- IndexedDB layer (`DB`, `_idbR`, `_idbV`, `_idbClear`)
- Application state (`_S` object, `window.S` proxy)
- Router (`showView`, `goBack`)
- All render functions (`renderDashboard`, `renderBoard`, `renderTask`, etc.)
- Import / Export system
- Profile system (`renderProfile`, `loadProfile`, `persistProfile`)

## Adding a New Icon

1. Find the SVG path at [Material Symbols](https://fonts.google.com/icons)
2. Add to the `<svg id="svg-defs">` block in `index.html`:
   ```html
   <symbol id="i-YOUR_NAME" viewBox="0 0 24 24">
     <path d="..."/>
   </symbol>
   ```
3. Use in HTML: `<span class="ico"><svg><use href="#i-YOUR_NAME"/></svg></span>`
4. Use in JS: `${ico('YOUR_NAME')}` or `${ico('YOUR_NAME', 'font-size:20px')}`

## Adding a New View

1. Add panel to `index.html`: `<div class="view-panel hidden" id="view-MYVIEW">`
2. Add title to `VIEW_TITLE` in `app.js`
3. Add to `FLEX_VIEWS` set if it needs `display:flex`
4. Add render function: `async function renderMyView() { ... }`
5. Add to the router dispatch in `showView()`
6. Add nav link with `data-view="MYVIEW"` to sidebar and mobile nav

## Code Style

- `'use strict'` always
- `const` > `let`, never `var`
- Arrow functions for helpers, named `async function` for render/data functions
- All user strings through `esc()` before `innerHTML`
- All CSS color values through `escColor()` before inline styles
- All DB IDs through `escId()` before HTML attribute injection
- `type="button"` on every `<button>` in generated HTML

## Pull Request Guidelines

- One feature or fix per PR
- Test on desktop and mobile viewport
- Test offline (disconnect network, reload)
- No `console.log` in production code
- Update `CHANGELOG.md` under the latest version

## Reporting Bugs

Please include:
- Browser + version
- Steps to reproduce
- Expected vs actual behaviour
- Console output (F12 → Console tab)
