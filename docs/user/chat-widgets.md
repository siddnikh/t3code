# Chat widgets

On a wide window, the chat leaves empty space on its left and right. Chat widgets fill that space with small things you want in view: what is waiting on you, what is running, your usage limits, or widgets you write yourself. They are available on web and desktop, not on mobile.

## Turn on widgets

Open **Settings → Widgets**, or search for **Chat widgets** in the command palette, and add widgets from the library to the left or right side. The library is grouped by category, shows a preview of each widget, and can be filtered. Each side holds up to six. Your arrangement is saved per device or browser.

No widgets are on by default. Widgets never push or narrow the chat: they hide while the window is too narrow or another panel needs the space. When a stack is taller than the window, scroll with the pointer over one of its widgets, or press Tab until the stack is outlined and use the arrow keys. Otherwise, scrolling over widgets scrolls the chat.

## Built-in widgets

| Widget         | What it shows                                                    |
| -------------- | ---------------------------------------------------------------- |
| Waiting on you | Threads that need an answer or an approval. Click one to open it |
| Running agents | Threads working now, and how long each has been going            |
| Usage limits   | A ring for every subscription across your connected machines     |
| Agent pulse    | How many threads are running or waiting, and this thread's state |
| Limits         | Bars for what is left on the open thread's provider only         |
| Thread         | The open thread's status, model, and branch                      |
| Pull requests  | Open pull requests linked to your threads, with their checks     |
| Coming up      | The next scheduled tasks                                         |
| Focus timer    | 25 minutes of focus and a 5 minute break                         |
| Quick notes    | A scratchpad kept on this device                                 |
| Clock          | The time and date                                                |

**Usage limits** draws one ring per account, so two logins of the same agent get one each. Each ring shows that account's general limit closest to running out; the legend under the rings numbers them from the outside in, names that limit, and lists the account's other limits. A model's own allowance does not decide the ring. Signed-out accounts and accounts that report nothing have a dashed ring. The first five accounts get rings; any more are listed only. The figures follow the used or left choice on the [Usage page](./usage.md).

The focus timer keeps its time when you switch threads, hide the widget, or reload. It does not play a sound or notify you when it ends.

## Write your own widget

A custom widget is one file in the `widgets` folder next to `themes` on your primary environment, meaning the server serving your web app or the desktop app's local environment: `~/.t3/userdata/widgets/` (or `widgets/` under your custom state directory). A development build uses its own folder: `~/.t3/dev/widgets/`, or `.t3/userdata/widgets/` inside a linked Git worktree. The widget then appears in the library under **Your widgets**, and saving the file again updates it. Widgets from remote connections are not listed. Neither are symlinked files, files past the first 32, or files past 2 MB in total. You can also ask an agent running on that machine to write one for you.

There are two kinds:

| File          | Use it for                                                  | Cost                                                                             |
| ------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `<name>.json` | Showing thread, activity, and usage values. **Start here.** | T3 Code draws it like a built-in widget: no page, no script, nothing to download |
| `<name>.html` | Buttons, typing, drawing, or your own logic                 | A sandboxed page of its own, loaded when the app is idle                         |

The filename without its ending is the widget's ID: up to 48 lowercase letters, digits, and hyphens, starting with a letter or digit. If both `clock.json` and `clock.html` exist, the `.json` file is used.

## JSON widgets

Up to 8 KB. `name` is up to 48 characters. `view` is a list of up to 24 blocks, drawn from top to bottom:

```json
{
  "name": "Branch",
  "view": [
    { "type": "text", "text": "{thread.title}", "fallback": "No thread open", "tone": "muted" },
    {
      "type": "row",
      "children": [
        { "type": "dot" },
        { "type": "text", "text": "{thread.branch}", "mono": true, "grow": true },
        { "type": "elapsed" }
      ]
    }
  ]
}
```

| Block     | Fields                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `text`    | `text`, and optionally `fallback`, `size` (`small`, the default, or `large`), `tone`, `mono`, and `grow` to take a row's spare width |
| `stat`    | `value` in large type above a `label`                                                                                                |
| `dot`     | Optional `tone`. Follows the thread's status by default                                                                              |
| `elapsed` | How long the current turn has been running. Left out while the thread is idle                                                        |
| `bar`     | `percent`: `item.usedPercent` or `item.leftPercent`, and an optional `tone`. Only inside `usage`                                     |
| `row`     | `children`: up to 8 of the blocks above, side by side                                                                                |
| `divider` | A line across the widget                                                                                                             |
| `usage`   | `children`: up to 8 of the blocks above (not `divider`), repeated for each usage limit of the open thread's provider                 |

