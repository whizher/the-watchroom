# The Watchroom — MCU Watch Tracker

The Watchroom is a spoiler-conscious Marvel watchlist. It offers eight viewing routes, episode tracking, a personal list and local JSON backups. Version 0.2.0, Watchlist First, contains 88 titles, 48 television seasons and 562 stable tracking IDs. Of these, 560 are released viewing entries and 345 count toward released-core completion. New visitors start with empty viewing history.

This portable source matches the public application in ChatGPT Sites version 6, commit `d4394f250c3c1b721c3f56c2684296c7488e636b`. The release manifest lists the SHA-256 digest of each public file. [Current Sites release](https://whizr-watchroom-mcu.joseeragnvindr.chatgpt.site/)

## Run locally

Use Node.js 22 or later with npm. Run these commands from the directory containing `package.json`.

```sh
npm test
npm run preview
```

Open `http://127.0.0.1:8765/the-watchroom/`. The first command builds the site and runs the 48 release regressions plus four portability checks. The preview server binds to loopback. No dependency installation is needed. To build the 14-file distributable on its own, run `npm run build`. Serve the contents of `dist/` from a static HTTPS host. HTTP on loopback is suitable for local development. Opening the HTML directly from a file bypasses the web origin and module-loading behavior that the application needs.

## Using the watchlist

Choose the preferred route on Watchlist or in Settings. Full catalog shows all 88 titles independently of that preference. Search, Hide watched and the additional filters apply to the displayed list. Route order is the default. Next up prioritizes explicitly active viewing and reliable recorded activity. Earlier unconfirmed gaps stay visible. My List uses ordered favorites, and removing a title preserves its history.

Choose Unknown, Not started, In progress, Paused or Watched. Unknown is represented by the absence of a progress record. Undo restores the precise records from the last eligible watch edit in this session. Stats shows confirmed watches and recorded-history coverage for the selected route, all released core entries and the full released catalog. The archived X-Men ’97 slot remains available for compatibility.

## Moving between addresses

Browser storage belongs to an origin, defined by its protocol, host and port. Both copies use `mcu-watch-tracker:v1` and schema 1. The first visit at another address has a separate history. A complete JSON backup is the transfer format.

1. At the address holding the history, open **Settings → Data and backups → Export complete JSON backup**. Keep the downloaded file.
2. At the other address, open **Settings → Data and backups → Restore a backup** and choose that file.
3. Choose **Replace** to reproduce the file’s history, ordered favorites and preferences. Choose **Merge** to keep unrelated local records and local preferences. In a merge, incoming explicit records win conflicts even when older, incoming Unknown retains an existing record, and newly encountered favorites append in file order.
4. Confirm, reload and check a familiar title and My List. Subsequent viewing stays local to each address until the next manual transfer. Keep a complete backup of both histories before reconciling two active copies.

**Copy for v0.1.3** produces a separate downgrade file. For transfers between two v0.2.0 addresses, use the complete export to retain optional titles and newer preferences. Readable history can still be exported if Web Locks is unavailable. The application pauses writes when it cannot protect them across tabs or read the existing saved bytes.

## Repository structure

| Path | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `src/` | Canonical application source, both themes and the responsive interface |
| `src/catalog.js`, `src/library-catalog.js` | Historical catalog, fixed routes, current additions, stable identifiers and source references |
| `src/viewing.js`, `src/watchlist.js` | Recommendations, statistics, list ordering and filtering |
| `src/model.js`, `src/transactions.js`, `src/compatibility.js` | Status validation, storage, exact Undo, merge and downgrade exports |
| `tests/` | Release regressions, synthetic schema fixtures, archived browser comparisons and portability tests |
| `scripts/`, `release-manifest.json` | Static build, loopback preview and release checksums |
| `.github/workflows/pages.yml` | Verification on push or pull request to main and manual publication of an approved commit |
| `docs/`, `NOTICE.md` | Hosting and maintenance instructions, references and rights information |
| `dist/` | Generated deployment output, excluded from version control |

[Hosting and release instructions](docs/hosting.md) · [Test instructions](docs/testing.md) · [Catalog sources](docs/catalog-sources.md) · [Attribution and licensing](NOTICE.md)
