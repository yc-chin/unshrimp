import { getCurrentWindow } from "@tauri-apps/api/window";
import { GripVertical, Pause, Play } from "lucide-react";
import { useEffect } from "react";
import { formatMMSS } from "../data/presets";
import { api, isTauriRuntime } from "../lib/tauriApi";
import type { RuntimeSnapshot } from "../types";

interface Props {
  snapshot: RuntimeSnapshot;
}

export function FloatingPill({ snapshot }: Props) {
  // Keep outer frame fully transparent so only the sleek pill floats above the desktop
  useEffect(() => {
    document.documentElement.classList.add("popup-mode");
    document.body.classList.add("popup-mode");
    return () => {
      document.documentElement.classList.remove("popup-mode");
      document.body.classList.remove("popup-mode");
    };
  }, []);

  const isPaused = snapshot.mode === "paused";
  const isSnoozed = snapshot.mode === "snoozed";
  const pct = Math.min(100, Math.max(0, snapshot.overallPct));
  const goalComplete = pct >= 100;

  const timeLabel = isPaused
    ? "Paused"
    : isSnoozed
      ? `z ${formatMMSS(snapshot.secondsRemaining)}`
      : formatMMSS(snapshot.secondsRemaining);

  const ringRadius = 10;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (ringCirc * pct) / 100;

  // Smart click vs drag: dragging moves the pill natively; a clean click opens Spine HQ
  const handleBodyMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const startX = e.screenX;
    const startY = e.screenY;
    let dragged = false;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.screenX - startX;
      const dy = ev.screenY - startY;
      if (!dragged && dx * dx + dy * dy > 16) {
        dragged = true;
        cleanup();
        if (isTauriRuntime()) {
          void getCurrentWindow().startDragging();
        }
      }
    };

    const onUp = () => {
      cleanup();
      if (!dragged) {
        void api.openDashboard();
      }
    };

    const cleanup = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <div className="w-full h-screen flex items-center justify-center p-1.5 select-none">
      <div
        className={`h-[34px] rounded-full bg-[var(--surface)]/95 backdrop-blur border shadow-lg flex items-center gap-1.5 pl-1.5 pr-1.5 transition-colors ${
          isSnoozed
            ? "border-[var(--warning)]"
            : goalComplete
              ? "border-[var(--success)]"
              : "border-[var(--border)] hover:border-[var(--brand)]"
        }`}
      >
        {/* Dedicated Instant Drag Handle */}
        <div
          data-tauri-drag-region
          title="Drag to move anywhere on screen"
          className="text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-grab active:cursor-grabbing flex items-center py-1"
        >
          <GripVertical className="w-3 h-3 pointer-events-none" />
        </div>

        {/* Click-to-open / Drag-to-move Core Readout */}
        <div
          onMouseDown={handleBodyMouseDown}
          title={
            snapshot.settings.cheekyMode
              ? "Click to open Spine HQ · Drag to reposition"
              : "Click to open Unshrimp · Drag to reposition"
          }
          className="flex items-center gap-1.5 cursor-pointer py-0.5"
        >
          {/* Mascot inside circular daily progress ring */}
          <div className="relative w-6 h-6 flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 24 24"
              className="absolute inset-0 w-full h-full -rotate-90"
            >
              <circle
                cx="12"
                cy="12"
                r={ringRadius}
                fill="none"
                stroke="var(--surface-muted)"
                strokeWidth="2.2"
              />
              <circle
                cx="12"
                cy="12"
                r={ringRadius}
                fill="none"
                stroke={goalComplete ? "var(--success)" : "var(--brand)"}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <img
              src="/unshrimp-icon.png"
              alt=""
              draggable={false}
              className="w-4 h-4 rounded-full pointer-events-none"
            />
          </div>

          {/* Live Timer */}
          <span
            className={`text-xs font-mono font-bold tabular-nums leading-none whitespace-nowrap ${
              isPaused
                ? "text-[var(--fg-muted)]"
                : isSnoozed
                  ? "text-[var(--warning)]"
                  : "text-[var(--fg)]"
            }`}
          >
            {timeLabel}
          </span>

          <span className="text-[var(--fg-muted)] text-xs leading-none">·</span>

          {/* Daily Completion Percentage */}
          <span
            className={`text-xs font-mono font-extrabold tabular-nums leading-none whitespace-nowrap ${
              goalComplete ? "text-[var(--success)]" : "text-[var(--brand)]"
            }`}
          >
            {pct}%
          </span>
        </div>

        {/* 1-Click Micro Pause / Resume */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            void api.togglePause();
          }}
          title={isPaused ? "Resume timer" : "Pause timer"}
          aria-label={isPaused ? "Resume timer" : "Pause timer"}
          className="w-5 h-5 rounded-full hover:bg-[var(--surface-muted)] text-[var(--fg-muted)] hover:text-[var(--fg)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          {isPaused ? (
            <Play className="w-3 h-3 fill-current" />
          ) : (
            <Pause className="w-3 h-3" />
          )}
        </button>
      </div>
    </div>
  );
}
