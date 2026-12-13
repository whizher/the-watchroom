# Historical Tier A recovery and release gate

**Archived procedure for the C4 reference only.** For this branch use [Isolated history](isolated-history.md). The old client can lose hidden favorites through Replace. Never use the previous shared-key recovery rehearsal on a visitor’s data.

**Hold publication.** Reverting to unchanged v0.2.1 is unsafe once an address may contain new favorites or progress. The scalar schema version alone cannot tell the two catalogs apart. This document describes offline rehearsals and a proposed release procedure. Deployment, migration and rollback need separate approval.

## Files and boundaries

Keep the browser key `mcu-watch-tracker:v1` and schema 1. A complete export carries all recorded viewing units, including the archived slot if set, plus ordered favorites and supported settings. Missing progress means Unknown. Files are limited to 2 MiB and validation limits the progress map to 10,000 entries. The application uses the same strict model at import and before conversion.

| Reader | Unit IDs | Title IDs | Settings kept by a copy |
| --- | ---: | ---: | --- |
| Expanded | 567 | 93 | All current preferences |
| v0.2.1 | 562 | 88 | Theme, spoilers, supported preferred route and welcome dismissal |
| v0.1.3 | 551 | 86 | Theme and spoilers |

The two old models and their catalogs in `src/v021/` and `src/v013/` are frozen. Their original bytes are checked against the accepted manifest and fixtures. Never extend those files. v0.2.1 omits the five One-Shots. v0.1.3 additionally omits I Am Groot and X-Men Origins: Wolverine. Omission includes each affected favorite and any recorded viewing units. Unknown IDs outside the current catalog stop conversion. The data review lists the losses before a separate file can be generated. A filename does not establish completeness.

## Reproduction of the older-reader hazard

Use an isolated test origin. In the expanded build, save Iron Man and Item 47 in order without tracking the short. Load the unchanged production build on that same origin. Only Iron Man appears. Startup keeps both IDs and ordinary export includes the hidden one. Strict import rejects this export. Merging a file with just Iron Man keeps the hidden favorite. Replacing with it after the old generic confirmation drops the favorite without identifying the lost title. A new progress ID instead pauses the old editor and export. A live old tab that receives a newer revision rejects a stale commit. That guard does not protect a freshly reopened old client with a favorite it cannot display.

## Preservation and recovery

1. Stop edits. Keep the original browser, profile and address. Never clear site data. Avoid using an older writer or creating a replacement from an apparently blank page. Each host and each browser has an independent history.
2. An expanded package must be present on that same origin. Open its base address with `?recovery=1` to read without saving. For example, use `/?recovery=1` or `/the-watchroom/?recovery=1` in local rehearsal. The flag has no such effect on v0.2.1. Check that Recovery mode is visible. If data is unreadable, stop and preserve the bytes. No blank export is offered for an unreadable save.
3. Export complete JSON, verify the file exists, then check it in an isolated compatible profile. Retain it separately. For an intentional downgrade, generate the appropriate copy, examine each omission and confirm that the unchanged intended reader accepts it in an isolated profile. Conversion does not write the saved state.
4. If a reduced local state is necessary, reopen the expanded editor on the same origin without recovery mode. Review **Replace** with the reduced copy, save a fresh destination backup and select that backup when prompted. Check record edits, removals, ordered favorites and settings before confirming. A file switch, changed method, closed review or different destination invalidates the transaction. No write is attempted on lock denial. If it fails, keep all files and stop.
5. Before changing readers, export the stored result again and validate that export with the actual target in a disposable profile. Never infer that another visitor has completed this process.
6. To return after an old-client edit, first export the latest old-compatible state separately. Compare it against the earlier reduced copy and the original full file, including ordering and preferences. If nothing changed, review restoration of the original. For the rehearsed explicit status change and favorite addition, restore the original order from the full file, then preview Merge of the newer old-client export and confirm only after checking all overlaps. This keeps the added favorite at the end. Preserve all three files until the final export is verified.
7. Merge uses incoming recorded statuses even if older. It keeps local settings, appends new favorites and ignores missing progress. It cannot reconstruct a deliberate change to Unknown, favorite removal, reordering or preference edits by omission. Reapply such changes deliberately in the expanded editor after comparing each difference. Stop if intent is unclear. Never merge the older original over later work without examining it.

## Mixed versions and future review

The build verifies every packaged digest. Entry integrity, a page marker, reader probes, a checked storage import and the catalog fingerprint cover known stale combinations. An entirely cached old client is outside those checks. A query parameter alone cannot update an old executable. Before publication, separately review a compatibility-first release for both addresses that can read the expanded data before enabling creation of new IDs. Retain a compatible fallback with the same read and write guards, test stale-client handling across upgrades, and rule out a blind rollback to an older writer. If cached writers cannot be contained, keep the hold and seek approval for a new migration design. This candidate does not deploy a bridge or change the key.

For a future authorized host test, capture status, redirect, cache and CSP headers and raw bytes for both roots and all manifest paths in fresh and warmed clients. Compare SHA-256 digests and inspect any HTML change in full before allowing edits. No WR-012 exclusion is approved for this candidate. Inspect execution, CSP reports, requests, console and storage in disposable profiles. Repeat after a normal reload and an upgrade with old tabs open. Exercise the two-reader rehearsal with synthetic data, validate downloads with each target and compare final exports. Stop on unexpected execution, data transfer, anomalous bytes or lost records. No host operation is part of this procedure today.
