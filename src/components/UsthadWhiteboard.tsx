import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  PenTool,
  Eraser,
  Undo2,
  Trash2,
  Download,
  Maximize2,
  Minimize2,
  Grid,
  AlignJustify,
  Square,
} from "lucide-react";

interface UsthadWhiteboardProps {
  classLabel: string;
}

type BoardBgMode = "plain" | "ruled" | "grid";

const PEN_COLORS = [
  { id: "black", label: "കറുപ്പ്", hex: "#0f172a" },
  { id: "blue", label: "നീല", hex: "#1d4ed8" },
  { id: "emerald", label: "പച്ച", hex: "#059669" },
  { id: "red", label: "ചുവപ്പ്", hex: "#dc2626" },
];

const PEN_WIDTHS = [
  { id: "thin", label: "നേർത്തത്", size: 2.5 },
  { id: "medium", label: "ഇടത്തരം", size: 5 },
  { id: "bold", label: "കട്ടി", size: 9 },
];

export default function UsthadWhiteboard({ classLabel }: UsthadWhiteboardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);

  const [tool, setTool] = useState<"pen" | "eraser">("pen");
  const [penColor, setPenColor] = useState<string>("#0f172a");
  const [penSize, setPenSize] = useState<number>(5);
  const [bgMode, setBgMode] = useState<BoardBgMode>("ruled");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [canUndo, setCanUndo] = useState(false);

  const syncCanvasDimensions = useCallback(() => {
    const canvas = canvasRef.current;
    const wrapper = containerRef.current;
    if (!canvas || !wrapper) return;

    const rect = wrapper.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);

    if (canvas.width === targetW && canvas.height === targetH) return;

    let snapshot: HTMLCanvasElement | null = null;
    if (canvas.width > 0 && canvas.height > 0) {
      snapshot = document.createElement("canvas");
      snapshot.width = canvas.width;
      snapshot.height = canvas.height;
      const snapCtx = snapshot.getContext("2d");
      if (snapCtx) snapCtx.drawImage(canvas, 0, 0);
    }

    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (snapshot) {
        ctx.drawImage(snapshot, 0, 0, rect.width, rect.height);
      }
    }
  }, []);

  useEffect(() => {
    syncCanvasDimensions();
    const wrapper = containerRef.current;
    if (!wrapper || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => syncCanvasDimensions());
    ro.observe(wrapper);
    return () => ro.disconnect();
  }, [syncCanvasDimensions, isFullscreen]);

  const pushHistorySnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    try {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const next = [...historyRef.current, snap].slice(-25);
      historyRef.current = next;
      setCanUndo(next.length > 0);
    } catch {}
  };

  const getRelativePoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    pushHistorySnapshot();
    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getRelativePoint(e);
    lastPointRef.current = pt;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = Math.max(18, penSize * 3.5);
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = penColor;
      ctx.lineWidth = penSize;
    }
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.01, pt.y + 0.01);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pt = getRelativePoint(e);
    const prev = lastPointRef.current || pt;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = Math.max(18, penSize * 3.5);
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = penColor;
      ctx.lineWidth = penSize;
    }
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();

    lastPointRef.current = pt;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const last = historyRef.current[historyRef.current.length - 1];
    historyRef.current = historyRef.current.slice(0, -1);
    setCanUndo(historyRef.current.length > 0);
    ctx.putImageData(last, 0, 0);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    pushHistorySnapshot();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const exCtx = exportCanvas.getContext("2d");
    if (!exCtx) return;

    exCtx.fillStyle = "#ffffff";
    exCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (bgMode === "ruled") {
      exCtx.strokeStyle = "#e2e8f0";
      exCtx.lineWidth = 1 * dpr;
      const gap = 36 * dpr;
      for (let y = gap; y < exportCanvas.height; y += gap) {
        exCtx.beginPath();
        exCtx.moveTo(0, y);
        exCtx.lineTo(exportCanvas.width, y);
        exCtx.stroke();
      }
    } else if (bgMode === "grid") {
      exCtx.strokeStyle = "#e2e8f0";
      exCtx.lineWidth = 1 * dpr;
      const gap = 32 * dpr;
      for (let y = gap; y < exportCanvas.height; y += gap) {
        exCtx.beginPath();
        exCtx.moveTo(0, y);
        exCtx.lineTo(exportCanvas.width, y);
        exCtx.stroke();
      }
      for (let x = gap; x < exportCanvas.width; x += gap) {
        exCtx.beginPath();
        exCtx.moveTo(x, 0);
        exCtx.lineTo(x, exportCanvas.height);
        exCtx.stroke();
      }
    }

    exCtx.drawImage(canvas, 0, 0);
    const link = document.createElement("a");
    link.download = `whiteboard-${classLabel.replace(/\s+/g, "-")}-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL("image/png");
    link.click();
  };

  const bgPatternStyle: React.CSSProperties =
    bgMode === "ruled"
      ? {
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0px, transparent 35px, #e2e8f0 35px, #e2e8f0 36px)",
        }
      : bgMode === "grid"
      ? {
          backgroundImage:
            "linear-gradient(to right, #e2e8f0 1px, transparent 1px), linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }
      : {};

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-slate-100 flex flex-col p-2 sm:p-4 gap-2"
          : "bg-white border border-slate-200 rounded-3xl p-3 sm:p-4 space-y-3 shadow-2xs"
      }
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Pen / Eraser */}
          <button
            type="button"
            onClick={() => setTool("pen")}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              tool === "pen"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            <PenTool className="w-4 h-4" />
            <span>പേന</span>
          </button>
          <button
            type="button"
            onClick={() => setTool("eraser")}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              tool === "eraser"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            <Eraser className="w-4 h-4" />
            <span>റബ്ബർ</span>
          </button>

          {/* Colors */}
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-white border border-slate-200">
            {PEN_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.label}
                aria-label={c.label}
                onClick={() => {
                  setPenColor(c.hex);
                  setTool("pen");
                }}
                className={`w-6 h-6 rounded-full cursor-pointer transition ${
                  tool === "pen" && penColor === c.hex
                    ? "ring-2 ring-offset-2 ring-slate-900 scale-110"
                    : "opacity-80 hover:opacity-100"
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          {/* Widths */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-white border border-slate-200">
            {PEN_WIDTHS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setPenSize(w.size)}
                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                  penSize === w.size
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right Controls: Background + Undo + Clear + Export + Fullscreen */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-white border border-slate-200">
            <button
              type="button"
              onClick={() => setBgMode("plain")}
              title="പ്ലെയിൻ ബോർഡ്"
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                bgMode === "plain" ? "bg-emerald-600 text-white" : "text-slate-600"
              }`}
            >
              <Square className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setBgMode("ruled")}
              title="വരയുള്ള പേജ്"
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                bgMode === "ruled" ? "bg-emerald-600 text-white" : "text-slate-600"
              }`}
            >
              <AlignJustify className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setBgMode("grid")}
              title="ഗ്രിഡ്"
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                bgMode === "grid" ? "bg-emerald-600 text-white" : "text-slate-600"
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            title="തിരികെ (Undo)"
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center gap-1 text-xs font-bold cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            title="മുഴുവൻ മായ്ക്കുക"
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 flex items-center justify-center gap-1 text-xs font-bold cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">മായ്ക്കുക</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            title="ചിത്രമായി സേവ് ചെയ്യുക"
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center gap-1 text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            title={isFullscreen ? "ചെറുതാക്കുക" : "വലിയ സ്ക്രീൻ"}
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Touch Drawing Board */}
      <div
        ref={containerRef}
        style={bgPatternStyle}
        className={`relative w-full bg-white border-2 border-slate-300 rounded-2xl overflow-hidden shadow-inner ${
          isFullscreen ? "flex-1 min-h-0" : "h-[58vh] min-h-[340px]"
        }`}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none select-none cursor-crosshair"
          style={{ touchAction: "none" }}
        />
        <div className="pointer-events-none absolute bottom-2 right-3 text-[10px] font-bold text-slate-400">
          {classLabel} · വിരലുകൊണ്ടോ സ്റ്റൈലസ് കൊണ്ടോ എഴുതാം
        </div>
      </div>
    </div>
  );
}
