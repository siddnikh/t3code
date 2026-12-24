# Technical reference

The `t3_theme_read` tool (available to agents running inside T3 Code) returns the current list of colour roles, stable selectors and limits. It wins over this file if they differ, because the app changes between releases.

## Files

A theme lives in the server's themes folder, by default `~/.t3/userdata/themes/` (or `$T3CODE_HOME/userdata/themes/`):

| File                                    | What it is                                          |
| --------------------------------------- | --------------------------------------------------- |
| `<id>.json`                             | name, appearance, canvas, accent, colors, css       |
| `<id>.webp`, `.png`, `.jpg`, `.jpeg`    | background image; if several exist, that order wins |
| `<id>.preview.webp` (or png, jpg, jpeg) | screenshot for a theme gallery                      |

The gallery screenshot is read only by builds that have a theme gallery. Stock builds ignore the file, and it is harmless there.

## Limits

- id: `^[a-z0-9][a-z0-9-]{0,47}$`, and not `system`, `light` or `dark`.
- CSS: at most 100,000 characters. No `@import`, no `image-set()`, and `url()` only with `data:` or `#id`. Disallowed declarations are dropped.
- Images: at most 16 MB each.
- At most 32 theme files, and 2 MB of theme JSON in total. Embedded fonts and data URIs eat this.
- Themes apply to web and desktop. Mobile does not use them.

## Colour roles

Colours go in `colors`; `canvas` and `accent` alone derive a palette, but set every role for a finished theme. `build_theme.py` fills all of them from a short palette. Roles that matter most to readability: `text`, `textMuted`, `secondaryLabel`, `placeholder`, `messageForeground` on `messageSurface`, `codeForeground` on `codeBackground`, `sidebarForeground` and `sidebarMutedForeground` on `sidebar` and `sidebarRowActive`, and the error, warning and update foreground and surface pairs. Aim for 4.5:1 or better on all text.

The terminal text, file tree and diff internals cannot be reached by CSS; only colour roles change them.

## Stable selectors

Other class names change between releases.

- `[data-workspace-area="conversation"]` the chat area behind messages: where the art goes
- `[data-chat-header]`, `[data-slot="sidebar-inner"]`, `[data-thread-item]`
- `[data-timeline-row-kind]`, `[data-message-role]`, `[data-user-message-bubble]`, `.chat-markdown`, `.chat-markdown-codeblock`
- `[data-chat-composer-form]`, `[data-slot="composer-host"]`, `.composer-tiptap`
- `[data-settings-page-scroll]`, `[data-thread-details-card]`, `[data-thread-terminal-drawer]`
- `[data-slot="button" | "input" | "switch" | "select-trigger" | "dialog-popup" | "popover-popup" | "menu-popup" | "tooltip-popup"]`

The app's own rules can be more specific than yours. Add `!important` when a rule has no effect.

## The background recipe

`assets/backdrop.css` is filled in by `build_theme.py`. What it does and why:

- **No panel.** The art is the background of the conversation area with nothing between it and the chat.
- **Solid text boxes that take no room.** Box blocks, not replies, and only in replies (the user bubble is already one box): `[data-message-role="assistant"] .chat-markdown > :is(p, ul, ol, blockquote, h1…h6)` hugs its text, with the background spread by `box-shadow`. Padding, margins, width limits and font changes are not allowed. A box around the whole reply hides the centre art like a panel, and `width: fit-content` on a reply narrows its tables and code.
- **Code, tables, user bubble:** solid, 8px corners, width untouched. Table cells have no side padding, so the table's background spreads 3px past them; keep every shadow within 4px, or the chat lane clips it. The bubble's outline is an inset `outline`; an outer shadow can be clipped on some sides.
- **New-thread screen:** the heading is nested inside the composer overlay (`[data-chat-composer-overlay] h1`), and the line under it is `[data-chat-composer-overlay] :is(h1, :has(> h1)) ~ p`. A `>` child selector from the lane matches nothing. The row under the composer is `[data-slot="composer-context-strip"]`; make it solid.
- Activity rows and the time under a bubble are packed tight, so their shadows spread sideways only. Work rows are full width in the app, so their box can be a wide bar. The thread details card floats over the art and is solid.
- **Links** need `!important`; set `palette.link` if the accent is not readable as text. `mock.py` measures contrast from the rendered page, since a spec colour that loses to an app rule never shows.
- **Reduced motion:** an animated image ignores it. `@media (prefers-reduced-motion: reduce)` sets `--theme-background-image` on the conversation area to the still frame as a `data:` URL.
- **One image pixel per cell, scaled by CSS** with `image-rendering: pixelated`. The art file stays tiny. Cell size is snapped to whole device pixels so cells do not shimmer.
- **Grid lines drawn by CSS**, not baked into the image, so they stay one pixel at every size.
- **Centred on the chat column, hung from the top** of the conversation area, so the middle of the canvas is the middle of the chat at every window size, and the sides are the sides.
- **Solid composer:** it floats over text and art.

The chat column width follows the user's chat-width setting; a theme never changes it. With Wide or Full chat width, less art shows.

## Animation and memory

- Use a lossless animated WebP. Pixel art compresses to roughly 50 to 500 KB.
- Disk size is not memory size. Decoded memory is about `width x height x 4 x frames`. 288 x 180 x 96 frames is 20 MB; 1920 x 1200 x 96 frames is 885 MB. Keep it under about 100 MB.
- The window repaints at the frame rate while visible. CPU and battery cost are only known by measuring in the real app.
- The reduced-motion setting stops CSS animations but cannot stop an animated image, so the CSS swaps in the still frame. All three levels are installed; `install.py --level still` makes the still one the background on stock T3 Code.
- A browser will not flash-check for you. Keep light to dark flips under 3 a second in any cell, and far under in practice; `check_frames.py` measures it, and `check_levels.py` holds calm under one a second and lively under 2.5.
- The three levels are `<id>.webp`, `<id>.still.webp` and `<id>.lively.webp`. Stock T3 Code reads only the first; the dotted names are not theme ids, so it ignores the others.

## Mock screenshots

`mock.py` builds a static page with the app's own compiled stylesheet and the real data attributes, then screenshots it in headless Chromium. It checks that the layout matches the unthemed app, what shows in the middle, contrast and motion. It is not the app: component structure drifts between releases, app fonts may not load, Retina and video-like motion are not judged. Say so when reporting. The stylesheet comes from `find_app_css.py`, which reads an installed desktop app or a built T3 Code checkout.

## Lessons that keep coming back

- Raw source colours are usually too saturated for large surfaces. Use deeper shades of the same hue.
- A character in the middle is either hidden by the chat or fights it. Scenery there, characters at the sides.
- A column panel, even a see-through one, turns a theme into two side strips. Box the text blocks, nothing else.
- Padding on a box or a reserved strip takes room from the chat. Paint with shadows.
- Bright specks behind uncovered text fail contrast. Box the text before dimming the art.
- Syntax colours need their own contrast check against the code background.
- Old image files with another extension can shadow the new one; `install.py` warns and moves them aside.
