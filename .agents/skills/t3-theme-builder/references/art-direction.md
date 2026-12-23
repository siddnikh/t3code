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
| Op art                                  | a field generated from the source pattern, bulging spheres, a floor        | stripes advancing one width per loop                            | concentric bullets, striped rule                              |
| Garden, botanical                       | vines continuing the figure's lines, moths, a moon                         | sway, wing beats, light running up stems                        | leaf bullets, a dim green for "live"                          |

## Composition

- The source sits flush to one side (usually right) with its edges continued into the new art, not framed like a photo.
- On the default 288-cell canvas with a 42rem column and the sidebar open, each visible strip is about 30 cells wide at 1280, 46 at 1440 and 66 at 1920. A face wider than the strip is partly covered at that size, so size and place the source with that in mind.
- The chat column covers the middle. Think of the canvas as two tall side strips plus a new-thread view where the whole picture shows. Put something worth seeing in each strip.
- At 1280 wide the strips are narrow. Keep the face and the best element near the outer edge so it survives.
- A right-hand panel or diff view covers the art. That is expected.
- Vary scale: one large new element, a few medium, many tiny. Uniform scattered icons read as wallpaper.
- New elements share the source's pixel size, line weight and texture, or they look pasted on.

## Motion

- 5 to 12 second seamless loop at about 8 frames a second. Make every motion's period divide the loop length so the last frame flows into the first.
- Mix speeds: something slow and large, something small and quicker, a scatter of cells changing shade.
- Move by whole cells in pixel art. Sub-pixel tricks shimmer.
- Brightness changes are local. The average brightness of the whole picture should hardly move.
- Faces and figures do not move or change shade. Hair ends, fabric edges and surroundings may, if the source face stays identical.

## Colour

1. Sample the image and name 3 to 5 hues.
2. Surfaces are deep (or, for a light theme, pale) shades of one of them. Text is a near-white (or near-black) tint of it.
3. One accent for actions and focus. One other colour may mean "live" (working, success) and nothing else.
4. Error and warning may come from outside the image so they are never mistaken for decoration.
5. Check contrast before falling in love with a combination.

## Other art styles

One image pixel per cell suits pixel art and flat illustration. A painting, a manga page or a photo may want a finer canvas, no grid (`"grid": null`), smooth scaling, or fewer frames. Choose per image and watch the memory number: see `technical.md`.
