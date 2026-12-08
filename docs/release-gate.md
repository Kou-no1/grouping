# v3.0 release gate
- Run `bash scripts/prepare-vendor.sh` and confirm the license and the pinned SHA-256 of the official tarball (recorded from the first successful CI fetch). This is a repeat-download integrity pin, not an independently authenticated signature.
- Install Playwright test dependency (`npm install --no-save --package-lock=false --ignore-scripts playwright@1.56.1`; `npx playwright install chromium`). Run `bash scripts/qa.sh`. Browser automation uses synthetic data only; it includes real Excel import/export, PDF generation, backup encryption/decryption, UI navigation and network isolation.
- Run `bash scripts/build-release.sh`; review `dist/` and checksum manifest. No deployment in these scripts.
- Manual acceptance: real school Chromebook / iPad / Windows, 320–1440 px; printer/PDF Japanese names, 12-column seating chart and A3 cleaning timetable; keyboard, contrast, student projection; permission to handle school data. Confirm existing production delivery method and URL before any publish.
- Keep existing main/production unchanged until user approves and all blocking QA succeeds. No third-party runtime fallback. Do not distribute actual pupil data or test with it.
