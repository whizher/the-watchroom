# Verification

## From a clean extraction

Run `npm test` from the source directory using Node.js 22 or later. npm first builds the static site. The suite includes all 48 v0.2.0 Watchlist First regression cases, four portability tests, seven refinement regressions and 24 Tier A cases. The original 59 are also run from a separate untouched baseline checkout. Catalog-dependent assertions use the frozen 88-title manifest alongside expanded expectations. The portability tests check every built digest and filename, the full module graph under the project prefix, HTTP types and deep links, and the two frozen model files used for rollback verification. The HTTP test starts an ephemeral loopback server and closes it afterward.

The v0.1.3 compatibility test loads its genuine model and catalog directly from `tests/fixtures/v013/src/`. Their bytes came from commit `8dca3ba9bf93f3ab251bd30d769595a64b40e416`. A clean ZIP or a fresh repository can run the suite without the original private Git history.

The expanded suite checks the exact prior catalog records, ordered unit IDs and seven fixed sequences, as well as the two unmodified target readers. After editing the entry module, regenerate its base64 SHA-256 integrity value in `index.html`. Hash the resulting HTML and every allowlisted file for `release-manifest.json`. A stale integrity value stops the build. Never regenerate the frozen manifests to make a failing comparison pass.

## Browser checks

Run `npm run preview -- --qa` and open the printed browser-test address in Chromium. The browser must support credentialless iframes, which create disposable storage for these checks. All data writes use generated records. The synthetic v0.1.0 file contains 26 unrelated test episodes produced by the original serializer, including its optional legacy record field. The v0.1.1 fixture covers a timestamped status.

The local transfer runner opens a Pages-path copy and a reference copy under distinct loopback origins, `127.0.0.1` and `localhost`, using the same server port. It checks that both start empty, uses the application’s own complete export and real file input / validator in each direction, exercises exact Undo and reload, and checks Back, Forward and a bookmarked fragment. It supplies the synthetic file and confirmation programmatically. This checks the actual data path without depending on the desktop’s file picker. In the downloadable preview the reference uses the same verified build. For the portability audit, the comparison copy was independently downloaded from the existing public release.

For the focused v0.2.1 browser checks, open `/qa/watchlist.html?candidate=/the-watchroom/&mode=refinement` on the QA preview. It uses disposable history to test the search results, recommendation marker, selective filter clearing, episode actions and Undo. The old full-interface browser runners contain historical count and import controls specific to their own releases. Keep them for baseline work. For Tier A use the C4 evidence bundle with both root and subdirectory exercises and the [recovery rehearsal](tier-a-recovery.md). Its standalone browser tests use disposable loopback origins, generated history, Playwright and a local copy of axe-core. The published package never includes these tools.

## Verification boundaries

Localhost and the IPv4 loopback address are secure contexts in the tested Chromium browser. Check public HTTPS and Actions against the actual release. Native hosted file selection and download need a disposable browser with access to that host. Physical-device and assistive-technology checks need the relevant device. Treat synthetic browser tests and hosted/native checks as separate results.
