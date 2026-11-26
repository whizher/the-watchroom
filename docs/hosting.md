# Hosting and release procedure

## Publication state

The GitHub destination proposed for this release is the public repository `whizher/the-watchroom`, served at `https://whizher.github.io/the-watchroom/`. This package can be reviewed and tested offline. Repository creation, public source upload and GitHub Pages activation are separate owner-authorized steps. The existing ChatGPT Sites deployment is independent.

## First publication after authorization

1. Recheck the destination name and account permissions. Create the approved public repository and upload the reviewed source tree to `main`. Start a fresh history from the reviewed ZIP. Do not mirror the historical Sites repository, old handoffs, test exports or screenshots.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions**. The public Pages plan supports this arrangement with GitHub Free. Keep HTTPS enabled. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [GitHub HTTPS settings](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)
3. Record the full GitHub commit approved for publication. In **Actions → Verify and publish GitHub Pages → Run workflow**, choose `main` and enter that commit. The workflow first checks the selected branch and SHA. A mismatch fails the run. Pull requests and ordinary pushes run verification only.
4. The verification job builds the allowlisted `dist/` files, checks their hashes, and runs the complete Node regression suite. A successful manual run uploads that exact directory. The deploy job references the tested artifact, uses the `github-pages` environment and carries only Pages-write and identity-token permissions. No repository write token or custom secret is required in the application.
5. After a successful launch, check anonymous HTTPS access at the proposed URL, the 14 file hashes, navigation and reload at `#stats`, Web Locks, and a two-way complete backup transfer in disposable browser profiles. Use the browser's actual download folder and file picker for the hosted acceptance check.

## Single source of truth

After GitHub publication is approved, maintain application files in the reviewed GitHub repository. Change `index.html`, `styles.css` and `src/` once per release. Treat `dist/` as build output. Source fixtures for historical versions are frozen test inputs.

For a future release, update its product metadata, tests and the public-file digest list. From the reviewed source state, `sha256sum index.html styles.css src/*.js` prints every current digest. Use the candidate’s previously recorded source commit for provenance, then record the final GitHub release SHA in the release record. A commit cannot embed its own final SHA. Run `npm test` and the browser checks before requesting approval.

Use the same verified `dist/` on both hosts. The ChatGPT Sites project retains its own hosting manifest and project identity in its private checkout. Transfer the reviewed app source and identical build there, save a separate Sites version, and record its full Sites commit alongside the GitHub commit and artifact checksums. Compare publicly served files against the release manifest after each approved deployment. This keeps runtime bytes aligned even when host-specific commit IDs differ. Publish or roll back each host only within the owner’s authorization.

## Storage on shared domains

The Sites address and the GitHub Pages address have different origins. On GitHub Pages, project sites under the same `https://whizher.github.io` origin share a storage namespace even when their URL paths differ. A second application using this same key at that origin would address the same saved history. The Watchroom retains its established key for compatibility. [Browser local-storage behavior](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) · [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)
