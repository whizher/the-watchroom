# The Watchroom — MCU Watch Tracker

**Unpublished isolated-history candidate.** This branch adds five optional Marvel One-Shots to the accepted v0.2.1 Watchroom. No release number has been assigned. It has 93 titles, 48 seasons, 567 compatible IDs and eight routes. There are 565 released units, including 345 in released core. New visitors start with empty history. Read the [recovery gate](docs/isolated-history.md) before evaluating a rollback.

This work starts at Tier A commit `129adb398fde20725cfcd4e26ca5c474eac5fd15`. The protected public baseline is GitHub `2a76959ae862c367dbb0583438910d8902508356`, corresponding to ChatGPT Sites version 7. The release manifest pins the candidate files. The original GitHub manifest is preserved in `docs/v021-manifest.json`.

## Run locally

Use Node.js 22 or later with npm. Run these commands from the directory containing `package.json`.

```sh
npm test
npm run preview
```

Open `http://127.0.0.1:8765/the-watchroom/`. The first command builds the site and runs the release, portability and experience-refinement regressions. The preview server binds to loopback. No dependency installation is needed. Run `npm run build` to reproduce `dist/` and the separate read-only `fallback/`. Each has three files, including the generated HTML. Use the loopback preview and disposable profiles. Do not serve the source template directly. HTTP on loopback is suitable for local development. Opening the HTML directly from a file bypasses the web origin and module-loading behavior that the application needs.

## Using the watchlist

Choose the preferred route on Watchlist or in Settings. Full catalog shows all 93 titles independently of that preference. Collection selects the five One-Shots. It is suspended in Route and resets on reload or Clear filters. Shorts selects standalone films. Optional MCU shorts also includes the two-season series I Am Groot. Essential follows the importance flag and includes 314 released units. Core completion follows the separate 345-unit core definition. Search, Hide watched and the additional filters apply to the displayed list. Route order is the default. Next up prioritizes explicitly active viewing and reliable recorded activity. Earlier unconfirmed gaps stay visible. The Up next marker identifies the recommended row. If filters hide it, Jump offers to clear only the filters hiding that entry. My List uses ordered favorites, and removing a title preserves its history.

Choose Unknown, Not started, In progress, Paused or Watched. Unknown is represented by the absence of a progress record. Undo restores the precise records from the last eligible watch edit in this session. Stats shows confirmed watches and recorded-history coverage for the selected route, all released core entries and the full released catalog. The archived X-Men ’97 slot remains available for compatibility.

## Moving between addresses

Browser storage belongs to an origin, defined by its protocol, host and port. The expanded app stores history in IndexedDB `mcu-watch-tracker:history:v2`. It can read and explicitly copy a valid earlier `mcu-watch-tracker:v1` history, leaving the earlier key alone. Old tabs can keep editing that key. In Settings, review late changes before saving again. Portable backups still use schema 1. The first visit at another address has a separate history. A complete JSON backup is the transfer format.

1. At the address holding the history, open **Settings → Data and backups → Export complete JSON backup**. Keep the downloaded file.
2. At the other address, open **Settings → Data and backups → Restore a backup** and choose that file.
3. Choose **Replace** to reproduce the file’s history, ordered favorites and preferences. Choose **Merge** to keep unrelated local records and local preferences. In a merge, incoming explicit records win conflicts even when older, incoming Unknown retains an existing record, and newly encountered favorites append in file order.
4. Review additions, changes, losses and preferences. Back up the destination first. Confirm explicitly, reload and check a familiar title and My List. Subsequent viewing stays local to each address until the next manual transfer. Keep a complete backup of both histories before reconciling two active copies.

**Copy for an older version** validates the source file and generates an intentionally incomplete v0.2.1 or v0.1.3 copy. Keep the original complete file. An older reader may reject an expanded save or hide favorite-only entries. Never clear storage. Read [the preservation procedure](docs/isolated-history.md). Web Locks are required for editing. Unreadable data blocks saves. Export independently verified recovery files where available.

## Repository structure

| Path | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `src/` | Canonical application source, both themes and the responsive interface |
| `src/catalog.js`, `src/library-catalog.js` | Historical catalog, fixed routes, current additions, stable identifiers and source references |
| `src/viewing.js`, `src/watchlist.js` | Recommendations, statistics, list ordering and filtering |
| `src/model.js`, `src/transactions.js`, `src/compatibility.js` | Status validation, write locks, exact Undo, merge and downgrade exports |
| `src/history.js`, `src/history-panel.js`, `src/reconcile.js` | Atomic saves, copy consent, paired comparisons and checkpoint recovery |
| `src/epochs.js`, `src/portable.js` | Writer floor, ID mapping and bounded portable files |
| `tests/` | Release regressions, synthetic schema fixtures, archived browser comparisons and portability tests |
| `scripts/`, `release-manifest.json` | Static build, loopback preview and release checksums |
| `.github/workflows/pages.yml` | Verification on push or pull request to main and manual publication of an approved commit |
| `docs/`, `NOTICE.md` | Hosting and maintenance instructions, references and rights information |
| `dist/` | Generated deployment output, excluded from version control |

[Hosting and release instructions](docs/hosting.md) · [Test instructions](docs/testing.md) · [Catalog sources](docs/catalog-sources.md) · [Attribution and licensing](NOTICE.md)
