# v3.4 release gate
- Run `bash scripts/prepare-vendor.sh` and confirm the license and the pinned SHA-256 of the official tarball (recorded from the first successful CI fetch). This is a repeat-download integrity pin, not an independently authenticated signature.
- Install Playwright test dependency (`npm install --no-save --package-lock=false --ignore-scripts playwright@1.56.1`; `npx playwright install chromium`). Run `bash scripts/qa.sh`. Browser automation uses synthetic data only; it includes real Excel import/export, PDF generation, backup encryption/decryption, UI navigation and network isolation.
- Run `bash scripts/build-release.sh`; review `dist/` and checksum manifest. No deployment in these scripts.
- Manual acceptance: real school Chromebook / iPad / Windows, 320–1440 px; printer/PDF Japanese names, 12-column seating chart and A3 cleaning timetable; keyboard, contrast, student projection; permission to handle school data. Confirm existing production delivery method and URL before any publish.
- Keep existing main/production unchanged until user approves and all blocking QA succeeds. No third-party runtime fallback. Do not distribute actual pupil data or test with it.

- GitHub Pages publishes the main root: commit the verified vendor files and preserve the existing URL. Verify the committed files before regenerating them, check that regeneration leaves them unchanged, then run the browser QA. `.nojekyll` serves the static files unchanged.

- Verify the nine checked-in tutorial MP4s with `node tests/tutorials.test.cjs` (ffprobe required), browser guide navigation, same-origin media response and `dist/tutorials` contents. Re-render only on an isolated development branch with fictional data (`node scripts/render-tutorials.cjs`). No privileged rendering workflow in the production branch.