A `tone` is `default`, `muted`, `primary`, `warning`, `destructive`, or `status`, which follows the thread's status. Colors come from your theme.

Each text can be up to 200 characters and can include these values: `{thread.title}`, `{thread.status}`, `{thread.provider}`, `{thread.model}`, `{thread.branch}`, `{activity.running}`, and `{activity.waiting}`. Inside `usage` there are also `{item.label}`, `{item.usedPercent}`, and `{item.leftPercent}`. `{thread.status}` reads Idle, Working, Needs you, or Failed. When a value is missing, `fallback` is shown, or the line is left out.

A file with an unknown block or value is not listed, and the reason is written to the server log.

## HTML widgets

A single HTML file, up to 256 KB. Start with a manifest that names the widget:

```html
<meta name="t3-widget" content='{"name":"Branch","height":64}' />
<body>
  <p id="branch">No branch</p>
  <script>
    t3widget.onSnapshot((snapshot) => {
      document.body.style.color = snapshot.palette.foreground;
      document.body.style.colorScheme = snapshot.appearance;
      document.getElementById("branch").textContent = snapshot.thread?.branch ?? "No branch";
    });
  </script>
</body>
```

| Manifest field | Meaning                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------- |
| `name`         | Required. Up to 48 characters.                                                                     |
| `height`       | Optional fixed height, a whole number from 48 to 960. Without it, the widget sizes to its content. |
| `interactive`  | Optional. Set to `true` if the widget needs clicks or typing.                                      |

Widgets ignore the pointer unless they are `interactive`, so that scrolling over them still scrolls the chat, or the stack when it is taller than the window.

A widget keeps running while you open and switch chats: it gets the new thread in its next snapshot and is not reloaded.

### Read what is happening

`t3widget.onSnapshot(callback)` gives your widget a snapshot, and calls again when something in it changes.

| Snapshot field | Contents                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| `version`      | `1`                                                                                                             |
| `appearance`   | `"light"` or `"dark"`                                                                                           |
| `palette`      | Your theme's colors by name, such as `background`, `foreground`, `primary`, `muted-foreground`, and `border`    |
| `thread`       | `null` when there is no thread. Otherwise `title`, `status`, `provider`, `model`, `branch`, and `turnStartedAt` |
| `usage`        | A list of limits, each with `label`, `usedPercent`, and `resetsAt`                                              |
| `activity`     | `running` and `waiting`: how many threads are in each state across your connected environments                  |

A thread's `status` is `"idle"`, `"running"`, `"waiting"`, or `"error"`. `provider`, `model`, `branch`, `turnStartedAt`, `usedPercent`, and `resetsAt` can be `null`. Times are ISO 8601 strings.

Set `color-scheme` from `appearance` on `body`, as the example above does, so buttons and inputs match. Setting it to dark on `html` instead puts an opaque box behind the widget.

Thread titles and branch names are free text, so put them on the page with `textContent`, not `innerHTML`.

### While hidden

T3 Code pauses a widget that can't be seen: `setTimeout`, `setInterval`, `requestAnimationFrame`, and CSS animations are held, and continue when it shows again. It gets no new snapshots meanwhile, and receives the latest one when it shows. Work out elapsed time from `Date.now()` rather than by counting ticks.

`t3widget.onVisibility(callback)` passes `false` when your widget is hidden and `true` when it shows again, so you can bring it up to date at once.

A widget that is not `interactive` is unloaded after five minutes out of view, such as while Settings is open or the window is too narrow, and loaded again from the start when it returns.

### What widgets can't do

A widget runs in a sandbox. Its network requests are blocked, and it can't navigate to another page, can't reach T3 Code or your files, and has no storage: `localStorage` and cookies don't work, and anything it remembers is lost when it reloads. A widget is code that may come from someone else or from an agent, and these limits keep it from sending your thread details anywhere or acting in your name. The snapshot is the only information it receives. This is strong protection, not a guarantee: browsers have features, such as WebRTC, that no page policy fully controls. As with any code, only add widgets from people you trust.

Include scripts, styles, images, and fonts in the file itself. Fonts must be `data:` URLs, and images `data:` or `blob:` URLs.

## Examples

These are in the library already, so you don't need the files to use them. The library's Focus timer is built into the app and replaces the HTML one. Copy a file into your `widgets` folder under a new name as a starting point for your own:

- [Focus timer](./chat-widgets/focus-timer.html) is an interactive 25/5 minute pomodoro that keeps time while hidden.
- [Agent pulse](./chat-widgets/agent-pulse.json) shows how many threads are running or waiting, and the current thread's status.
- [Limits](./chat-widgets/limits.json) shows what is left of the current provider's usage limits.
