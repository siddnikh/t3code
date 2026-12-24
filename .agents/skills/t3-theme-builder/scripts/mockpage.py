"""Static page content for mock.py: the app's class names and data attributes, with invented data."""
ICON = lambda d, s=16: f'<svg class="lucide" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">{d}</svg>'
PLUS = '<path d="M5 12h14M12 5v14"/>'; SEARCH = '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'
GEAR = '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'
TERM = '<path d="m5 8 5 4-5 4M12 17h7"/>'; UP = '<path d="M12 19V5M6 11l6-6 6 6"/>'; COPY = '<path d="M9 9h11v11H9zM5 15V4h11"/>'
CHECK = '<path d="m5 12 5 5L20 7"/>'; CLIP = '<path d="M12 5v14M5 12h14"/>'; BRANCH = '<path d="M6 4v12M18 9a6 6 0 0 1-6 6H8"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="6" r="2"/>'
DOWN = '<path d="m6 9 6 6 6-6"/>'; DIFF = '<path d="M12 4v8M8 8h8M8 19h8"/>'

ROWS = [
    ("AP", "sample-app", "now", "Rework the session reconnect backoff", True, "Working"),
    ("AP", "sample-app", "4m", "List rows flicker while sorting", False, ""),
    ("DS", "demo-site", "22m", "Export drops the last day", False, "Input"),
    ("DS", "demo-site", "1h", "Move reminders to a cron job", False, ""),
    ("SH", "shop-api", "3h", "Explain blocked dates in calendar", False, ""),
    ("SH", "shop-api", "6h", "Retry uploads after a dropped link", False, "Failed"),
    ("TB", "toolbox", "1d", "Sync the index across machines", False, ""),
    ("TB", "toolbox", "2d", "Weekly view for scheduled jobs", False, ""),
]
MONO = {"AP": "var(--app-theme-accent)", "DS": "var(--app-theme-text-muted)", "SH": "var(--app-theme-update-foreground)", "TB": "var(--app-theme-accent)"}


def row(mono, proj, time, title, active, status):
    st = {"Working": '<span class="text-xs" style="color:var(--update-foreground)">Working</span>',
          "Input": '<span class="text-xs" style="color:var(--warning-foreground)">Needs input</span>',
          "Failed": '<span class="text-xs" style="color:var(--error-foreground)">Failed</span>'}.get(status, f'<span class="text-xs text-secondary-label tabular-nums">{time}</span>')
    cur = 'aria-current="page"' if active else ""
    bg = "bg-sidebar-row-active text-sidebar-foreground" if active else "bg-transparent text-sidebar-foreground hover:bg-sidebar-row-hover"
    return f'''<li data-thread-item="{title}" class="list-none py-0.5"><div role="button" tabindex="0" data-sidebar-row="x" {cur} class="group/sidebar-row relative w-full cursor-pointer overflow-hidden rounded-md text-left outline-none select-none {bg}">
<div class="relative z-10 px-(--sidebar-row-content-inset) py-(--sidebar-content-inset)">
<div class="flex min-w-0 items-center gap-1.5"><span data-slot="project-monogram" class="inline-flex shrink-0 items-center justify-center" style="width:16px;height:16px;color:{MONO[mono]}"><svg viewBox="0 0 16 16" width="16" height="16" style="background:color-mix(in srgb,currentColor 20%,transparent)"><text x="8" y="10.8" text-anchor="middle" fill="currentColor" font-family="Menlo" font-size="8.25" font-weight="700" textLength="12" lengthAdjust="spacingAndGlyphs">{mono}</text></svg></span><span class="min-w-0 flex-1 truncate text-xs text-secondary-label">{proj}</span>{st}</div>
<div class="truncate text-sm" style="margin-top:4px">{title}</div></div></div></li>'''


def button(inner, cls="", style="", attrs=""):
    return f'<button data-slot="button" {attrs} class="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border text-xs {cls}" style="height:28px;padding:0 9px;{style}">{inner}</button>'


def switch(on):
    a = "data-checked" if on else "data-unchecked"
    return f'<span data-slot="switch" {a} role="switch" class="inline-flex h-[calc(var(--thumb-size)+2px)] w-[calc(var(--thumb-size)*2-2px)] shrink-0 items-center rounded-full p-[2px] data-checked:bg-primary data-unchecked:bg-input [--thumb-size:--spacing(4)]" style="--thumb-size:1rem"><span data-slot="switch-thumb" {a} class="block aspect-square h-full rounded-(--thumb-size) bg-background dark:data-unchecked:bg-muted-foreground data-checked:translate-x-[calc(var(--thumb-size)-4px)]"></span></span>'


