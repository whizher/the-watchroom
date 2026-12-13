# Isolated local history

Unpublished remediation for the Tier A preview. No data transfer between addresses is automatic. Use a disposable browser profile and synthetic inputs for all rehearsals. Never use a personal history for testing.

## Visitor recovery

- **Earlier history found.** Review the records and ordered list in Settings. Save a complete file and check the downloaded contents. Choose Copy history to create the expanded copy or Later to keep browsing. A missing expanded database could reflect eviction. If the earlier copy is stale, use a verified complete expanded backup instead. A first restore over earlier history requires proof of that earlier state.
- **Earlier version changed.** Saving pauses. Compare the two copies in Settings. Review additions, removals, status details, preferences and final list placement. An unresolved choice blocks confirmation. Later leaves both histories unchanged. The earlier application will continue to show only its own copy.
- **Read failure.** Keep this browser profile and address. Preserve each independently verified recovery file in a separate location. If storage access or locking is denied, restore normal browser access and retry. Stop if the expanded database is incomplete, inconsistent or too new. Seek a compatible reader and review recovery separately. Never clear browser storage or replace damaged data with a fresh history.
- **Returning from an older edition.** Before using an older application, keep a verified complete expanded backup and its separately generated reduced file. Back up the older destination separately. Only the unchanged older application can perform a confirmed Replace into its own storage. On return, use Settings → Returning after a downgrade, select the target edition and the two starting files, and review the current earlier browser copy against that projection. A matched pair proves the projection relationship only. Select files from the actual transfer. If uncertain, compare manually. Do not merge the old complete file over later edits.
- **Presentation failure.** The separate fallback can inspect the same database and export verified files read-only on the original origin. A file opened on another device, origin or profile cannot read it. Replacing the presentation does not restore browser data. A whole-origin loss requires an independent complete file. Neither internal recovery record survives clearing all browser data or losing the device.

## Write contract

`mcu-watch-tracker:v1` is read-only for this application. The exclusive Web Lock `mcu-watch-tracker:v1:write` serializes cooperative clients. IndexedDB `mcu-watch-tracker:history:v2` has database version 1, store `history` and internal format 2. Browsing an empty origin aborts the creation transaction. The first explicit edit on a fresh origin, consented copy or confirmed restore adds five records together.

| Record | Contract |
| --- | --- |
| head | Random lineage, monotonic revision, operation identity and kind, migration identity, writer floor, epoch, manifest and mapping identities, four record digests and a metadata digest. |
| original | Insert once. Legacy key, exact UTF-16 source string or tagged absence, length, capture time, policy and reader digest. The migration identity binds the source to its key, presence and copy policy independently of lineage. |
| active | Strict, portable, complete schema 1 value. Unknown is absence. Keep the archived slot, ordered favorites, source values, timestamps and supported preferences. |
| anchor | Last reviewed legacy bytes and agreed expanded value, revision and bounded set of expanded fields touched since review. Acknowledging a missing legacy key keeps the last known source for reappearance. |
| previous | Null until the first review, return, import or catalog promotion over expanded state. Rotate one previous active value and its anchor, revision and lineage on these decisions. Ordinary edits and Undo do not rotate this checkpoint. |

Recheck the expected records, writer identity, operation and legacy bytes during the IndexedDB transaction. File and proof reads and digest preparation run outside the transaction. Wait for completion and compare the authoritative reread, including after ambiguous failures. Abort or require a fresh review on stale input. Only confirmed changes advance the active revision. An acknowledged copy retry with the same operation ID can recognize its already committed result. Idempotence does not authorize replacing a later revision.

Storage events and BroadcastChannel provide hints. Reinspect on focus, pageshow, foregrounding and sensitive actions. A nonparticipant can still race the final legacy check. A late difference preserves both copies and requires review. A temporary change reverted byte-for-byte before observation cannot be reconstructed. Checksums detect accidental corruption. They cannot secure storage against arbitrary same-origin code. Paths on a single origin share browser storage.

The comparison uses both earlier and expanded baselines. Independent positive changes can be proposed together. Divergent values, ambiguous ordering and removals require choices. Never use timestamps to decide a winner. Exact in-memory Undo binds to the committed revision seal and before/after values. An intervening save invalidates it.

## Backup and packaging boundaries

The final schema 1 JSON includes export metadata and no database internals. Keep the 10,000-record guard and 2,097,152-byte limit. Try indented JSON, then compact JSON, validating the actual output against its intended reader with semantic equality. Block unsafe edits, copies or promotions. v0.2.1 keeps 562 IDs and 88 titles. v0.1.3 keeps 551 IDs and 86 titles with theme and spoiler preferences. Preserve the full source. A browser download request alone does not prove the file exists.

Build with `npm test` on Node 24. The manifest pins separate three-file packages in `dist/` and `fallback/`. Each generated HTML file references one content-addressed ES module and stylesheet via relative URLs with integrity metadata. The linker accepts this repository’s restricted acyclic module syntax only. Preserve the CSP. Invalid linkage leaves an inert page. Recovery through `?recovery=1` requires a working build. Keep the independent fallback package available for a separately approved same-origin presentation rollback.

Catalog epoch 1 is the first isolated writer. Future additive changes require a reviewed predecessor, the existing ID-to-work prefix per title, archive retention, explicit manifest and ownership digests, strict reader tests and a higher writer floor. Promote a verified compatible state under guard. Incompatible readers stop even when new units have no progress. Structural changes require separate approval.

Before any production decision, rehearse retaining previous asset URLs during rollout, stale HTML and missing resources, read-only fallback availability, exact response hashes, CSP, scripts and network behavior on each host. Old files are not bundled into this candidate. If the hosts cannot retain old paths, treat expired old assets as an availability risk and verify a safe path to the coherent build. No HTML exception carries forward.

## Reproduce locally

Use the unmodified v0.2.1 and C4 source trees from the commits in the release manifest. Run `npm test` in each and keep their `dist/` directories. Then run the following from this source tree with Python Playwright, a compatible Chromium and local axe-core available. Replace the four example paths. The HTML runners for older versions use their historical storage assumptions.

```sh
npm test
export OLD_DIST=/path/to/v021/dist C4_DIST=/path/to/C4/dist
export CHROME=/path/to/chromium AXE=/path/to/axe.min.js
export SCREENS=../screens
python tests/isolation.py
python tests/stress.py
python tests/pressure.py
python tests/experience.py
python tests/benchmark.py
```

Each Python command writes JSON lines for both mounts and uses disposable contexts on local ephemeral ports. The isolation suite combines packaged UI actions with source-level adapter probes. Fault hooks and synthetic future mappings are test-only. The pressure test sets a Chromium quota on a disposable origin before creation. The benchmark records all 16 edits per trial in three interleaved trials per case. Run benchmarks alone. No test requires a public host or external service.

Three historical Node suites redirect only their old localStorage adapter to `tests/fixtures/c4-storage.js`. Its imports point to the existing catalog and model. The production application cannot load it. Portability assertions target generated HTML, names and bytes. Browser tests cover the new writer. Healthy local results do not establish mobile, assistive-technology or hosted acceptance.
