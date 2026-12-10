# ASCII Bloom

> Living botanical ASCII typography & GPU-accelerated animated photo and video portraits — built purely with vanilla HTML, CSS, and Canvas/WebGL2.

[![License: MIT](https://img.shields.io/badge/License-MIT-ff4880.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-52c07a.svg)](#project-structure)

---

## About the Project

**ASCII Bloom** transforms both **live typed text** and **photos or videos** into expressive, interactive ASCII artwork directly in the browser. Everything executes 100% locally on the client using procedural algorithms and GPU shaders — with no build tools, external packages, or server-side processing.

---

## Core Features

### Text Bloom Mode
- **Live Incremental Typography**: Characters animate smoothly into sculpted ASCII strokes as you type, without resetting letters that are already blooming.
- **Multi-Layered Botanical Engine**: Stems curve upward through clear sky space and sprout detailed roses, sunflowers, lotuses, hibiscuses, branching rosebuds, and drifting petals.
- **Five Living Visual Modes**:
  - `Flowers` — Layered tiered botanical garden with calyxes, leaves, and gently swaying stems
  - `Sakura` — Cherry blossoms with drifting petal wind
  - `Starlight` — Celestial constellation rays and luminous sparks
  - `Cyber Rain` — Digital character streams cascading from letter contours
  - `Clean Sculpt` — Minimal 3D distance-shaded ASCII typography
- **Background-Adaptive Color Theory**: Pick curated themes (`Obsidian Rose`, `Moonlit Sakura`, `Deep Moss Coral`, `Midnight Electric`, `Phosphor CRT`, `Espresso Hearth`, `Velvet Dusk`, `Editorial Cream`, `Nordic Mist`) or any custom color. Contrast ratios and split-complementary flower harmonies adapt automatically using WCAG relative luminance and HSL/chroma calculations.
- **Interactive Canvas**: Hover cursor ripples illuminate glyphs cleanly; click or tap anywhere to trigger radial waves and petal bursts.

### Photo & Video Studio Mode
- **2x Supersampled Conversion**: Converts local photos (`.png`, `.jpg`, `.webp`) and looping videos (`.mp4`, `.webm`, `.mov`) into multi-density ASCII grids (`Classic`, `Fine`, `Ultra`).
- **WebGL2 Instanced Rendering**: High-FPS glyph atlas shader with automatic 2D Canvas fallback.
- **Portrait Intelligence**: Automatic studio/alpha backdrop removal, subtle breathing kinematics, wind-reactive hair strands, and interactive **Eye & Chin Calibration** for blinking and cursor-following gaze.

### Client-Side Exports
- **Animated GIF (`.gif`)**: Built-in GIF89a encoder using 15-bit median-cut color quantization and LZW compression (`480p` / `640p`).
- **Video Loop (`.webm` / `.mp4`)**: Live 4-second 30fps `MediaRecorder` canvas capture.
- **High-Res Snapshot (`.png`)**: Crisp pixel-matched export frame.
- **Plain ASCII Text (`.txt`)**: Copy directly to clipboard or download monospace characters.
- **Interactive HTML Card (`.html`)**: Self-contained single-file interactive card.

---

## Controls & Shortcuts

| Action | Result |
|---|---|
| **Type anywhere** *(Text Mode)* | Grow animated letters and flowers live |
| **Click / Tap canvas** | Release expanding ripple waves and petal bursts |
| **Background Mood Picker** | Recalculate text inks & petal hues for the selected background |
| **Upload / Drag & Drop** *(Photo & Video)* | Render local images or videos into animated ASCII |
| **Calibrate Eyes & Chin** *(Photos)* | Set eye gaze & blink points on portraits |
| **`R`** | Replay reveal & growth animation |
| **`D`** *(Photo Mode)* | Toggle portrait calibration debug overlay |

---

## Running Locally

Open [`index.html`](./index.html) directly in a browser, or run a lightweight static HTTP server from the project root:

```bash
python -m http.server 8080 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8080`.

---

## Project Structure

| File | Responsibility |
|---|---|
| [`index.html`](./index.html) | Semantic page markup, desktop studio dock, mobile sheet drawer & export modal |
| [`style.css`](./style.css) | Translucent glass interface, light/dark paper theme adaptation, custom controls & responsive breakpoints |
| [`app.js`](./app.js) | State orchestration, dynamic accent theme syncing, viewport manager & export pipelines |
| [`text-art.js`](./text-art.js) | `TextArtEngine` — glyph masks, botanical growth logic, flower species & color-theory palette solver |
| [`image-art.js`](./image-art.js) | `ImageArtEngine` — WebGL2/2D portrait & video ASCII engine with eye/chin calibration |
| [`gif-encoder.js`](./gif-encoder.js) | `GifEncoder` — Zero-dependency animated GIF89a encoder |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | Contribution & verification notes |
| [`LICENSE`](./LICENSE) | MIT License |

---

## Attribution & License

- **Developed by [Ak10604](https://github.com/Ak10604)**.
- Licensed under the **[MIT License](./LICENSE)**.
- The animated ASCII portrait architecture (breathing kinematics, interactive eye-gaze tracking, blinking, and hair wind in [`image-art.js`](./image-art.js)) is adapted from the MIT-licensed project **[`aiwithaarzoo/animated-ASCII-portrait`](https://github.com/aiwithaarzoo/animated-ASCII-portrait)**.
- Live botanical ASCII typography, layered floral generation, color-theory contrast solver, client-side GIF89a encoder, video ASCII mode, responsive UI, and standalone HTML card exporter were built for **ASCII Bloom**.
