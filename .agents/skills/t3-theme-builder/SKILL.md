---
name: t3-theme-builder
description: Turn a reference image (and an art style or mood) into a complete T3 Code theme - widescreen pixel art from it (an original redraw for anything published) in still, calm and lively motion levels, with scenery in the middle and non-human characters at the sides, one coherent set of UI colours, restrained accents, a gallery screenshot, checks and install. Use this skill whenever someone wants to make, restyle, animate or fix a T3 Code theme, says things like "make a theme from this picture", "theme my T3 Code like this", "give T3 Code a vaporwave / Van Gogh / manga look", "add a live wallpaper to T3 Code", or shares an image and mentions T3 Code, even if they never say the word "theme".
---

# T3 Code theme builder

A theme here is a small piece of art direction, not a palette swap. Someone hands over a picture and a feeling, and gets back a chat app that looks like it belongs inside that picture while staying as easy to read as before.

## The thinking behind it

These ideas matter more than any script. When a choice is not covered below, decide from these.

1. **Start from the image and the ideas around it.** The image gives subject and colour. The art style or mood (space, surrealism, a painter's brushwork, girly pop, psychedelia, ink manga, whatever the person says) gives shape, motion and accents. If a finished theme could be produced by swapping colours in another theme, it has failed, because nothing about it came from this picture.
2. **Know whether it is private or published.** A theme only for the person's own machines may be built from the reference picture's pixels (`artkit.load_cells`), cleaned up and recomposed. Anything published (shared, posted, in a gallery, a repository or a download) must be an original redraw with **no source pixels**: take the subject, mood, palette and motifs, then make your own pose, composition, proportions and details, and never paste, crop, downsample, mirror, recolour or trace. If you do not know which it is, ask; with no answer, redraw. Either way, every other rule here still applies. If the reference shows a person or somebody else's character, a published theme uses your own non-human stand-in.
3. **Scenery in the middle, characters at the sides.** No central character or figure, and no hero object there. The middle of the canvas carries ambient scenery and pattern only (sky, water, weather, foliage, shapes that drift), drawn so something shows in the gaps between messages and on a new thread without competing with the chat. Characters and hero objects stand at the left and right. **No human or humanoid faces or profiles**, anywhere. Where a face is wanted, use a skull, a mask, a helmet visor, a moon face or a similar face-like object. Animal faces are fine.
4. **A theme takes nothing from the chat.** This is a hard rule. No reserved strip, no extra padding or margins, no narrower column, no font-size changes. No panel behind the messages either, solid or see-through. Only small boxes (each text block, the user bubble, code, tables) and the composer are solid, with 8px rounded corners, and each hugs its content as far as CSS allows. Tables, code and the user bubble keep the app's widths. Boxes are painted with shadows, which take no room. `mock.py` compares every element with the unthemed app and fails on any difference.
5. **One colour system, flat fills.** Take colours from the image, then decide deliberately what each one does. A source colour that is lovely in a painting is usually too bright for a surface behind text: darken or tint it. No colour blends or gradients in the interface.
6. **Calm barely moves; Lively clearly does.** Motion grabs attention, and someone reads and types next to this for hours, so the default is gentle. Lively is what a person picks because they want to watch it: if it looks still, it has failed. Every theme ships three levels of one identical picture:
   - `<id>.webp` is **calm**, the default: at most 4 small, slow movers, mostly gentle brightness change, nothing travelling or blinking near the chat, a loop of 8 s or more, under 0.5% of pixels changing per frame.
   - `<id>.still.webp` is one static frame of it.
   - `<id>.lively.webp` is strongly and obviously animated: large areas drift, swirl, roll or cycle colour, objects sway and float, things cross the sky. Aim for 4 to 10% of pixels changing from one frame to the next; `check_levels.py` fails it below 3% in a usual step (near static) or above 15% in any step. Seamless loop, no harsh flashing.

   Stock T3 Code only loads `<id>.webp`; a build with a motion slider picks among the three. With the system's reduced-motion setting on, the theme must show the still frame: `build_theme.py` carries it inside the CSS, so draw the art before building and rebuild after redrawing.

7. **The chat stays a chat.** Keep the app's own fonts for titles, headings and body. Keep message bubbles, composer, rows and code blocks simple in shape. Put the character into colour, art, motion and a few small accents (a bullet shape, a focus colour, the open-thread marker). Decorative headline fonts and ornate boxes look fun in a screenshot and get tiring by the second hour.
8. **Name it.** A short, original, playful name that fits this picture. Not "Dark Blue Theme", and not the title of someone's franchise or artwork.

## Craft: the bar for the drawing

Passing every check says nothing about whether the art is good. These do.

- **One composed scene.** A place with a ground, a distance and a light source, where the sides and the middle belong to each other. Not a collection of stickers on a flat colour.
- **Big, medium and small shapes.** A few large masses carry the picture, some mid-sized forms give it subject, and small details sit where the eye should go. Rest areas are part of the composition.
- **Shading with 3 to 4 tones per material:** base, shadow, light, and often a deeper shade or a highlight, all following one light direction. Dark edges separate forms.
- **Muted colours with one accent.** Keep the scene close together in saturation and value; spend the bright colour in one or two places.
- **Overlap and depth.** Near things cover far things. Farther layers are flatter, dimmer and lower in contrast.
- **No filler.** No even scatter of one motif (stars, dots, hearts) and no rows of sine waves standing in for water, hills or wind. Place each shape on purpose, with varied size, spacing and angle. A loop or a random number can help draw a texture; it must not decide the composition.
- **Boxes per block.** One small solid box for each paragraph, list, heading, table and code block, and one per user message. Never one per line, and never one around a whole reply.

The strong example is the best finished artwork you can put beside yours: a theme the person already likes, art they point to, or the reference picture itself. Look at both side by side at the same size. **If yours looks procedurally generated next to it, it fails**, whatever the checks say: redraw.

## Before you build

Look at the image yourself. Then, if the person has not already said, ask briefly about: the style or mood they have in mind, what from the picture matters most to them, and whether you may switch their app to the theme when it is done. If they told you to just go, pick, and say what you picked.

Write down an art direction before any code, in five or six lines: name, the world you are drawing, what fills the middle, who or what stands at each side, 4 to 8 elements in all, what moves when calm (4 things at most) and what joins in when lively, the colour roles, and the two or three small accents. `references/art-direction.md` has starting points by style.

Ask who will see the theme: only them, or others too (principle 2). Before anything is published, also check the image is theirs to use or free to use.

## Workflow

Work in a folder of the person's choosing (or a temporary one), never inside this skill folder. `$SKILL` below is the folder holding this file. Read `references/technical.md` before step 3; it holds the limits, the selectors and the traps.

```bash
uv venv .venv && uv pip install --python .venv -r $SKILL/scripts/requirements.txt
.venv/bin/python -m playwright install chromium    # once per machine
.venv/bin/python $SKILL/scripts/selftest.py        # optional: proves the tools work here; its art is a test fixture that fails the craft bar, never a starting point
```

Without `uv`, use `python3 -m venv .venv` and `.venv/bin/pip install -r ...`.

1. **Study the image.** Subject, mood, main colours (`artkit.main_colours(path)`), the motifs worth carrying over. For a published theme, then close it and decide what your own version looks like.
2. **Draw the art.** Write a `make_art.py` that is specific to this theme, using the primitives in `scripts/artkit.py`. Start it with `import sys; sys.path.insert(0, "$SKILL/scripts"); import artkit` (with the real path). Write one `draw(frame, frames, level)` that paints the same picture for `"calm"` and `"lively"` and lets `level` only decide what moves, then `artkit.save_levels(draw, "out", "<id>")` writes all three files. `artkit.mix` gives the in-between shades for soft light. The default canvas is 288 x 180 cells, one image pixel per cell. Keep the middle (cells 104 to 184) to ambient scenery, and run it the full height, top rows included: the art hangs from the top, so the first gaps a chat shows are up there. Put characters and hero objects at the sides, inside cells 44 to 244, and clear of the new-thread heading and composer (above row 70 or below row 110 is safe). Note each one's box, around the whole character (an undersized box passes the checks; open `<id>.heroes.png` from `check_frames.py` to confirm); the checks use it, and `mock.py` fails on an empty list unless the spec sets `art.noCharacters`. Save a few frames as large PNGs and **look at them**. Hold it to the craft section before going on, and iterate here: the art is the theme.
3. **Describe the interface.** Write `spec.json` (start from `assets/example-spec.json`): name, id, palette, art size, the hero boxes, syntax colours, and an optional `extra.css` for the small accents. Then:
   ```bash
   .venv/bin/python $SKILL/scripts/build_theme.py spec.json --out out/
   ```
4. **Check.** All must pass. `check_original.py` is for published themes only. It can only catch some copies: it has passed a subject reused cell for cell, so a pass never clears art for publishing. Open the reference and the art side by side, compare the subject's outline, pose, placement and details, have the person compare too when they can, and say the clearance rests on that look, not on the script. A private theme built from the picture's pixels will fail it by design, so skip it and say so.
   ```bash
   .venv/bin/python $SKILL/scripts/check_theme.py out/<id>.json --spec spec.json
   .venv/bin/python $SKILL/scripts/check_frames.py out/<id>.webp --hero x,y,w,h    # once per hero box
   .venv/bin/python $SKILL/scripts/check_levels.py out/<id>.webp                  # all three motion levels
   .venv/bin/python $SKILL/scripts/check_original.py out/<id>.webp <reference image>
   ```
5. **Look at it in the app's clothes.**
   ```bash
   .venv/bin/python $SKILL/scripts/find_app_css.py --out app.css
   .venv/bin/python $SKILL/scripts/mock.py out/<id>.json --spec spec.json --app-css app.css
   ```
   This writes screenshots at 1280, 1440 and 1920 wide, the empty thread and settings, and `out/<id>.preview.png` for theme galleries. It fails if the theme moves or resizes anything compared with the unthemed app, if almost no drawn scenery shows in the chat column with a chat open, if a hero is covered or cut off on a new thread, if any text without a solid box drops below 4.5:1 against the brightest (for a light theme, darkest) art behind it, or if anything moves behind a text box. Passing is the floor. Open the screenshots and judge them as the user would: is there a character or centrepiece that crept into the middle, or a human-looking face anywhere (no script can judge either), does enough show between the messages, is every element actually seen, does it still feel like a calm place to work? Then do the side-by-side look from the craft section: your art beside the strong example. "Looks procedurally generated" is a fail. For a published theme, also ask whether anyone would call it a copy of the reference. Fix and repeat.
6. **Deliver.** Show the preview, say what you made and why, and state what you could not verify. Then install only if wanted:
   ```bash
   .venv/bin/python $SKILL/scripts/install.py out/<id>.json --dry-run
   .venv/bin/python $SKILL/scripts/install.py out/<id>.json        # all three levels; calm is what shows
   ```
   On stock T3 Code, `--level still` or `--level lively` makes that file the one shown.
   Installing publishes the theme on that machine; the person picks it in Settings, Appearance. To switch for them, only when they asked, call the `t3_theme_set` tool with just `{"themeId": "<id>"}`. Pass `themesDir` from `t3_theme_read` to `--themes-dir` when it differs from the default.

## What to tell the user at the end

The theme's name and the idea behind it; whether it is private (and may not be shared) or publishable; where the files are; contrast, frame and layout results, and the copy-check result (which never clears art for publishing); the decoded memory size of each level and how much moves per frame; that long messages hide much of the centre while you read them; how it behaves at 1280, 1440 and 1920; that the screenshots are a mock and not the real app unless you checked the real app; that mobile does not use these themes; and whether it was installed or switched on.
