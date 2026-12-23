#!/bin/bash
# Builds this fork's Mac app for the Mac it runs on, into release/. GitHub Actions uses it, and it
# works by hand when GitHub has no Macs free:
#
#   scripts/fork/build-app.sh && scripts/fork/install.sh --dmg release/*.dmg
#
# Install the dependencies first with `vp i`. It rewrites the checkout with the fork's name and icon, so it needs a clean one and restores it.
set -euo pipefail
cd "$(dirname "$0")/../.."

[ -z "$(git status --porcelain)" ] || { echo "The checkout has uncommitted changes" >&2; exit 1; }
trap 'git checkout -q -- .' EXIT

# The app and the servers it talks to compare versions, and it can ask npm for a server that
# matches its own. So it carries the newest official nightly it contains.
VERSION=${VERSION:-$(git describe --tags --abbrev=0 --match 'v*-nightly.*')}
VERSION=${VERSION#v}
case $(uname -m) in arm64) arch=arm64 ;; *) arch=x64 ;; esac

# The checkout's own Node.js version, whichever one the shell has.
node() { vp exec node "$@"; }
node scripts/fork/brand.mjs
node scripts/update-release-package-versions.ts "$VERSION"
# The build script reads GITHUB_REPOSITORY to add an update feed. macOS refuses to self-update an
# app without an Apple certificate, so this one must not have a feed.
rm -rf release
env -u GITHUB_REPOSITORY T3CODE_TELEMETRY_CHANNEL=dev \
  vp exec node scripts/build-desktop-artifact.ts --platform mac --target dmg \
  --arch "$arch" --build-version "$VERSION" --verbose
