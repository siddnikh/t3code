# siddnikh's fork of T3 Code

> **Unofficial.** This is a personal fork based on the [T3 Code](https://github.com/pingdotgg/t3code) source code. It is not affiliated with, endorsed by, or maintained by T3 Tools, Inc. For the official app, its downloads, and support, go to [pingdotgg/t3code](https://github.com/pingdotgg/t3code) and read [its README](../README.md).

I'm [siddnikh](https://github.com/siddnikh). I like to stay on one screen and stay engaged while agents work, so I'm adding the things I keep leaving the app to look at. Everything here is built to suit how I work. If it suits you too, use it.

<img src="./readme/fork-widgets.png" width="360" alt="Clock, usage limits, focus timer, and agent activity widgets stacked beside the chat" />

## What this fork adds

### Chat widgets

A wide window leaves empty space on both sides of the chat. This fork puts widgets there.

- **Built in:** a clock, the current thread, and the current provider's usage limits.
- **Your own, as JSON:** a small file that lists what to show. The app draws it itself, so it is almost free. [Agent pulse](../docs/user/chat-widgets/agent-pulse.json) and [Limits](../docs/user/chat-widgets/limits.json) are examples.
- **Your own, as HTML:** for buttons and your own logic, in a sandboxed page whose network requests are blocked. It is still code, so only add ones you trust. [Focus timer](../docs/user/chat-widgets/focus-timer.html) is an example.

They are off until you add them in **Settings → Appearance → Chat widgets**. They hide when the window is too narrow or another panel needs the room, and they never squeeze the chat. How to write one: [Chat widgets](../docs/user/chat-widgets.md).

### Theme gallery

**Settings → Appearance** opens with a card for each of my themes, showing a screenshot. Choosing one switches to it. The screenshots are read from your own themes folder, as `<id>.preview.png` beside the theme file, and none are part of this repository. Any published theme with a screenshot gets a card. How to set one up: [Theme gallery](../docs/user/appearance.md#theme-gallery).

Its memory cost has not been measured. Screenshots are fetched only while the settings page is open.

## What it costs, and what you get back

Approximate, measured on one Intel Mac mini with a production build in headless Chromium at 1920 × 1400, on an idle thread. Each figure is the middle of three runs. The desktop app was not measured separately.

| Setup              | App window memory | Extra  | Extra idle CPU |
| ------------------ | ----------------- | ------ | -------------- |
| Widgets off        | 212 MB            | none   | none           |
| 3 built-in widgets | 220 MB            | ~8 MB  | not measurable |
| 6 JSON widgets     | 218 MB            | ~6 MB  | not measurable |
| 6 HTML widgets     | 253 MB            | ~41 MB | not measurable |

- **Download:** about 7 KB compressed for all the widget files together, loaded only when a widget is shown. The code that places them is part of the main app and is not counted here.
- **Agent usage:** none. Widgets show data the app already has, and never call a model.
- **In return:** the time, what is left of your limits, which agents are running or waiting on you, and a focus timer, without leaving the thread.

How it stays light:

- With no widgets placed, the client does no widget work beyond checking that the layout is empty.
- JSON widgets have no page, script, or download of their own.
- HTML widgets load when the app is idle and are paused while out of view. Ones without controls are unloaded after five minutes out of view.
- The widgets folder is watched through file system events, not polled.

## Run it

You need [Vite+](https://viteplus.dev/guide/).

```bash
git clone https://github.com/siddnikh/t3code.git
cd t3code
vp i
vp run dev:desktop
```

This fork publishes no downloads. [Development](../docs/operations/00_development.md) covers everything else.

## Staying up to date with T3 Code

`main` is the latest T3 Code plus the additions above. [`scripts/fork/sync.sh`](../scripts/fork/sync.sh) merges upstream, runs the format, lint, and type checks and most of the widget unit tests, and pushes only if they pass. Clashing translation files are merged automatically. It runs nightly on my Mac. If anything else conflicts or a check fails, nothing is pushed and I get a notification.

The additions are kept in their own files where possible, and this page lives in `.github/` so it never conflicts with the upstream README.

## Next

More is planned for this fork. The open items so far:

- Make every widget reachable when a stack is taller than the window.
- Keep HTML widgets loaded when you open a new chat. Today that reloads them.
- Translate the widget settings. They show in English in every language.
- Measure the desktop app itself, not only the browser.

## Suggestions and contributions

Always welcome. Open a pull request, or share the widget you made. Small and light wins: if a change costs memory or CPU, say how much. Problems that also happen in the official app belong [upstream](https://github.com/pingdotgg/t3code/issues).

The source is [MIT licensed](../LICENSE). T3 Code's name and logos belong to T3 Tools, Inc.; see [TRADEMARK.md](../TRADEMARK.md).
