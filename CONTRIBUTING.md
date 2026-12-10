# Contributing to ASCII Bloom

Contributions, palette ideas, new ASCII botanical species, and UI polish are always welcome.

## Development Workflow

1. Fork or clone `https://github.com/Ak10604/Ascii_Bloom.git`.
2. Serve locally without a build step:
   ```bash
   python -m http.server 8080 --bind 127.0.0.1
   ```
   Or open `http://127.0.0.1:8080` in Chrome, Edge, Safari, or Firefox.
3. Verify zero syntax regressions before committing:
   ```bash
   node --check gif-encoder.js
   node --check text-art.js
   node --check image-art.js
   node --check app.js
   ```
4. Please avoid committing personal images, videos, or external dependencies — ASCII Bloom intentionally runs with zero npm build steps or runtime packages.
