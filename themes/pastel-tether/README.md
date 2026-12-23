# Pastel Tether

A pixel-art cyberpunk environment theme for T3 Code. It has a navy-black base, a lavender accent, and small pops of yellow, pink and mint. Behind it is a pixel-art night city with a space-elevator tower, and the background moves slightly: climbers ride the cable, traffic flows, and windows switch on and off.

![Conversation](screenshots/conversation.png)
![New thread](screenshots/new-thread.png)
![Settings](screenshots/settings.png)

## Install

The theme is two files, published as an [environment theme](../../docs/user/appearance.md#environment-themes). Put both in the server's themes folder, `~/.t3/userdata/themes/`:

```sh
mkdir -p ~/.t3/userdata/themes && cd ~/.t3/userdata/themes
curl -fsSLO https://raw.githubusercontent.com/siddnikh/t3code/pastel-tether-theme/themes/pastel-tether/pastel-tether.json
curl -fsSLO https://raw.githubusercontent.com/siddnikh/t3code/pastel-tether-theme/themes/pastel-tether/pastel-tether.webp
```

Then pick **Pastel Tether** in **Settings → Appearance**, or run `t3 theme set pastel-tether`. The server watches the themes folder, so no restart is needed.

| File                 | What it is                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `pastel-tether.json` | Colors and custom CSS.                                                                                                          |
| `pastel-tether.webp` | The animated background, read through `var(--theme-background-image)`. Optional: without it, the theme uses a plain background. |

Environment themes apply to the web and desktop apps. The mobile app doesn't use them.

## Notes

- The background is an animated WebP: 640×360 pixel art at 8 fps, looping every 16 seconds. CSS can't pause an animated image, so the system "Reduce motion" setting doesn't stop it. For a still background, save the first frame as `pastel-tether.png` in the same folder and delete the `.webp`.
- Code blocks use the theme's colors only with T3 Code's default code theme.
- A few small details rely on page selectors that aren't a stable API, such as the active-thread bar and the fade under the composer. An app update might drop one of them; the rest of the theme keeps working.

## Credits

The pixel font used for labels and headings is a subset of [Departure Mono](https://departuremono.com) by Helena Zhang, under the SIL Open Font License 1.1 (see `FONT-LICENSE.txt`). The theme itself is MIT licensed. Standalone repo: [siddnikh/t3code-pastel-tether](https://github.com/siddnikh/t3code-pastel-tether).
