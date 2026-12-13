# Verification

## From a clean extraction

Run `npm test` from the source directory using Node.js 22 or later. npm first builds the static site. The suite includes all 48 v0.2.0 Watchlist First regression cases, four portability tests, seven refinement regressions and 24 Tier A cases. Run the original 59 and the 83-test Tier A suite from separate untouched checkouts for a reference comparison. This branch adds isolated history, compatibility and coherent packaging checks. Catalog-dependent assertions use the frozen 88-title manifest alongside expanded expectations. The portability tests check every built digest and filename, the linked bundle and style under the project prefix, HTTP types and deep links, and the two frozen model files used for rollback verification. The HTTP test starts an ephemeral loopback server and closes it afterward.

The v0.1.3 compatibility test loads its genuine model and catalog directly from `tests/fixtures/v013/src/`. Their bytes came from commit `8dca3ba9bf93f3ab251bd30d769595a64b40e416`. A clean ZIP or a fresh repository can run the suite without the original private Git history.

The expanded suite checks the exact prior catalog records, ordered unit IDs and seven fixed sequences, as well as the two unmodified target readers. The packer generates integrity values. Use `node scripts/build.mjs --record` only for reviewed source changes and inspect both package manifests. Never regenerate historical fixtures to pass a test.

## Synthetic browser checks

Follow [the isolated history procedure](isolated-history.md). Use disposable profiles and clean, separate baseline distributions. The older HTML runners and legacy scripts under `tests/` are historical evidence for their own versions. Their shared-storage and unbundled asset assumptions do not apply to the new distribution. Do not run them against visitor data.

## Verification boundaries

Localhost and the IPv4 loopback address are secure contexts in the tested Chromium browser. Check public HTTPS and Actions against the actual release. Native hosted file selection and download need a disposable browser with access to that host. Physical-device and assistive-technology checks need the relevant device. Treat synthetic browser tests and hosted/native checks as separate results.
