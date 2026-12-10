/*
 * Lightweight, zero-dependency GIF89a animated encoder.
 * Uses 15-bit histogram median-cut quantization + lazy nearest-color cache + flat-table LZW.
 */
(() => {
  "use strict";

  function quantizeFrames(framesRGBA) {
    // Build a 32x32x32 (15-bit RGB) weighted histogram across sampled frames.
    const hist = new Uint32Array(32768);
    const sampleStep = Math.max(1, Math.floor(framesRGBA.length / 6));
    for (let f = 0; f < framesRGBA.length; f += sampleStep) {
      const d = framesRGBA[f];
      for (let i = 0; i < d.length; i += 16) { // stride 4 pixels for speed
        const key = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
        hist[key]++;
      }
    }
    // Always include corner background color from frame 0.
    const f0 = framesRGBA[0];
    if (f0 && f0.length >= 4) {
      hist[((f0[0] >> 3) << 10) | ((f0[1] >> 3) << 5) | (f0[2] >> 3)] += 500;
    }

    const bins = [];
    for (let key = 0; key < 32768; key++) {
      if (hist[key] > 0) {
        bins.push({
          r: ((key >> 10) & 31) * 8 + 4,
          g: ((key >> 5) & 31) * 8 + 4,
          b: (key & 31) * 8 + 4,
          count: hist[key],
        });
      }
    }

    // Median-cut split up to 256 palette entries.
    const boxes = [bins.length ? bins : [{ r: 0, g: 0, b: 0, count: 1 }]];
    while (boxes.length < 256) {
      let bestIdx = -1;
      let bestScore = -1;
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (box.length <= 1) continue;
        let r0 = 255, r1 = 0, g0 = 255, g1 = 0, b0 = 255, b1 = 0;
        for (let j = 0; j < box.length; j++) {
          const p = box[j];
          if (p.r < r0) r0 = p.r; if (p.r > r1) r1 = p.r;
          if (p.g < g0) g0 = p.g; if (p.g > g1) g1 = p.g;
          if (p.b < b0) b0 = p.b; if (p.b > b1) b1 = p.b;
        }
        const span = Math.max(r1 - r0, g1 - g0, b1 - b0);
        if (span > bestScore) { bestScore = span; bestIdx = i; }
      }
      if (bestIdx < 0 || bestScore === 0) break;

      const box = boxes.splice(bestIdx, 1)[0];
      let r0 = 255, r1 = 0, g0 = 255, g1 = 0, b0 = 255, b1 = 0;
      for (const p of box) {
        if (p.r < r0) r0 = p.r; if (p.r > r1) r1 = p.r;
        if (p.g < g0) g0 = p.g; if (p.g > g1) g1 = p.g;
        if (p.b < b0) b0 = p.b; if (p.b > b1) b1 = p.b;
      }
      const dr = r1 - r0, dg = g1 - g0, db = b1 - b0;
      const ch = dr >= dg && dr >= db ? "r" : dg >= db ? "g" : "b";
      box.sort((a, b) => a[ch] - b[ch]);

      let total = 0;
      for (const p of box) total += p.count;
      let acc = 0, mid = 1;
      for (let i = 0; i < box.length - 1; i++) {
        acc += box[i].count;
        if (acc >= total * 0.5) { mid = i + 1; break; }
      }
      boxes.push(box.slice(0, mid), box.slice(mid));
    }

    const palette = new Uint8Array(256 * 3);
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      let sr = 0, sg = 0, sb = 0, w = 0;
      for (const p of box) { sr += p.r * p.count; sg += p.g * p.count; sb += p.b * p.count; w += p.count; }
      palette[i * 3] = Math.round(sr / (w || 1));
      palette[i * 3 + 1] = Math.round(sg / (w || 1));
      palette[i * 3 + 2] = Math.round(sb / (w || 1));
    }
    const usedCount = boxes.length;
    const lut = new Int16Array(32768).fill(-1);

    const mapFrame = (rgba, outIdx) => {
      for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
        const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
        const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        let match = lut[key];
        if (match < 0) {
          let best = 0, bestD = 1e9;
          for (let c = 0; c < usedCount; c++) {
            const dr = r - palette[c * 3], dg = g - palette[c * 3 + 1], db = b - palette[c * 3 + 2];
            const d = dr * dr + dg * dg + db * db;
            if (d < bestD) { bestD = d; best = c; if (d === 0) break; }
          }
          lut[key] = best;
          match = best;
        }
        outIdx[p] = match;
      }
    };

    return { palette, mapFrame };
  }

  function writeLZW(pixels, out, table) {
    const minCodeSize = 8;
    const clearCode = 256;
    const eoiCode = 257;
    out.push(minCodeSize);

    table.fill(0);
    let codeSize = 9;
    let maxCode = 512;
    let nextCode = 258;

    let bitBuf = 0;
    let bitCount = 0;
    const subBlock = new Uint8Array(256);
    let subLen = 0;

    const flushSub = () => {
      if (subLen > 0) {
        out.push(subLen);
        for (let i = 0; i < subLen; i++) out.push(subBlock[i]);
        subLen = 0;
      }
    };
    const emit = (code) => {
      bitBuf |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) {
        subBlock[subLen++] = bitBuf & 0xff;
        if (subLen === 255) flushSub();
        bitBuf >>>= 8;
        bitCount -= 8;
      }
    };

    emit(clearCode);
    let prefix = pixels[0];
    for (let i = 1; i < pixels.length; i++) {
      const k = pixels[i];
      const entry = table[(prefix << 8) | k];
      if (entry !== 0) {
        prefix = entry;
      } else {
        emit(prefix);
        if (nextCode < 4096) {
          if (nextCode === maxCode && codeSize < 12) {
            codeSize++;
            maxCode <<= 1;
          }
          table[(prefix << 8) | k] = nextCode++;
        } else {
          emit(clearCode);
          table.fill(0);
          codeSize = 9;
          maxCode = 512;
          nextCode = 258;
        }
        prefix = k;
      }
    }
    emit(prefix);
    emit(eoiCode);
    if (bitCount > 0) {
      subBlock[subLen++] = bitBuf & 0xff;
    }
    flushSub();
    out.push(0); // block terminator
  }

  async function encodeGIF({ width, height, frames, delayCs = 6, onProgress }) {
    if (!frames || !frames.length) throw new Error("No frames to encode");
    const { palette, mapFrame } = quantizeFrames(frames);
    const out = [];
    const pushStr = (s) => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
    const pushU16 = (v) => { out.push(v & 0xff, (v >> 8) & 0xff); };

    // Header + Logical Screen Descriptor (Global Color Table, 256 entries)
    pushStr("GIF89a");
    pushU16(width);
    pushU16(height);
    out.push(0xf7, 0, 0); // GCT flag=1, color res=7, sort=0, size=7 (2^(7+1)=256)
    for (let i = 0; i < 768; i++) out.push(palette[i]);

    // Netscape 2.0 infinite loop extension
    out.push(0x21, 0xff, 11);
    pushStr("NETSCAPE2.0");
    out.push(3, 1, 0, 0, 0);

    const indexed = new Uint8Array(width * height);
    const lzwTable = new Uint16Array(4096 * 256);
    for (let f = 0; f < frames.length; f++) {
      mapFrame(frames[f], indexed);
      // Graphic Control Extension
      out.push(0x21, 0xf9, 4, 0x04);
      pushU16(delayCs);
      out.push(0, 0);
      // Image Descriptor
      out.push(0x2c);
      pushU16(0); pushU16(0);
      pushU16(width); pushU16(height);
      out.push(0);
      writeLZW(indexed, out, lzwTable);
      if (onProgress) onProgress((f + 1) / frames.length);
      if ((f & 3) === 3) await new Promise((r) => setTimeout(r, 0));
    }
    out.push(0x3b); // Trailer
    return new Uint8Array(out);
  }

  window.GifEncoder = { encodeGIF };
})();
