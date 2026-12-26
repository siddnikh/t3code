# Art direction

Use these to get moving, then leave them behind. The picture in front of you beats any row in this table.

## Starting points by style

| Style or mood                           | World to extend into                                                       | Things that move                                               | Small accents                                                 |
| --------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------- |
| Space                                   | planets, orbit paths, a station window, comets, an empty visor             | slow twinkle, a ring turning, one comet per loop               | ringed bullets, a star marking the open thread                |
| Surreal, dysmorphic                     | melting horizon, repeated or stretched objects, mirrors, impossible floors | a surface breathing, a moon dimming once, a reflection lagging | one slightly skewed marker, a slow outline on the send button |
| Swirling brushwork (post-impressionist) | a sky made of strokes, hills, cypress shapes, lit windows, flowers         | strokes flowing along their own direction, halos swelling      | dab-shaped bullets, one painted underline                     |
| Girly pop                               | hearts, stickers, ribbons, sparkles, a phone or mirror, clouds             | sparkles popping in turn, a charm swinging                     | heart or star bullets, a candy-coloured focus ring            |
| Psychedelia                             | radiating rays, liquid stripes, mushrooms, lava shapes                     | rays turning slowly, stripes drifting                          | wavy divider, flower bullets                                  |
| Ink and manga                           | screentone, speed lines, panel fragments, drips, objects adrift            | parts of the drawing bobbing by a cell, steam rising           | one spot colour, thick rule under the header                  |
| Op art                                  | a field generated from the motif, bulging spheres, a floor                 | stripes advancing one width per loop                           | concentric bullets, striped rule                              |
| Garden, botanical                       | climbing vines, moths, a moon                                              | sway, wing beats, light running up stems                       | leaf bullets, a dim green for "live"                          |

## Original art (published themes)

The reference tells you what to draw about, never which pixels to draw. Before drawing, write down what you are keeping (subject, two or three colours, one or two motifs, the mood) and what you are changing (pose, viewpoint, proportions, setting, line style). Change at least the pose and the composition. Draw from shapes and code, not from the file. If your art could be laid over the reference and line up, start again.

## Composition

- **Middle: scenery and pattern only.** No character, figure, face or single hero object. Think sky, water, weather, foliage, distant hills, scattered shapes: part of the same scene as the sides, readable from a fragment, quiet. Run it the full height of the canvas; a middle that starts a third of the way down leaves the top of every chat bare. There is no panel behind the chat, so it is seen between messages, beside short ones and on an empty thread.
- **Sides: characters and hero objects.** At most about 200 of the 288 cells are sure to be on screen (cells 44 to 244), so heroes live between 44 and 104 on the left and 184 and 244 on the right. With a chat open the column covers much of them on narrow windows; on a new thread they show whole if they are above row 70 or below row 110. Treat the outer 44 cells on each side as extra scenery.
- **No human or humanoid faces or profiles.** A skull, mask, helmet visor or moon face can carry an expression; animals can have faces. No people, mannequins, dolls or portrait silhouettes.
- The bottom of the canvas can be cut by a terminal drawer or a short window.
- A right-hand panel or diff view shifts the column and the art with it.
- Vary scale: large masses, a few medium forms, small details in clusters. Uniform scattered icons and repeated waves read as generated wallpaper.
- Build depth in layers that overlap: far, middle, near. See the craft section in `SKILL.md`.
- Everything shares one pixel size, line weight and texture.

## Motion

Compose the picture first, then decide what each level moves. The picture itself never changes between levels.

| Level  | File               | Moves                                                           | Per frame  |
| ------ | ------------------ | --------------------------------------------------------------- | ---------- |
| Still  | `<id>.still.webp`  | nothing                                                         | none       |
| Calm   | `<id>.webp`        | up to 4 small places, slowly, mostly by gentle light            | under 0.5% |
| Lively | `<id>.lively.webp` | large areas: skies flowing, water rolling, sway, turning, drift | 4 to 10%   |

- Calm is the default. Pick the four movers that matter most, keep each within 32 x 32 cells, and near the chat (cells 88 to 200) change brightness in small steps with `artkit.mix`. No travelling, no blinking.
- Lively is not calm with extra twinkles. Small movers alone change well under 1% and read as a still picture. Move the big areas: tone bands drifting through the sky in the picture's own shades, rows of water rolling, foliage swaying, ribbons rippling, globes turning. Keep characters and buildings solid; move what is behind and around them.
- Judge lively by watching it, then by the number. Full-size pixels count: 3% is the floor, 4 to 10% is the target, 15% the ceiling.
- Seamless loop of 8 to 12 seconds at about 8 frames a second. Make every motion's period divide the loop length.
- Move by whole cells in pixel art. Sub-pixel tricks shimmer.
- Brightness changes are local. The average brightness of the whole picture should hardly move.
- No level flashes: a calm cell at most once a second, a lively cell at most 2.5 times.

## Colour

1. Sample the image and name 3 to 5 hues. They are a starting point; shift them if your scene is better for it.
2. Surfaces are deep (or, for a light theme, pale) shades of one of them. Text is a near-white (or near-black) tint of it.
3. One accent for actions and focus. One other colour may mean "live" (working, success) and nothing else.
4. Error and warning may come from outside the image so they are never mistaken for decoration.
5. Check contrast before falling in love with a combination.

## Other art styles

One image pixel per cell suits pixel art and flat illustration. A painting, a manga page or a photo may want a finer canvas, no grid (`"grid": null`), smooth scaling, or fewer frames. Choose per image and watch the memory number: see `technical.md`.
