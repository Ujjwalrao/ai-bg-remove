"use client";

import { useState, useRef, useCallback, useEffect } from "react";

/* ============================================
   AI BG REMOVE — Main Client Component
   ============================================ */

// ─── Sample Images ──────────────────────────────────────────
const SAMPLES = [
  {
    url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
    label: "Person",
  },
  {
    url: "https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=600&q=80",
    label: "Dog",
  },
  {
    url: "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=600&q=80",
    label: "Car",
  },
  {
    url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80",
    label: "Product",
  },
];

const BG_COLORS = [
  { id: "transparent", style: null, type: "transparent" },
  { id: "white", style: "#ffffff", type: "solid" },
  { id: "black", style: "#000000", type: "solid" },
  { id: "red", style: "#ef4444", type: "solid" },
  { id: "green", style: "#22c55e", type: "solid" },
  { id: "blue", style: "#3b82f6", type: "solid" },
  {
    id: "grad1",
    style: "linear-gradient(135deg,#a78bfa,#06b6d4)",
    type: "gradient",
    colors: ["#a78bfa", "#06b6d4"],
  },
  {
    id: "grad2",
    style: "linear-gradient(135deg,#f97316,#ec4899)",
    type: "gradient",
    colors: ["#f97316", "#ec4899"],
  },
  {
    id: "grad3",
    style: "linear-gradient(135deg,#0ea5e9,#8b5cf6)",
    type: "gradient",
    colors: ["#0ea5e9", "#8b5cf6"],
  },
];

// ─── App States ──────────────────────────────────────────
const STATE_UPLOAD = "upload";
const STATE_PROCESSING = "processing";
const STATE_EDITOR = "editor";
const STATE_ERROR = "error";

