# Liquid Water Drop

A moving, interactive water lens created for the hero of [Jay Gallie's portfolio](https://jaygallie.com/). It explores optical refraction as a design feature, rather than applying a uniform glass blur.

**[Try the live portfolio →](https://jaygallie.com/)**

## What it does

- Real-time WebGL refraction with a custom, asymmetric droplet shape.
- 2× default size; tap, click, Enter or Space to toggle between 1× and 2×.
- Drag the droplet and release it to see inertia, deformation and a smooth return.
- Radial zoom blur at the inner rim: full strength from 0–5%, smoothly fading to zero at 15%. The interior stays sharp.
- Restrained chromatic fringes, edge lighting and a subtle shadow.
- Device-pixel-ratio-aware rendering, reduced-motion support and a WebGL fallback with no lens.

## Files

| File | Purpose |
| --- | --- |
| `water-drop.js` | WebGL shaders, animation, size and pointer interaction |
| `scene.js` | Supported DOM scene reconstruction and texture upload |
| `index.html` / `style.css` | Minimal standalone demonstration |

## Run locally

Download or clone this repository and open `index.html` in a WebGL-capable browser, or serve the directory with a local static server (e.g. `python3 -m http.server 8000`). No build step or runtime packages are required.

The example uses a relatively positioned container with ID `jg-draft` and an `h1` as the idle motion anchor. Load `scene.js` before `water-drop.js`. The scene renderer recreates supported text, backgrounds, same-origin images and SVG paths; it is not a general-purpose screenshot library and complex CSS/media may need adaptation.

## Credits and contact

Interaction and visual direction: **Jay Gallie**, graphic designer based in Toronto, Canada. Built with AI-assisted development and iterative visual testing.

Optical references: [Archis Vaze's Liquid Glass WebGL demo](https://github.com/archisvaze/liquid-glass) and [ybouane/liquidglass](https://github.com/ybouane/liquidglass). This repository presents the portfolio's custom implementation and standalone example, not a redistribution of either project's demo.

The source is available for review. For reuse, custom integration or collaboration, contact [design@jaygallie.com](mailto:design@jaygallie.com) or visit [jaygallie.com](https://jaygallie.com/). No general reuse license is granted for the original code in this repository.
