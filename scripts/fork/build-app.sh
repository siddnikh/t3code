#!/bin/bash
# Builds this fork's Mac app for the Mac it runs on, into release/. GitHub Actions uses it, and it
# works by hand:
#
#   scripts/fork/build-app.sh && scripts/fork/install.sh --dmg release/*.dmg
#
# ARCH=arm64 on an Intel Mac, or ARCH=x64 on an Apple silicon one, builds for the other kind. That
# needs Rust with the other target: rustup target add aarch64-apple-darwin.
#
# Install the dependencies first with `vp i`. This rewrites the checkout with the fork's name and
# icon, so it needs a clean one, and puts it back afterwards.
set -euo pipefail
cd "$(dirname "$0")/../.."

[ -z "$(git status --porcelain)" ] || { echo "The checkout has uncommitted changes" >&2; exit 1; }
trap 'git checkout -q -- .' EXIT

# T3 Connect needs these public identifiers, the same ones official releases carry.
set -a
. ./.env.example
set +a

# The app and the servers it talks to compare versions, and it can ask npm for a server that
# matches its own. So it carries the newest official nightly it contains.
VERSION=${VERSION:-$(git describe --tags --abbrev=0 --match 'v*-nightly.*')}
VERSION=${VERSION#v}
case $(uname -m) in arm64) arch=arm64 ;; *) arch=x64 ;; esac
arch=${ARCH:-$arch}

# The Node.js version this checkout asks for, whichever one the shell has.
engine=$(sed -nE '/"engines"/,/}/s/.*"node": "([^"]+)".*/\1/p' package.json)
PATH="$(dirname "$(vp env exec --node "$engine" node -p process.execPath)"):$PATH"
export PATH

node scripts/fork/brand.mjs
node scripts/update-release-package-versions.ts "$VERSION"
# Apple's on-device dictation needs macOS 26 to run and its SDK to build. An older Mac builds the
# app without it.
if [ "$(xcrun --show-sdk-version | cut -d. -f1)" -lt 26 ]; then
  sed -i '' 's/^const required = .*/const required = false;/' apps/desktop/scripts/build-apple-speech.mjs
fi
# The build script reads GITHUB_REPOSITORY to add an update feed. macOS refuses to self-update an
# app without an Apple certificate, so this one must not have a feed.
# An earlier build's files would be packaged beside this one's.
rm -rf release apps/server/dist apps/web/dist apps/desktop/dist-electron
env -u GITHUB_REPOSITORY T3CODE_TELEMETRY_CHANNEL=dev \
  node scripts/build-desktop-artifact.ts --platform mac --target dmg \
  --arch "$arch" --build-version "$VERSION" --verbose