def msg(role, inner):
    return f'<div class="pb-4 {"group/assistant" if role=="assistant" else ""}" data-timeline-row-id="x" data-timeline-row-kind="message" data-message-role="{role}">{inner}</div>'


def user(text, when):
    return msg("user", f'<div class="group @container flex flex-col items-end gap-1"><div data-user-message-bubble="" class="relative min-w-0 max-w-[80%] rounded-2xl text-message-foreground bg-message" style="padding:8px 14px"><div class="chat-markdown user-message-markdown text-sm"><p>{text}</p></div></div><div class="text-xs text-muted-foreground" style="font-size:11px;padding-top:2px">{when}</div></div>')


TABLE = ('<div class="chat-markdown-table-container"><div data-slot="scroll-area" class="w-full max-w-full">'
         '<div data-slot="scroll-area-viewport" style="overflow:auto"><table><thead><tr><th>Attempt</th>'
         '<th>Delay before the change</th><th>Delay after the change</th><th>Why it matters</th></tr></thead><tbody>'
         '<tr><td>1</td><td>500 ms for every client</td><td>250 to 500 ms</td><td>The first retry spreads out</td></tr>'
         '<tr><td>6</td><td>16 s for every client</td><td>8 to 16 s</td><td>No shared spike after a deploy</td></tr>'
         '<tr><td>9</td><td>128 s for every client</td><td>15 to 30 s</td><td>The ceiling keeps waits short</td></tr>'
         '</tbody></table></div></div></div>')


def assistant(html):
    return msg("assistant", f'<div class="min-w-0 px-1 py-0.5"><div class="chat-markdown text-sm w-full min-w-0 text-foreground">{html}</div></div>')


SPIN = '<span class="inline-block size-3 rounded-full animate-spin" data-round style="border:2px solid var(--border);border-top-color:var(--muted-foreground)"></span>'


def work(items):
    li = "".join(f'<div class="flex items-center gap-2 text-xs text-muted-foreground" style="padding:3px 4px">{ICON(i,14)}<span>{a}</span><span class="truncate" style="opacity:.8">{b}</span></div>' for i, a, b in items)
    li += f'<div class="flex items-center gap-2 text-xs text-muted-foreground" style="padding:3px 4px">{SPIN}<span>Checking types</span><span class="size-2 rounded-full" data-round style="background:var(--success)"></span><span class="size-4 rounded-full" data-round style="background:var(--app-theme-input)"></span></div>'
    # The app wraps a row's activity lines in one block, so they share one box.
    return f'<div data-timeline-row-kind="work" class="pb-4"><div class="pb-2">{li}</div></div>'


s = lambda c, t: f'<span style="color:#{c}">{t}</span>'
KW, FN, TY, NUM, STR, VAR, PAR, OP, PUN, COM, CON = "ff678d", "9d6afb", "d568ea", "68cdf2", "5ecc71", "ffa359", "a3a3a3", "08c0ef", "636363", "737373", "ffd452"
p = lambda t: s(PUN, t)
CODE = f'''{s(COM,"// Full jitter over half the window, capped at 30 s")}
{s(KW,"export function")} {s(FN,"nextDelay")}{p("(")}{s(PAR,"attempt")}{p(":")} {s(TY,"number")}{p(") {")}
  {s(KW,"const")} {s(VAR,"ceiling")} {s(OP,"=")} {s(VAR,"Math")}{p(".")}{s(FN,"min")}{p("(")}{s(CON,"MAX_DELAY_MS")}{p(",")} {s(CON,"BASE_DELAY_MS")} {s(OP,"*")} {s(NUM,"2")} {s(OP,"**")} {s(VAR,"attempt")}{p(");")}
  {s(KW,"return")} {s(VAR,"Math")}{p(".")}{s(FN,"round")}{p("(")}{s(VAR,"ceiling")} {s(OP,"/")} {s(NUM,"2")} {s(OP,"+")} {s(VAR,"Math")}{p(".")}{s(FN,"random")}{p("() * (")}{s(VAR,"ceiling")} {s(OP,"/")} {s(NUM,"2")}{p("));")}
{p("}")}

{s(VAR,"socket")}{p(".")}{s(FN,"on")}{p("(")}{s(STR,'"close"')}{p(", () => {")}
  {s(KW,"if")} {p("(")}{s(VAR,"session")}{p(".")}{s(VAR,"revoked")}{p(")")} {s(KW,"return")}{p(";")}
  {s(VAR,"timer")} {s(OP,"=")} {s(FN,"setTimeout")}{p("(")}{s(VAR,"connect")}{p(",")} {s(FN,"nextDelay")}{p("(")}{s(VAR,"attempt")}{s(OP,"++")}{p("));")}
{p("});")}'''
CODEBLOCK = f'<div dir="ltr" class="chat-markdown-codeblock my-[0.65rem] text-start overflow-hidden rounded-lg border border-border/70 bg-secondary leading-snug dark:border-transparent dark:bg-input/32" data-language="ts"><div class="chat-markdown-codeblock-header flex items-center justify-between gap-2 pt-1.5 pr-1.5 pb-0 pl-3 select-none"><span class="inline-flex min-w-0 items-center gap-1.5 font-mono text-2xs">src/session/reconnect.ts</span><span style="padding:3px;display:flex">{ICON(COPY,14)}</span></div><pre style="padding:12px 14px;overflow:auto"><code class="font-mono text-xs" style="line-height:1.65">{CODE}</code></pre></div>'