export default function BgRemover() {
  const [appState, setAppState] = useState(STATE_UPLOAD);
  const [progress, setProgress] = useState(0);
  const [processingStep, setProcessingStep] = useState("download");
  const [processingTitle, setProcessingTitle] = useState("Preparing AI Model…");
  const [processingSubtitle, setProcessingSubtitle] = useState(
    "Downloading neural network. This is a one-time process."
  );
  const [errorMsg, setErrorMsg] = useState("");
  const [dragOver, setDragOver] = useState(false);

  // Editor state
  const [activeBg, setActiveBg] = useState("transparent");
  const [customColor, setCustomColor] = useState("#6366f1");
  const [customBgImage, setCustomBgImage] = useState(null);
  const [shadowEnabled, setShadowEnabled] = useState(false);
  const [shadowBlur, setShadowBlur] = useState(20);
  const [shadowOpacity, setShadowOpacity] = useState(50);
  const [shadowOffsetY, setShadowOffsetY] = useState(10);
  const [outlineEnabled, setOutlineEnabled] = useState(false);
  const [outlineWidth, setOutlineWidth] = useState(4);
  const [outlineColor, setOutlineColor] = useState("#ffffff");
  const [sliderPos, setSliderPos] = useState(50);

  // Refs
  const fileInputRef = useRef(null);
  const bgImageInputRef = useRef(null);
  const colorPickerRef = useRef(null);
  const canvasOriginalRef = useRef(null);
  const canvasResultRef = useRef(null);
  const comparisonRef = useRef(null);
  const previewAreaRef = useRef(null);
  const originalImageRef = useRef(null);
  const foregroundImageRef = useRef(null);
  const isDraggingSlider = useRef(false);
  const removeBackgroundRef = useRef(null);

  // ─── Lazy-load the library ────────────────────────────────
  const getRemoveBackground = useCallback(async () => {
    if (!removeBackgroundRef.current) {
      const mod = await import("@imgly/background-removal");
      removeBackgroundRef.current = mod.removeBackground || mod.default;
    }
    return removeBackgroundRef.current;
  }, []);

  // ─── File Loading ─────────────────────────────────────────
  const handleFile = useCallback(
    (file) => {
      if (!file || !file.type.startsWith("image/")) return;
      const img = new Image();
      img.onload = () => {
        originalImageRef.current = img;
        processImage(img);
      };
      img.src = URL.createObjectURL(file);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleSampleClick = useCallback(
    (url) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        originalImageRef.current = img;
        processImage(img);
      };
      img.onerror = () => {
        setErrorMsg("Could not load sample image. Please try uploading your own.");
        setAppState(STATE_ERROR);
      };
      img.src = url;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // ─── AI Processing ────────────────────────────────────────
  const processImage = async (imgElement) => {
    setAppState(STATE_PROCESSING);
    setProgress(0);
    setProcessingStep("download");
    setProcessingTitle("Preparing AI Model…");
    setProcessingSubtitle(
      "Downloading neural network. This is a one-time process."
    );

    try {
      // Convert image to blob
      const canvas = document.createElement("canvas");
      canvas.width = imgElement.naturalWidth;
      canvas.height = imgElement.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(imgElement, 0, 0);
      const imageBlob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png")
      );

      const removeBackground = await getRemoveBackground();

      let lastProgress = 0;

      const config = {
        model: "small",
        output: {
          format: "image/png",
          quality: 0.9,
          type: "foreground",
        },
        progress: (key, current, total) => {
          if (key === "compute:inference") {
            setProcessingStep("analyze");
            setProcessingTitle("Analyzing Image…");
            setProcessingSubtitle(
              "AI is detecting the subject in your image."
            );
            const pct = 70 + (current / total) * 25;
            setProgress(pct);
          } else {
            const pct = total > 0 ? (current / total) * 65 : lastProgress;
            if (pct > lastProgress) {
              lastProgress = pct;
              setProgress(pct);
            }
            if (pct > 50) {
              setProcessingStep("analyze");
              setProcessingTitle("Loading AI Model…");
              setProcessingSubtitle(
                "Almost there — preparing the neural network."
              );
            }
          }
        },
      };

      const resultBlob = await removeBackground(imageBlob, config);

      setProcessingStep("remove");
      setProcessingTitle("Removing Background…");
      setProcessingSubtitle("Finalizing the result.");
      setProgress(95);

      // Load result as image
      const fgImage = new Image();
      fgImage.onload = () => {
        foregroundImageRef.current = fgImage;
        setProgress(100);
        setTimeout(() => {
          setAppState(STATE_EDITOR);
          setActiveBg("transparent");
          setShadowEnabled(false);
          setOutlineEnabled(false);
          setSliderPos(50);
        }, 400);
      };
      fgImage.src = URL.createObjectURL(resultBlob);
    } catch (err) {
      console.error("Background removal failed:", err);
      setErrorMsg(
        err.message || "Background removal failed. Please try again."
      );
      setAppState(STATE_ERROR);
    }
  };

  // ─── Canvas Drawing ───────────────────────────────────────
  const drawCanvases = useCallback(() => {
    const original = originalImageRef.current;
    const fg = foregroundImageRef.current;
    const canvasOrig = canvasOriginalRef.current;
    const canvasRes = canvasResultRef.current;
    const container = comparisonRef.current;

    if (!original || !fg || !canvasOrig || !canvasRes || !container) return;

    const w = original.naturalWidth;
    const h = original.naturalHeight;

    const containerWidth = container.clientWidth || 800;
    const scale = containerWidth / w;
    const displayH = h * scale;

    container.style.height = `${displayH}px`;
    if (previewAreaRef.current) {
      previewAreaRef.current.style.minHeight = `${displayH}px`;
    }

    // Original
    canvasOrig.width = w;
    canvasOrig.height = h;
    const ctxO = canvasOrig.getContext("2d");
    ctxO.clearRect(0, 0, w, h);
    ctxO.drawImage(original, 0, 0, w, h);

    // Result
    canvasRes.width = w;
    canvasRes.height = h;
    drawResultCanvas(canvasRes, w, h, fg);
  }, [activeBg, customColor, customBgImage, shadowEnabled, shadowBlur, shadowOpacity, shadowOffsetY, outlineEnabled, outlineWidth, outlineColor]);

  const drawResultCanvas = useCallback(
    (canvas, w, h, fg) => {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, w, h);

      // Background
      if (activeBg === "transparent") {
        drawCheckerboard(ctx, w, h);
      } else if (activeBg === "custom-image" && customBgImage) {
        ctx.drawImage(customBgImage, 0, 0, w, h);
      } else if (activeBg === "custom-color") {
        ctx.fillStyle = customColor;
        ctx.fillRect(0, 0, w, h);
      } else {
        const bgDef = BG_COLORS.find((b) => b.id === activeBg);
        if (bgDef && bgDef.type === "gradient") {
          const grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, bgDef.colors[0]);
          grad.addColorStop(1, bgDef.colors[1]);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        } else if (bgDef && bgDef.type === "solid") {
          ctx.fillStyle = bgDef.style;
          ctx.fillRect(0, 0, w, h);
        }
      }

      // Drop Shadow
      if (shadowEnabled) {
        ctx.save();
        ctx.shadowColor = `rgba(0, 0, 0, ${shadowOpacity / 100})`;
        ctx.shadowBlur = shadowBlur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = shadowOffsetY;
        ctx.drawImage(fg, 0, 0, w, h);
        ctx.restore();
      }

      // Outline
      if (outlineEnabled) {
        const tempCanvas = document.createElement("canvas");
        tempCanvas.width = w;
        tempCanvas.height = h;
        const tempCtx = tempCanvas.getContext("2d");
        tempCtx.drawImage(fg, 0, 0, w, h);
        tempCtx.globalCompositeOperation = "source-in";
        tempCtx.fillStyle = outlineColor;
        tempCtx.fillRect(0, 0, w, h);

        for (let angle = 0; angle < 360; angle += 15) {
          const rad = (angle * Math.PI) / 180;
          const ox = Math.cos(rad) * outlineWidth;
          const oy = Math.sin(rad) * outlineWidth;
          ctx.drawImage(tempCanvas, ox, oy, w, h);
        }
      }

      // Foreground (on top)
      if (!shadowEnabled) {
        ctx.drawImage(fg, 0, 0, w, h);
      }
    },
    [
      activeBg,
      customColor,
      customBgImage,
      shadowEnabled,
      shadowBlur,
      shadowOpacity,
      shadowOffsetY,
      outlineEnabled,
      outlineWidth,
      outlineColor,
    ]
  );

  // Redraw when editor params change
  useEffect(() => {
    if (appState === STATE_EDITOR) {
      drawCanvases();
    }
  }, [appState, drawCanvases]);

  // Resize handler
  useEffect(() => {
    const handleResize = () => {
      if (appState === STATE_EDITOR) drawCanvases();
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [appState, drawCanvases]);

  // ─── Comparison Slider ────────────────────────────────────
  const getSliderPos = (e) => {
    const rect = comparisonRef.current?.getBoundingClientRect();
    if (!rect) return 50;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    return Math.max(
      0,
      Math.min(100, ((clientX - rect.left) / rect.width) * 100)
    );
  };

  const handleSliderStart = (e) => {
    isDraggingSlider.current = true;
    setSliderPos(getSliderPos(e));
    e.preventDefault();
  };

  useEffect(() => {
    const handleMove = (e) => {
      if (!isDraggingSlider.current) return;
      setSliderPos(getSliderPos(e));
      e.preventDefault();
    };
    const handleEnd = () => {
      isDraggingSlider.current = false;
    };

    document.addEventListener("mousemove", handleMove);
    document.addEventListener("touchmove", handleMove, { passive: false });
    document.addEventListener("mouseup", handleEnd);
    document.addEventListener("touchend", handleEnd);

    return () => {
      document.removeEventListener("mousemove", handleMove);
      document.removeEventListener("touchmove", handleMove);
      document.removeEventListener("mouseup", handleEnd);
      document.removeEventListener("touchend", handleEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Background Image Upload ──────────────────────────────
  const handleBgImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      setCustomBgImage(img);
      setActiveBg("custom-image");
    };
    img.src = URL.createObjectURL(file);
  };

  // ─── Download ─────────────────────────────────────────────
  const downloadResult = (format, filename) => {
    const fg = foregroundImageRef.current;
    const canvas = canvasResultRef.current;
    if (!fg || !canvas) return;

    const w = canvas.width;
    const h = canvas.height;
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = w;
    exportCanvas.height = h;
    const exportCtx = exportCanvas.getContext("2d");

    if (format === "image/jpeg" && activeBg === "transparent") {
      exportCtx.fillStyle = "#ffffff";
      exportCtx.fillRect(0, 0, w, h);
    }

    exportCtx.drawImage(canvas, 0, 0);

    exportCanvas.toBlob(
      (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      },
      format,
      0.95
    );
  };

  // ─── Reset ────────────────────────────────────────────────
  const handleReset = () => {
    setAppState(STATE_UPLOAD);
    originalImageRef.current = null;
    foregroundImageRef.current = null;
    setCustomBgImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ─── Progress Ring Calc ───────────────────────────────────
  const circumference = 2 * Math.PI * 52;
  const dashOffset =
    circumference - (Math.min(100, Math.max(0, progress)) / 100) * circumference;

  // ─── Render ───────────────────────────────────────────────
  return (
    <>
      {/* Animated Background Blobs */}
      <div className="bg-blobs">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
      </div>

      {/* Header */}
      <header className="header" id="header">
        <div className="header-inner">
          <a href="#" className="logo" id="logo">
            <div className="logo-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="3" width="18" height="18" rx="4" stroke="url(#logoGrad)" strokeWidth="2" />
                <circle cx="12" cy="12" r="4" fill="url(#logoGrad)" />
                <path d="M12 3v3M12 18v3M3 12h3M18 12h3" stroke="url(#logoGrad)" strokeWidth="2" strokeLinecap="round" />
                <defs>
                  <linearGradient id="logoGrad" x1="0" y1="0" x2="24" y2="24">
                    <stop stopColor="#a78bfa" />
                    <stop offset="1" stopColor="#06b6d4" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <span className="logo-text">AI BG Remove</span>
          </a>
          <nav className="nav-links">
            <a href="#features" className="nav-link">Features</a>
            <a href="#how-it-works" className="nav-link">How it Works</a>
          </nav>
          <div className="nav-badge">
            <span className="badge-dot" />
            100% Browser-Based
          </div>
        </div>
      </header>

      <main>
        {/* ─── UPLOAD STATE ─── */}
        {appState === STATE_UPLOAD && (
          <>
            <section className="hero" id="hero-section">
              <div className="hero-content">
                <div className="hero-tag">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /></svg>
                  Powered by On-Device AI
                </div>
                <h1 className="hero-title">
                  Remove Backgrounds<br />
                  <span className="gradient-text">In Seconds</span>
                </h1>
                <p className="hero-subtitle">
                  Drop any image and watch AI erase the background instantly.
                  No sign-ups, no uploads to servers — everything runs privately in your browser.
                </p>
              </div>
            </section>

            <section className="upload-section">
              <div
                className={`upload-zone ${dragOver ? "drag-over" : ""}`}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
                }}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                tabIndex={0}
                role="button"
                aria-label="Upload an image"
              >
                <div className="upload-zone-inner">
                  <div className="upload-icon-wrapper">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </div>
                  <p className="upload-title">Drag &amp; Drop your image here</p>
                  <p className="upload-subtitle">or <span className="upload-browse">browse files</span></p>
                  <p className="upload-formats">Supports PNG, JPG, WEBP — up to 20MB</p>
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
              </div>

              <div className="samples-section">
                <p className="samples-label">Or try a sample:</p>
                <div className="samples-grid">
                  {SAMPLES.map((s, i) => (
                    <div
                      key={i}
                      className="sample-thumb"
                      onClick={() => handleSampleClick(s.url)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.url} alt={s.label} crossOrigin="anonymous" loading="lazy" />
                      <div className="sample-label">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        {/* ─── PROCESSING STATE ─── */}
        {appState === STATE_PROCESSING && (
          <section className="processing-section">
            <div className="processing-card">
              <div className="processing-spinner">
                <svg className="spinner-svg" viewBox="0 0 120 120">
                  <circle className="spinner-track" cx="60" cy="60" r="52" fill="none" strokeWidth="8" />
                  <circle
                    className="spinner-progress"
                    cx="60" cy="60" r="52"
                    fill="none" strokeWidth="8"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <span className="spinner-percent">{Math.round(progress)}%</span>
              </div>
              <h2 className="processing-title">{processingTitle}</h2>
              <p className="processing-subtitle">{processingSubtitle}</p>
              <div className="processing-steps">
                <div className={`p-step ${processingStep === "download" ? "active" : ""} ${["analyze", "remove"].includes(processingStep) ? "done" : ""}`}>
                  <div className="step-dot" />
                  <span>Downloading Model</span>
                </div>
                <div className={`p-step ${processingStep === "analyze" ? "active" : ""} ${processingStep === "remove" ? "done" : ""}`}>
                  <div className="step-dot" />
                  <span>Analyzing Image</span>
                </div>
                <div className={`p-step ${processingStep === "remove" ? "active" : ""}`}>
                  <div className="step-dot" />
                  <span>Removing Background</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ─── ERROR STATE ─── */}
        {appState === STATE_ERROR && (
          <div className="error-message">
            <div className="error-card">
              <div className="error-icon">⚠️</div>
              <h3>Something went wrong</h3>
              <p>{errorMsg}</p>
              <button className="btn btn-primary" onClick={handleReset}>
                Try Again
              </button>
            </div>
          </div>
        )}

        {/* ─── EDITOR STATE ─── */}
        {appState === STATE_EDITOR && (
          <section className="editor-section" style={{ paddingTop: 100 }}>
            <div className="editor-layout">
              {/* Preview Area */}
              <div className="preview-area" ref={previewAreaRef}>
                <div
                  className="comparison-container"
                  ref={comparisonRef}
                  onMouseDown={handleSliderStart}
                  onTouchStart={handleSliderStart}
                >
                  <canvas ref={canvasOriginalRef} className="comparison-canvas" />
                  <canvas
                    ref={canvasResultRef}
                    className="comparison-canvas"
                    style={{ clipPath: `inset(0 0 0 ${sliderPos}%)` }}
                  />
                  <div className="comparison-slider" style={{ left: `${sliderPos}%` }}>
                    <div className="slider-handle">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M18 8l4 4-4 4" /><path d="M6 8l-4 4 4 4" />
                      </svg>
                    </div>
                  </div>
                  <div className="comparison-label label-before">Before</div>
                  <div className="comparison-label label-after">After</div>
                </div>
              </div>

              {/* Sidebar */}
              <aside className="sidebar">
                {/* Background Options */}
                <div className="sidebar-card">
                  <h3 className="card-title">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg>
                    Background
                  </h3>
                  <div className="bg-options">
                    {BG_COLORS.map((bg) => (
                      <button
                        key={bg.id}
                        className={`bg-option ${activeBg === bg.id ? "active" : ""}`}
                        onClick={() => setActiveBg(bg.id)}
                        title={bg.id}
                      >
                        <div
                          className={`bg-preview ${bg.type === "transparent" ? "bg-checker" : ""}`}
                          style={bg.style ? { background: bg.style } : undefined}
                        />
                      </button>
                    ))}

                    {/* Custom Color */}
                    <button
                      className={`bg-option ${activeBg === "custom-color" ? "active" : ""}`}
                      onClick={() => colorPickerRef.current?.click()}
                      title="Custom Color"
                    >
                      <div className="bg-preview bg-custom-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /></svg>
                      </div>
                    </button>
                    <input
                      type="color"
                      ref={colorPickerRef}
                      className="hidden-color-picker"
                      value={customColor}
                      onChange={(e) => {
                        setCustomColor(e.target.value);
                        setActiveBg("custom-color");
                      }}
                    />

                    {/* Custom Image */}
                    <button
                      className={`bg-option ${activeBg === "custom-image" ? "active" : ""}`}
                      onClick={() => bgImageInputRef.current?.click()}
                      title="Upload Background"
                    >
                      <div className="bg-preview bg-custom-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></svg>
                      </div>
                    </button>
                    <input
                      type="file"
                      ref={bgImageInputRef}
                      accept="image/*"
                      hidden
                      onChange={handleBgImageChange}
                    />
                  </div>
                </div>

                {/* Effects */}
                <div className="sidebar-card">
                  <h3 className="card-title">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" /></svg>
                    Effects
                  </h3>

                  {/* Shadow */}
                  <div className="effect-group">
                    <label className="effect-label">
                      Drop Shadow
                      <label className="toggle-switch">
                        <input
                          type="checkbox"
                          checked={shadowEnabled}
                          onChange={(e) => setShadowEnabled(e.target.checked)}
                        />
                        <span className="toggle-slider" />
                      </label>
                    </label>
                    {shadowEnabled && (
                      <div className="effect-controls">
                        <div className="slider-group">
                          <label>Blur</label>
                          <input type="range" min="0" max="60" value={shadowBlur} onChange={(e) => setShadowBlur(Number(e.target.value))} />
                          <span className="slider-value">{shadowBlur}px</span>
                        </div>
                        <div className="slider-group">
                          <label>Opacity</label>
                          <input type="range" min="0" max="100" value={shadowOpacity} onChange={(e) => setShadowOpacity(Number(e.target.value))} />
                          <span className="slider-value">{shadowOpacity}%</span>
                        </div>
                        <div className="slider-group">
                          <label>Offset Y</label>
                          <input type="range" min="-30" max="30" value={shadowOffsetY} onChange={(e) => setShadowOffsetY(Number(e.target.value))} />
                          <span className="slider-value">{shadowOffsetY}px</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Outline */}
                  <div className="effect-group">
                    <label className="effect-label">
                      Outline / Stroke
                      <label className="toggle-switch">
                        <input
                          type="checkbox"
                          checked={outlineEnabled}
                          onChange={(e) => setOutlineEnabled(e.target.checked)}
                        />
                        <span className="toggle-slider" />
                      </label>
                    </label>
                    {outlineEnabled && (
                      <div className="effect-controls">
                        <div className="slider-group">
                          <label>Width</label>
                          <input type="range" min="1" max="20" value={outlineWidth} onChange={(e) => setOutlineWidth(Number(e.target.value))} />
                          <span className="slider-value">{outlineWidth}px</span>
                        </div>
                        <div className="slider-group">
                          <label>Color</label>
                          <input type="color" value={outlineColor} onChange={(e) => setOutlineColor(e.target.value)} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Download */}
                <div className="sidebar-card download-card">
                  <button className="btn btn-primary" onClick={() => downloadResult("image/png", "ai-bg-remove.png")}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                    Download PNG
                  </button>
                  <button className="btn btn-secondary" onClick={() => downloadResult("image/jpeg", "ai-bg-remove.jpg")}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                    Download JPG
                  </button>
                  <button className="btn btn-ghost" onClick={handleReset}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    New Image
                  </button>
                </div>
              </aside>
            </div>
          </section>
        )}

        {/* ─── FEATURES & HOW IT WORKS (always visible below) ─── */}
        {(appState === STATE_UPLOAD || appState === STATE_EDITOR) && (
          <>
            <section className="features-section" id="features">
              <h2 className="section-title">Why <span className="gradient-text">AI BG Remove</span>?</h2>
              <div className="features-grid">
                <div className="feature-card">
                  <div className="feature-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></svg>
                  </div>
                  <h3>100% Private</h3>
                  <p>Your images never leave your device. All AI processing happens locally in the browser using WebAssembly.</p>
                </div>
                <div className="feature-card">
                  <div className="feature-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /></svg>
                  </div>
                  <h3>Lightning Fast</h3>
                  <p>Powered by ONNX Runtime &amp; WebGPU. Remove backgrounds in under 3 seconds after the first model load.</p>
                </div>
                <div className="feature-card">
                  <div className="feature-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10" /><path d="M16 8l-8 8M8.5 8H8v.5M16 15.5v.5h-.5" /></svg>
                  </div>
                  <h3>Completely Free</h3>
                  <p>No sign-ups, no watermarks, no limits. Use it as many times as you want — forever.</p>
                </div>
                <div className="feature-card">
                  <div className="feature-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                  </div>
                  <h3>Built-in Editor</h3>
                  <p>Change backgrounds, add shadows, outlines, and export in PNG or JPG — all without leaving the page.</p>
                </div>
              </div>
            </section>

            <section className="how-section" id="how-it-works">
              <h2 className="section-title">How it <span className="gradient-text">Works</span></h2>
              <div className="steps-row">
                <div className="step-card">
                  <div className="step-number">1</div>
                  <h3>Upload Image</h3>
                  <p>Drag &amp; drop or browse to select any PNG, JPG, or WEBP image.</p>
                </div>
                <div className="step-connector">
                  <svg width="40" height="24" viewBox="0 0 40 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2 12h36M30 6l8 6-8 6" /></svg>
                </div>
                <div className="step-card">
                  <div className="step-number">2</div>
                  <h3>AI Processes</h3>
                  <p>Our on-device neural network analyzes and separates the foreground subject.</p>
                </div>
                <div className="step-connector">
                  <svg width="40" height="24" viewBox="0 0 40 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2 12h36M30 6l8 6-8 6" /></svg>
                </div>
                <div className="step-card">
                  <div className="step-number">3</div>
                  <h3>Download</h3>
                  <p>Customize the background, add effects, and download your perfect image.</p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="footer">
        <div className="footer-inner">
          <p>&copy; 2026 AI BG Remove. All processing happens in your browser.</p>
          <p className="footer-tech">Built with ❤️ using @imgly/background-removal &amp; ONNX Runtime</p>
        </div>
      </footer>
    </>
  );
}

// ─── Helper ──────────────────────────────────────────────
function drawCheckerboard(ctx, w, h) {
  const size = 16;
  const c1 = "#1e1e2a";
  const c2 = "#2a2a3a";
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      ctx.fillStyle = (x / size + y / size) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x, y, size, size);
    }
  }
}
