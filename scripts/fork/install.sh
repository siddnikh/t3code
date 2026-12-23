#!/bin/bash
# Installs the newest build of this fork's Mac app, or updates it.
#
#   scripts/fork/install.sh              on this Mac
#   scripts/fork/install.sh --to <host>  on another Mac you can reach over SSH
#
# Add `--dmg <file>` at the end to install a file you built instead of the newest build on GitHub.
#
# Only this Mac needs `gh`, signed in with write access to the fork. The app is not signed by
# Apple. Fetching it here instead of in a browser is what lets macOS open it without a warning.
set -euo pipefail

REPO=${FORK_REPO:-siddnikh/t3code}
APP=Margin

install_dmg() { # <dmg>
  local dmg=$1 app="/Applications/$APP.app" mount staged home="$HOME/.t3/userdata"
  if pgrep -f "^$app/Contents/MacOS/$APP" >/dev/null; then
    echo "$APP is open. Quit it, then run this again." >&2
    return 1
  fi
  # The fork can be ahead of the official app, which may not open a database the fork upgraded.
  if [ ! -d "$app" ] && [ -f "$home/statev2.sqlite" ]; then
    local backup="$home/statev2.before-margin.sqlite"
    if [ ! -f "$backup" ]; then
      sqlite3 "$home/statev2.sqlite" ".backup '$backup'"
      chmod 600 "$backup"
      echo "Saved a copy of your threads to $backup"
    fi
  fi
  mount=$(mktemp -d)
  staged="/Applications/.$APP.new.app"
  hdiutil attach -quiet -nobrowse -readonly -mountpoint "$mount" "$dmg"
  rm -rf "$staged"
  ditto "$mount/$APP.app" "$staged" || { hdiutil detach -quiet "$mount"; return 1; }
  hdiutil detach -quiet "$mount"
  codesign --verify --deep "$staged"
  rm -rf "$app"
  mv "$staged" "$app"
  echo "Installed $APP $(defaults read "$app/Contents/Info.plist" CFBundleShortVersionString) in /Applications on $(hostname -s)"
}

if [ "${1:-}" = "--dmg" ]; then
  install_dmg "$2"
  exit
fi

host=
[ "${1:-}" = "--to" ] && host=${2:?Usage: install.sh --to <host> [--dmg <file>]}
send_and_install() { # <dmg>
  local remote status=0
  remote=$(ssh "$host" mktemp -d)
  scp -q "$1" "$host:$remote/$APP.dmg"
  scp -q "$0" "$host:$remote/install.sh"
  ssh "$host" "bash $remote/install.sh --dmg $remote/$APP.dmg" || status=$?
  ssh "$host" "rm -rf $remote"
  return $status
}
if [ "${3:-}" = "--dmg" ]; then
  send_and_install "${4:?Usage: install.sh --to <host> --dmg <file>}"
  exit
fi
if [ -n "$host" ]; then machine=$(ssh "$host" uname -m); else machine=$(uname -m); fi
case $machine in
  arm64) arch=arm64 ;;
  x86_64) arch=x64 ;;
  *) echo "Unsupported Mac: $machine" >&2; exit 1 ;;
esac

# A build still in progress has no files yet, so pick the newest release that has this one.
tag=$(gh api "repos/$REPO/releases?per_page=20" \
  --jq "[.[] | select(any(.assets[]; .name == \"$APP-$arch.dmg.sha256\"))] | first | .tag_name // empty")
[ -n "$tag" ] || { echo "No finished build in $REPO. Start one: gh workflow run fork-app.yml -R $REPO" >&2; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
echo "Downloading $tag for $arch"
gh release download "$tag" -R "$REPO" -p "$APP-$arch.dmg*" -D "$work"
(cd "$work" && shasum -a 256 -c "$APP-$arch.dmg.sha256" >/dev/null)

if [ -z "$host" ]; then
  install_dmg "$work/$APP-$arch.dmg"
else
  send_and_install "$work/$APP-$arch.dmg"
fi
