# Cut List

Cut List estimates materials for frameless cabinets and bookshelves. It is an installable PWA. Projects, prices, and edits stay on the device in `localStorage` under the key `cutlist.v1`. There is no server and no tracking.

This project is provided as-is, without warranty, and is not maintained. Issues and pull requests are not monitored. You are welcome to fork it and make your own changes under the MIT license.

## Features

- Projects with base, wall, and tall cabinets, bookshelves, drawer boxes, and custom parts
- Parametric frameless case math, with sizes shown as inches to the nearest 1/16 or as millimeters
- Cut list grouped by material, with per-part overrides
- Sheet layouts (guillotine packer, kerf, grain) and a linear board optimizer with board feet
- Shopping totals from sheet counts, edge banding, and hardware
- Print view, CSV export, and JSON backup and restore
- Offline use after the app is installed

The first launch has no projects. An example project can be loaded from the empty state or from Settings.

## Build and run locally

```bash
npm ci
npm test
npm run dev
```

The dev server uses Vite `base` `/cutlist/`. Open `http://127.0.0.1:43123/cutlist/`.

```bash
npm run build
```

The production files are written to `site/`.

## Deploy on GitHub Pages

This copy is set up for a project site at `/cutlist/`:

- `base` in `vite.config.ts` is `/cutlist/`
- The web manifest `start_url` and `scope` are `/cutlist/`
- The service worker is registered at `/cutlist/sw.js` with scope `/cutlist/`

Publish the `site/` directory as the site root (`.github/workflows/pages.yml` uploads that folder). For a repository named `cutlist`, the site is served at `https://<user>.github.io/cutlist/`.

To publish under a different repository name, set the Vite `base`, the manifest `start_url` and `scope`, and the service worker `scope` to `/your-repo-name/` before you build. Leave the `localStorage` key `cutlist.v1` as it is if other apps on the same origin already expect it.
