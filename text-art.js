/*
 * TextArtEngine — Live, incremental Text-to-ASCII Botanical Garden engine for ASCII Bloom.
 * Features staggered typography reveal, multi-layered ASCII flowers, background-adaptive
 * color theory & WCAG contrast harmony, and interactive click ripple bursts.
 */
(() => {
  "use strict";

  const RAMP = " .,:;-~!|+*=1ILCY0@OZU8$X#BQWM";
  const SCRAMBLE = "!<>-_\\/[]{}=+*^?#%@$&01";
  const CHAR_ASPECT = 0.6;
  const FONT_MONO = "'Courier New', ui-monospace, Menlo, Consolas, monospace";

  const FONT_STYLES = {
    serif: "italic 700 {S}px Georgia, 'Times New Roman', serif",
    display: "900 {S}px 'Trebuchet MS', 'Arial Black', system-ui, sans-serif",
    mono: "700 {S}px 'Courier New', Consolas, monospace",
    script: "italic 700 {S}px 'Segoe Script', 'Brush Script MT', Georgia, cursive",
  };

  const PALETTES = {
    // Deep Obsidian + Split-Complementary Rose, Sage & Gold (vitality & luxury contrast)
    botanical: {
      bg: "#040406", paper: false,
      letterA: [255, 245, 232], letterB: [248, 178, 176], edge: [255, 224, 184],
      stem: [82, 192, 122], leaf: [142, 232, 168],
      petalA: [255, 72, 128], petalB: [255, 174, 206], petalC: [255, 134, 96], center: [255, 224, 102],
      spark: [255, 236, 172],
    },
    // Moonlit Indigo + Sakura Pink & Celadon (calm nocturnal serenity)
    sakura: {
      bg: "#060917", paper: false,
      letterA: [244, 242, 255], letterB: [198, 184, 242], edge: [255, 222, 238],
      stem: [122, 142, 168], leaf: [154, 196, 178],
      petalA: [255, 138, 194], petalB: [255, 222, 240], petalC: [222, 162, 255], center: [255, 234, 142],
      spark: [255, 210, 234],
    },
    // Restorative Forest Obsidian + Complementary Coral & Jade (organic grounding)
    forest: {
      bg: "#040c08", paper: false,
      letterA: [244, 246, 228], letterB: [166, 228, 184], edge: [222, 252, 226],
      stem: [86, 208, 136], leaf: [148, 238, 176],
      petalA: [255, 112, 98], petalB: [255, 188, 124], petalC: [242, 138, 202], center: [255, 232, 118],
      spark: [255, 218, 152],
    },
    // Midnight Electric + Cyan & Magenta Triad (high-clarity creative energy)
    cyber: {
      bg: "#040610", paper: false,
      letterA: [140, 246, 255], letterB: [248, 104, 255], edge: [226, 255, 255],
      stem: [58, 212, 198], leaf: [112, 244, 230],
      petalA: [255, 76, 182], petalB: [168, 138, 255], petalC: [84, 228, 255], center: [255, 240, 128],
      spark: [142, 250, 255],
    },
    // Phosphor CRT (retro focus monochrome-analogous)
    phosphor: {
      bg: "#020603", paper: false,
      letterA: [132, 255, 168], letterB: [56, 204, 108], edge: [212, 255, 224],
      stem: [54, 184, 96], leaf: [108, 236, 144],
      petalA: [174, 255, 184], petalB: [236, 255, 218], petalC: [118, 246, 172], center: [255, 255, 184],
      spark: [176, 255, 198],
    },
    // Espresso Hearth + Warm Amber & Olive (intimacy & restorative glow)
    amber: {
      bg: "#0b0604", paper: false,
      letterA: [255, 224, 148], letterB: [232, 144, 62], edge: [255, 240, 186],
      stem: [152, 184, 88], leaf: [188, 214, 118],
      petalA: [255, 108, 72], petalB: [255, 198, 92], petalC: [255, 152, 74], center: [255, 246, 194],
      spark: [255, 222, 132],
    },
    // Velvet Dusk + Twilight Coral & Violet (wonder & evening radiance)
    sunset: {
      bg: "#0b050d", paper: false,
      letterA: [255, 226, 178], letterB: [255, 108, 126], edge: [255, 242, 204],
      stem: [148, 124, 146], leaf: [192, 154, 168],
      petalA: [255, 92, 132], petalB: [255, 188, 122], petalC: [228, 122, 222], center: [255, 240, 148],
      spark: [255, 206, 146],
    },
    // Warm Editorial Cream Paper (gallery print legibility, deep ink & crimson)
    paper: {
      bg: "#f5f0e6", paper: true,
      letterA: [34, 30, 38], letterB: [92, 62, 76], edge: [18, 16, 24],
      stem: [38, 114, 66], leaf: [62, 140, 84],
      petalA: [188, 34, 78], petalB: [214, 78, 116], petalC: [178, 78, 38], center: [194, 118, 10],
      spark: [156, 54, 96],
    },
    // Cool Nordic Paper Mist (architectural serene clarity)
    mist: {
      bg: "#eaeff5", paper: true,
      letterA: [22, 34, 58], letterB: [64, 92, 132], edge: [12, 20, 38],
      stem: [32, 118, 98], leaf: [56, 146, 118],
      petalA: [196, 44, 102], petalB: [220, 86, 138], petalC: [116, 68, 178], center: [198, 124, 16],
      spark: [96, 76, 166],
    },
  };

  // Large, intricate multi-layered ASCII botanical blueprints (~15-17 cols x 9 rows)
  // Relative entries: [dc, dr, char, role]
  // roles: 0=stamen/core, 1=inner crown, 2=mid petals, 3=outer lacy fringe, 4=green calyx base
  const FLOWER_SPECIES = [
    // 0: Grand Layered Cabbage Rose / Peony (17 cols x 9 rows — visually circular at 0.6 aspect)
    [
      // Golden/warm swirling core (role 0)
      [0, 0, "@", 0], [-1, 0, "(", 0], [1, 0, ")", 0], [0, -1, "o", 0],
      // Inner cupped crown (role 1)
      [-2, 0, "(", 1], [2, 0, ")", 1], [-1, -1, "*", 1], [1, -1, "*", 1],
      [0, 1, "~", 1], [-1, 1, "\\", 1], [1, 1, "/", 1], [0, -2, "_", 1],
      [-2, -1, "{", 1], [2, -1, "}", 1],
      // Lush billowing mid-petals (role 2)
      [-3, 0, "(", 2], [3, 0, ")", 2], [-4, 0, "{", 2], [4, 0, "}", 2],
      [-3, -1, "(", 2], [3, -1, ")", 2], [-4, -1, "/", 2], [4, -1, "\\", 2],
      [-1, -2, "(", 2], [1, -2, ")", 2], [-2, -2, "~", 2], [2, -2, "~", 2],
      [-3, -2, "/", 2], [3, -2, "\\", 2], [0, -3, "~", 2], [-1, -3, "-", 2], [1, -3, "-", 2],
      [-2, -3, ".", 2], [2, -3, ".", 2],
      [-2, 1, "(", 2], [2, 1, ")", 2], [-3, 1, "\\", 2], [3, 1, "/", 2],
      [-4, 1, "\\", 2], [4, 1, "/", 2], [-1, 2, "~", 2], [1, 2, "~", 2], [0, 2, "-", 2],
      [-2, 2, "\\", 2], [2, 2, "/", 2],
      // Delicate outer stippled halo & curled tips (role 3)
      [-5, 0, "(", 3], [5, 0, ")", 3], [-6, 0, ".", 3], [6, 0, ".", 3],
      [-5, -1, "~", 3], [5, -1, "~", 3], [-5, 1, ",", 3], [5, 1, ",", 3],
      [-4, -2, "'", 3], [4, -2, "'", 3], [-3, -3, ".", 3], [3, -3, ".", 3],
      [0, -4, ".", 3], [-1, -4, "'", 3], [1, -4, "'", 3],
      // Sepal/calyx cradle beneath flower (role 4)
      [-1, 3, "\\", 4], [0, 3, "v", 4], [1, 3, "/", 4], [-2, 3, "~", 4], [2, 3, "~", 4],
    ],
    // 1: Radiant Sunflower / Aster (17 cols x 9 rows — textured disc + 12+ ray petals)
    [
      // Seed-spiral textured center disc (role 0 & 1)
      [0, 0, "#", 0], [-1, 0, "o", 0], [1, 0, "o", 0], [0, -1, "o", 0], [0, 1, "o", 0],
      [-1, -1, ":", 0], [1, -1, ":", 0], [-1, 1, ":", 0], [1, 1, ":", 0],
      [-2, 0, "(", 1], [2, 0, ")", 1], [-2, -1, "*", 1], [2, -1, "*", 1],
      [-2, 1, "*", 1], [2, 1, "*", 1], [0, -2, "*", 1], [-1, -2, "*", 1], [1, -2, "*", 1],
      [0, 2, "*", 1], [-1, 2, "*", 1], [1, 2, "*", 1],
      // Long radiating ray petals (role 2)
      [-3, 0, "=", 2], [3, 0, "=", 2], [-4, 0, "-", 2], [4, 0, "-", 2],
      [-5, 0, "~", 2], [5, 0, "~", 2],
      [0, -3, "|", 2], [0, 3, "|", 2],
      [-3, -1, "~", 2], [3, -1, "~", 2], [-4, -1, "\\", 2], [4, -1, "/", 2],
      [-3, 1, "~", 2], [3, 1, "~", 2], [-4, 1, "/", 2], [4, 1, "\\", 2],
      [-2, -2, "\\", 2], [2, -2, "/", 2], [-3, -2, "\\", 2], [3, -2, "/", 2],
      [-1, -3, "\\", 2], [1, -3, "/", 2],
      [-2, 2, "/", 2], [2, 2, "\\", 2], [-3, 2, "/", 2], [3, 2, "\\", 2],
      // Tapered glowing petal tips (role 3)
      [-6, 0, "<", 3], [6, 0, ">", 3], [-7, 0, ".", 3], [7, 0, ".", 3],
      [0, -4, "^", 3], [-2, -3, ".", 3], [2, -3, ".", 3],
      [-5, -2, "`", 3], [5, -2, "'", 3], [-5, 2, ",", 3], [5, 2, ".", 3],
      [-1, 3, "/", 3], [1, 3, "\\", 3],
      // Calyx base (role 4)
      [0, 4, "v", 4], [-1, 4, "\\", 4], [1, 4, "/", 4],
    ],
    // 2: Royal Cupped Lotus / Magnolia Blossom (15 cols x 9 rows)
    [
      // Glowing anthers & center (role 0 & 1)
      [0, 0, "@", 0], [-1, 0, "o", 0], [1, 0, "o", 0], [0, -1, "Y", 0],
      [-1, -1, "*", 1], [1, -1, "*", 1], [0, -2, "|", 1], [-1, -2, "*", 1], [1, -2, "*", 1],
      [-2, 0, "(", 1], [2, 0, ")", 1], [0, 1, "O", 1],
      // Sculpted layered goblet petals (role 2)
      [-3, 0, "(", 2], [3, 0, ")", 2], [-4, 0, "(", 2], [4, 0, ")", 2],
      [-2, -1, "(", 2], [2, -1, ")", 2], [-3, -1, "/", 2], [3, -1, "\\", 2],
      [-4, -1, "\\", 2], [4, -1, "/", 2], [-2, -2, "\\", 2], [2, -2, "/", 2],
      [-3, -2, "~", 2], [3, -2, "~", 2], [0, -3, "^", 2], [-1, -3, "/", 2], [1, -3, "\\", 2],
      [-1, 1, "\\", 2], [1, 1, "/", 2], [-2, 1, "\\", 2], [2, 1, "/", 2],
      [-3, 1, "\\", 2], [3, 1, "/", 2], [0, 2, "~", 2], [-1, 2, "\\", 2], [1, 2, "/", 2],
      // Open wing petal tips (role 3)
      [-5, -1, "~", 3], [5, -1, "~", 3], [-6, -1, ".", 3], [6, -1, ".", 3],
      [-5, 0, "(", 3], [5, 0, ")", 3], [-4, -2, ".", 3], [4, -2, ".", 3],
      [-2, -3, "'", 3], [2, -3, "'", 3],
      // Calyx leaves (role 4)
      [-2, 2, "~", 4], [2, 2, "~", 4], [-1, 3, "\\", 4], [0, 3, "V", 4], [1, 3, "/", 4],
    ],
    // 3: Star Lily / Hibiscus with Extended Stamen (17 cols x 9 rows)
    [
      // Prominent stamen filament & pollen tips (role 0)
      [0, -1, "@", 0], [0, 0, "|", 0], [-1, -2, "*", 0], [1, -2, "*", 0], [0, -2, ":", 0],
      // Deep throat corona (role 1)
      [-1, 0, "(", 1], [1, 0, ")", 1], [-1, 1, "o", 1], [1, 1, "o", 1], [0, 1, "v", 1],
      [-2, -1, "~", 1], [2, -1, "~", 1],
      // 5 wide notched petals (role 2)
      [-3, -1, "/", 2], [3, -1, "\\", 2], [-4, -1, "(", 2], [4, -1, ")", 2],
      [-2, 0, "~", 2], [2, 0, "~", 2], [-3, 0, "(", 2], [3, 0, ")", 2],
      [-4, 0, "~", 2], [4, 0, "~", 2], [-5, 0, "(", 2], [5, 0, ")", 2],
      [-2, -2, "/", 2], [2, -2, "\\", 2], [-3, -2, "~", 2], [3, -2, "~", 2],
      [-1, -3, "/", 2], [1, -3, "\\", 2], [0, -3, "~", 2],
      [-2, 1, "(", 2], [2, 1, ")", 2], [-3, 1, "\\", 2], [3, 1, "/", 2],
      [-2, 2, "\\", 2], [2, 2, "/", 2], [-1, 2, "~", 2], [1, 2, "~", 2],
      // Silky ruffled outer border (role 3)
      [-6, 0, ".", 3], [6, 0, ".", 3], [-5, -1, "'", 3], [5, -1, "'", 3],
      [-4, -2, ".", 3], [4, -2, ".", 3], [-4, 1, "~", 3], [4, 1, "~", 3],
      [-3, 2, ",", 3], [3, 2, ",", 3],
      // Green calyx cradle (role 4)
      [-1, 3, "\\", 4], [0, 3, "v", 4], [1, 3, "/", 4],
    ],
  ];

  // Intricate secondary blossoms & cupped rosebuds (9-11 cols x 5 rows) for side branches & mid-tiers
  const FLOWER_BUDS = [
    // 0: Detailed Cupped Rosebud
    [
      [0, 0, "@", 0], [-1, 0, "(", 1], [1, 0, ")", 1], [0, -1, "o", 1],
      [-2, 0, "{", 2], [2, 0, "}", 2], [-1, -1, "*", 2], [1, -1, "*", 2], [0, -2, "~", 2],
      [-2, -1, "~", 3], [2, -1, "~", 3], [-3, 0, ".", 3], [3, 0, ".", 3],
      [-1, 1, "\\", 4], [0, 1, "v", 4], [1, 1, "/", 4],
    ],
    // 1: Compact Star Daisy
    [
      [0, 0, "o", 0], [-1, 0, "*", 1], [1, 0, "*", 1], [0, -1, "*", 1], [0, 1, "*", 1],
      [-2, 0, "-", 2], [2, 0, "-", 2], [-1, -1, "\\", 2], [1, -1, "/", 2], [-1, 1, "/", 2], [1, 1, "\\", 2],
      [-3, 0, "~", 3], [3, 0, "~", 3], [0, -2, "^", 3],
      [-1, 2, "\\", 4], [0, 2, "v", 4], [1, 2, "/", 4],
    ],
  ];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const hash = (a, b, c = 0) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const lerpRGB = (a, b, t) => [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
  const rgbStr = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

  // --- Perceptual Color Theory & Psychology Engine ---
  const hexToRGB = (hex) => {
    const clean = String(hex || "").replace(/[^0-9a-f]/gi, "");
    if (clean.length === 3) {
      return [parseInt(clean[0] + clean[0], 16), parseInt(clean[1] + clean[1], 16), parseInt(clean[2] + clean[2], 16)];
    }
    if (clean.length === 6) {
      return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
    }
    return [4, 4, 6];
  };

  const relLuminance = ([r, g, b]) => {
    const lin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };

  const contrastRatio = (c1, c2) => {
    const l1 = relLuminance(c1), l2 = relLuminance(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const rgbToHsl = ([r, g, b]) => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h * 360, s, l];
  };

  const hslToRgb = (h, s, l) => {
    h = ((h % 360) + 360) % 360 / 360;
    s = clamp(s, 0, 1);
    l = clamp(l, 0, 1);
    if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2 = (t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [Math.round(hue2(h + 1 / 3) * 255), Math.round(hue2(h) * 255), Math.round(hue2(h - 1 / 3) * 255)];
  };

  const hueDist = (a, b) => {
    const d = Math.abs(((a - b) % 360 + 540) % 360 - 180);
    return d;
  };

  // Pull a foreground color cleanly away from bg until WCAG contrast ratio >= minRatio while preserving hue mood
  const ensureReadable = (rgb, bgRGB, minRatio, lightBg) => {
    if (contrastRatio(rgb, bgRGB) >= minRatio) return rgb;
    const [h, s, l0] = rgbToHsl(rgb);
    let lo = lightBg ? 0.04 : l0;
    let hi = lightBg ? l0 : 0.96;
    let best = rgb;
    for (let it = 0; it < 12; it++) {
      const mid = (lo + hi) * 0.5;
      const probe = hslToRgb(h, s, mid);
      const cr = contrastRatio(probe, bgRGB);
      if (cr >= minRatio) {
        best = probe;
        if (lightBg) lo = mid; else hi = mid;
      } else {
        if (lightBg) hi = mid; else lo = mid;
      }
    }
    return best;
  };

  // Computes an adaptive harmonic palette given any palette preset + optional custom background hex
  function resolveEffectivePalette(paletteId, customBgHex) {
    const base = PALETTES[paletteId] || PALETTES.botanical;
    const activeBgHex = customBgHex && /^#?[0-9a-f]{3,6}$/i.test(customBgHex) ? (customBgHex.startsWith("#") ? customBgHex : "#" + customBgHex) : base.bg;
    const bgRGB = hexToRGB(activeBgHex);
    const bgLum = relLuminance(bgRGB);
    const lightBg = bgLum > 0.34;
    const [bgH] = rgbToHsl(bgRGB);
    // True chromatic intensity (0..1) so off-white paper (#f5f0e6) or obsidian neutrals aren't misread as vivid hues
    const bgChroma = (Math.max(bgRGB[0], bgRGB[1], bgRGB[2]) - Math.min(bgRGB[0], bgRGB[1], bgRGB[2])) / 255;

    // If no custom background override and mode matches preset, return pristine curated palette
    if (!customBgHex || activeBgHex.toLowerCase() === base.bg.toLowerCase()) {
      return {
        ...base,
        bg: activeBgHex,
        bgRGB,
        paper: lightBg,
        harmonyNote: lightBg ? "High-legibility editorial ink" : "Luminous botanical contrast",
      };
    }

    // Re-map luminances (and split-complements if background itself is saturated) cleanly
    const adaptColor = (rgb, minContrast, targetSatBoost = 0) => {
      let [h, s, l] = rgbToHsl(rgb);
      // Avoid foreground disappearing when background has strong chromatic saturation of the same hue
      if (bgChroma > 0.18 && hueDist(h, bgH) < 36) {
        // Rotate gently onto split-complementary / analogous safe harbor
        h = (h + (hueDist(h + 150, bgH) > hueDist(h - 150, bgH) ? 150 : -150)) % 360;
      }
      // Shift luminance into optimal psychological band for current background surface
      l = lightBg ? clamp(0.22 + l * 0.22, 0.18, 0.44) : clamp(0.48 + l * 0.40, 0.54, 0.94);
      s = clamp(s + targetSatBoost, 0.14, 0.96);
      return ensureReadable(hslToRgb(h, s, l), bgRGB, minContrast, lightBg);
    };

    // Harmonized typography tinted subtly complementary to bg hue for crisp visual warmth/coolness
    const compTextH = bgChroma > 0.12 ? (bgH + 175) % 360 : rgbToHsl(base.letterA)[0];
    const letterA = ensureReadable(hslToRgb(compTextH, bgChroma > 0.16 ? 0.18 : 0.10, lightBg ? 0.14 : 0.92), bgRGB, 7.2, lightBg);
    const letterB = ensureReadable(adaptColor(base.letterB, 5.2, lightBg ? 0.08 : 0), bgRGB, 5.2, lightBg);
    const edge = ensureReadable(hslToRgb(compTextH, lightBg ? 0.20 : 0.14, lightBg ? 0.09 : 0.95), bgRGB, 8.2, lightBg);

    // Preserve chosen palette's floral hues on neutral dark/paper surfaces; split-complement on chromatic backgrounds
    let petalA = adaptColor(base.petalA, 4.6, 0.06);
    let petalB = adaptColor(base.petalB, 4.0, 0.04);
    let petalC = adaptColor(base.petalC || base.petalA, 4.4, 0.05);
    if (bgChroma > 0.22) {
      const split1 = (bgH + 152) % 360;
      const split2 = (bgH + 208) % 360;
      petalA = ensureReadable(hslToRgb(split1, 0.86, lightBg ? 0.36 : 0.66), bgRGB, 4.6, lightBg);
      petalB = ensureReadable(hslToRgb(split1, 0.72, lightBg ? 0.44 : 0.80), bgRGB, 3.8, lightBg);
      petalC = ensureReadable(hslToRgb(split2, 0.82, lightBg ? 0.38 : 0.68), bgRGB, 4.4, lightBg);
    }

    // Restorative botanical stems (shift slightly teal/olive if background itself is bright green)
    let stemH = bgChroma > 0.18 && hueDist(138, bgH) < 40 ? (bgH > 130 ? 88 : 168) : rgbToHsl(base.stem)[0];
    const stem = ensureReadable(hslToRgb(stemH, lightBg ? 0.56 : 0.62, lightBg ? 0.31 : 0.54), bgRGB, 3.6, lightBg);
    const leaf = ensureReadable(hslToRgb(stemH + 8, lightBg ? 0.52 : 0.66, lightBg ? 0.36 : 0.66), bgRGB, 3.8, lightBg);
    const center = ensureReadable(hslToRgb(lightBg ? 36 : 46, 0.92, lightBg ? 0.38 : 0.70), bgRGB, 4.8, lightBg);
    const spark = ensureReadable(lerpRGB(center, petalB, 0.45), bgRGB, 4.0, lightBg);

    return {
      bg: activeBgHex,
      bgRGB,
      paper: lightBg,
      letterA, letterB, edge,
      stem, leaf,
      petalA, petalB, petalC, center, spark,
      harmonyNote: bgChroma > 0.22 ? "Split-complementary contrast lock" : lightBg ? "Light-surface ink adaptation" : "Luminous dark adaptation",
    };
  }

  class TextArtEngine {
    constructor() {
      this.opts = {
        text: "BLOOM",
        style: "bloom",      // bloom | sakura | celestial | matrix | sculpt
        font: "serif",       // serif | display | mono | script
        palette: "botanical",
        customBg: "",        // optional custom hex background (adapts foreground via color theory!)
        density: 1,          // 0=chunky, 1=fine, 2=ultra
        bloomAmount: 0.75,
        glow: 0.65,
        motion: 1,
      };
      this.W = 800;
      this.H = 600;
      this.padLeft = 0;
      this.cols = 0;
      this.rows = 0;
      this.cellW = 4;
      this.cellH = 6.5;
      this.cells = [];
      this.flowerHeads = [];
      this.petals = [];
      this.burstParticles = [];
      this.rainStreams = [];
      this.startTime = performance.now();
      this.charBirths = []; // per character index timestamps so existing letters never reset!
      // Stagger initial letters forward so text clearly animates in on first load!
      this._syncCharBirths(this.opts.text, this.startTime, 125);
      const initPal = this.getPalette();
      this.curBgRGB = [...initPal.bgRGB];
      this.mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false, presence: 0 };
      this.ripples = [];
      this.dust = Array.from({ length: 55 }, () => ({
        x: Math.random(), y: Math.random(), s: 0.3 + Math.random() * 0.9, p: Math.random() * 6.283,
      }));
    }

    getPalette() {
      return resolveEffectivePalette(this.opts.palette, this.opts.customBg);
    }

    _syncCharBirths(newText, baseMs, staggerMs = 0) {
      const now = performance.now();
      const prev = this.charBirths || [];
      const next = [];
      let prefix = 0;
      while (prefix < prev.length && prefix < newText.length && prev[prefix].ch === newText[prefix]) {
        next.push(prev[prefix]);
        prefix++;
      }
      for (let i = prefix; i < newText.length; i++) {
        next.push({ ch: newText[i], birthMs: (baseMs ?? now) + (i - prefix) * staggerMs });
      }
      this.charBirths = next;
    }

    setOptions(partial) {
      const prev = this.opts;
      const textChanged = partial.text !== undefined && partial.text !== prev.text;
      const styleChanged =
        (partial.style !== undefined && partial.style !== prev.style) ||
        (partial.font !== undefined && partial.font !== prev.font) ||
        (partial.palette !== undefined && partial.palette !== prev.palette) ||
        (partial.customBg !== undefined && partial.customBg !== prev.customBg) ||
        (partial.density !== undefined && partial.density !== prev.density) ||
        (partial.bloomAmount !== undefined && partial.bloomAmount !== prev.bloomAmount);

      if (textChanged) {
        this._syncCharBirths(partial.text, performance.now(), 0);
      }
      Object.assign(this.opts, partial);
      if (textChanged || styleChanged) {
        // Keep time running smoothly when typing or switching backgrounds/colors!
        this.build(this.W, this.H, true, this.padLeft);
      }
    }

    replay() {
      this.startTime = performance.now();
      this.charBirths = [];
      this._syncCharBirths(this.opts.text || "BLOOM", this.startTime, 125);
      this.burstParticles = [];
      this.build(this.W, this.H, true, this.padLeft);
    }

    addBurst(wx, wy) {
      const pal = this.getPalette();
      const chars = this.opts.style === "matrix" ? ["0", "1", "+", "*", ":"] : ["*", "o", "~", "+", ".", "(", ")"];
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const spd = 28 + Math.random() * 90;
        const col = i % 4 === 0 ? pal.center : i % 2 === 0 ? pal.petalA : pal.petalB;
        this.burstParticles.push({
          x: wx, y: wy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 22,
          life: 0,
          maxLife: 1.3 + Math.random() * 1.1,
          ch: chars[i % chars.length],
          color: rgbStr(col),
        });
      }
      this.ripples.push({ x: wx, y: wy, t: (performance.now() - this.startTime) / 1000 });
    }

    build(W, H, preserveTime = true, padLeft = this.padLeft) {
      this.W = Math.max(200, W);
      this.H = Math.max(200, H);
      this.padLeft = padLeft || 0;
      if (!preserveTime) this.startTime = performance.now();

      // Balanced character grid adapted smoothly for desktop & tall portrait mobile screens
      const availW = Math.max(200, this.W - this.padLeft);
      const isPortrait = this.H > availW * 1.15;
      const minDim = Math.min(availW, this.H);
      const densityScale = this.opts.density === 0 ? 1.32 : this.opts.density === 2 ? 0.78 : 1.0;
      const baseSize = clamp(minDim * (isPortrait ? 0.0112 : 0.0098) * densityScale, 4.2, 11.4);
      this.cellH = baseSize;
      this.cellW = this.cellH * CHAR_ASPECT;
      this.cols = clamp(Math.floor(availW / this.cellW), 54, 280);
      this.rows = clamp(Math.floor(this.H / this.cellH), 32, 190);

      const rawText = (this.opts.text || "").replace(/\r\n/g, "\n");
      const displayRaw = rawText.length ? rawText : " ";
      const lines = displayRaw.split("\n").slice(0, 6);

      const SS = 2;
      const sw = this.cols * SS, sh = this.rows * SS;
      const off = document.createElement("canvas");
      off.width = sw; off.height = sh;
      const octx = off.getContext("2d", { willReadFrequently: true });

      const fontTpl = FONT_STYLES[this.opts.font] || FONT_STYLES.serif;
      const targetW = sw * (isPortrait ? 0.88 : 0.80);
      const isGarden = this.opts.style === "bloom" || this.opts.style === "sakura";
      const targetH = sh * (isPortrait ? (isGarden ? 0.30 : 0.46) : (isGarden ? 0.42 : 0.62));
      let fontSize = Math.floor((targetH / Math.max(1, lines.length)) * 0.90);

      while (fontSize > 12) {
        octx.font = fontTpl.replace("{S}", String(fontSize));
        let maxLineW = 0;
        for (const line of lines) {
          const w = octx.measureText(line || " ").width;
          if (w > maxLineW) maxLineW = w;
        }
        if (maxLineW <= targetW && fontSize * 1.15 * lines.length <= targetH) break;
        fontSize = Math.floor(fontSize * 0.9);
      }

      octx.clearRect(0, 0, sw, sh);
      octx.font = fontTpl.replace("{S}", String(fontSize));
      octx.textAlign = "left";
      octx.textBaseline = "middle";
      octx.fillStyle = "#ffffff";

      // Compute exact horizontal x-bounds and birth time per typed character!
      const lineH = fontSize * 1.15;
      const centerY = isGarden ? sh * (isPortrait ? 0.56 : 0.64) : sh * 0.50;
      const startY = centerY - ((lines.length - 1) * lineH) * 0.5;
      const charRanges = [];
      let globalIdx = 0;

      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        const totalW = octx.measureText(line).width;
        let curX = (sw - totalW) * 0.5;
        const yMid = startY + li * lineH;
        const ranges = [];
        for (let ci = 0; ci < line.length; ci++) {
          const ch = line[ci];
          const cw = octx.measureText(ch).width;
          const bMs = this.charBirths[globalIdx]?.birthMs ?? this.startTime;
          ranges.push({
            x0: curX / SS,
            x1: (curX + cw) / SS,
            yc: yMid / SS,
            birthSec: (bMs - this.startTime) / 1000,
          });
          octx.fillText(ch, curX, yMid);
          curX += cw;
          globalIdx++;
        }
        charRanges.push({ y0: (yMid - lineH * 0.55) / SS, y1: (yMid + lineH * 0.55) / SS, ranges });
        globalIdx++; // newline slot
      }

      const charInfoAt = (c, r) => {
        for (let li = 0; li < charRanges.length; li++) {
          const lr = charRanges[li];
          if (r >= lr.y0 && r <= lr.y1 && lr.ranges.length) {
            for (let ci = 0; ci < lr.ranges.length; ci++) {
              const cr = lr.ranges[ci];
              if (c >= cr.x0 - 1 && c <= cr.x1 + 1) {
                const charSpan = Math.max(4, cr.x1 - cr.x0);
                const sweep = clamp((c - cr.x0) / charSpan, 0, 1) * 0.16 + Math.abs(r - cr.yc) * 0.012;
                return { birth: cr.birthSec, sweep };
              }
            }
            const edgeRange = lr.ranges[c < lr.ranges[0].x0 ? 0 : lr.ranges.length - 1];
            return { birth: edgeRange.birthSec, sweep: 0.08 };
          }
        }
        return { birth: 0, sweep: 0 };
      };

      const px = octx.getImageData(0, 0, sw, sh).data;
      const cov = new Float32Array(this.cols * this.rows);
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          let sum = 0;
          for (let dy = 0; dy < SS; dy++) {
            for (let dx = 0; dx < SS; dx++) {
              sum += px[((r * SS + dy) * sw + (c * SS + dx)) * 4 + 3] / 255;
            }
          }
          cov[r * this.cols + c] = sum * 0.25;
        }
      }

      const distIn = new Int16Array(this.cols * this.rows).fill(99);
      const distOut = new Int16Array(this.cols * this.rows).fill(99);
      const qOut = [], qIn = [];
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const i = r * this.cols + c;
          if (cov[i] > 0.20) { distOut[i] = 0; qOut.push(i); }
          else { distIn[i] = 0; qIn.push(i); }
        }
      }
      for (let qi = 0; qi < qOut.length; qi++) {
        const i = qOut[qi], c = i % this.cols, r = (i / this.cols) | 0, d = distOut[i] + 1;
        if (d > 6) continue;
        for (const j of [c > 0 ? i - 1 : -1, c < this.cols - 1 ? i + 1 : -1, r > 0 ? i - this.cols : -1, r < this.rows - 1 ? i + this.cols : -1]) {
          if (j >= 0 && distOut[j] > d) { distOut[j] = d; qOut.push(j); }
        }
      }
      for (let qi = 0; qi < qIn.length; qi++) {
        const i = qIn[qi], c = i % this.cols, r = (i / this.cols) | 0, d = distIn[i] + 1;
        if (d > 10) continue;
        for (const j of [c > 0 ? i - 1 : -1, c < this.cols - 1 ? i + 1 : -1, r > 0 ? i - this.cols : -1, r < this.rows - 1 ? i + this.cols : -1]) {
          if (j >= 0 && distIn[j] > d) { distIn[j] = d; qIn.push(j); }
        }
      }

      const pal = this.getPalette();
      const cellMap = new Map();
      const setCell = (c, r, obj) => {
        if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return;
        const key = r * this.cols + c;
        const existing = cellMap.get(key);
        if (!existing || obj.prio >= existing.prio) cellMap.set(key, obj);
      };

      const topContours = [];
      const sideContours = [];
      const bottomEdges = [];

      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const i = r * this.cols + c;
          const v = cov[i];
          if (v <= 0.14) continue;

          const di = distIn[i];
          const isEdge = di <= 1;
          const vNorm = r / this.rows;
          const hNorm = c / this.cols;
          const colRGB = isEdge ? pal.edge : lerpRGB(pal.letterA, pal.letterB, clamp(0.12 + vNorm * 0.72 + hNorm * 0.16, 0, 1));
          const shade = isEdge ? 0.90 : clamp(0.54 + Math.min(di, 5) * 0.085 + v * 0.12 - vNorm * 0.16, 0.35, 1.0);
          const ch = RAMP[clamp(Math.round(shade * (RAMP.length - 1)), 2, RAMP.length - 1)];
          const ci = charInfoAt(c, r);

          setCell(c, r, {
            c, r, ch,
            color: rgbStr(colRGB),
            alpha: clamp(v * 1.15, 0.54, 1.0),
            delay: ci.birth + ci.sweep + hash(c, r) * 0.10,
            seed: hash(c, r, 3),
            kind: "letter",
            sway: 0,
            prio: isEdge ? 2 : 3,
          });

          if (isEdge) {
            const upEmpty = r > 1 && cov[(r - 1) * this.cols + c] <= 0.14;
            const dnEmpty = r < this.rows - 2 && cov[(r + 1) * this.cols + c] <= 0.14;
            const sideEmpty = (c > 1 && cov[r * this.cols + (c - 1)] <= 0.14) || (c < this.cols - 2 && cov[r * this.cols + (c + 1)] <= 0.14);
            if (upEmpty) {
              // Ensure open sky above so stems never shoot up through interior letter valleys like 'M' or 'O'
              let clearSky = true;
              for (let ky = 1; ky <= 14 && r - ky >= 0; ky++) {
                if (cov[(r - ky) * this.cols + c] > 0.14) { clearSky = false; break; }
              }
              if (clearSky) topContours.push({ c, r, birth: ci.birth });
            } else if (sideEmpty) {
              sideContours.push({ c, r, birth: ci.birth });
            }
            if (dnEmpty) {
              let clearBelow = true;
              for (let ky = 1; ky <= 8 && r + ky < this.rows; ky++) {
                if (cov[(r + ky) * this.cols + c] > 0.14) { clearBelow = false; break; }
              }
              if (clearBelow) bottomEdges.push({ c, r, birth: ci.birth });
            }
          }
        }
      }

      const style = this.opts.style;
      const bloomAmt = clamp(this.opts.bloomAmount, 0, 1);
      this.flowerHeads = [];
      this.petals = [];
      this.rainStreams = [];

      if ((style === "bloom" || style === "sakura") && (topContours.length || sideContours.length) && bloomAmt > 0.05) {
        this._growBotanicals(topContours, sideContours, bottomEdges, cov, setCell, pal, style, bloomAmt);
      } else if (style === "celestial" && topContours.length && bloomAmt > 0.05) {
        this._growCelestial(topContours, setCell, pal, bloomAmt);
      } else if (style === "matrix" && bottomEdges.length) {
        this._buildMatrixRain(bottomEdges, pal, bloomAmt);
      }

      if (style !== "sculpt") {
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const i = r * this.cols + c;
            if (cov[i] > 0.14 || distOut[i] > 2 || cellMap.has(i)) continue;
            const ci = charInfoAt(c, r);
            setCell(c, r, {
              c, r,
              ch: distOut[i] === 1 ? ":" : ".",
              color: rgbStr(pal.edge),
              alpha: distOut[i] === 1 ? 0.24 : 0.10,
              delay: ci.birth + 0.18 + hash(c, r, 9) * 0.22,
              seed: hash(c, r, 11),
              kind: "halo",
              sway: 0.10,
              prio: 0,
            });
          }
        }
      }

      this.cells = Array.from(cellMap.values());
      this.cells.sort((a, b) => (a.prio !== b.prio ? a.prio - b.prio : a.color < b.color ? -1 : a.color > b.color ? 1 : 0));
    }

    _growBotanicals(topContours, sideContours, bottomEdges, cov, setCell, pal, style, bloomAmt) {
      // Rich tiered garden: well-spaced hero crowns + branching rosebuds & side blooms
      const minSpacing = Math.max(7.0, 14.2 - bloomAmt * 6.4);
      const maxAnchors = Math.max(3, Math.round(3 + bloomAmt * 7.5));
      const candidates = topContours.slice().sort((a, b) => a.c - b.c);
      if (candidates.length < maxAnchors) {
        candidates.push(...sideContours.filter((_, idx) => idx % 3 === 0));
      }

      const anchors = [];
      // Pick evenly distributed top peaks along the phrase
      const step = Math.max(1, Math.floor(candidates.length / Math.max(1, maxAnchors * 3)));
      for (let i = 0; i < candidates.length && anchors.length < maxAnchors; i += step) {
        const pt = candidates[i];
        if (!anchors.some((a) => Math.hypot((a.c - pt.c) * CHAR_ASPECT, a.r - pt.r) < minSpacing)) {
          anchors.push(pt);
        }
      }
      // Backfill extra peaks so letters look richly crowned
      for (let i = 0; i < candidates.length && anchors.length < maxAnchors; i++) {
        const pt = candidates[i];
        if (!anchors.some((a) => Math.hypot((a.c - pt.c) * CHAR_ASPECT, a.r - pt.r) < minSpacing)) {
          anchors.push(pt);
        }
      }

      const maxStemLen = Math.max(12, Math.round(Math.min(this.rows, this.cols * 0.72) * (0.20 + bloomAmt * 0.16)));
      const flowerHeads = [];

      const stampLeaf = (c, r, side, frac, delay, ai) => {
        const glyphs = side > 0 ? ["\\", "~", ">"] : ["/", "~", "<"];
        for (let li = 0; li < glyphs.length; li++) {
          const lc = c + side * (li + 1);
          const lr = r - Math.floor(li * 0.45);
          if (lc >= 0 && lc < this.cols && lr >= 0 && lr < this.rows && cov[lr * this.cols + lc] > 0.14) continue;
          setCell(lc, lr, {
            c: lc, r: lr, ch: glyphs[li],
            color: rgbStr(pal.leaf), alpha: 0.88 - li * 0.12,
            delay: delay + 0.06 + li * 0.05,
            seed: hash(lc, lr, 73 + li), kind: "leaf",
            sway: frac * 1.15, swayPhase: ai * 1.4, prio: 4,
          });
        }
      };

      const isHeadClear = (hc, hr, minR) => {
        const hcr = clamp(Math.round(hr), 0, this.rows - 1);
        const hcc = clamp(Math.round(hc), 0, this.cols - 1);
        // Verify a 5x3 clearance halo around the center so blooms/buds never straddle letters or counters
        for (let dr = -1; dr <= 1; dr++) {
          const rr = clamp(hcr + dr, 0, this.rows - 1);
          for (let dc = -2; dc <= 2; dc += 2) {
            const cc = clamp(hcc + dc, 0, this.cols - 1);
            if (cov[rr * this.cols + cc] > 0.14) return false;
          }
        }
        return !flowerHeads.some((fh) => Math.hypot((fh.c - hc) * CHAR_ASPECT, fh.r - hr) < minR);
      };

      for (let ai = 0; ai < anchors.length; ai++) {
        const root = anchors[ai];
        const hSeed = hash(root.c, root.r, 53);
        const tierMult = ai % 3 === 0 ? 0.96 : ai % 3 === 1 ? 0.48 : 0.72;
        const len = Math.max(7, Math.round(maxStemLen * (tierMult + (hSeed - 0.5) * 0.24)));
        const lean = (hash(root.c, root.r, 59) - 0.5) * 13;
        const arch = (hash(root.c, root.r, 61) - 0.5) * 7;
        const baseDelay = root.birth + 0.30 + (ai % 3) * 0.07 + hSeed * 0.14;

        let tipC = root.c, tipR = root.r;
        let prevIc = root.c;
        const stemPlan = [];
        const branchPlans = [];
        const leafPlans = [];

        for (let s = 1; s <= len; s++) {
          const frac = s / len;
          const cx = root.c + lean * frac + Math.sin(frac * Math.PI) * arch;
          const cy = root.r - s;
          const ic = Math.round(cx), ir = Math.round(cy);
          if (ir < 5 || ic < 7 || ic >= this.cols - 7) break;
          const touchesLetter = cov[ir * this.cols + ic] > 0.14;
          tipC = ic; tipR = ir;

          const dc = ic - prevIc;
          prevIc = ic;
          const stemCh = dc === 0 ? "|" : dc > 0 ? "/" : "\\";
          const stemDelay = baseDelay + frac * 0.58;

          if (!touchesLetter) {
            stemPlan.push({
              c: ic, r: ir, ch: stemCh, color: rgbStr(pal.stem), alpha: 0.94,
              delay: stemDelay, seed: hash(ic, ir, 71), kind: "stem",
              sway: frac * 1.05, swayPhase: ai * 1.4, prio: 4,
            });
          }

          if (!touchesLetter && len >= 12 && s === Math.floor(len * 0.52) && bloomAmt > 0.30) {
            const bSide = hash(ai, s, 83) > 0.5 ? 1 : -1;
            const bTargetC = ic + bSide * 5;
            const bTargetR = ir - 3;
            branchPlans.push({ ic, ir, bSide, bTargetC, bTargetR, frac, stemDelay, s });
          }

          if (!touchesLetter && s >= 3 && s <= len - 3 && (s === Math.floor(len * 0.34) || s === Math.floor(len * 0.72))) {
            leafPlans.push({ ic, ir, side: (s + ai) % 2 === 0 ? 1 : -1, frac, stemDelay });
          }
        }

        const headR = Math.max(5, tipR - 2);
        const fitsHero = isHeadClear(tipC, headR, 7.2);
        const fitsFallbackBud = !fitsHero && isHeadClear(tipC, headR, 4.6);
        if (!fitsHero && !fitsFallbackBud) continue; // never emit bare headless stems

        for (const st of stemPlan) setCell(st.c, st.r, st);
        for (const lf of leafPlans) stampLeaf(lf.ic, lf.ir, lf.side, lf.frac, lf.stemDelay, ai);

        for (const br of branchPlans) {
          if (isHeadClear(br.bTargetC, br.bTargetR, 5.2)) {
            for (let bs = 1; bs <= 4; bs++) {
              const sc = Math.round(br.ic + br.bSide * bs * 1.15);
              const sr = Math.round(br.ir - bs * 0.65);
              if (sc > 2 && sc < this.cols - 2 && sr > 2 && cov[sr * this.cols + sc] <= 0.14) {
                setCell(sc, sr, {
                  c: sc, r: sr, ch: bs < 4 ? (br.bSide > 0 ? "/" : "\\") : "~",
                  color: rgbStr(pal.stem), alpha: 0.88, delay: br.stemDelay + bs * 0.06,
                  seed: hash(sc, sr, 89), kind: "stem", sway: br.frac * 1.1, swayPhase: ai * 1.4, prio: 4,
                });
              }
            }
            flowerHeads.push({
              c: br.bTargetC, r: Math.max(4, br.bTargetR),
              delay: br.stemDelay + 0.25,
              species: (ai + br.s) % FLOWER_BUDS.length,
              isBud: true,
              sway: br.frac * 1.15, phase: ai * 1.4 + 0.7,
            });
          }
        }

        flowerHeads.push({
          c: tipC, r: headR,
          delay: baseDelay + 0.60,
          species: fitsHero ? (style === "sakura" ? (hSeed > 0.5 ? 2 : 0) : (ai + Math.floor(hSeed * 4)) % FLOWER_SPECIES.length) : ai % FLOWER_BUDS.length,
          isBud: !fitsHero,
          sway: 1.15, phase: ai * 1.4,
        });
      }

      // 2. Lower hanging botanical vines topped with compact rosebuds (3-4 accents below letters)
      if (bloomAmt > 0.30 && bottomEdges.length) {
        const dropCount = Math.min(4, Math.max(2, Math.round(1 + bloomAmt * 3)));
        const stepB = Math.max(1, Math.floor(bottomEdges.length / (dropCount + 1)));
        for (let di = 1; di <= dropCount; di++) {
          const pt = bottomEdges[Math.min(bottomEdges.length - 1, di * stepB)];
          const dropLen = 5 + Math.floor(hash(pt.c, pt.r, 139) * 5);
          let endC = pt.c, endR = pt.r;
          for (let s = 1; s <= dropLen; s++) {
            const dc = Math.round(Math.sin(s * 0.55 + di) * 1.1);
            const rr = pt.r + s;
            if (rr >= this.rows - 4) break;
            endC = pt.c + dc; endR = rr;
            if (cov[rr * this.cols + endC] > 0.14) continue;
            setCell(endC, rr, {
              c: endC, r: rr, ch: s % 2 === 0 ? "," : "|",
              color: rgbStr(pal.stem),
              alpha: 0.80, delay: pt.birth + 0.45 + s * 0.07,
              seed: hash(pt.c, rr, 141), kind: "stem",
              sway: s * 0.22, swayPhase: di, prio: 4,
            });
          }
          if (endR > pt.r + 3 && isHeadClear(endC, endR + 1, 5.0)) {
            flowerHeads.push({
              c: endC, r: Math.min(this.rows - 3, endR + 1),
              delay: pt.birth + 0.85,
              species: di % FLOWER_BUDS.length,
              isBud: true,
              sway: 1.0, phase: di * 1.7,
            });
          }
        }
      }

      // 3. Stamp large intricate multi-ring ASCII blossoms (and detailed buds) at every flower head
      for (let fi = 0; fi < flowerHeads.length; fi++) {
        const fl = flowerHeads[fi];
        const bp = fl.isBud
          ? FLOWER_BUDS[fl.species % FLOWER_BUDS.length]
          : FLOWER_SPECIES[fl.species % FLOWER_SPECIES.length];
        const tintAlt = hash(fl.c, fl.r, 107);
        const primaryPetal = tintAlt > 0.62 && pal.petalC ? pal.petalC : pal.petalA;
        this.flowerHeads.push({
          c: fl.c, r: fl.r, delay: fl.delay,
          color: rgbStr(primaryPetal),
          centerColor: rgbStr(pal.center),
          phase: fl.phase,
        });

        for (let pi = 0; pi < bp.length; pi++) {
          const [dc, dr, pch, role] = bp[pi];
          const pc = fl.c + dc, pr = fl.r + dr;
          const dist = Math.hypot(dc * CHAR_ASPECT, dr);
          let col;
          let alpha;
          let prio;
          if (role === 0) {
            col = pal.center;
            alpha = 1.0;
            prio = 8;
          } else if (role === 4) {
            col = pal.leaf;
            alpha = 0.92;
            prio = 5;
          } else if (role === 1) {
            col = lerpRGB(primaryPetal, pal.center, 0.22);
            alpha = 0.98;
            prio = 7;
          } else if (role === 2) {
            col = lerpRGB(primaryPetal, pal.petalB, clamp(dist * 0.14, 0, 0.72));
            alpha = 0.90;
            prio = 6;
          } else {
            col = pal.petalB;
            alpha = 0.68;
            prio = 5;
          }

          setCell(pc, pr, {
            c: pc, r: pr, ch: pch, color: rgbStr(col),
            alpha,
            delay: fl.delay + (role === 4 ? 0.0 : role * 0.11 + dist * 0.045),
            seed: hash(pc, pr, 101), kind: role === 4 ? "leaf" : "flower", bloom: role !== 4,
            sway: fl.sway + dist * 0.035, swayPhase: fl.phase,
            prio,
          });
        }

        const ox = this.padLeft + (Math.max(200, this.W - this.padLeft) - this.cols * this.cellW) * 0.5;
        this.petals.push({
          x: ox + fl.c * this.cellW,
          y: (fl.r / this.rows) * this.H,
          ch: style === "sakura" ? "o" : "*",
          color: rgbStr(fi % 2 === 0 ? primaryPetal : pal.petalB),
          phase: hash(fl.c, fl.r, 113) * 6.283,
          speed: 0.35 + hash(fl.c, fl.r, 127) * 0.55,
          drift: style === "sakura" ? 1 : -1,
          delay: fl.delay + 0.65,
        });
      }
    }

    _growCelestial(contours, setCell, pal, bloomAmt) {
      const count = Math.round(24 + bloomAmt * 48);
      for (let i = 0; i < count && contours.length; i++) {
        const pt = contours[Math.floor(hash(i, 7, 13) * contours.length)];
        const rayLen = 2 + Math.floor(hash(i, 19, 23) * (4 + bloomAmt * 6));
        const ang = -Math.PI * 0.5 + (hash(i, 31, 37) - 0.5) * 2.4;
        const dBase = pt.birth + 0.25;
        for (let s = 1; s <= rayLen; s++) {
          const c = Math.round(pt.c + (Math.cos(ang) * s) / CHAR_ASPECT);
          const r = Math.round(pt.r + Math.sin(ang) * s);
          const isTip = s === rayLen;
          setCell(c, r, {
            c, r, ch: isTip ? "*" : s % 2 === 0 ? "+" : ".",
            color: rgbStr(isTip ? pal.center : pal.spark), alpha: isTip ? 1 : 0.72,
            delay: dBase + s * 0.06, seed: hash(c, r, 131), kind: "star",
            sway: 0.25, swayPhase: i, prio: isTip ? 5 : 4,
          });
        }
      }
    }

    _buildMatrixRain(bottomEdges, pal, bloomAmt) {
      const stride = Math.max(2, Math.round(6 - bloomAmt * 4));
      for (let i = 0; i < bottomEdges.length; i += stride) {
        const pt = bottomEdges[i];
        if (hash(pt.c, pt.r, 149) > 0.6) {
          this.rainStreams.push({
            c: pt.c, startR: pt.r + 1,
            len: 5 + Math.floor(hash(pt.c, pt.r, 151) * 14),
            speed: 5 + hash(pt.c, pt.r, 157) * 9,
            phase: hash(pt.c, pt.r, 163) * 10,
            color: rgbStr(pal.stem), headColor: rgbStr(pal.edge),
          });
        }
      }
    }

    toPlainText() {
      const grid = Array.from({ length: this.rows }, () => new Array(this.cols).fill(" "));
      let minR = this.rows, maxR = -1, minC = this.cols, maxC = -1;
      for (const cell of this.cells) {
        if (cell.ch === " " || cell.kind === "halo") continue;
        grid[cell.r][cell.c] = cell.ch;
        if (cell.r < minR) minR = cell.r;
        if (cell.r > maxR) maxR = cell.r;
        if (cell.c < minC) minC = cell.c;
        if (cell.c > maxC) maxC = cell.c;
      }
      if (maxR < minR) return this.opts.text || "";
      const out = [];
      for (let r = minR; r <= maxR; r++) {
        out.push(grid[r].slice(minC, maxC + 1).join("").replace(/\s+$/, ""));
      }
      return out.join("\n");
    }

    render(ctx, W, H, nowMs, overrideTimeSec = null) {
      if (overrideTimeSec === null && (Math.abs(W - this.W) > 1 || Math.abs(H - this.H) > 1)) {
        this.build(W, H, true);
      }
      const pal = this.getPalette();
      const dark = !pal.paper;
      const t = overrideTimeSec !== null ? overrideTimeSec : (nowMs - this.startTime) / 1000;
      const motion = this.opts.motion;

      // Smoothly transition background RGB for soothing visual transitions
      if (overrideTimeSec !== null) {
        this.curBgRGB = [...pal.bgRGB];
      } else {
        this.curBgRGB = [
          this.curBgRGB[0] + (pal.bgRGB[0] - this.curBgRGB[0]) * 0.14,
          this.curBgRGB[1] + (pal.bgRGB[1] - this.curBgRGB[1]) * 0.14,
          this.curBgRGB[2] + (pal.bgRGB[2] - this.curBgRGB[2]) * 0.14,
        ];
      }
      const bgR = Math.round(this.curBgRGB[0]);
      const bgG = Math.round(this.curBgRGB[1]);
      const bgB = Math.round(this.curBgRGB[2]);
      ctx.fillStyle = `rgb(${bgR},${bgG},${bgB})`;
      ctx.fillRect(0, 0, W, H);

      // Subtle radial atmospheric depth so text & hero blooms sit in a serene studio vignette
      const availW = Math.max(200, W - this.padLeft);
      const ox = this.padLeft + (availW - this.cols * this.cellW) * 0.5;
      const oy = (H - this.rows * this.cellH) * 0.5;
      const centerX = this.padLeft + availW * 0.5;
      const centerY = H * 0.52;
      const vigR = Math.max(availW, H) * 0.65;
      const amb = ctx.createRadialGradient(centerX, centerY, vigR * 0.08, centerX, centerY, vigR);
      if (dark) {
        amb.addColorStop(0, `rgba(${Math.min(255, bgR + 18)},${Math.min(255, bgG + 18)},${Math.min(255, bgB + 26)},0.22)`);
        amb.addColorStop(1, "rgba(0,0,0,0)");
      } else {
        amb.addColorStop(0, "rgba(255,255,255,0.28)");
        amb.addColorStop(1, "rgba(0,0,0,0.04)");
      }
      ctx.fillStyle = amb;
      ctx.fillRect(0, 0, W, H);

      // Soft botanical radial aura around each blooming flower head
      if (this.flowerHeads.length) {
        for (let fi = 0; fi < this.flowerHeads.length; fi++) {
          const fh = this.flowerHeads[fi];
          const openP = clamp((t - fh.delay) / 0.85, 0, 1);
          if (openP <= 0) continue;
          const easeOpen = 1 - Math.pow(1 - openP, 3);
          const swayX = motion > 0 ? Math.sin(t * 1.35 + fh.phase) * 0.7 * this.cellW * motion : 0;
          const fx = ox + fh.c * this.cellW + swayX;
          const fy = oy + fh.r * this.cellH;
          const rad = this.cellH * 7.5 * easeOpen;
          const flGrad = ctx.createRadialGradient(fx, fy, 0, fx, fy, rad);
          flGrad.addColorStop(0, fh.color.replace("rgb(", "rgba(").replace(")", `,${(dark ? 0.16 : 0.08) * easeOpen})`));
          flGrad.addColorStop(0.55, fh.centerColor.replace("rgb(", "rgba(").replace(")", `,${(dark ? 0.05 : 0.03) * easeOpen})`));
          flGrad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = flGrad;
          ctx.fillRect(fx - rad, fy - rad, rad * 2, rad * 2);
        }
      }

      this.mouse.sx += (this.mouse.x - this.mouse.sx) * 0.15;
      this.mouse.sy += (this.mouse.y - this.mouse.sy) * 0.15;
      this.mouse.presence += ((this.mouse.active ? 1 : 0) - this.mouse.presence) * 0.08;
      const mx = this.mouse.sx, my = this.mouse.sy, pres = this.mouse.presence;
      const R = clamp(Math.min(W, H) * 0.18, 70, 175);

      if (pres > 0.01) {
        const spot = ctx.createRadialGradient(mx, my, 0, mx, my, R * 1.4);
        spot.addColorStop(0, dark ? `rgba(255,255,255,${0.09 * pres})` : `rgba(0,0,0,${0.045 * pres})`);
        spot.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = spot;
        ctx.fillRect(mx - R * 1.4, my - R * 1.4, R * 2.8, R * 2.8);
      }

      ctx.fillStyle = dark ? "rgba(255,255,255,0.20)" : "rgba(0,0,0,0.10)";
      for (const d of this.dust) {
        const dx = ((d.x + t * 0.006 * d.s * motion) % 1) * W;
        const dy = ((d.y - t * 0.008 * d.s * motion + 1) % 1) * H + Math.sin(t * 0.7 + d.p) * 6;
        ctx.fillRect(dx, dy, d.s * 1.5, d.s * 1.5);
      }

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        if (t - this.ripples[i].t > 2.2) this.ripples.splice(i, 1);
      }

      ctx.font = `${this.cellH <= 6.5 ? "600" : "bold"} ${this.cellH * 1.12}px ${FONT_MONO}`;
      ctx.textBaseline = "top";

      if (this.opts.style === "matrix" && this.rainStreams.length) {
        for (const st of this.rainStreams) {
          const head = (t * st.speed + st.phase) % Math.max(1, this.rows - st.startR + st.len);
          for (let k = 0; k < st.len; k++) {
            const rr = Math.floor(st.startR + head - k);
            if (rr < st.startR || rr >= this.rows) continue;
            ctx.globalAlpha = clamp(1 - k / st.len, 0, 1) * 0.75;
            ctx.fillStyle = k === 0 ? st.headColor : st.color;
            ctx.fillText(SCRAMBLE[(Math.floor(t * 14 + rr * 3 + st.c)) % SCRAMBLE.length], ox + st.c * this.cellW, oy + rr * this.cellH);
          }
        }
      }

      let lastColor = "", lastAlpha = -1;
      const glowChars = [];

      for (let i = 0; i < this.cells.length; i++) {
        const cell = this.cells[i];
        const enterDur = cell.kind === "letter" ? 0.72 : cell.bloom ? 0.56 : 0.42;
        const p = (t - cell.delay) / enterDur;
        if (p <= 0) continue;

        let ch = cell.ch;
        let alpha = cell.alpha;
        let x = ox + cell.c * this.cellW;
        let y = oy + cell.r * this.cellH;
        let glow = 0;

        if (p < 1) {
          const ease = 1 - Math.pow(1 - p, 3);
          alpha *= ease;
          if (cell.kind === "letter") {
            // Smooth gentle upward settle + delicate typographic morphing + reveal shimmer
            y += (1 - ease) * this.cellH * 1.35;
            if (p < 0.22) ch = ".";
            else if (p < 0.40) ch = ":";
            else if (p < 0.56) ch = SCRAMBLE[(Math.floor(t * 16 + cell.seed * 40)) % SCRAMBLE.length];
            glow = Math.max(glow, Math.sin(p * Math.PI) * 0.48);
          } else if (cell.bloom) {
            y += (1 - ease) * this.cellH * 0.65;
            ch = p < 0.28 ? "." : p < 0.55 ? "*" : cell.ch;
            glow = Math.max(glow, Math.sin(p * Math.PI) * 0.35);
          }
        }

        if (cell.sway > 0 && motion > 0) {
          const breeze = Math.sin(t * 1.35 + (cell.swayPhase || 0) - cell.r * 0.06) * 0.62 +
                         Math.sin(t * 2.5 + cell.c * 0.12) * 0.22;
          x += breeze * cell.sway * this.cellW * 0.80 * motion;
          y += Math.cos(t * 1.2 + (cell.swayPhase || 0)) * cell.sway * this.cellH * 0.15 * motion;
        }

        if (pres > 0.01) {
          const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const d = Math.sqrt(d2) || 1;
            const f = Math.pow(1 - d2 / (R * R), 2) * pres;
            const wave = Math.sin(d * 0.08 - t * 5.2);
            const push = wave * f * 4.2 * motion;
            x += (dx / d) * push; y += (dy / d) * push;
            glow = Math.max(glow, Math.max(0, wave) * f * 0.65);
          }
        }

        for (let ri = 0; ri < this.ripples.length; ri++) {
          const rp = this.ripples[ri];
          const age = t - rp.t;
          if (age < 0) continue;
          const radius = age * 360;
          const rdx = x - rp.x, rdy = y - rp.y, rd = Math.hypot(rdx, rdy);
          const band = 1 - Math.abs(rd - radius) / 48;
          if (band > 0) {
            const k = band * band * (1 - age / 2.2);
            x += (rdx / (rd || 1)) * k * 9; y += (rdy / (rd || 1)) * k * 9;
            glow = Math.max(glow, k);
          }
        }

        if (p >= 1 && (cell.kind === "flower" || cell.kind === "star") && hash(cell.c, cell.r, Math.floor(t * 3.5)) > 0.968) {
          glow = Math.max(glow, 0.72);
        }

        const qAlpha = Math.round(alpha * 100) / 100;
        if (cell.color !== lastColor) { ctx.fillStyle = cell.color; lastColor = cell.color; }
        if (qAlpha !== lastAlpha) { ctx.globalAlpha = qAlpha; lastAlpha = qAlpha; }
        ctx.fillText(ch, x, y);
        if (glow > 0.04) glowChars.push(ch, x, y, glow);
      }

      if (this.petals.length && motion > 0) {
        for (const pt of this.petals) {
          if (t < pt.delay) continue;
          const age = t - pt.delay;
          const cycle = (age * pt.speed * 0.14) % 1;
          const px = (pt.x + Math.sin(age * 1.4 + pt.phase) * 28 + age * 14 * pt.speed + W) % W;
          const py = pt.drift < 0 ? (pt.y - cycle * H * 0.45 + H) % H : (pt.y + cycle * H * 0.55) % H;
          ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.85;
          ctx.fillStyle = pt.color;
          ctx.fillText(pt.ch, px, py);
        }
      }

      for (let i = this.burstParticles.length - 1; i >= 0; i--) {
        const bp = this.burstParticles[i];
        bp.life += 0.016;
        if (bp.life >= bp.maxLife) { this.burstParticles.splice(i, 1); continue; }
        const bx = bp.x + bp.vx * bp.life;
        const by = bp.y + bp.vy * bp.life + 28 * bp.life * bp.life;
        ctx.globalAlpha = 1 - bp.life / bp.maxLife;
        ctx.fillStyle = bp.color;
        ctx.fillText(bp.ch, bx, by);
      }

      if (glowChars.length) {
        ctx.fillStyle = dark ? "#ffffff" : "#000000";
        for (let i = 0; i < glowChars.length; i += 4) {
          ctx.globalAlpha = Math.min(1, glowChars[i + 3] * 0.75);
          ctx.fillText(glowChars[i], glowChars[i + 1], glowChars[i + 2]);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  window.TextArtEngine = TextArtEngine;
  window.ASCII_PALETTES = PALETTES;
})();
