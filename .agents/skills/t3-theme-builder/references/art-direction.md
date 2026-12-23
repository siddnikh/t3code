# Art direction

Use these to get moving, then leave them behind. The picture in front of you beats any row in this table.

## Starting points by style

| Style or mood                           | World to extend into                                                       | Things that move                                                | Small accents                                                 |
| --------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------- |
| Space                                   | planets, orbit paths, a station window, comets, a tiny astronaut           | slow twinkle, a ring turning, one comet per loop                | ringed bullets, a star marking the open thread                |
| Surreal, dysmorphic                     | melting horizon, repeated or stretched objects, mirrors, impossible floors | a surface breathing, an eye blinking once, a reflection lagging | one slightly skewed marker, a slow outline on the send button |
| Swirling brushwork (post-impressionist) | a sky made of strokes, hills, cypress shapes, lit windows, flowers         | strokes flowing along their own direction, halos swelling       | dab-shaped bullets, one painted underline                     |
| Girly pop                               | hearts, stickers, ribbons, sparkles, a phone or mirror, clouds             | sparkles popping in turn, a charm swinging                      | heart or star bullets, a candy-coloured focus ring            |
| Psychedelia                             | radiating rays, liquid stripes, mushrooms, lava shapes                     | rays turning slowly, stripes drifting                           | wavy divider, flower bullets                                  |
| Ink and manga                           | screentone, speed lines, panel fragments, drips, objects adrift            | parts of the drawing bobbing by a cell, steam rising            | one spot colour, thick rule under the header                  |
| Op art                                  | a field generated from the motif, bulging spheres, a floor                 | stripes advancing one width per loop                            | concentric bullets, striped rule                              |
| Garden, botanical                       | climbing vines, moths, a moon                                              | sway, wing beats, light running up stems                        | leaf bullets, a dim green for "live"                          |

## Original art

The reference tells you what to draw about, never which pixels to draw. Before drawing, write down what you are keeping (subject, two or three colours, one or two motifs, the mood) and what you are changing (pose, viewpoint, proportions, setting, line style). Change at least the pose and the composition. Draw from shapes and code, not from the file. If your art could be laid over the reference and line up, start again.

## Composition

- **Middle: scenery and pattern only.** No character, figure, face or single hero object. Think sky, water, weather, foliage, distant hills, drifting shapes: spread out, readable from a fragment, moving gently. Run it the full height of the canvas; a middle that starts a third of the way down leaves the top of every chat bare. There is no panel behind the chat, so it is seen between messages, beside short ones and on an empty thread.
- **Sides: characters and hero objects.** At most about 200 of the 288 cells are sure to be on screen (cells 44 to 244), so heroes live between 44 and 104 on the left and 184 and 244 on the right. With a chat open the column covers much of them on narrow windows; on a new thread they show whole if they are above row 70 or below row 110. Treat the outer 44 cells on each side as extra scenery.
- The bottom of the canvas can be cut by a terminal drawer or a short window.
- A right-hand panel or diff view shifts the column and the art with it.
- Vary scale: one or two heroes, a few medium, many tiny. Uniform scattered icons read as wallpaper.
- Everything shares one pixel size, line weight and texture.

## Motion

- 5 to 12 second seamless loop at about 8 frames a second. Make every motion's period divide the loop length so the last frame flows into the first.
- Mix speeds: something slow and large, something small and quicker, a scatter of cells changing shade.
- Move by whole cells in pixel art. Sub-pixel tricks shimmer.
- Brightness changes are local. The average brightness of the whole picture should hardly move.
- Each character or hero object has its own small movement: a turn, a swing, a blink, a breath. The middle moves more softly than the sides.

## Colour

1. Sample the image and name 3 to 5 hues. They are a starting point; shift them if your scene is better for it.
2. Surfaces are deep (or, for a light theme, pale) shades of one of them. Text is a near-white (or near-black) tint of it.
3. One accent for actions and focus. One other colour may mean "live" (working, success) and nothing else.
4. Error and warning may come from outside the image so they are never mistaken for decoration.
5. Check contrast before falling in love with a combination.

## Other art styles

One image pixel per cell suits pixel art and flat illustration. A painting, a manga page or a photo may want a finer canvas, no grid (`"grid": null`), smooth scaling, or fewer frames. Choose per image and watch the memory number: see `technical.md`.
