---
name: t3-theme-builder
description: Turn a reference image (and an art style or mood) into a complete T3 Code theme - original animated widescreen pixel art inspired by it, with moving scenery in the middle and characters at the sides, one coherent set of UI colours, restrained accents, a gallery screenshot, checks and install. Use this skill whenever someone wants to make, restyle, animate or fix a T3 Code theme, says things like "make a theme from this picture", "theme my T3 Code like this", "give T3 Code a vaporwave / Van Gogh / manga look", "add a live wallpaper to T3 Code", or shares an image and mentions T3 Code, even if they never say the word "theme".
---

# T3 Code theme builder

A theme here is a small piece of art direction, not a palette swap. Someone hands over a picture and a feeling, and gets back a chat app that looks like it belongs inside that picture while staying as easy to read as before.

## The thinking behind it

These ideas matter more than any script. When a choice is not covered below, decide from these.

1. **Start from the image and the ideas around it.** The image gives subject and colour. The art style or mood (space, surrealism, a painter's brushwork, girly pop, psychedelia, ink manga, whatever the person says) gives shape, motion and accents. If a finished theme could be produced by swapping colours in another theme, it has failed, because nothing about it came from this picture.
2. **The image is inspiration, not material.** Draw every pixel yourself. Take its subject, mood, palette and motifs, then make new art: your own pose, composition, proportions and details. Never paste, crop, downsample, mirror, recolour or trace the reference, not even a face. If the reference shows a real person or somebody else's character, invent your own character instead of copying the likeness. `check_original.py` catches reused areas of about 40 x 40 cells or more; smaller pieces and loose traces are on you.
3. **Scenery in the middle, characters at the sides.** No central character or figure, and no hero object there. The middle of the canvas carries ambient scenery and pattern only (sky, water, weather, foliage, shapes that drift), drawn and gently moving, so something shows in the gaps between messages and on a new thread without competing with the chat. Characters and hero objects stand at the left and right.
4. **A theme takes nothing from the chat.** This is a hard rule. No reserved strip, no extra padding or margins, no narrower column, no font-size changes. No panel behind the messages either, solid or see-through. Only the individual message boxes, the composer and code blocks are solid, and each box hugs its content as far as CSS allows. Boxes are painted with shadows, which take no room. `mock.py` compares every element with the unthemed app and fails on any difference.
5. **One colour system, flat fills.** Take colours from the image, then decide deliberately what each one does. A source colour that is lovely in a painting is usually too bright for a surface behind text: darken or tint it. No colour blends or gradients in the interface.
6. **It moves, quietly.** Parts sway or turn, some pixels shift shade, lights swell and fade. Someone reads and types next to this for hours, so nothing flashes, nothing pulses the whole screen, and nothing moves directly behind text: the solid boxes see to that.
7. **The chat stays a chat.** Keep the app's own fonts for titles, headings and body. Keep message bubbles, composer, rows and code blocks simple in shape. Put the character into colour, art, motion and a few small accents (a bullet shape, a focus colour, the open-thread marker). Decorative headline fonts and ornate boxes look fun in a screenshot and get tiring by the second hour.
8. **Name it.** A short, original, playful name that fits this picture. Not "Dark Blue Theme", and not the title of someone's franchise or artwork.

## Before you build

Look at the image yourself. Then, if the person has not already said, ask briefly about: the style or mood they have in mind, what from the picture matters most to them, and whether you may switch their app to the theme when it is done. If they told you to just go, pick, and say what you picked.

Write down an art direction before any code, in five or six lines: name, the world you are drawing, what fills the middle, who or what stands at each side, 4 to 8 elements in all, what moves, the colour roles, and the two or three small accents. `references/art-direction.md` has starting points by style.

Check the image is theirs to use or free to use before the theme is published or shared anywhere public.

## Workflow

Work in a folder of the person's choosing (or a temporary one), never inside this skill folder. `$SKILL` below is the folder holding this file. Read `references/technical.md` before step 3; it holds the limits, the selectors and the traps.

```bash
uv venv .venv && uv pip install --python .venv -r $SKILL/scripts/requirements.txt
.venv/bin/python -m playwright install chromium    # once per machine
.venv/bin/python $SKILL/scripts/selftest.py        # optional: proves the tools work here
```

Without `uv`, use `python3 -m venv .venv` and `.venv/bin/pip install -r ...`.

1. **Study the image.** Subject, mood, main colours (`artkit.main_colours(path)`), the motifs worth carrying over. Then close it and decide what your own version looks like.
2. **Draw the art.** Write a `make_art.py` that is specific to this theme, using the primitives in `scripts/artkit.py`. Start it with `import sys; sys.path.insert(0, "$SKILL/scripts"); import artkit` (with the real path). It composes each frame and writes `<id>.webp` (animated) and `<id>.still.webp` with `artkit.save_loop`. The default canvas is 288 x 180 cells, one image pixel per cell. Keep the middle (cells 104 to 184) to ambient scenery, and run it the full height, top rows included: the art hangs from the top, so the first gaps a chat shows are up there. Put characters and hero objects at the sides, inside cells 44 to 244, and clear of the new-thread heading and composer (above row 70 or below row 110 is safe). Note each one's box; the checks use it. Save a few frames as large PNGs and **look at them**. Iterate here: the art is the theme.
3. **Describe the interface.** Write `spec.json` (start from `assets/example-spec.json`): name, id, palette, art size, the hero boxes, syntax colours, and an optional `extra.css` for the small accents. Then:
   ```bash
   .venv/bin/python $SKILL/scripts/build_theme.py spec.json --out out/
   ```
4. **Check.** All three must pass.
   ```bash
   .venv/bin/python $SKILL/scripts/check_theme.py out/<id>.json --spec spec.json
   .venv/bin/python $SKILL/scripts/check_frames.py out/<id>.webp --hero x,y,w,h    # once per hero box
   .venv/bin/python $SKILL/scripts/check_original.py out/<id>.webp <reference image>
   ```
5. **Look at it in the app's clothes.**
   ```bash
   .venv/bin/python $SKILL/scripts/find_app_css.py --out app.css
   .venv/bin/python $SKILL/scripts/mock.py out/<id>.json --spec spec.json --app-css app.css
   ```
   This writes screenshots at 1280, 1440 and 1920 wide, the empty thread and settings, and `out/<id>.preview.png` for theme galleries. It fails if the theme moves or resizes anything compared with the unthemed app, if almost no drawn scenery shows in the chat column with a chat open, if a hero is covered or cut off on a new thread, if any text without a solid box drops below 4.5:1 against the brightest (for a light theme, darkest) art behind it, or if anything moves behind a text box. Passing is the floor. Open the screenshots and judge them as the user would: is there a character or centrepiece that crept into the middle (no script can judge that), does enough show between the messages, is every element actually seen, does it still feel like a calm place to work? Put the reference beside your art and ask whether anyone would call it a copy. Fix and repeat.
6. **Deliver.** Show the preview, say what you made and why, and state what you could not verify. Then install only if wanted:
   ```bash
   .venv/bin/python $SKILL/scripts/install.py out/<id>.json --dry-run
   .venv/bin/python $SKILL/scripts/install.py out/<id>.json        # add --still for no motion
   ```
   Installing publishes the theme on that machine; the person picks it in Settings, Appearance. To switch for them, only when they asked, call the `t3_theme_set` tool with just `{"themeId": "<id>"}`. Pass `themesDir` from `t3_theme_read` to `--themes-dir` when it differs from the default.

## What to tell the user at the end

The theme's name and the idea behind it; where the files are; contrast, frame, originality and layout results; the decoded memory size; that long messages hide much of the centre while you read them; how it behaves at 1280, 1440 and 1920; that the screenshots are a mock and not the real app unless you checked the real app; that mobile does not use these themes; and whether it was installed or switched on.
