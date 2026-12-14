#!/usr/bin/env bash
# The headless Chromium of CI's browser check, with as little waiting as there can be. The browser comes from the
# job's cache (else from Playwright's CDN). Its system libraries are normally on the runner already, so apt is asked
# only when the browser doesn't start, and never for long: a slow mirror once took 13 of the job's 15 minutes.
set -uo pipefail
cd "$(dirname "$0")/../.."
cli=node_modules/playwright-core/cli.js

starts() { timeout -k 5 60 node tools/scripts/browser-starts.ts; }
twice() { "$@" || { echo "once more: $*"; sleep 5; "$@"; }; }
download() { timeout -k 5 120 node "$cli" install --only-shell chromium; }
# as root from the start: a time limit can't stop what sudo runs from outside it. apt may have been stopped half way
# the first time, so dpkg tidies up first
libraries() {
    sudo env "PATH=$PATH" DEBIAN_FRONTEND=noninteractive timeout -k 10 90 \
        sh -c 'dpkg --configure -a && exec node "$1" install-deps chromium-headless-shell' sh "$cli"
}

twice download || { echo "::error::the headless browser could not be downloaded"; exit 1; }
starts && exit 0
echo "installing its system libraries"
twice libraries || echo "::warning::apt did not finish in time"
starts || { echo "::error::headless Chromium does not start on this runner"; exit 1; }
