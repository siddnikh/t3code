# siddnikh's fork of T3 Code

> **Unofficial.** This is a personal fork based on the [T3 Code](https://github.com/pingdotgg/t3code) source code. It is not affiliated with, endorsed by, or maintained by T3 Tools, Inc. For the official app, its downloads, and support, go to [pingdotgg/t3code](https://github.com/pingdotgg/t3code) and read [its README](../README.md).

I'm [siddnikh](https://github.com/siddnikh). I like to stay on one screen and stay engaged while agents work, so I'm adding the things I keep leaving the app to look at. Everything here is built to suit how I work. If it suits you too, use it.

<img src="./readme/fork-widgets.png" width="360" alt="Clock, usage limits, focus timer, and agent activity widgets stacked beside the chat" />

## What this fork adds

### Chat widgets

A wide window leaves empty space on both sides of the chat. This fork puts widgets there.

- **Built in:** threads waiting on you, running agents, usage limits for every subscription as concentric rings, the current thread, linked pull requests, upcoming scheduled tasks, a focus timer, quick notes, a clock, agent pulse, and the open provider's limits.
- **Your own, as JSON:** a small file that lists what to show. The app draws it itself, so it is almost free. [Agent pulse](../docs/user/chat-widgets/agent-pulse.json) and [Limits](../docs/user/chat-widgets/limits.json) are examples.
- **Your own, as HTML:** for buttons and your own logic, in a sandboxed page whose network requests are blocked. It is still code, so only add ones you trust. [Focus timer](../docs/user/chat-widgets/focus-timer.html) is an example.

They are off until you add them from the library in **Settings → Widgets**, which groups them by category, previews each one, and adds it to the left or right in one click. They hide when the window is too narrow or another panel needs the room, and they never squeeze the chat. They stay loaded while you open and switch chats, so a running timer keeps running, and a stack taller than the window scrolls. How to write one: [Chat widgets](../docs/user/chat-widgets.md).

### Theme gallery

**Settings → Appearance** opens with a card for each of my themes, showing a screenshot. I can preview one on the chat itself, step through the others, and then keep it or go back. The screenshots are read from your own themes folder, as `<id>.preview.png` beside the theme file, and none are part of this repository. Any published theme with a screenshot gets a card. How to set one up: [Theme gallery](../docs/user/appearance.md#theme-gallery).

Its memory cost has not been measured. A screenshot is downloaded when its card scrolls into view, shrunk to 640 pixels wide, and kept until the app closes.

### Make a theme

The [theme builder skill](../.agents/skills/t3-theme-builder/SKILL.md) turns a reference picture into a theme: animated pixel art, matching colours, and checks for layout, contrast and motion. Point a coding agent at it with a picture. A theme you publish must be an original drawing, and the checks cannot decide that for you, so compare it with your reference yourself.

Themes can ship still, calm and lively versions of their background. A slider in **Settings → Appearance** picks which one plays, and **Freeze** beside it holds any theme's wallpaper completely still.

## What it costs, and what you get back

The memory and CPU cost of the built-in widgets added after the first three (and of the ring version of usage limits) has **not been measured**. The figures below are for the earlier set.

Approximate, measured on one Intel Mac mini on an idle thread. "Whole app" is every process of the installed Mac app added up, the middle of five runs. It moves by about 15 MB from run to run, so only the HTML row stands clearly above the noise. "Chat page only" is the same page in headless Chromium, the middle of three runs.

| Setup              | Whole app | Chat page only | Extra idle CPU |
| ------------------ | --------- | -------------- | -------------- |
| Widgets off        | 733 MB    | 212 MB         | none           |
| 3 built-in widgets | 741 MB    | 220 MB         | not measurable |
| 6 JSON widgets     | 743 MB    | 218 MB         | not measurable |
| 6 HTML widgets     | 797 MB    | 253 MB         | not measurable |

In the app runs, five of the six HTML widgets fit in the window. One that has not been on screen yet is not loaded.

- **Download:** about 7 KB compressed for all the widget files together, loaded only when a widget is shown. The code that places them is part of the main app and is not counted here.
- **Agent usage:** none. Widgets show data the app already has, and never call a model.
- **In return:** the time, what is left of your limits, which agents are running or waiting on you, and a focus timer, without leaving the thread.

How it stays light:

- With no widgets placed, the client does no widget work beyond checking that the layout is empty.
- JSON widgets have no page, script, or download of their own.
- HTML widgets load when the app is idle and are paused while out of view. Ones without controls are unloaded after five minutes out of view.
- The widgets folder is watched through file system events, not polled.

## The app

The fork builds into its own Mac app, called **Margin**, with its own name and icon. It installs beside the official app and opens the same threads, because both use `~/.t3`. Only one of them can be open at a time.

- **Built for free:** [`fork-app.yml`](./workflows/fork-app.yml) builds it for Apple silicon and Intel on GitHub's standard Mac runners and publishes both on the [releases page](https://github.com/siddnikh/t3code/releases). The builds are unofficial and not signed or notarized by Apple, so macOS blocks the first launch until you choose **Open Anyway** in **System Settings → Privacy & Security**.
- **Built by hand:** after `vp i`, run [`scripts/fork/build-app.sh`](../scripts/fork/build-app.sh). It takes about 5 minutes on my Mac mini. `ARCH=arm64` or `ARCH=x64` builds for the other kind of Mac. GitHub often has no Apple silicon Mac free; the workflow then builds that one on an Intel Mac, where it cannot be opened before publishing.
- **Install or update:** [`scripts/fork/install.sh`](../scripts/fork/install.sh), or `install.sh --to <host>` for another Mac over SSH. Add `--dmg <file>` to install a file you built. The first install saves a copy of your threads first.

What differs from the official app:

- Margin can be newer than your official app and upgrade the threads database. The official app then refuses to open it until you update that app to a version with the same database changes.
- It has no Apple certificate, so it cannot update itself, and macOS may ask for your login password the first time you open it after an update. Choose **Always Allow**.
- Saved connections to other machines are its own, so add them once in Margin.
- T3 Connect is built in, using the public settings official releases use. Signing in from Margin itself has not been tested.
- Some sentences in the app still say "T3 Code".

To run it from source instead, with [Vite+](https://viteplus.dev/guide/):

```bash
git clone https://github.com/siddnikh/t3code.git
cd t3code
vp i
vp run dev:desktop
```

[Development](../docs/operations/00_development.md) covers everything else.

## Staying up to date with T3 Code

`main` is the latest T3 Code plus the additions above. [`scripts/fork/sync.sh`](../scripts/fork/sync.sh) merges upstream, runs the format, lint, and type checks and most of the widget unit tests, and pushes only if they pass. Clashing translation files are merged automatically. After a push it starts a new app build. It runs nightly on my Mac. If anything else conflicts or a check fails, nothing is pushed and I get a notification.

The additions are kept in their own files where possible, and this page lives in `.github/` so it never conflicts with the upstream README.

## Next

More is planned for this fork. The open items so far:

- Sign the app, so it can update itself and stops asking for the password.
- Replace the remaining mentions of T3 Code inside the app.

## Suggestions and contributions

Always welcome. Open a pull request, or share the widget you made. Small and light wins: if a change costs memory or CPU, say how much. Problems that also happen in the official app belong [upstream](https://github.com/pingdotgg/t3code/issues).

The source is [MIT licensed](../LICENSE). T3 Code's name and logos belong to T3 Tools, Inc.; see [TRADEMARK.md](../TRADEMARK.md).
