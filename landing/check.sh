#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

libraries=$(mktemp -d)
mkdir -p "$libraries/lists/partial" "$libraries/cache/archives/partial"
own_folders=(-o "Dir::State::lists=$libraries/lists" -o "Dir::Cache=$libraries/cache")
apt-get "${own_folders[@]}" -qq update
(
  cd "$libraries"
  apt-get "${own_folders[@]}" -qq download \
    libasound2t64 libatk-bridge2.0-0t64 libatk1.0-0t64 libatspi2.0-0t64 \
    libxcomposite1 libxdamage1 libxfixes3 libxi6 libxkbcommon0 libxrandr2 libxrender1
  for package in ./*.deb; do dpkg-deb -x "$package" root; done
)
export LD_LIBRARY_PATH="$libraries/root/usr/lib/x86_64-linux-gnu"

pnpm exec playwright install chromium
export MOUNTAN_BROWSER=chromium
CHROME_PATH=$(node -p 'require("playwright").chromium.executablePath()')
export CHROME_PATH
if ldd "$CHROME_PATH" | grep "not found"; then exit 1; fi

pnpm format:check
pnpm test
pnpm typecheck
pnpm lint
pnpm test:browser
pnpm test:package
pnpm landing:build