LONG = [
    user("Clients all reconnect at the same moment after a deploy and knock the server over, and the dashboards show one tall spike every time we ship. Can you fix the backoff so they spread out, without making anyone wait for minutes?", "09:41"),
    work([(SEARCH, "Searched", "reconnect, backoff in src/session"), (TERM, "Ran", "bun test src/session")]),
    assistant(f'''<h2>Reconnect backoff</h2><h3>What was wrong</h3><p>Every client used the same delay: <code>500 * 2 ** attempt</code>. After a deploy they all closed together, so they all retried together. I added jitter and a ceiling, and a revoked session now <strong>stops retrying</strong> instead of looping.</p>{TABLE}{CODEBLOCK}<ul><li>Retries spread across half the delay window, so 4,000 clients no longer land in one second.</li><li>The delay tops out at 30 seconds.</li><li>The new tests in <code>reconnect.test.ts</code> pass. See the <a href="#">backoff notes</a> for the numbers.</li></ul>'''),
    user("Good. Does the counter reset once a connection holds?", "09:47"),
    assistant("<p>Yes, but only after the socket has stayed open for 10 seconds. A connection that drops straight away keeps its place in the backoff, which stops a crash loop from hammering the server.</p>"),
]

MENU = '''<div data-slot="menu-popup" class="dropdown-glass relative flex rounded-lg outline-none" style="position:absolute;left:0;bottom:calc(100% + 14px);width:230px;z-index:60"><div class="w-full p-1">''' + "".join(
    f'<div class="flex items-center gap-2 rounded-sm text-sm" style="padding:6px 8px;{"background:var(--accent);color:var(--accent-foreground)" if hi else "color:var(--foreground)"}"><span style="flex:1">{n}</span>{x}</div>'
    for n, hi, x in (("Claude Opus 5.6", True, ICON(CHECK, 14)), ("Claude Sonnet 5.6", False, ""), ("Claude Haiku 5.5", False, ""))) + "</div></div>"


def composer(menu, text):
    ph = text or '<span class="text-placeholder">Ask for changes, or type / for commands</span>'
    return f'''<div data-chat-composer-stack="true" class="group/composer-stack pointer-events-auto relative z-10 mx-auto w-full max-w-(--chat-content-max-width)"><div data-slot="composer-shell" class="group/composer-surface relative"><div data-slot="composer-host" class="relative z-10 w-full rounded-2xl"><form data-chat-composer-form="true" class="mx-auto w-full min-w-0 max-w-(--chat-content-max-width)" onsubmit="return false">
<div data-chat-composer-surface="true" class="relative"><div style="padding:14px 18px 6px"><div class="relative"><div class="composer-tiptap -m-1 block min-h-[round(up,calc(2lh+--spacing(2)),1px)] overflow-y-auto p-1 whitespace-pre-wrap bg-transparent leading-relaxed text-foreground focus:outline-none text-sm" contenteditable="true" role="textbox">{ph}</div></div></div>
<div class="flex min-w-0 flex-nowrap items-center overflow-visible px-2 pb-2" style="gap:4px;position:relative">{menu}{button("Model "+ICON(DOWN,12),"border-transparent text-muted-foreground")}{button("High","border-transparent text-muted-foreground")}{button("Full access","border-transparent text-muted-foreground")}<span style="flex:1"></span><button type="submit" class="flex size-8 shrink-0 items-center justify-center rounded-full bg-message-action text-message-action-foreground hover:bg-message-action-hover disabled:opacity-64">{ICON(UP,16)}</button></div></div></form></div><div data-slot="composer-context-strip" class="surface-glass relative flex w-full items-center gap-2 overflow-x-clip px-2 pt-2 text-muted-foreground text-xs"><span>Current checkout</span><span style="flex:1"></span><span>main</span></div></div></div>'''


