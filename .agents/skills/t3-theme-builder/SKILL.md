---
name: t3-theme-builder
description: Turn a reference image (and an art style or mood) into a complete T3 Code theme - a widescreen animated background extending the image, one coherent set of UI colours, restrained accents, a gallery screenshot, checks and install. Use this skill whenever someone wants to make, restyle, animate or fix a T3 Code theme, says things like "make a theme from this picture", "theme my T3 Code like this", "give T3 Code a vaporwave / Van Gogh / manga look", "add a live wallpaper to T3 Code", or shares an image and mentions T3 Code, even if they never say the word "theme".
---

# T3 Code theme builder

A theme here is a small piece of art direction, not a palette swap. Someone hands over a picture and a feeling, and gets back a chat app that looks like it belongs inside that picture while staying as easy to read as before.

## The thinking behind it

These ideas matter more than any script. When a choice is not covered below, decide from these.

1. **Start from the image and the ideas around it.** The image gives subject and colour. The art style or mood (space, surrealism, a painter's brushwork, girly pop, psychedelia, ink manga, whatever the person says) gives shape, motion and accents. If a finished theme could be produced by swapping colours in another theme, it has failed, because nothing about it came from this picture.
2. **Extend the picture, do not pad it.** A square or portrait image centred on flat colour looks like a sticker. Build a widescreen artwork that continues its lines and shapes and adds new things that belong to its world: a moon, a village, creatures, objects, weather. Put them where they are visible _beside_ the chat column, because that is where they will be seen all day.
3. **Leave faces alone.** Every face and the identity of every figure stays exactly as in the source, in every frame. Add around and behind. For a photo of a real person, keep the person's pixels untouched and do not place them into scenes or events; use the photo for colour and framing instead.
4. **One colour system, flat fills.** Take colours from the image, then decide deliberately what each one does. A source colour that is lovely in a painting is usually too bright for a surface behind text: darken or tint it. No colour blends or gradients in the interface.
5. **It moves, quietly.** Parts sway or turn, some pixels shift shade, lights swell and fade. Someone reads and types next to this for hours, so nothing flashes, nothing pulses the whole screen, and nothing moves behind text.
6. **The chat stays a chat.** Keep the app's own fonts for titles, headings and body. Keep message bubbles, composer, rows and code blocks simple in shape. Put the character into colour, art, motion and a few small accents (a bullet shape, a focus colour, the open-thread marker). Decorative headline fonts and ornate boxes look fun in a screenshot and get tiring by the second hour.
7. **Name it.** A short, original, playful name that fits this picture. Not "Dark Blue Theme", and not the title of someone's franchise or artwork.

## Before you build

Look at the image yourself. Then, if the person has not already said, ask briefly about: the style or mood they have in mind, anything that must stay exactly as it is, and whether you may switch their app to the theme when it is done. If they told you to just go, pick, and say what you picked.

Write down an art direction before any code, in five or six lines: name, the world you are extending, 4 to 8 new elements and where they sit, what moves, the colour roles, and the two or three small accents. `references/art-direction.md` has starting points by style.

Check the image is theirs to use or free to use before the theme is published or shared anywhere public.

## Workflow

Work in a folder of the person's choosing (or a temporary one), never inside this skill folder. `$SKILL` below is the folder holding this file. Read `references/technical.md` before step 3; it holds the limits, the selectors and the traps.

```bash
uv venv .venv && uv pip install --python .venv -r $SKILL/scripts/requirements.txt
.venv/bin/python -m playwright install chromium    # once per machine
.venv/bin/python $SKILL/scripts/selftest.py        # optional: proves the tools work here
```

Without `uv`, use `python3 -m venv .venv` and `.venv/bin/pip install -r ...`.

1. **Study the image.** Size, real pixel grid if it is pixel art, main colours, where the faces are. Note each face as a box in art cells; the checks use it.
2. **Draw the art.** Write a `make_art.py` that is specific to this theme, using the primitives in `scripts/artkit.py`. Start it with `import sys; sys.path.insert(0, "$SKILL/scripts"); import artkit` (with the real path). It composes each frame, saves the untouched source cells with `np.save("source_cells.npy", cells)` for the face check, and writes `<id>.webp` (animated) and `<id>.still.webp` with `artkit.save_loop`. The default canvas is 288 x 180 cells, one image pixel per cell, with the source flush to one side. Save a few frames as large PNGs and **look at them**. Iterate here: the art is the theme.
3. **Describe the interface.** Write `spec.json` (start from `assets/example-spec.json`): name, id, palette, art size, protected boxes, syntax colours, and an optional `extra.css` for the small accents. Then:
   ```bash
   .venv/bin/python $SKILL/scripts/build_theme.py spec.json --out out/
   ```
4. **Check.** Both must pass.
   ```bash
   .venv/bin/python $SKILL/scripts/check_theme.py out/<id>.json --spec spec.json
   .venv/bin/python $SKILL/scripts/check_frames.py out/<id>.webp --protect x,y,w,h --source source_cells.npy
   ```
5. **Look at it in the app's clothes.**
   ```bash
   .venv/bin/python $SKILL/scripts/find_app_css.py --out app.css
   .venv/bin/python $SKILL/scripts/mock.py out/<id>.json --spec spec.json --app-css app.css --motion
   ```
   This writes screenshots at 1280, 1440 and 1920 wide, the empty thread and settings, and `out/<id>.preview.png` for theme galleries. It also prints how much of each protected box the chat column covers at each size. Open the screenshots and judge them as the user would: is the art visible while chatting, is every new element actually seen, is any text fighting the background, does it still feel like a calm place to work? Fix and repeat.
6. **Deliver.** Show the preview, say what you made and why, and state what you could not verify. Then install only if wanted:
   ```bash
   .venv/bin/python $SKILL/scripts/install.py out/<id>.json --dry-run
   .venv/bin/python $SKILL/scripts/install.py out/<id>.json        # add --still for no motion
   ```
   Installing publishes the theme on that machine; the person picks it in Settings, Appearance. To switch for them, only when they asked, call the `t3_theme_set` tool with just `{"themeId": "<id>"}`. Pass `themesDir` from `t3_theme_read` to `--themes-dir` when it differs from the default.

## What to tell the user at the end

The theme's name and the idea behind it; where the files are; contrast and frame results; the decoded memory size; how it behaves at 1280, 1440 and 1920; that the screenshots are a mock and not the real app unless you checked the real app; that mobile does not use these themes; and whether it was installed or switched on.
