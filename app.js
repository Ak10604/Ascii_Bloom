/*
 * ASCII Bloom — Main controller, live typing, photo/video ASCII engine,
 * responsive viewport manager, and GIF / WebM / PNG / TXT / HTML Card exporters.
 * MIT License — Inspired in part by aiwithaarzoo/animated-ASCII-portrait (MIT).
 */
(() => {
  "use strict";

  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");

  const textEngine = new window.TextArtEngine();
  const imageEngine = new window.ImageArtEngine();
  let mode = "text"; // "text" | "image"
  let activeVideoEl = null;

  let stageW = 800, stageH = 600, stageDpr = 1;
  let lastVpW = 0, lastVpH = 0, lastDpr = 1;

  // Bloom helper shared across both engines
  const bloomA = document.createElement("canvas"), bCtxA = bloomA.getContext("2d");
  const bloomB = document.createElement("canvas"), bCtxB = bloomB.getContext("2d");
  function applyBloom(targetCtx, srcCanvas, W, H, amount) {
    if (amount <= 0.02) return;
    const bw = Math.max(1, Math.ceil(W / 4)), bh = Math.max(1, Math.ceil(H / 4));
    const b2w = Math.max(1, Math.ceil(W / 8)), b2h = Math.max(1, Math.ceil(H / 8));
    if (bloomA.width !== bw || bloomA.height !== bh) { bloomA.width = bw; bloomA.height = bh; }
    if (bloomB.width !== b2w || bloomB.height !== b2h) { bloomB.width = b2w; bloomB.height = b2h; }
    bCtxA.clearRect(0, 0, bw, bh);
    bCtxA.drawImage(srcCanvas, 0, 0, bw, bh);
    bCtxB.clearRect(0, 0, b2w, b2h);
    bCtxB.drawImage(bloomA, 0, 0, b2w, b2h);
    targetCtx.save();
    targetCtx.globalCompositeOperation = "lighter";
    targetCtx.globalAlpha = amount * 0.55;
    targetCtx.drawImage(bloomB, 0, 0, W, H);
    targetCtx.restore();
  }

  function getViewport() {
    const vv = window.visualViewport;
    return {
      W: Math.max(240, Math.round(vv ? vv.width : window.innerWidth)),
      H: Math.max(240, Math.round(vv ? vv.height : window.innerHeight)),
    };
  }

  const panel = document.getElementById("panel");
  const sheetBackdrop = document.getElementById("sheetBackdrop");
  const togglePanelBtn = document.getElementById("togglePanelBtn");
  const isMobileViewport = () => window.innerWidth <= 820;
  let wasMobile = isMobileViewport();

  function getPadLeft(W) {
    return !panel.classList.contains("collapsed") && W > 820 ? 320 : 0;
  }

  function setPanelOpen(open) {
    panel.classList.toggle("collapsed", !open);
    const mobileSheet = open && isMobileViewport();
    document.body.classList.toggle("sheet-open", mobileSheet);
    if (sheetBackdrop) sheetBackdrop.hidden = !mobileSheet;
    if (togglePanelBtn) {
      togglePanelBtn.classList.toggle("active", open);
      togglePanelBtn.textContent = open ? (isMobileViewport() ? "Done" : "Hide") : "Customize";
    }
  }

  function resizeStage() {
    const { W, H } = getViewport();
    const nowMobile = W <= 820;
    if (nowMobile !== wasMobile) {
      wasMobile = nowMobile;
      setPanelOpen(!nowMobile);
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    stageW = W; stageH = H; stageDpr = dpr;
    lastVpW = W; lastVpH = H; lastDpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    textEngine.build(W, H, true, getPadLeft(W));
    if (imageEngine.image || imageEngine.video) imageEngine.build(W, H, getPadLeft(W));
  }

  let resizeTimer;
  function scheduleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeStage, 90);
  }

  // ---------- UI Wiring ----------
  const textControls = document.getElementById("textControls");
  const imageControls = document.getElementById("imageControls");
  const liveBar = document.getElementById("liveBar");
  const liveTypeInput = document.getElementById("liveTypeInput");
  const textInput = document.getElementById("textInput");
  const videoPlayBtn = document.getElementById("videoPlayBtn");
  const toastEl = document.getElementById("toast");
  let toastTimer;

  function showToast(html, ms = 3200) {
    toastEl.innerHTML = html;
    toastEl.hidden = !html;
    clearTimeout(toastTimer);
    if (html && ms > 0) toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
  }

  function setMode(nextMode) {
    mode = nextMode;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
    textControls.hidden = mode !== "text";
    imageControls.hidden = mode !== "image";
    liveBar.hidden = mode !== "text";
    if (mode === "image" && !imageEngine.image && !imageEngine.video) {
      imageEngine.padLeft = getPadLeft(stageW);
      imageEngine.loadSamplePortrait();
    } else if (mode === "image" && (imageEngine.image || imageEngine.video)) {
      imageEngine.build(stageW, stageH, getPadLeft(stageW));
    }
    syncThemeUI();
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  });

  document.getElementById("replayBtn").addEventListener("click", () => {
    if (mode === "text") textEngine.replay();
    else imageEngine.replay();
  });

  function togglePanel() {
    setPanelOpen(panel.classList.contains("collapsed"));
    textEngine.build(stageW, stageH, true, getPadLeft(stageW));
    if (imageEngine.image || imageEngine.video) {
      imageEngine.build(stageW, stageH, getPadLeft(stageW));
    }
  }

  togglePanelBtn.addEventListener("click", togglePanel);
  document.getElementById("closePanelBtn")?.addEventListener("click", () => setPanelOpen(false));
  document.getElementById("openControlsInlineBtn")?.addEventListener("click", () => setPanelOpen(true));
  sheetBackdrop?.addEventListener("click", () => setPanelOpen(false));

  // Palette swatches
  const SWATCH_META = [
    { id: "original", label: "Original Color", grad: "conic-gradient(#ff5c8a, #ffd166, #39ff7a, #00e5ff, #ff5c8a)", imageOnly: true },
    { id: "botanical", label: "Obsidian Rose", grad: "linear-gradient(135deg, #ff4880, #52c07a)" },
    { id: "sakura", label: "Moonlit Sakura", grad: "linear-gradient(135deg, #ff8ac2, #c6b8f2)" },
    { id: "forest", label: "Deep Moss Coral", grad: "linear-gradient(135deg, #56d088, #ff7062)" },
    { id: "cyber", label: "Midnight Electric", grad: "linear-gradient(135deg, #00e5ff, #f868ff)" },
    { id: "phosphor", label: "Phosphor CRT", grad: "linear-gradient(135deg, #39ff7a, #0e662b)" },
    { id: "amber", label: "Espresso Hearth", grad: "linear-gradient(135deg, #ffe094, #ff6c48)" },
    { id: "sunset", label: "Velvet Dusk", grad: "linear-gradient(135deg, #ff5c84, #ffe2b2)" },
    { id: "paper", label: "Editorial Cream", grad: "linear-gradient(135deg, #f5f0e6, #bc224e)" },
    { id: "mist", label: "Nordic Mist", grad: "linear-gradient(135deg, #eaeff5, #16223a)" },
  ];

  const harmonyNoteEl = document.getElementById("harmonyNote");
  const customBgInput = document.getElementById("customBgInput");
  const bgMoodRow = document.getElementById("bgMoodRow");
  const themeColorMeta = document.getElementById("themeColorMeta");

  function syncThemeUI() {
    const pal = mode === "text" ? textEngine.getPalette() : (window.ASCII_PALETTES?.[imageEngine.opts.palette] || null);
    const isLight = Boolean(pal && pal.paper);
    document.body.classList.toggle("light-ui", isLight);
    if (pal) {
      const rootStyle = document.documentElement.style;
      const accent = pal.petalA || [255, 72, 128];
      const accent2 = pal.center || [255, 224, 102];
      rootStyle.setProperty("--accent", `rgb(${accent[0]},${accent[1]},${accent[2]})`);
      rootStyle.setProperty("--accent-2", `rgb(${accent2[0]},${accent2[1]},${accent2[2]})`);
      rootStyle.setProperty("--accent-soft", `rgba(${accent[0]},${accent[1]},${accent[2]},0.18)`);
      rootStyle.setProperty("--accent-border", `rgba(${accent[0]},${accent[1]},${accent[2]},0.56)`);
      rootStyle.setProperty("--bg", pal.bg || "#040406");
      if (themeColorMeta) themeColorMeta.content = pal.bg || "#040406";
      if (customBgInput && mode === "text") {
        customBgInput.value = /^#[0-9a-f]{6}$/i.test(pal.bg) ? pal.bg : "#040406";
      }
      if (harmonyNoteEl && pal.harmonyNote && mode === "text") {
        harmonyNoteEl.textContent = pal.harmonyNote;
      }
    }
  }

  function buildSwatches(containerId, includeOriginal, activeId, onPick) {
    const el = document.getElementById(containerId);
    for (const sw of SWATCH_META) {
      if (sw.imageOnly && !includeOriginal) continue;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "swatch" + (sw.id === activeId ? " active" : "");
      b.style.background = sw.grad;
      b.title = sw.label;
      b.dataset.pal = sw.id;
      b.addEventListener("click", () => {
        el.querySelectorAll(".swatch").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        onPick(sw.id);
      });
      el.appendChild(b);
    }
  }

  buildSwatches("textPalettes", false, "botanical", (id) => {
    textEngine.setOptions({ palette: id, customBg: "" });
    bgMoodRow?.querySelectorAll(".bg-dot").forEach((d) => d.classList.toggle("active", d.dataset.bg === ""));
    syncThemeUI();
  });
  buildSwatches("imgPalettes", true, "original", (id) => {
    imageEngine.setOptions({ palette: id });
    syncThemeUI();
  });

  if (bgMoodRow) {
    bgMoodRow.querySelectorAll(".bg-dot").forEach((btn) => {
      btn.addEventListener("click", () => {
        bgMoodRow.querySelectorAll(".bg-dot").forEach((d) => d.classList.remove("active"));
        btn.classList.add("active");
        textEngine.setOptions({ customBg: btn.dataset.bg || "" });
        syncThemeUI();
      });
    });
  }
  if (customBgInput) {
    customBgInput.addEventListener("input", () => {
      bgMoodRow?.querySelectorAll(".bg-dot").forEach((d) => d.classList.remove("active"));
      textEngine.setOptions({ customBg: customBgInput.value });
      syncThemeUI();
    });
  }
  syncThemeUI();

  // Sync live typing between textarea, bottom live bar, and direct keyboard typing
  function syncText(val) {
    if (textInput.value !== val) textInput.value = val;
    if (liveTypeInput.value !== val.replace(/\n/g, " ")) liveTypeInput.value = val.replace(/\n/g, " ");
    textEngine.setOptions({ text: val });
  }

  textInput.addEventListener("input", () => syncText(textInput.value));
  liveTypeInput.addEventListener("input", () => syncText(liveTypeInput.value));

  document.querySelectorAll("#sampleTexts .chip").forEach((ch) => {
    ch.addEventListener("click", () => {
      syncText(ch.dataset.text);
      textEngine.replay();
    });
  });

  document.querySelectorAll("#textStyleGrid .seg").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#textStyleGrid .seg").forEach((x) => x.classList.remove("active"));
      btn.classList.add("active");
      textEngine.setOptions({ style: btn.dataset.style });
    });
  });

  document.querySelectorAll("#textFontGrid .seg").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#textFontGrid .seg").forEach((x) => x.classList.remove("active"));
      btn.classList.add("active");
      textEngine.setOptions({ font: btn.dataset.font });
    });
  });

  const valBloom = document.getElementById("valBloom");
  const valDetail = document.getElementById("valDetail");
  const valGlow = document.getElementById("valGlow");
  const detailLabels = ["Classic", "Fine", "Ultra"];

  document.getElementById("bloomRange").addEventListener("input", (e) => {
    const v = parseFloat(e.target.value);
    if (valBloom) valBloom.textContent = `${Math.round(v * 100)}%`;
    textEngine.setOptions({ bloomAmount: v });
  });
  document.getElementById("textDensityRange").addEventListener("input", (e) => {
    const v = parseInt(e.target.value, 10);
    if (valDetail) valDetail.textContent = detailLabels[v] || "Fine";
    textEngine.setOptions({ density: v });
  });
  document.getElementById("textGlowRange").addEventListener("input", (e) => {
    const v = parseFloat(e.target.value);
    if (valGlow) valGlow.textContent = `${Math.round(v * 100)}%`;
    textEngine.setOptions({ glow: v });
  });

  // Photo & Video File Loading
  function stopActiveVideo() {
    if (activeVideoEl) {
      activeVideoEl.pause();
      if (activeVideoEl.src?.startsWith("blob:")) URL.revokeObjectURL(activeVideoEl.src);
      activeVideoEl = null;
    }
    videoPlayBtn.hidden = true;
  }

  function loadMediaFile(file) {
    if (!file) return;
    if (file.type.startsWith("video/")) {
      stopActiveVideo();
      const vid = document.createElement("video");
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.src = URL.createObjectURL(file);
      vid.onloadeddata = () => {
        activeVideoEl = vid;
        vid.play().catch(() => {});
        setMode("image");
        imageEngine.padLeft = getPadLeft(stageW);
        imageEngine.loadVideo(vid);
        videoPlayBtn.hidden = false;
        videoPlayBtn.textContent = "Pause Video";
        showToast("Video loaded! Rendering live ASCII frames.", 3500);
      };
      return;
    }
    if (file.type.startsWith("image/")) {
      stopActiveVideo();
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          setMode("image");
          imageEngine.padLeft = getPadLeft(stageW);
          imageEngine.loadImage(img, true);
          showToast("Photo loaded! Click <b>Calibrate Eyes &amp; Chin</b> if it's a face.", 4500);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }
  }

  document.getElementById("imagePicker").addEventListener("change", (e) => loadMediaFile(e.target.files[0]));
  document.getElementById("samplePhotoBtn").addEventListener("click", () => {
    stopActiveVideo();
    setMode("image");
    imageEngine.padLeft = getPadLeft(stageW);
    imageEngine.loadSamplePortrait();
  });
  videoPlayBtn.addEventListener("click", () => {
    if (!activeVideoEl) return;
    if (activeVideoEl.paused) { activeVideoEl.play(); videoPlayBtn.textContent = "Pause Video"; }
    else { activeVideoEl.pause(); videoPlayBtn.textContent = "Play Video"; }
  });

  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    if (e.dataTransfer.files?.length) loadMediaFile(e.dataTransfer.files[0]);
  });

  document.querySelectorAll("#imgDetailGrid .seg").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#imgDetailGrid .seg").forEach((x) => x.classList.remove("active"));
      btn.classList.add("active");
      imageEngine.setOptions({ detail: parseInt(btn.dataset.detail, 10) });
    });
  });

  const valContrast = document.getElementById("valContrast");
  const valWind = document.getElementById("valWind");
  const valImgGlow = document.getElementById("valImgGlow");

  document.getElementById("imgContrastRange").addEventListener("input", (e) => {
    const v = parseFloat(e.target.value);
    if (valContrast) valContrast.textContent = `${v.toFixed(1)}x`;
    imageEngine.setOptions({ contrast: v });
  });
  document.getElementById("imgWindRange").addEventListener("input", (e) => {
    const v = parseFloat(e.target.value);
    if (valWind) valWind.textContent = `${v.toFixed(1)}x`;
    imageEngine.setOptions({ wind: v });
  });
  document.getElementById("imgGlowRange").addEventListener("input", (e) => {
    const v = parseFloat(e.target.value);
    if (valImgGlow) valImgGlow.textContent = `${Math.round(v * 100)}%`;
    imageEngine.setOptions({ glow: v });
  });
  document.getElementById("removeBgCheck").addEventListener("change", (e) => {
    imageEngine.setOptions({ removeBg: e.target.checked });
  });
  document.getElementById("imgPetalsCheck").addEventListener("change", (e) => {
    imageEngine.setOptions({ petals: e.target.checked });
  });

  document.getElementById("calibBtn").addEventListener("click", () => {
    if (mode !== "image" || imageEngine.video) {
      showToast("Eye calibration is for photos (not live videos).");
      return;
    }
    if (window.innerWidth <= 820) setPanelOpen(false);
    imageEngine.startCalibration((step, msg) => showToast(msg, step === 4 ? 3500 : 0));
  });
  document.getElementById("debugBtn").addEventListener("click", () => {
    imageEngine.setOptions({ debug: !imageEngine.opts.debug });
  });

  // Canvas interactions
  const updatePointer = (x, y) => {
    const eng = mode === "text" ? textEngine : imageEngine;
    if (!eng.mouse.active && eng.mouse.presence < 0.05) { eng.mouse.sx = x; eng.mouse.sy = y; }
    eng.mouse.x = x; eng.mouse.y = y; eng.mouse.active = true;
  };
  canvas.addEventListener("pointermove", (e) => updatePointer(e.clientX, e.clientY));
  canvas.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse") {
      textEngine.mouse.active = false;
      imageEngine.mouse.active = false;
    }
  });
  canvas.addEventListener("pointercancel", () => {
    textEngine.mouse.active = false;
    imageEngine.mouse.active = false;
  });
  canvas.addEventListener("pointerleave", () => {
    textEngine.mouse.active = false;
    imageEngine.mouse.active = false;
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (mode === "image" && imageEngine.calib) {
      imageEngine.handleCalibClick(e.clientX, e.clientY);
      return;
    }
    updatePointer(e.clientX, e.clientY);
    if (mode === "text") {
      textEngine.addBurst(e.clientX, e.clientY);
    } else {
      imageEngine.ripples.push({ x: e.clientX, y: e.clientY, t: (performance.now() - imageEngine.startTime) / 1000 });
    }
  });

  // Direct keyboard typing onto the canvas in Text Bloom mode!
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!exportModal.hidden) {
      if (e.key === "Escape" && !exporting) exportModal.hidden = true;
      return;
    }
    const inField = e.target && (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT" || e.target.tagName === "SELECT");
    if (inField) return;

    if (e.key === "Escape") {
      if (isMobileViewport() && !panel.classList.contains("collapsed")) { setPanelOpen(false); return; }
      if (imageEngine.calib) { imageEngine.calib = null; showToast(""); }
      return;
    }
    if (mode === "text") {
      if (e.key === "Backspace") {
        e.preventDefault();
        syncText(textInput.value.slice(0, -1));
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (textInput.value.length < 48) syncText(textInput.value + "\n");
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        if (textInput.value.length < 48) syncText(textInput.value + e.key);
        return;
      }
    } else {
      const k = e.key.toLowerCase();
      if (k === "r") imageEngine.replay();
      if (k === "d") imageEngine.setOptions({ debug: !imageEngine.opts.debug });
    }
  });

  // ---------- Export Pipeline (GIF, WebM/MP4, PNG, TXT, HTML Card) ----------
  const exportModal = document.getElementById("exportModal");
  const exportProgress = document.getElementById("exportProgress");
  const progressFill = document.getElementById("progressFill");
  const progressText = document.getElementById("progressText");
  let exporting = false;

  document.getElementById("openExportBtn").addEventListener("click", () => {
    exportModal.hidden = false;
  });
  document.getElementById("closeExportBtn").addEventListener("click", () => {
    if (!exporting) exportModal.hidden = true;
  });
  exportModal.addEventListener("click", (e) => {
    if (e.target === exportModal && !exporting) exportModal.hidden = true;
  });

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  function setBusy(busy, pct = 0, label = "") {
    exporting = busy;
    exportModal.querySelectorAll("button, select").forEach((el) => {
      if (el.id !== "closeExportBtn") el.disabled = busy;
    });
    exportProgress.hidden = !busy;
    progressFill.style.width = `${Math.round(pct * 100)}%`;
    progressText.textContent = label;
  }

  function renderCleanFrame(targetCtx, W, H, timeSec) {
    const eng = mode === "text" ? textEngine : imageEngine;
    eng.render(targetCtx, W, H, performance.now(), timeSec, 1);
    const pal = mode === "text" ? textEngine.getPalette() : window.ASCII_PALETTES?.[eng.opts.palette];
    if ((!pal || !pal.paper) && eng.opts.glow > 0.02) {
      applyBloom(targetCtx, targetCtx.canvas, W, H, eng.opts.glow);
    }
  }

  document.getElementById("exportPngBtn").addEventListener("click", () => {
    const out = document.createElement("canvas");
    out.width = stageW * stageDpr; out.height = stageH * stageDpr;
    const octx = out.getContext("2d");
    octx.setTransform(stageDpr, 0, 0, stageDpr, 0, 0);
    if (mode === "image") imageEngine.build(stageW, stageH, 0);
    else textEngine.build(stageW, stageH, true, 0);
    renderCleanFrame(octx, stageW, stageH, (performance.now() - (mode === "text" ? textEngine.startTime : imageEngine.startTime)) / 1000);
    if (mode === "image") imageEngine.build(stageW, stageH, getPadLeft(stageW));
    else textEngine.build(stageW, stageH, true, getPadLeft(stageW));
    out.toBlob((blob) => {
      if (blob) downloadBlob(blob, `ascii-bloom-${mode}.png`);
    }, "image/png");
  });

  document.getElementById("copyTxtBtn").addEventListener("click", async () => {
    const txt = mode === "text" ? textEngine.toPlainText() : imageEngine.toPlainText();
    try {
      await navigator.clipboard.writeText(txt);
      showToast("ASCII text copied to clipboard!");
    } catch {
      downloadBlob(new Blob([txt], { type: "text/plain" }), `ascii-bloom-${mode}.txt`);
    }
  });

  document.getElementById("downloadTxtBtn").addEventListener("click", () => {
    const txt = mode === "text" ? textEngine.toPlainText() : imageEngine.toPlainText();
    downloadBlob(new Blob([txt], { type: "text/plain" }), `ascii-bloom-${mode}.txt`);
  });

  document.getElementById("exportGifBtn").addEventListener("click", async () => {
    if (exporting) return;
    const targetW = parseInt(document.getElementById("gifQuality").value, 10) || 480;
    const gifW = targetW & ~1;
    const gifH = Math.max(220, Math.round((gifW * Math.max(stageH, stageW * 0.56)) / stageW)) & ~1;
    const frameCount = 38;
    const isVideo = mode === "image" && Boolean(imageEngine.video);

    setBusy(true, 0.02, "Preparing crisp GIF frames...");
    const cap = document.createElement("canvas");
    cap.width = gifW; cap.height = gifH;
    const cctx = cap.getContext("2d", { willReadFrequently: true });

    try {
      // Build directly at native GIF resolution (zero blur from downscaling!)
      if (mode === "text") { textEngine.build(gifW, gifH, true, 0); textEngine.replay(); }
      else imageEngine.build(gifW, gifH, 0);

      const frames = [];
      for (let i = 0; i < frameCount; i++) {
        cctx.clearRect(0, 0, gifW, gifH);
        if (isVideo) {
          renderCleanFrame(cctx, gifW, gifH, i * 0.07);
          await new Promise((r) => setTimeout(r, 65));
        } else {
          const tSec = 0.12 + (i / (frameCount - 1)) * 3.5;
          renderCleanFrame(cctx, gifW, gifH, tSec);
        }
        frames.push(new Uint8ClampedArray(cctx.getImageData(0, 0, gifW, gifH).data));
        setBusy(true, ((i + 1) / frameCount) * 0.45, `Capturing frame ${i + 1} / ${frameCount}...`);
        if ((i & 3) === 3) await new Promise((r) => setTimeout(r, 0));
      }

      const bytes = await window.GifEncoder.encodeGIF({
        width: gifW,
        height: gifH,
        frames,
        delayCs: 7,
        onProgress: (p) => setBusy(true, 0.45 + p * 0.55, `Encoding GIF (${Math.round(p * 100)}%)...`),
      });
      downloadBlob(new Blob([bytes], { type: "image/gif" }), `ascii-bloom-${mode}.gif`);
      showToast("GIF downloaded!");
    } catch (err) {
      showToast("GIF export error: " + (err?.message || err));
    } finally {
      textEngine.build(stageW, stageH, true, getPadLeft(stageW));
      if (imageEngine.image || imageEngine.video) imageEngine.build(stageW, stageH, getPadLeft(stageW));
      setBusy(false);
    }
  });

  document.getElementById("exportVideoBtn").addEventListener("click", async () => {
    if (exporting) return;
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
      showToast("Video recording isn't supported in this browser — use Animated GIF instead!");
      return;
    }
    const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
    if (!mime) { showToast("Video codec unsupported here — try Animated GIF export."); return; }

    const vidW = Math.min(960, stageW) & ~1;
    const vidH = Math.max(360, Math.round((vidW * stageH) / stageW)) & ~1;
    const vidCanvas = document.createElement("canvas");
    vidCanvas.width = vidW; vidCanvas.height = vidH;
    const vctx = vidCanvas.getContext("2d");

    setBusy(true, 0.04, "Recording 4s smooth video...");
    if (mode === "text") { textEngine.build(vidW, vidH, true, 0); textEngine.replay(); }
    else { imageEngine.build(vidW, vidH, 0); imageEngine.replay(); }

    const stream = vidCanvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_500_000 });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };

    const donePromise = new Promise((resolve) => { rec.onstop = resolve; });
    rec.start(200);

    const startMs = performance.now();
    let rafRec = 0;
    const tick = () => {
      const elapsed = performance.now() - startMs;
      const pct = Math.min(1, elapsed / 4000);
      setBusy(true, pct, `Recording 4s loop (${Math.round(pct * 100)}%)...`);
      renderCleanFrame(vctx, vidW, vidH, imageEngine.video ? null : elapsed / 1000);
      if (elapsed < 4000) rafRec = requestAnimationFrame(tick);
      else rec.stop();
    };
    rafRec = requestAnimationFrame(tick);

    await donePromise;
    cancelAnimationFrame(rafRec);
    const ext = mime.includes("mp4") ? "mp4" : "webm";
    downloadBlob(new Blob(chunks, { type: mime }), `ascii-bloom-${mode}.${ext}`);

    textEngine.build(stageW, stageH, true, getPadLeft(stageW));
    if (imageEngine.image || imageEngine.video) imageEngine.build(stageW, stageH, getPadLeft(stageW));
    setBusy(false);
    showToast("Video downloaded!");
  });

  document.getElementById("exportHtmlBtn").addEventListener("click", () => {
    const eng = mode === "text" ? textEngine : imageEngine;
    const pal = mode === "text" ? textEngine.getPalette() : window.ASCII_PALETTES?.[eng.opts.palette];
    const bg = pal ? pal.bg : "#040406";
    const data = {
      cols: eng.cols,
      rows: eng.rows,
      bg,
      cells: eng.cells.map((c) => ({
        c: c.c, r: c.r, ch: c.ch, col: c.color,
        a: +(c.alpha ?? c.fade ?? 1).toFixed(2),
        d: +(Math.max(0, c.delay || 0)).toFixed(2),
        sw: +(c.sway || c.hair || 0).toFixed(2),
        sp: +(c.swayPhase || c.sPhase || 0).toFixed(2),
      })),
    };
    const json = JSON.stringify(data).replace(/</g, "\\u003c");
    const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>ASCII Bloom Card</title>
<style>*{margin:0;padding:0;box-sizing:border-box}html,body{height:100%;overflow:hidden;background:${bg}}canvas{position:fixed;inset:0;width:100%;height:100%;display:block;cursor:crosshair}</style>
</head><body><canvas id="c"></canvas><script>
const D=${json},cv=document.getElementById("c"),x=cv.getContext("2d"),rip=[];
let t0=performance.now();
function fit(){const d=Math.min(devicePixelRatio||1,2);cv.width=innerWidth*d;cv.height=innerHeight*d;x.setTransform(d,0,0,d,0,0);}
addEventListener("resize",fit);fit();
addEventListener("pointerdown",e=>{rip.push({x:e.clientX,y:e.clientY,t:(performance.now()-t0)/1000});});
function loop(n){
  requestAnimationFrame(loop);const t=(n-t0)/1000,W=innerWidth,H=innerHeight;
  x.fillStyle=D.bg;x.fillRect(0,0,W,H);
  const ch=Math.min(H*0.88/D.rows,W*0.94/(D.cols*0.6)),cw=ch*0.6,ox=(W-D.cols*cw)/2,oy=(H-D.rows*ch)/2;
  x.font="600 "+(ch*1.12)+"px 'Courier New',monospace";x.textBaseline="top";
  for(let i=rip.length-1;i>=0;i--)if(t-rip[i].t>2.2)rip.splice(i,1);
  let lc="",la=-1;
  for(const k of D.cells){
    const p=(t-k.d)/0.35;if(p<=0)continue;
    let px=ox+k.c*cw,py=oy+k.r*ch,a=p<1?k.a*p:k.a;
    if(k.sw>0)px+=Math.sin(t*1.5+k.sp-k.r*0.08)*k.sw*cw*0.8;
    for(const r of rip){const rd=Math.hypot(px-r.x,py-r.y),b=1-Math.abs(rd-(t-r.t)*340)/45;if(b>0){px+=(px-r.x)/(rd||1)*b*8;py+=(py-r.y)/(rd||1)*b*8;}}
    if(k.col!==lc){x.fillStyle=k.col;lc=k.col;}if(a!==la){x.globalAlpha=a;la=a;}
    x.fillText(k.ch,px,py);
  }
  x.globalAlpha=1;
}
requestAnimationFrame(loop);
</script></body></html>`;
    downloadBlob(new Blob([html], { type: "text/html" }), `ascii-bloom-${mode}-card.html`);
    showToast("Standalone interactive HTML card saved!");
  });

  // ---------- Main Animation Loop ----------
  function frame(now) {
    requestAnimationFrame(frame);
    if (exporting) return;
    const { W: vpW, H: vpH } = getViewport();
    const curDpr = window.devicePixelRatio || 1;
    if (vpW !== lastVpW || vpH !== lastVpH || curDpr !== lastDpr) {
      lastVpW = vpW; lastVpH = vpH; lastDpr = curDpr;
      scheduleResize();
    }

    const eng = mode === "text" ? textEngine : imageEngine;
    if (mode === "text") {
      textEngine.render(ctx, stageW, stageH, now, null);
    } else {
      imageEngine.render(ctx, stageW, stageH, now, null, stageDpr);
    }
    const pal = mode === "text" ? textEngine.getPalette() : window.ASCII_PALETTES?.[eng.opts.palette];
    if ((!pal || !pal.paper) && eng.opts.glow > 0.02) {
      applyBloom(ctx, canvas, stageW, stageH, eng.opts.glow);
    }
  }

  window.addEventListener("resize", scheduleResize);
  window.addEventListener("orientationchange", scheduleResize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleResize);

  setPanelOpen(!isMobileViewport());
  resizeStage();
  requestAnimationFrame(frame);
})();