TERMINAL = '''<aside data-thread-terminal-drawer="true" class="shrink-0 border-t" style="height:128px;background:var(--terminal-background);color:var(--terminal-foreground);padding:10px 16px;font:12px/1.6 ui-monospace,Menlo,monospace;white-space:pre;position:relative;z-index:30"><span style="color:var(--app-theme-accent)">sample-app</span> <span style="color:var(--app-theme-placeholder)">fix/reconnect-jitter</span> $ bun test src/session
<span style="color:var(--app-theme-update-foreground)">pass</span>  reconnect.test.ts &gt; spreads retries across the window
<span style="color:var(--app-theme-update-foreground)">pass</span>  reconnect.test.ts &gt; stops after the session is revoked
 14 pass, 0 fail  [312ms]
<span style="color:var(--app-theme-accent)">sample-app</span> <span style="color:var(--app-theme-placeholder)">fix/reconnect-jitter</span> $ <span style="background:var(--app-theme-terminal-cursor)">&nbsp;</span></aside>'''

SIDE = f'''<div data-slot="sidebar" class="text-sidebar-foreground shrink-0" style="width:264px;height:100%"><div data-slot="sidebar-inner" data-sidebar="sidebar" class="flex h-full w-full flex-col bg-sidebar surface-grain">
<div class="flex items-center gap-2" style="height:52px;padding:0 16px 0 82px"><span style="font-size:11px;color:var(--sidebar-muted-foreground);flex:1;text-align:right">{ICON(SEARCH,16)}</span>{ICON(PLUS,16)}</div>
<ul style="padding:4px 8px;flex:1;overflow:hidden;margin:0">{"".join(row(*r) for r in ROWS)}</ul>
<div class="flex items-center gap-2 text-sm" style="padding:14px 18px;color:var(--sidebar-muted-foreground)">{ICON(GEAR,16)}Settings</div></div></div>'''

DIALOG = f'''<div style="position:fixed;inset:0;background:rgb(4 4 10 / 60%);z-index:80;display:flex;align-items:center;justify-content:center"><div data-slot="dialog-popup" class="dialog-glass relative rounded-2xl text-popover-foreground" style="width:460px;padding:22px"><div class="text-lg font-semibold">Discard this worktree?</div><p class="text-sm text-muted-foreground" style="margin:8px 0 14px">The branch fix/reconnect-jitter has 2 commits that were never pushed. Discarding removes them from this computer.</p>
<div class="flex items-center gap-3 text-sm" style="margin-bottom:12px">{switch(True)}Keep the branch</div>
<span class="relative inline-flex w-full border border-input bg-background text-sm" style="margin-bottom:12px"><input data-slot="input" class="w-full bg-transparent outline-none" style="padding:7px 10px" value="fix/reconnect-jitter"></span>
<div style="background:var(--app-theme-error-surface);color:var(--error-foreground);padding:8px 12px;margin-bottom:16px" class="text-sm">2 unpushed commits will be lost.</div>
<div class="flex justify-end gap-2">{button("Cancel","border-border")}{button("Discard worktree","","background:var(--error);color:var(--app-theme-accent-foreground);border-color:transparent")}</div></div></div>'''


CARD = '<div style="position:absolute;right:20px;top:20px;width:17.5rem;z-index:25"><div data-thread-details-card="true" class="overflow-hidden rounded-2xl text-sm" style="padding:14px 16px">' + "".join(
    f'<div class="flex items-center" style="padding:5px 0"><span class="text-muted-foreground" style="flex:1">{a}</span><span style="color:{c}">{b}</span></div>' for a, b, c in (
        ("Branch", "fix/reconnect-jitter", "inherit"), ("Changes", "+48 -12", "var(--update-foreground)"), ("Pull request", "#214 open", "inherit"), ("Checks", "3 passing", "var(--update-foreground)"))) + "</div></div>"


