# Verification

## From a clean extraction

Run `npm test` from the source directory using Node.js 22 or later. npm first builds the static site. The suite includes all 48 v0.2.0 Watchlist First regression cases, four portability tests and the experience-refinement regressions. The portability tests check every built digest and filename, the full module graph under the project prefix, HTTP types and deep links, and the two frozen model files used for rollback verification. The HTTP test starts an ephemeral loopback server and closes it afterward.

The v0.1.3 compatibility test loads its genuine model and catalog directly from `tests/fixtures/v013/src/`. Their bytes came from commit `8dca3ba9bf93f3ab251bd30d769595a64b40e416`. A clean ZIP or a fresh repository can run the suite without the original private Git history.

## Browser checks

Run `npm run preview -- --qa` and open the printed browser-test address in Chromium. The browser must support credentialless iframes, which create disposable storage for these checks. All data writes use generated records. The synthetic v0.1.0 file contains 26 unrelated test episodes produced by the original serializer, including its optional legacy record field. The v0.1.1 fixture covers a timestamped status.

The local transfer runner opens a Pages-path copy and a reference copy under distinct loopback origins, `127.0.0.1` and `localhost`, using the same server port. It checks that both start empty, uses the application’s own complete export and real file input / validator in each direction, exercises exact Undo and reload, and checks Back, Forward and a bookmarked fragment. It supplies the synthetic file and confirmation programmatically. This checks the actual data path without depending on the desktop’s file picker. In the downloadable preview the reference uses the same verified build. For the portability audit, the comparison copy was independently downloaded from the existing public release.

For the focused v0.2.1 browser checks, open `/qa/watchlist.html?candidate=/the-watchroom/&mode=refinement` on the QA preview. It uses disposable history to test the search results, recommendation marker, selective filter clearing, episode actions and Undo. The interface-suite link on the results page runs Watchlist, filters, recommendations, My List, Stats, keyboard navigation, mobile layouts, controlled reduced motion, backup recovery and guarded concurrent edits. The frozen version 4 and 5 application trees are included only for regression comparisons. Historical Python/browser scripts are retained as test source for their matching old versions and are outside the current Node suite. To run the optional automated accessibility scan, provide a local copy of axe-core 4.10.3 at `tests/axe.min.js` and select `mode=axe` in the browser runner. Test tools and fixtures stay outside the published build.

## Verification boundaries

Localhost and the IPv4 loopback address are secure contexts in the tested Chromium browser. Check public HTTPS and Actions against the actual release. Native hosted file selection and download need a disposable browser with access to that host. Physical-device and assistive-technology checks need the relevant device. Treat synthetic browser tests and hosted/native checks as separate results.
