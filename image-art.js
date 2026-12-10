/*
 * ImageArtEngine — High-detail, GPU-accelerated Photo & Video ASCII engine for ASCII Bloom.
 * Supports 2x supersampling, halo-free local contrast, cutout PNG preservation, live video streams,
 * adaptive palettes, floating petals, and interactive eye/chin calibration.
 * MIT License — Portrait breathing/eye-gaze/hair-wind architecture adapted from
 * https://github.com/aiwithaarzoo/animated-ASCII-portrait (MIT License).
 */
(() => {
  "use strict";

  const RAMP = " .,:;-~!|+*=1ILCY0@OZU8$X#BQWM";
  const BG_RAMP = " .,:;~-";
  const SCRAMBLE = "!<>-_\\/[]{}=+*^?#%@$&01";
  const ATLAS_CHARS = Array.from(new Set((RAMP + SCRAMBLE + "-/\\|~:@").split("")));
  const CHAR_INDEX = Object.fromEntries(ATLAS_CHARS.map((ch, i) => [ch, i]));
  const SCRAMBLE_INDICES = Float32Array.from(SCRAMBLE.split("").map((ch) => CHAR_INDEX[ch] || 0));
  const CHAR_ASPECT = 0.6;
  const FONT = "'Courier New', ui-monospace, Menlo, Consolas, monospace";

  const DETAIL_LEVELS = [
    { name: "Classic", ratio: 0.0095, minSize: 5.0, maxSize: 8.8, maxRows: 160 },
    { name: "Fine", ratio: 0.0055, minSize: 3.4, maxSize: 4.8, maxRows: 300 },
    { name: "Ultra", ratio: 0.0042, minSize: 2.6, maxSize: 3.6, maxRows: 420 },
  ];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const hash = (a, b, c = 0) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };

  class ImageArtEngine {
    constructor() {
      this.opts = {
        palette: "original", // original | botanical | sakura | cyber | phosphor | amber | sunset | paper
        detail: 1,           // 0 | 1 | 2
        contrast: 1.0,       // 0.5 .. 1.6
        glow: 0.55,          // 0 .. 1
        wind: 1.0,           // 0 .. 2
        removeBg: true,
        petals: false,
        debug: false,
      };
      this.settings = {
        eyes: [],
        face: { x: 0.5, y: 0.42, w: 0.18, h: 0.26 },
        wind: { x: 0.85, y: -0.15 },
      };
      this.image = null;
      this.video = null;
      this.videoCanvas = document.createElement("canvas");
      this.videoCtx = this.videoCanvas.getContext("2d", { willReadFrequently: true });
      this.videoData = null;
      this.padLeft = 0;
      this.W = 800; this.H = 600;
      this.cols = 0; this.rows = 0; this.cellW = 4; this.cellH = 5;
      this.offsetX = 0; this.offsetY = 0; this.sceneScale = 1;
      this.cells = [];
      this.drawOrder = [];
      this.eyeCells = [];
      this.grid = [];
      this.eyes = [];
      this.bg = { cols: 0, rows: 0, w: 0, h: 0, skip: null };
      this.mouseRadius = 140;
      this.startTime = performance.now();
      this.mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false, presence: 0 };
      this.gaze = { x: 0, y: 0 };
      this.ripples = [];
      this.calib = null;
      this.dust = Array.from({ length: 70 }, () => ({
        x: Math.random(), y: Math.random(), s: 0.2 + Math.random() * 0.8, p: Math.random() * 6.283,
      }));
      this.ambientPetals = Array.from({ length: 28 }, (_, i) => ({
        x: Math.random(), y: Math.random(),
        ch: i % 3 === 0 ? "o" : i % 2 === 0 ? "*" : "~",
        phase: Math.random() * 6.283,
        speed: 0.35 + Math.random() * 0.55,
      }));
      this.glState = this._initGL();
      this.glCount = 0;
    }

    loadImage(img, resetCalib = true) {
      this.video = null;
      this.image = img;
      if (resetCalib) {
        this.settings.eyes = [];
        this.settings.face = { x: 0.5, y: 0.42, w: 0.18, h: 0.26 };
      }
      this.calib = null;
      this.startTime = performance.now();
      this.build(this.W, this.H);
    }

    loadVideo(video) {
      this.image = null;
      this.video = video;
      this.settings.eyes = [];
      this.calib = null;
      this.startTime = performance.now();
      this.build(this.W, this.H);
    }

    loadSamplePortrait() {
      // Procedural sample artistic portrait (sunlit botanical silhouette) so anyone can test immediately.
      const c = document.createElement("canvas");
      c.width = 720; c.height = 720;
      const g = c.getContext("2d");
      g.clearRect(0, 0, 720, 720);

      // Shoulders / coat
      const gradCoat = g.createLinearGradient(200, 470, 520, 720);
      gradCoat.addColorStop(0, "#7c2238"); gradCoat.addColorStop(1, "#381220");
      g.fillStyle = gradCoat;
      g.beginPath();
      g.moveTo(110, 720); g.quadraticCurveTo(150, 490, 360, 490);
      g.quadraticCurveTo(570, 490, 610, 720); g.closePath(); g.fill();

      // Hair back
      g.fillStyle = "#18151d";
      g.beginPath(); g.ellipse(360, 290, 175, 225, 0, 0, Math.PI * 2); g.fill();

      // Neck & Face
      const skin = g.createRadialGradient(340, 270, 25, 360, 295, 165);
      skin.addColorStop(0, "#ffdbbe"); skin.addColorStop(0.7, "#e2a986"); skin.addColorStop(1, "#aa7257");
      g.fillStyle = skin;
      g.fillRect(322, 390, 76, 120);
      g.beginPath(); g.ellipse(360, 290, 118, 148, 0, 0, Math.PI * 2); g.fill();

      // Hair parting & bangs
      g.fillStyle = "#141118";
      g.beginPath(); g.ellipse(275, 225, 62, 118, 0.38, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(445, 225, 62, 118, -0.38, 0, Math.PI * 2); g.fill();

      // Brows, eyes, catchlights, smile
      g.strokeStyle = "#221a1e"; g.lineWidth = 7; g.lineCap = "round";
      g.beginPath(); g.moveTo(286, 250); g.quadraticCurveTo(312, 236, 336, 248); g.stroke();
      g.beginPath(); g.moveTo(384, 248); g.quadraticCurveTo(408, 236, 434, 250); g.stroke();
      for (const ex of [311, 409]) {
        g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(ex, 276, 22, 12, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#2b1d1a"; g.beginPath(); g.arc(ex, 276, 10, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#ffffff"; g.beginPath(); g.arc(ex - 3, 272, 3, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = "#c46868";
      g.beginPath(); g.ellipse(360, 368, 34, 12, 0, 0, Math.PI); g.fill();

      // Flowers tucked in hair
      for (const [fx, fy, col] of [[248, 185, "#ff5c8a"], [225, 225, "#ff9ebb"], [475, 200, "#ff7aa8"]]) {
        g.fillStyle = col;
        for (let a = 0; a < 5; a++) {
          const ang = (a / 5) * Math.PI * 2;
          g.beginPath(); g.arc(fx + Math.cos(ang) * 14, fy + Math.sin(ang) * 14, 11, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = "#ffd166"; g.beginPath(); g.arc(fx, fy, 7, 0, Math.PI * 2); g.fill();
      }

      const img = new Image();
      img.onload = () => {
        this.settings.eyes = [
          { x: 0.432, y: 0.383, w: 0.068, h: 0.036 },
          { x: 0.568, y: 0.383, w: 0.068, h: 0.036 },
        ];
        this.settings.face = { x: 0.50, y: 0.40, w: 0.17, h: 0.22 };
        this.loadImage(img, false);
      };
      img.src = c.toDataURL("image/png");
    }

    setOptions(partial) {
      const prev = this.opts;
      const needRebuild =
        (partial.detail !== undefined && partial.detail !== prev.detail) ||
        (partial.contrast !== undefined && partial.contrast !== prev.contrast) ||
        (partial.removeBg !== undefined && partial.removeBg !== prev.removeBg);
      const needTheme = partial.palette !== undefined && partial.palette !== prev.palette;
      Object.assign(this.opts, partial);
      if (needRebuild && (this.image || this.video)) this.build(this.W, this.H);
      else if (needTheme && (this.image || this.video)) this._applyTheme();
    }

    replay() {
      this.startTime = performance.now();
    }

    startCalibration(onStep) {
      if (!this.image) return;
      this.calib = { pts: [], onStep };
      this.startTime = performance.now() - 60000;
      if (onStep) onStep(1, "Click the centre of the <b>left eye</b> (Esc to cancel)");
    }

    handleCalibClick(sx, sy) {
      if (!this.calib || this.calib.done) return false;
      this.calib.pts.push([(sx - this.offsetX) / (this.cols * this.cellW), (sy - this.offsetY) / (this.rows * this.cellH)]);
      const n = this.calib.pts.length;
      if (n === 1) { this.calib.onStep?.(2, "Click the centre of the <b>right eye</b>"); return true; }
      if (n === 2) { this.calib.onStep?.(3, "Click the <b>bottom of the chin</b>"); return true; }
      const [[lx, ly], [rx, ry], [, chinY]] = this.calib.pts;
      const dx = Math.abs(rx - lx), eyeY = (ly + ry) / 2, aspect = this.image.width / this.image.height;
      const ew = dx * 0.45, eh = dx * 0.45 * aspect * 0.42;
      this.settings.eyes = [{ x: lx, y: ly, w: ew, h: eh }, { x: rx, y: ry, w: ew, h: eh }];
      this.settings.face = { x: (lx + rx) / 2, y: eyeY + (chinY - eyeY) * 0.25, w: dx, h: (chinY - eyeY) * 0.83 };
      const cb = this.calib.onStep;
      this.calib = null;
      this.build(this.W, this.H);
      cb?.(4, "Calibration applied! Blinking & eye-tracking are active.");
      return true;
    }

    build(W, H, padLeft = this.padLeft) {
      this.W = Math.max(200, W);
      this.H = Math.max(200, H);
      this.padLeft = padLeft || 0;
      const src = this.video || this.image;
      if (!src) return;

      const srcW = this.video ? (this.video.videoWidth || 640) : this.image.width;
      const srcH = this.video ? (this.video.videoHeight || 360) : this.image.height;
      const availW = Math.max(200, this.W - this.padLeft);
      const minDim = Math.min(availW, this.H);
      const imgAspect = Math.max(0.2, srcW / Math.max(1, srcH));
      const maxW = availW * (availW < 600 ? 0.96 : 0.94);
      const maxH = this.H * (availW >= this.H ? (imgAspect > 1 ? 0.92 : 0.96) : 0.88);
      const portraitH = Math.max(80, Math.min(maxH, maxW / imgAspect));

      const preset = DETAIL_LEVELS[clamp(this.opts.detail, 0, 2)];
      let targetSize = clamp(minDim * preset.ratio, preset.minSize, preset.maxSize);
      if (this.video) targetSize = Math.max(targetSize, 5.4); // keep live video decoding ultra-snappy
      if (!this.glState) targetSize = Math.max(targetSize, 6.2);

      this.rows = clamp(Math.round(portraitH / targetSize), 34, this.video ? Math.min(preset.maxRows, 170) : preset.maxRows);
      this.cols = Math.max(20, Math.round((this.rows * imgAspect) / CHAR_ASPECT));
      this.cellH = portraitH / this.rows;
      this.cellW = this.cellH * CHAR_ASPECT;
      this.offsetX = this.padLeft + (availW - this.cols * this.cellW) * 0.5;
      this.offsetY = (this.H - this.rows * this.cellH) * 0.5;
      this.sceneScale = clamp(portraitH / 800, 0.38, 1.5);
      this.mouseRadius = clamp(Math.min(portraitH, this.cols * this.cellW) * 0.20, 55, 190);

      if (this.video) {
        this._buildVideoGrid();
        return;
      }

      const cols = this.cols, rows = this.rows;
      const SS = 2, sw = cols * SS, sh = rows * SS;
      const off = document.createElement("canvas");
      off.width = sw; off.height = sh;
      const octx = off.getContext("2d", { willReadFrequently: true });
      octx.imageSmoothingQuality = "high";
      octx.drawImage(this.image, 0, 0, sw, sh);
      const spx = octx.getImageData(0, 0, sw, sh).data;

      const N = cols * rows;
      const px = new Uint8ClampedArray(N * 4);
      const baseLum = new Float32Array(N);
      const crispLum = new Float32Array(N);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let R = 0, G = 0, B = 0, A = 0, sumL = 0, minL = 1, maxL = 0;
          for (let dy = 0; dy < SS; dy++) {
            for (let dx = 0; dx < SS; dx++) {
              const j = ((r * SS + dy) * sw + (c * SS + dx)) * 4;
              const l = (0.299 * spx[j] + 0.587 * spx[j + 1] + 0.114 * spx[j + 2]) / 255;
              R += spx[j]; G += spx[j + 1]; B += spx[j + 2]; A += spx[j + 3];
              sumL += l;
              if (l < minL) minL = l;
              if (l > maxL) maxL = l;
            }
          }
          const idx = r * cols + c, k = idx * 4;
          px[k] = R >> 2; px[k + 1] = G >> 2; px[k + 2] = B >> 2; px[k + 3] = A >> 2;
          const avg = sumL * 0.25;
          baseLum[idx] = avg;
          const darkDip = avg - minL, lightPeak = maxL - avg;
          crispLum[idx] = darkDip > lightPeak + 0.06
            ? avg - darkDip * 0.65
            : lightPeak > darkDip + 0.06 ? avg + lightPeak * 0.65 : avg;
        }
      }
      const lumAt = (c, r) => baseLum[clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)];

      const satW = cols + 1;
      const sat = new Float64Array(satW * (rows + 1));
      for (let r = 0; r < rows; r++) {
        let rowSum = 0;
        for (let c = 0; c < cols; c++) {
          rowSum += baseLum[r * cols + c];
          sat[(r + 1) * satW + (c + 1)] = sat[r * satW + (c + 1)] + rowSum;
        }
      }
      const boxMean = (c, r, rx, ry) => {
        const x0 = Math.max(0, c - rx), x1 = Math.min(cols - 1, c + rx);
        const y0 = Math.max(0, r - ry), y1 = Math.min(rows - 1, r + ry);
        return (sat[(y1 + 1) * satW + (x1 + 1)] - sat[y0 * satW + (x1 + 1)] - sat[(y1 + 1) * satW + x0] + sat[y0 * satW + x0]) /
          ((x1 - x0 + 1) * (y1 - y0 + 1));
      };
      const fineRy = Math.max(2, Math.round(10 / this.cellH)), fineRx = Math.max(3, Math.round(fineRy / CHAR_ASPECT));

      let alphaBorder = 0, whiteBorder = 0, borderTotal = 0;
      const checkBorderPx = (idx) => {
        const j = idx * 4;
        borderTotal++;
        if (px[j + 3] < 200) alphaBorder++;
        else {
          const s = Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]);
          if (baseLum[idx] > 0.85 && s < 24) whiteBorder++;
        }
      };
      for (let c = 0; c < cols; c++) { checkBorderPx(c); checkBorderPx((rows - 1) * cols + c); }
      for (let r = 0; r < rows; r++) { checkBorderPx(r * cols); checkBorderPx(r * cols + cols - 1); }
      const hasAlphaCutout = alphaBorder / borderTotal > 0.15;
      const hasWhiteStudio = !hasAlphaCutout && (whiteBorder / borderTotal > 0.42);
      const bgMask = new Uint8Array(N);

      if (this.opts.removeBg && (hasAlphaCutout || hasWhiteStudio)) {
        const isBackdrop = (c, r) => {
          const j = (r * cols + c) * 4;
          if (px[j + 3] < 200) return true;
          if (hasAlphaCutout) return false;
          const s = Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]);
          return lumAt(c, r) > 0.82 && s < 26;
        };
        const stack = [];
        for (let c = 0; c < cols; c++) stack.push(c, 0, c, rows - 1);
        for (let r = 0; r < rows; r++) stack.push(0, r, cols - 1, r);
        while (stack.length) {
          const r = stack.pop(), c = stack.pop();
          if (c < 0 || r < 0 || c >= cols || r >= rows || bgMask[r * cols + c] || !isBackdrop(c, r)) continue;
          bgMask[r * cols + c] = 1;
          stack.push(c + 1, r, c - 1, r, c, r + 1, c, r - 1);
        }
      } else {
        for (let i = 0; i < N; i++) if (px[i * 4 + 3] < 128) bgMask[i] = 1;
      }
      const bgAt = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? r < rows : bgMask[r * cols + c]);

      const scale = 9.5 / this.cellH;
      const face = this.settings.face;
      const fcx = face.x * cols, fcy = face.y * rows;
      this.cells = [];
      this.grid = Array.from({ length: rows }, () => new Array(cols).fill(null));
      const cGain = this.opts.contrast * 1.65;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c, i = idx * 4;
          if (bgAt(c, r) || bgAt(c - 1, r) || bgAt(c + 1, r) || bgAt(c, r - 1) || bgAt(c, r + 1)) continue;
          const R = px[i], G = px[i + 1], B = px[i + 2];
          const base = crispLum[idx];
          const rawFine = base - boxMean(c, r, fineRx, fineRy);
          const fineDetail = rawFine / (1 + Math.abs(rawFine) * 7.5);
          const lum = clamp(base + fineDetail * cGain, 0, 1);

          const gx = (lumAt(c + 1, r - 1) + 2 * lumAt(c + 1, r) + lumAt(c + 1, r + 1)) -
                     (lumAt(c - 1, r - 1) + 2 * lumAt(c - 1, r) + lumAt(c - 1, r + 1));
          const gy = (lumAt(c - 1, r + 1) + 2 * lumAt(c, r + 1) + lumAt(c + 1, r + 1)) -
                     (lumAt(c - 1, r - 1) + 2 * lumAt(c, r - 1) + lumAt(c + 1, r - 1));
          let edgeCh = null;
          if (Math.hypot(gx, gy) > 0.42 && lum < 0.32) {
            const a = (((Math.atan2(gy, gx) + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI;
            edgeCh = a < Math.PI / 8 || a > (7 * Math.PI) / 8 ? "-" : a < (3 * Math.PI) / 8 ? "\\" : a < (5 * Math.PI) / 8 ? "|" : "/";
          }

          const fd = Math.hypot((c - fcx) / (face.w * cols), (r - fcy) / (face.h * rows));
          const cell = { c, r, R, G, B, lum, edgeCh, fd, body: r / rows, delay: 0.25 + clamp(fd / 3.2, 0, 1) * 1.4 + hash(c, r) * 0.35, seed: hash(r, c, 7) };
          const hasCalib = this.settings.eyes && this.settings.eyes.length > 0;
          cell.hair = hasCalib && fd > 1 && lum < 0.33 && r / rows < 0.65 ? clamp((fd - 1) * 1.4, 0, 1) * smooth(fcy - face.h * rows, rows * 0.7, r) : 0;
          if (cell.hair) {
            const strand = Math.floor((c / scale + Math.sin((r / scale) * 0.08) * 2.5) / 1.5);
            cell.strand = strand;
            cell.sPhase = hash(strand, 1) * 6.283;
            cell.sSpeed = 0.6 + hash(strand, 2) * 0.8;
            cell.windSide = smooth(face.x - 0.05, face.x + 0.3, c / cols);
          }
          this.cells.push(cell);
          this.grid[r][c] = cell;
        }
      }

      this.bg.h = Math.max(this.cellH * 2, clamp(minDim * 0.022, 13, 22));
      this.bg.w = this.bg.h * CHAR_ASPECT;
      this.bg.cols = Math.ceil(this.W / this.bg.w);
      this.bg.rows = Math.ceil(this.H / this.bg.h);
      this.bg.skip = new Uint8Array(this.bg.cols * this.bg.rows);
      for (let r = 0; r < this.bg.rows; r++) {
        for (let c = 0; c < this.bg.cols; c++) {
          const gc = Math.floor(((c + 0.5) * this.bg.w - this.offsetX) / this.cellW);
          const gr = Math.floor(((r + 0.5) * this.bg.h - this.offsetY) / this.cellH);
          if (this.grid[gr] && this.grid[gr][gc]) this.bg.skip[r * this.bg.cols + c] = 1;
        }
      }

      const subjectLums = this.cells.filter((k) => k.fd < 2.4).map((k) => k.lum);
      const sorted = (subjectLums.length > 200 ? subjectLums : this.cells.map((k) => k.lum)).sort((a, b) => a - b);
      const lo = sorted[Math.floor(sorted.length * 0.015)] || 0;
      const hi = sorted[Math.floor(sorted.length * 0.985)] || 1;
      for (const k of this.cells) k.lum = clamp((k.lum - lo) / (hi - lo || 1), 0, 1);

      const FEATHER = Math.round(clamp(portraitH * (hasAlphaCutout ? 0.028 : 0.065), 10, 55) / this.cellH);
      const dist = new Float32Array(N).fill(FEATHER);
      const queue = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (bgMask[i]) { dist[i] = 0; queue.push(i); }
          else {
            const edge = Math.min(c + 1, cols - c, r + 1, rows - r);
            if (edge < FEATHER) { dist[i] = edge; queue.push(i); }
          }
        }
      }
      for (let q = 0; q < queue.length; q++) {
        const i = queue[q], c = i % cols, r = (i / cols) | 0, d = dist[i] + 1;
        if (d >= FEATHER) continue;
        for (const j of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, r > 0 ? i - cols : -1, r < rows - 1 ? i + cols : -1]) {
          if (j >= 0 && dist[j] > d) { dist[j] = d; queue.push(j); }
        }
      }
      for (const k of this.cells) {
        const f = smooth(0, FEATHER, dist[k.r * cols + k.c]);
        k.fade = f;
        if (k.hair) {
          const loose = f < 0.9;
          const active = hash(k.strand, 4) > 0.75 || (loose && hash(k.strand, 5) > 0.4);
          k.sAmp = active ? (0.6 + hash(k.strand, 3) * 0.9) * (0.3 + 0.7 * k.windSide) : 0.08;
        }
      }

      this._buildEyes();
      this._applyTheme();
    }

    _buildEyes() {
      this.eyes = (this.settings.eyes || []).map((e) => {
        const cx = e.x * this.cols, cy = e.y * this.rows, rx = (e.w * this.cols) / 2, ry = Math.max((e.h * this.rows) / 2, 1.5);
        const list = [];
        for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
          for (let c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
            const cell = this.grid[r] && this.grid[r][c];
            if (!cell) continue;
            const u = (c - cx) / rx, v = (r - cy) / ry;
            if (u * u + v * v <= 1) { cell.eye = { u, v }; list.push(cell); }
          }
        }
        const lidOffset = 1.5 * (9.5 / this.cellH);
        const lid = this.grid[Math.round(cy - ry - lidOffset)]?.[Math.round(cx)] || list[0];
        for (const cell of list) cell.eye.lid = lid;
        return { cells: list, cx, cy, rx, ry };
      });
    }

    _applyTheme() {
      if (this.video) { this._sampleVideoFrame(); return; }
      const palKey = this.opts.palette;
      const pal = window.ASCII_PALETTES?.[palKey];
      const paper = palKey === "paper";
      const useCustomPal = palKey !== "original" && pal;

      for (const cell of this.cells) {
        const { lum, R, G, B } = cell;
        const n = clamp(((paper ? 1 - lum : lum) - 0.02) / 0.96, 0, 1);
        const ink = (0.08 + 0.92 * Math.pow(n, 0.72)) * (0.4 + 0.6 * cell.fade);
        cell.ink = ink;
        cell.ch = (!paper && cell.edgeCh) || RAMP[clamp(Math.round(ink * (RAMP.length - 1)), 0, RAMP.length - 1)];

        let r, g, b;
        if (useCustomPal) {
          const cA = pal.letterB, cB = pal.letterA;
          const t = paper ? 1 - ink : ink;
          r = Math.round(cA[0] + (cB[0] - cA[0]) * t) & 252;
          g = Math.round(cA[1] + (cB[1] - cA[1]) * t) & 252;
          b = Math.round(cA[2] + (cB[2] - cA[2]) * t) & 252;
        } else {
          const grey = (R + G + B) / 3, sat = 1.28;
          r = grey + (R - grey) * sat; g = grey + (G - grey) * sat; b = grey + (B - grey) * sat;
          const m = Math.max(r, g, b, 1);
          const value = 40 + Math.pow(ink, 0.85) * 215;
          r = clamp((r / m) * value, 0, 255) & 252;
          g = clamp((g / m) * value, 0, 255) & 252;
          b = clamp((b / m) * value, 0, 255) & 252;
        }
        cell.r8 = r; cell.g8 = g; cell.b8 = b;
        cell.color = `rgb(${r},${g},${b})`;
        cell.alphaBucket = Math.round(cell.fade * 32) / 32;
      }

      this.drawOrder = this.cells.filter((c) => c.ch !== " ").sort((a, b) =>
        a.alphaBucket !== b.alphaBucket ? a.alphaBucket - b.alphaBucket : a.color < b.color ? -1 : a.color > b.color ? 1 : 0
      );

      this.eyeCells = [];
      const glCells = [];
      for (const c of this.drawOrder) {
        if (c.eye) this.eyeCells.push(c);
        else glCells.push(c);
      }

      if (this.glState) {
        this._updateAtlas(this.cellH <= 6 ? "600" : "bold");
        this.glCount = glCells.length;
        const data = new Float32Array(this.glCount * 16);
        for (let i = 0; i < this.glCount; i++) {
          const c = glCells[i], o = i * 16;
          data[o] = c.c; data[o + 1] = c.r; data[o + 2] = c.delay; data[o + 3] = c.seed;
          data[o + 4] = c.body; data[o + 5] = c.hair || 0; data[o + 6] = c.sPhase || 0; data[o + 7] = c.sSpeed || 0;
          data[o + 8] = c.sAmp || 0; data[o + 9] = CHAR_INDEX[c.ch] || 0; data[o + 10] = c.fade; data[o + 11] = 0;
          data[o + 12] = c.r8 / 255; data[o + 13] = c.g8 / 255; data[o + 14] = c.b8 / 255; data[o + 15] = 1;
        }
        const { gl, instBuf } = this.glState;
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      }
    }

    toPlainText() {
      if (!this.rows || !this.cols) return "";
      const out = [];
      for (let r = 0; r < this.rows; r++) {
        let line = "";
        for (let c = 0; c < this.cols; c++) {
          const cell = this.grid[r]?.[c];
          line += cell && cell.fade > 0.12 ? cell.ch : " ";
        }
        if (line.trim().length) out.push(line.replace(/\s+$/, ""));
      }
      return out.join("\n");
    }

    _initGL() {
      const glCanvas = document.createElement("canvas");
      const gl = glCanvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
      if (!gl) return null;
      const vsSrc = `#version 300 es
      precision highp float;
      layout(location=0) in vec2 aCorner;
      layout(location=1) in vec4 aPos;
      layout(location=2) in vec4 aHair;
      layout(location=3) in vec4 aMeta;
      layout(location=4) in vec4 aColor;
      uniform vec4 uOffset, uCam, uAnim, uWind, uMouse, uSlot;
      uniform vec2 uStage, uDrift;
      uniform vec3 uRipples[6];
      uniform int uRippleCount;
      uniform float uScramble[${SCRAMBLE.length}];
      uniform float uScrambleLen;
      out vec2 vUv; out vec3 vColor; out float vAlpha, vGlow;
      float hash3(float a, float b, float c) { return fract(sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453); }
      void main() {
        float t = uAnim.x, breathe = uAnim.y, motion = uAnim.z, chestX = uAnim.w;
        float p = (t - aPos.z) / 0.35;
        if (p <= 0.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
        float glyph = aMeta.y, alpha = aMeta.z;
        if (p < 1.0) {
          alpha *= p;
          glyph = uScramble[clamp(int(mod(floor(t * 30.0 + aPos.w * 100.0), uScrambleLen)), 0, ${SCRAMBLE.length - 1})];
        }
        vec2 wp = uOffset.xy + aPos.xy * uOffset.zw;
        float glow = 0.0, sc = uCam.w;
        float lower = smoothstep(0.45, 1.0, aHair.x);
        wp.y -= breathe * 3.2 * sc * lower;
        wp.x += (wp.x - chestX) * 0.006 * breathe * lower + sin(t * 0.55) * 1.6 * sc * lower * motion;
        if (aHair.y > 0.0) {
          float scale = uWind.z, w = aHair.y * motion * aMeta.x;
          float sp = aHair.w, ph = aHair.z, sr = aPos.y / scale;
          float gust = pow(0.5 + 0.5 * sin(t * sp + ph - sr * 0.09), 2.0);
          float flutter = sin(t * sp * 3.1 + sr * 0.35 + ph * 2.0) * 0.25;
          wp.x += (uWind.x * gust * 2.4 * scale + flutter * scale) * w * uOffset.z;
          wp.y += (uWind.y * gust * 2.4 * scale) * w * uOffset.w * 0.6;
        }
        if (uMouse.w > 0.01) {
          vec2 d = wp - uMouse.xy; float d2 = dot(d, d), R = uMouse.z;
          if (d2 < R * R) {
            float dist = max(sqrt(d2), 1.0), f = pow(1.0 - d2 / (R * R), 2.0) * uMouse.w;
            float wave = sin(dist * 0.09 / sc - t * 6.0);
            wp += (d / dist) * (wave * f * 4.5 * sc * motion);
            glow = max(glow, max(0.0, wave) * f * 0.6);
          }
        }
        for (int i = 0; i < 6; i++) {
          if (i >= uRippleCount) break;
          vec3 rp = uRipples[i]; float radius = rp.z * (420.0 * sc);
          vec2 rd = wp - rp.xy; float rdist = length(rd);
          float band = 1.0 - abs(rdist - radius) / (50.0 * sc);
          if (band > 0.0) {
            float k = band * band * (1.0 - rp.z / 2.2);
            wp += (rd / max(rdist, 1.0)) * k * (10.0 * sc);
            glow = max(glow, k);
          }
        }
        if (p >= 1.0 && hash3(aPos.x, aPos.y, floor(t * 4.0)) > 0.996) glow = max(glow, 0.6);
        vec2 center = wp + vec2(0.5 * uOffset.z, 0.5 * uOffset.w);
        vec2 sp = (center - uCam.xy) * uCam.z + uCam.xy + uDrift;
        vec2 qSize = uOffset.zw * uSlot.xy * uCam.z;
        vec2 pos = sp + (aCorner - 0.5) * qSize;
        gl_Position = vec4((pos.x / uStage.x) * 2.0 - 1.0, 1.0 - (pos.y / uStage.y) * 2.0, 0.0, 1.0);
        float aCols = uSlot.z, aRows = uSlot.w;
        vUv = (vec2(mod(glyph, aCols), floor(glyph / aCols)) + aCorner) / vec2(aCols, aRows);
        vColor = aColor.rgb; vAlpha = alpha; vGlow = glow * aMeta.z;
      }`;
      const fsSrc = `#version 300 es
      precision highp float;
      uniform sampler2D uAtlas; uniform vec3 uGlowColor; uniform float uGain;
      in vec2 vUv; in vec3 vColor; in float vAlpha, vGlow; out vec4 fragColor;
      void main() {
        float rawCov = texture(uAtlas, vUv).a;
        if (rawCov < 0.01) discard;
        float cov = clamp(pow(rawCov, 0.85) * uGain, 0.0, 1.0);
        vec3 rgb = mix(vColor, uGlowColor, clamp(vGlow * 0.8, 0.0, 1.0));
        float a = clamp(vAlpha, 0.0, 1.0) * cov;
        fragColor = vec4(rgb * a, a);
      }`;
      const compile = (type, src) => {
        const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
        return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
      };
      const vs = compile(gl.VERTEX_SHADER, vsSrc), fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const instBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      for (let loc = 1; loc <= 4; loc++) {
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 64, (loc - 1) * 16); gl.vertexAttribDivisor(loc, 1);
      }
      const tex = gl.createTexture(), loc = (n) => gl.getUniformLocation(prog, n);
      return {
        gl, canvas: glCanvas, prog, vao, instBuf, tex, weight: "", slotRatio: [1, 1], aCols: 16, aRows: 1,
        uniforms: {
          uOffset: loc("uOffset"), uStage: loc("uStage"), uCam: loc("uCam"), uDrift: loc("uDrift"),
          uAnim: loc("uAnim"), uWind: loc("uWind"), uMouse: loc("uMouse"), uSlot: loc("uSlot"),
          uRipples: loc("uRipples"), uRippleCount: loc("uRippleCount"), uScramble: loc("uScramble"),
          uScrambleLen: loc("uScrambleLen"), uAtlas: loc("uAtlas"), uGlowColor: loc("uGlowColor"), uGain: loc("uGain"),
        },
      };
    }

    _updateAtlas(weight) {
      if (!this.glState || this.glState.weight === weight) return;
      this.glState.weight = weight;
      const SLOT_W = 56, SLOT_H = 72, NOMINAL_CH = 36, NOMINAL_CW = NOMINAL_CH * CHAR_ASPECT;
      const aCols = 16, aRows = Math.ceil(ATLAS_CHARS.length / aCols);
      const ac = document.createElement("canvas"); ac.width = aCols * SLOT_W; ac.height = aRows * SLOT_H;
      const actx = ac.getContext("2d");
      actx.font = `${weight} ${NOMINAL_CH * 1.15}px ${FONT}`;
      actx.textBaseline = "top"; actx.fillStyle = "#ffffff";
      for (let i = 0; i < ATLAS_CHARS.length; i++) {
        const sc = i % aCols, sr = (i / aCols) | 0;
        actx.fillText(ATLAS_CHARS[i], sc * SLOT_W + (SLOT_W - NOMINAL_CW) * 0.5, sr * SLOT_H + (SLOT_H - NOMINAL_CH) * 0.5 - NOMINAL_CH * 0.08);
      }
      const { gl, tex } = this.glState;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ac);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.glState.slotRatio = [SLOT_W / NOMINAL_CW, SLOT_H / NOMINAL_CH];
      this.glState.aCols = aCols; this.glState.aRows = aRows;
    }

    _buildVideoGrid() {
      const cols = this.cols, rows = this.rows, N = cols * rows;
      this.videoCanvas.width = cols;
      this.videoCanvas.height = rows;
      this.cells = [];
      this.eyeCells = [];
      this.eyes = [];
      this.grid = Array.from({ length: rows }, () => new Array(cols).fill(null));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = { c, r, ch: " ", color: "rgb(0,0,0)", r8: 0, g8: 0, b8: 0, lum: 0, fade: 1, alphaBucket: 1, delay: 0, seed: hash(c, r, 7), body: r / rows, hair: 0 };
          this.cells.push(cell);
          this.grid[r][c] = cell;
        }
      }
      this.drawOrder = this.cells;
      this.bg.h = Math.max(this.cellH * 2, clamp(Math.min(this.W, this.H) * 0.022, 13, 22));
      this.bg.w = this.bg.h * CHAR_ASPECT;
      this.bg.cols = Math.ceil(this.W / this.bg.w);
      this.bg.rows = Math.ceil(this.H / this.bg.h);
      this.bg.skip = new Uint8Array(this.bg.cols * this.bg.rows);
      this.videoData = new Float32Array(N * 16);
      this.glCount = N;
      if (this.glState) this._updateAtlas(this.cellH <= 6 ? "600" : "bold");
      this._sampleVideoFrame();
    }

    _sampleVideoFrame() {
      if (!this.video || this.video.readyState < 2) return;
      const cols = this.cols, rows = this.rows, N = cols * rows;
      this.videoCtx.drawImage(this.video, 0, 0, cols, rows);
      const px = this.videoCtx.getImageData(0, 0, cols, rows).data;
      const palKey = this.opts.palette;
      const pal = window.ASCII_PALETTES?.[palKey];
      const paper = palKey === "paper";
      const useCustomPal = palKey !== "original" && pal;
      const cGain = this.opts.contrast;

      for (let i = 0; i < N; i++) {
        const j = i * 4, R = px[j], G = px[j + 1], B = px[j + 2];
        const rawLum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
        const lum = clamp(0.5 + (rawLum - 0.5) * (0.9 + cGain * 0.4), 0, 1);
        const n = clamp(((paper ? 1 - lum : lum) - 0.03) / 0.94, 0, 1);
        const ink = 0.06 + 0.94 * Math.pow(n, 0.78);
        const ch = RAMP[clamp(Math.round(ink * (RAMP.length - 1)), 0, RAMP.length - 1)];

        let r, g, b;
        if (useCustomPal) {
          const cA = pal.letterB, cB = pal.letterA, t = paper ? 1 - ink : ink;
          r = Math.round(cA[0] + (cB[0] - cA[0]) * t) & 252;
          g = Math.round(cA[1] + (cB[1] - cA[1]) * t) & 252;
          b = Math.round(cA[2] + (cB[2] - cA[2]) * t) & 252;
        } else {
          const grey = (R + G + B) / 3, sat = 1.25;
          r = grey + (R - grey) * sat; g = grey + (G - grey) * sat; b = grey + (B - grey) * sat;
          const m = Math.max(r, g, b, 1), val = 36 + Math.pow(ink, 0.86) * 219;
          r = clamp((r / m) * val, 0, 255) & 252;
          g = clamp((g / m) * val, 0, 255) & 252;
          b = clamp((b / m) * val, 0, 255) & 252;
        }

        const cell = this.cells[i];
        cell.ch = ch;
        cell.color = `rgb(${r},${g},${b})`;
        const o = i * 16;
        this.videoData[o] = cell.c; this.videoData[o + 1] = cell.r; this.videoData[o + 2] = 0; this.videoData[o + 3] = cell.seed;
        this.videoData[o + 4] = 0; this.videoData[o + 5] = 0; this.videoData[o + 6] = 0; this.videoData[o + 7] = 0;
        this.videoData[o + 8] = 0; this.videoData[o + 9] = CHAR_INDEX[ch] || 0; this.videoData[o + 10] = 1; this.videoData[o + 11] = 0;
        this.videoData[o + 12] = r / 255; this.videoData[o + 13] = g / 255; this.videoData[o + 14] = b / 255; this.videoData[o + 15] = 1;
      }

      if (this.glState) {
        const { gl, instBuf } = this.glState;
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
        gl.bufferData(gl.ARRAY_BUFFER, this.videoData, gl.DYNAMIC_DRAW);
      }
    }

    render(ctx, W, H, nowMs, overrideTimeSec = null, targetDpr = 1) {
      if (!this.image && !this.video) return;
      if (overrideTimeSec === null && (Math.abs(W - this.W) > 1 || Math.abs(H - this.H) > 1)) this.build(W, H);
      if (this.video) this._sampleVideoFrame();

      const pal = window.ASCII_PALETTES?.[this.opts.palette];
      const paper = this.opts.palette === "paper";
      const dark = !paper;
      const t = overrideTimeSec !== null ? overrideTimeSec : (nowMs - this.startTime) / 1000;
      const motion = this.calib ? 0 : this.opts.wind;

      ctx.fillStyle = pal ? pal.bg : (dark ? "#050506" : "#f2f2f2");
      ctx.fillRect(0, 0, W, H);

      // Drifting ASCII fog backdrop
      ctx.font = `${this.bg.h * 0.95}px ${FONT}`;
      ctx.textBaseline = "top";
      ctx.fillStyle = dark ? "rgb(200,200,200)" : "rgb(90,90,90)";
      const tm = t * motion, bgFade = smooth(0, 1.2, t);
      for (let r = 0; r < this.bg.rows; r++) {
        for (let c = 0; c < this.bg.cols; c++) {
          if (this.bg.skip[r * this.bg.cols + c]) continue;
          const n = Math.sin(c * 0.09 + tm * 0.35) + Math.sin(r * 0.15 - tm * 0.25 + c * 0.03) + Math.sin((c + r) * 0.05 + tm * 0.2);
          const v = (n + 3) / 6;
          const u = c / this.bg.cols, w = r / this.bg.rows;
          const beam = Math.exp(-Math.pow((u - 0.15 - w * 0.55) * 4.2, 2)) * (1 - w * 0.5);
          const level = v * (0.35 + beam * 0.9);
          if (level < 0.26) continue;
          ctx.globalAlpha = bgFade * clamp((level - 0.26) * (dark ? 0.85 : 0.55), 0, 0.4);
          ctx.fillText(BG_RAMP[clamp(Math.floor(level * BG_RAMP.length), 1, BG_RAMP.length - 1)], c * this.bg.w, r * this.bg.h);
        }
      }
      ctx.globalAlpha = 1;

      this.mouse.sx += (this.mouse.x - this.mouse.sx) * 0.14;
      this.mouse.sy += (this.mouse.y - this.mouse.sy) * 0.14;
      this.mouse.presence += ((this.mouse.active ? 1 : 0) - this.mouse.presence) * 0.06;

      const face = this.settings.face;
      const eyeY = this.eyes.length ? this.eyes[0].cy / this.rows : face.y;
      const intro = this.video ? 1 : easeOut(t / 3.4);
      const fx = this.offsetX + face.x * this.cols * this.cellW;
      const fy = this.offsetY + (eyeY + (face.y - eyeY) * intro) * this.rows * this.cellH;
      const zoom = (1 + (1 - intro) * 0.65 * clamp(motion, 0, 1)) * (1 + clamp(motion, 0, 1) * 0.04 * smooth(3.4, 8, t) * (0.5 - 0.5 * Math.cos(t * 0.14)));
      const driftX = Math.sin(t * 0.21) * 8 * this.sceneScale * clamp(motion, 0, 1);
      const driftY = Math.cos(t * 0.17) * 5 * this.sceneScale * clamp(motion, 0, 1);
      const breathe = Math.sin(t * 1.25) * clamp(motion, 0, 1);

      const toWorld = (sx, sy) => [(sx - fx - driftX) / zoom + fx, (sy - fy - driftY) / zoom + fy];
      const [mx, my] = toWorld(this.mouse.sx, this.mouse.sy);
      const R = this.mouseRadius / zoom, pres = this.mouse.presence;

      ctx.save();
      ctx.translate(fx + driftX, fy + driftY);
      ctx.scale(zoom, zoom);
      ctx.translate(-fx, -fy);

      if (pres > 0.01) {
        const spot = ctx.createRadialGradient(mx, my, 0, mx, my, R * 1.3);
        spot.addColorStop(0, dark ? `rgba(255,255,255,${0.12 * pres})` : `rgba(0,0,0,${0.06 * pres})`);
        spot.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = spot;
        ctx.fillRect(mx - R * 1.3, my - R * 1.3, R * 2.6, R * 2.6);
      }

      for (let i = this.ripples.length - 1; i >= 0; i--) if (t - this.ripples[i].t > 2.2) this.ripples.splice(i, 1);
      const rippleWorld = this.ripples.map((rp) => { const [x, y] = toWorld(rp.x, rp.y); return { x, y, age: t - rp.t }; });
      const chestX = this.offsetX + this.cols * this.cellW * 0.5;
      const scale = 9.5 / this.cellH;

      // Render main portrait via GPU WebGL2 or 2D fallback
      if (this.glState && this.glCount > 0) {
        const { gl, canvas: glC, prog, vao, tex, uniforms, slotRatio, aCols, aRows } = this.glState;
        const gw = Math.max(1, Math.round(W * targetDpr)), gh = Math.max(1, Math.round(H * targetDpr));
        if (glC.width !== gw || glC.height !== gh) { glC.width = gw; glC.height = gh; }
        gl.viewport(0, 0, gw, gh);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(prog);
        gl.bindVertexArray(vao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(uniforms.uAtlas, 0);
        gl.uniform4f(uniforms.uOffset, this.offsetX, this.offsetY, this.cellW, this.cellH);
        gl.uniform2f(uniforms.uStage, W, H);
        gl.uniform4f(uniforms.uCam, fx, fy, zoom, this.sceneScale);
        gl.uniform2f(uniforms.uDrift, driftX, driftY);
        gl.uniform4f(uniforms.uAnim, t, breathe, motion, chestX);
        gl.uniform4f(uniforms.uWind, this.settings.wind.x, this.settings.wind.y, scale, 0);
        gl.uniform4f(uniforms.uMouse, mx, my, R, pres);
        gl.uniform4f(uniforms.uSlot, slotRatio[0], slotRatio[1], aCols, aRows);
        gl.uniform3f(uniforms.uGlowColor, dark ? 1 : 0, dark ? 1 : 0, dark ? 1 : 0);
        gl.uniform1f(uniforms.uGain, clamp(7.5 / Math.max(1, this.cellH * targetDpr * zoom), 1.0, 2.25));
        gl.uniform1fv(uniforms.uScramble, SCRAMBLE_INDICES);
        gl.uniform1f(uniforms.uScrambleLen, SCRAMBLE_INDICES.length);
        const rc = Math.min(6, rippleWorld.length);
        gl.uniform1i(uniforms.uRippleCount, rc);
        if (rc > 0) {
          const ra = new Float32Array(18);
          for (let i = 0; i < rc; i++) { ra[i * 3] = rippleWorld[i].x; ra[i * 3 + 1] = rippleWorld[i].y; ra[i * 3 + 2] = rippleWorld[i].age; }
          gl.uniform3fv(uniforms.uRipples, ra);
        }
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.glCount);

        ctx.save();
        ctx.setTransform(targetDpr, 0, 0, targetDpr, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(glC, 0, 0, W, H);
        ctx.restore();
      }

      // Draw interactive eyes (or full 2D fallback when WebGL2 is absent)
      const listToDraw = this.glState && this.glCount > 0 ? this.eyeCells : this.drawOrder;
      const eyeMidX = this.offsetX + (this.eyes.length ? this.eyes.reduce((s, e) => s + e.cx, 0) / this.eyes.length : 0) * this.cellW;
      const eyeMidY = this.offsetY + (this.eyes.length ? this.eyes[0].cy : 0) * this.cellH;
      const wanderX = Math.sin(t * 0.4) * 0.4, wanderY = Math.sin(t * 0.3) * 0.2;
      this.gaze.x += (wanderX + (clamp((mx - eyeMidX) / (300 * this.sceneScale), -1, 1) - wanderX) * pres - this.gaze.x) * 0.08;
      this.gaze.y += (wanderY + (clamp((my - eyeMidY) / (300 * this.sceneScale), -1, 1) - wanderY) * pres - this.gaze.y) * 0.08;
      const eyeShiftY = Math.round(this.gaze.y * scale), eyeShiftX = Math.round(this.gaze.x * 2 * scale);

      const nB = Math.floor(t / 4.2), locB = t - nB * 4.2 - hash(nB, 3) * 1.5;
      const blinkOne = (x) => (x > 0 && x < 0.22 ? Math.sin((x / 0.22) * Math.PI) : 0);
      const blink = Math.max(blinkOne(locB), hash(nB, 9) > 0.7 ? blinkOne(locB - 0.3) : 0);

      ctx.font = `${this.cellH <= 6 ? "600" : "bold"} ${this.cellH * 1.15}px ${FONT}`;
      ctx.textBaseline = "top";
      let lastColor = "", lastAlpha = -1;
      for (let i = 0; i < listToDraw.length; i++) {
        const cell = listToDraw[i];
        const p = (t - cell.delay) / 0.35;
        if (p <= 0) continue;
        let ch = cell.ch, color = cell.color, alpha = cell.alphaBucket;
        if (p < 1) { alpha *= p; ch = SCRAMBLE[(Math.floor(t * 30 + cell.seed * 100)) % SCRAMBLE.length]; }
        const x = this.offsetX + cell.c * this.cellW;
        const y = this.offsetY + cell.r * this.cellH - this.cellH * 0.08;
        if (cell.eye && p >= 1) {
          const src = this.grid[cell.r - eyeShiftY]?.[cell.c - eyeShiftX];
          if (src && src.eye && Math.abs(cell.eye.u) < 0.85) { ch = src.ch; color = src.color; }
          const lidLine = -1 + 2.2 * blink;
          if (cell.eye.v < lidLine - 0.35) { ch = cell.eye.lid.ch; color = cell.eye.lid.color; }
          else if (cell.eye.v < lidLine + 0.35 && blink > 0.05) { ch = "-"; color = dark ? "#2a2a2a" : "#111"; }
        }
        if (color !== lastColor) { ctx.fillStyle = color; lastColor = color; }
        if (alpha !== lastAlpha) { ctx.globalAlpha = alpha; lastAlpha = alpha; }
        ctx.fillText(ch, x, y);
      }

      if (this.opts.debug && this.image) {
        ctx.globalAlpha = 0.35;
        ctx.drawImage(this.image, this.offsetX, this.offsetY, this.cols * this.cellW, this.rows * this.cellH);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#39ff7a"; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(this.offsetX + face.x * this.cols * this.cellW, this.offsetY + face.y * this.rows * this.cellH, face.w * this.cols * this.cellW, face.h * this.rows * this.cellH, 0, 0, Math.PI * 2);
        for (const e of this.eyes) {
          ctx.moveTo(this.offsetX + (e.cx + e.rx) * this.cellW, this.offsetY + e.cy * this.cellH);
          ctx.ellipse(this.offsetX + e.cx * this.cellW, this.offsetY + e.cy * this.cellH, e.rx * this.cellW, e.ry * this.cellH, 0, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Optional botanical petal overlay on photos!
      if (this.opts.petals) {
        const pPal = window.ASCII_PALETTES?.[this.opts.palette] || window.ASCII_PALETTES?.botanical;
        ctx.font = `600 ${Math.max(10, this.cellH * 1.9)}px ${FONT}`;
        ctx.textBaseline = "top";
        for (let i = 0; i < this.ambientPetals.length; i++) {
          const pt = this.ambientPetals[i];
          const px = ((pt.x + t * 0.025 * pt.speed) % 1) * W + Math.sin(t * 1.4 + pt.phase) * 18;
          const py = ((pt.y + t * 0.04 * pt.speed) % 1) * H;
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = i % 2 === 0 ? `rgb(${pPal.petalA.join(",")})` : `rgb(${pPal.petalB.join(",")})`;
          ctx.fillText(pt.ch, px, py);
        }
        ctx.globalAlpha = 1;
      }

      // Vignette (aspect-safe)
      const cx = W * 0.5, cy = H * 0.5;
      const rInner = Math.min(W, H) * 0.38;
      const rOuter = Math.max(Math.hypot(W, H) * 0.52, rInner + 40);
      const vig = ctx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, dark ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.20)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }
  }

  window.ImageArtEngine = ImageArtEngine;
})();