def settings():
    rows = "".join(f'<div class="flex items-center text-sm" style="padding:14px 18px;border-bottom:1px solid var(--border)"><span style="flex:1"><span style="display:block">{a}</span><span class="text-muted-foreground text-xs">{b}</span></span>{c}</div>' for a, b, c in (
        ("Theme", "Applies to every window on this computer", '<span data-slot="select-trigger" tabindex="0" class="relative inline-flex items-center border border-input bg-background text-sm" style="padding:5px 10px;gap:10px">__NAME__ ' + ICON(DOWN, 14) + "</span>"),
        ("Keep the Mac awake", "While an agent is working", switch(False)),
        ("Notify when a thread needs input", "Banner and sound", switch(True)),
        ("Terminal font size", "Used in the drawer and the side panel", '<span class="inline-flex border border-input bg-background" style="width:70px"><input data-slot="input" class="w-full bg-transparent outline-none" style="padding:5px 10px" value="13"></span>')))
    return f'<div class="flex bg-background text-foreground" style="width:100vw;height:100vh">{SIDE}<div data-settings-page-scroll="true" style="flex:1;overflow:auto;padding:56px 0"><div style="max-width:720px;margin:auto"><h1 class="text-lg font-semibold" style="margin-bottom:18px">Appearance</h1><div class="bg-card" style="border:1px solid var(--border)">{rows}</div></div></div></div>'


def page(mode):
    if mode == "settings":
        return settings()
    empty = mode == "empty"
    msgs = "" if empty else "".join(LONG)
    menu = MENU if mode == "menu" else ""
    head = "New thread" if empty else "Rework the session reconnect backoff"
    comp = composer(menu, "" if mode != "typing" else "Now add a metric for how many retries each client makes")
    if empty:
        overlay = f'<div data-chat-composer-overlay="true" class="pointer-events-none absolute inset-0 z-20 flex flex-col" style="justify-content:center"><div class="chat-composer-lane w-full"><div class="mx-auto flex w-full max-w-5xl flex-col items-center" style="margin-bottom:20px"><div class="w-full"><h1 class="w-full text-center font-normal" style="font-size:24px">What should we build in sample-app?</h1></div><p class="mt-2 flex h-6 w-full items-center justify-center text-sm"><button class="pointer-events-auto text-muted-foreground">or start without a project</button></p></div>{comp}</div></div>'
    else:
        overlay = f'<div data-chat-composer-overlay="true" class="pointer-events-none absolute inset-x-0 bottom-0 z-20 pt-1.5"><div class="chat-composer-lane w-full">{comp}<div style="height:20px"></div></div></div>'
    tip = "" if mode != "menu" else '<div data-slot="tooltip-popup" class="relative flex rounded-md border bg-popover text-xs" style="position:fixed;right:20px;top:50px;z-index:90"><div class="min-w-0 px-2 py-1">Open the diff for this thread</div></div>'
    return f'''<div class="flex bg-background text-foreground" style="width:100vw;height:100vh;overflow:hidden">{SIDE}
<div data-chat-column="true" class="relative flex min-h-0 min-w-0 flex-1 flex-col bg-background">
<header data-chat-header="true" class="relative bg-background drag-region flex h-[var(--workspace-topbar-height)] min-h-[var(--workspace-topbar-height)] shrink-0 items-center px-3 sm:px-5" style="gap:10px"><span class="truncate text-sm font-medium" style="flex:1">{head}</span>{button(ICON(BRANCH,14)+"fix/reconnect-jitter",attrs="data-toolbar-control")}{button(ICON(TERM,14),attrs="data-toolbar-control data-pressed")}{button(ICON(DIFF,14)+"Diff",attrs="data-toolbar-control")}</header>
<div data-chat-canvas="true" class="relative flex min-h-0 min-w-0 flex-1 flex-col" style="--chat-lane-inset-end:{"310px" if mode=="typing" else "0px"}">{CARD if mode=="typing" else ""}<div data-workspace-area="conversation" class="relative flex min-h-0 flex-1 flex-col bg-background"><div class="messages-timeline-scroll" style="overflow-y:auto;height:100%;padding-top:24px;padding-bottom:190px;padding-inline:calc(3rem + var(--chat-lane-inset-start,0px)) calc(3rem + var(--chat-lane-inset-end,0px))"><div class="chat-content-lane">{msgs}</div></div></div>{overlay}</div>
{"" if empty or mode in ("typing","closed") else TERMINAL}</div></div>{tip}{DIALOG if mode=="dialog" else ""}'''
