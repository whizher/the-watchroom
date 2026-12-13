# Hosting and release procedure

**Tier A remains unpublished.** [Review the recovery gate](isolated-history.md) before any future approval. The procedure below requires separate authorization for each host.

## Publication state

The canonical repository is `whizher/the-watchroom`. GitHub Pages serves it under `/the-watchroom/`. The ChatGPT Site serves the same application at its root. Each host has its own release record and browser history. [GitHub Pages](https://whizher.github.io/the-watchroom/) · [ChatGPT Site](https://whizr-watchroom-mcu.joseeragnvindr.chatgpt.site/)

## Deploying an approved release

1. Verify the candidate from a clean checkout. Compare the release manifest with both the root and project-path builds. Run the Node and browser checks. Save each host’s current release ID and application file hashes.
2. Obtain owner approval for the merge. After merging, record the exact resulting `main` SHA and confirm its application files match the accepted candidate. A merge commit can have a different SHA.
3. With authorization to publish that exact SHA, select `main` in **Actions → Verify and publish GitHub Pages → Run workflow** and enter the approved SHA. Pull requests to `main` and pushes to `main` run verification. The deploy job requires a successful manual run on `main` with a matching SHA.
4. Deploy the identical application files to the existing ChatGPT Sites project only after approval for that host and its saved version. Record the assigned Sites version and full source commit. Keep previous versions available.
5. After each publication, verify anonymous HTTPS access, every checksum in the approved manifest, navigation, Web Locks and synthetic viewing history. Use disposable profiles for native export and restore. Keep each host's smoke-test result with its release record.

## Rollback

For a rollback from the original v0.2.1 to v0.2.0 only, retain complete JSON backups from each address. Both v0.2.x versions understand the same catalog and backup format. The previous Pages source is `4c37d33a4ea5d0a3aa441a200303e67a6d5f7619`. After separate authorization, stage a revert through review, compare its built files with the v0.2.0 manifest, and publish the approved resulting `main` SHA. The previous Sites release is version 6, commit `d4394f250c3c1b721c3f56c2684296c7488e636b`. Restoring that version requires its own authorization. Verify hashes, local history and both addresses after recovery.

## Single source of truth

Maintain application files in the reviewed GitHub repository. Change `index.html`, `styles.css` and `src/` once per release. Treat `dist/` as build output. Source fixtures for historical versions are frozen test inputs.

For a future release, update its product metadata, tests and the public-file digest list. From the reviewed source state, `sha256sum dist/* fallback/*` prints every current digest. Use the candidate’s previously recorded source commit for provenance, then record the final GitHub release SHA in the release record. A commit cannot embed its own final SHA. Run `npm test` and the browser checks before requesting approval.

Use the same verified `dist/` on both hosts. The ChatGPT Sites project retains its own hosting manifest and project identity in its private checkout. Transfer the reviewed app source and identical build there, save a separate Sites version, and record its full Sites commit alongside the GitHub commit and artifact checksums. Compare publicly served files against the release manifest after each approved deployment. This keeps runtime bytes aligned even when host-specific commit IDs differ. Publish or roll back each host only within the owner’s authorization.

## Storage on shared domains

The Sites address and the GitHub Pages address have different origins. On GitHub Pages, project sites under the same `https://whizher.github.io` origin share a storage namespace even when their URL paths differ. A second application using this same key at that origin would address the same saved history. This candidate reads the legacy key only. Both the legacy key and the expanded IndexedDB database are shared between paths on a single origin. [Browser local-storage behavior](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) · [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)
