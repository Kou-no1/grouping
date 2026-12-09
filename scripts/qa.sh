#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for file in grouping-core.js seats-ui.js duties-ui.js cleaning-ui.js backup-core.js backup-ui.js dashboard.js reveal-effects.js seat-reveal.js tutorials.js tests/*.cjs; do node --check "$file"; done
node tests/core.test.cjs
node tests/duties-state.test.cjs
node tests/cleaning-state.test.cjs
node tests/backup.test.cjs
node tests/backup-state.test.cjs
node tests/dashboard.test.cjs
node tests/reveal-effects.test.cjs
node tests/seat-reveal.test.cjs
node tests/tutorials.test.cjs
node tests/browser.test.cjs
