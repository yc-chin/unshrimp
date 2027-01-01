import {
  Check,
  Copy,
  Download,
  FolderOpen,
  Image as ImageIcon,
  RectangleHorizontal,
  RectangleVertical,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  RECAP_PERIODS,
  computePeriodStats,
} from "../lib/achievements";
import {
  ASPECT_RATIO_PRESETS,
  renderRecapCardToCanvas,
} from "../lib/recapCardCanvas";
import { api, isTauriRuntime } from "../lib/tauriApi";
import type {
  DayRecord,
  Exercise,
  RecapPeriod,
  ShareAspectRatio,
  ShareCardTheme,
} from "../types";

interface Props {
  history: Record<string, DayRecord>;
  exercises: Exercise[];
  initialPeriod: RecapPeriod;
  weeklyStreakWeeks: number;
  fullSpineCrowns: number;
  defaultCheeky: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function ShareCardModal({
  history,
  exercises,
  initialPeriod,
  weeklyStreakWeeks,
  fullSpineCrowns,
  defaultCheeky,
  onClose,
  onNotify,
}: Props) {
  const [period, setPeriod] = useState<RecapPeriod>(initialPeriod);
  const [aspectRatio, setAspectRatio] = useState<ShareAspectRatio>("square");
  const [theme, setTheme] = useState<ShareCardTheme>(
    defaultCheeky ? "crustacean" : "clean",
  );
  const [displayName, setDisplayName] = useState("");
  const [showExercises, setShowExercises] = useState(true);
  const [showEquivalence, setShowEquivalence] = useState(true);
  const [showBadges, setShowBadges] = useState(true);

  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [copiedOk, setCopiedOk] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stats = useMemo(
    () => computePeriodStats(history, exercises, period),
    [history, exercises, period],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    void renderRecapCardToCanvas(canvas, stats, {
      aspectRatio,
      theme,
      displayName,
      showExercises,
      showEquivalence,
      showBadges,
      weeklyStreakWeeks,
      fullSpineCrowns,
    }).then(() => {
      if (!cancelled) {
        setSavedPath(null);
        setCopiedOk(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    stats,
    aspectRatio,
    theme,
    displayName,
    showExercises,
    showEquivalence,
    showBadges,
    weeklyStreakWeeks,
    fullSpineCrowns,
  ]);

  const handleDownloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    try {
      const dataUrl = canvas.toDataURL("image/png");
      const filename = `unshrimp-${period.replace("_", "-")}-${aspectRatio}.png`;
      const path = await api.saveRecapPng(filename, dataUrl);
      setSavedPath(path);
      onNotify(
        isTauriRuntime()
          ? `Saved recap PNG to Downloads (${filename})`
          : `Downloaded ${filename}`,
      );
    } catch (err) {
      onNotify(`Could not save PNG: ${String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
      onNotify("Clipboard image copy isn't available here — use Save PNG instead.");
      return;
    }
    setCopying(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png"),
      );
      if (!blob) throw new Error("Failed to encode PNG");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopiedOk(true);
      onNotify("Recap card copied to clipboard! Paste anywhere.");
      window.setTimeout(() => setCopiedOk(false), 2500);
    } catch {
      onNotify("Could not copy image directly — click Save PNG instead.");
    } finally {
      setCopying(false);
    }
  };

  const ratioMeta = ASPECT_RATIO_PRESETS[aspectRatio];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-4xl rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border)] bg-[var(--bg)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft)] text-[var(--brand)] flex items-center justify-center shrink-0">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold truncate">
                Shareable Recap Card Studio
              </div>
              <div className="text-xs text-[var(--fg-muted)]">
                100% offline PNG export · {ratioMeta.width}×{ratioMeta.height}px ({ratioMeta.label})
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close studio"
            className="p-1.5 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Left Controls, Right Live Preview */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Controls Column */}
          <div className="lg:col-span-5 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-[var(--border)] space-y-4">
            {/* Aspect Ratio Toggle */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold">Aspect Ratio</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "square", label: "Square", sub: "1:1", icon: Square },
                    {
                      id: "landscape",
                      label: "Landscape",
                      sub: "16:9",
                      icon: RectangleHorizontal,
                    },
                    {
                      id: "portrait",
                      label: "Portrait",
                      sub: "4:5",
                      icon: RectangleVertical,
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = aspectRatio === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setAspectRatio(item.id)}
                      className={`p-2 rounded-xl border text-center flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                        active
                          ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)] text-[var(--fg)]"
                          : "bg-[var(--surface-muted)] border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 ${active ? "text-[var(--brand)]" : ""}`}
                      />
                      <span className="text-xs font-bold leading-tight">
                        {item.label}
                      </span>
                      <span className="text-[10px] opacity-80">{item.sub}</span>
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] text-[var(--fg-muted)]">
                Best for: {ratioMeta.hint} ({ratioMeta.width}×{ratioMeta.height}px)
              </div>
            </div>

            {/* Visual Style Toggle */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold">Card Visual Style</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setTheme("crustacean")}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                    theme === "crustacean"
                      ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)]"
                      : "bg-[var(--surface-muted)] border-[var(--border)] hover:border-[var(--brand)]"
                  }`}
                >
                  <div className="text-xs font-bold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--brand)]" />
                    <span>Crustacean Audit</span>
                  </div>
                  <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                    Warm poster, shrimp mascot &amp; cheeky copy
                  </div>
                </button>
                <button
                  onClick={() => setTheme("clean")}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                    theme === "clean"
                      ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)]"
                      : "bg-[var(--surface-muted)] border-[var(--border)] hover:border-[var(--brand)]"
                  }`}
                >
                  <div className="text-xs font-bold">Clean Minimal</div>
                  <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                    Sleek dark card, safe for LinkedIn &amp; work Slack
                  </div>
                </button>
              </div>
            </div>

            {/* Time Window */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold">Time Window</div>
              <div className="flex flex-wrap gap-1.5">
                {RECAP_PERIODS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPeriod(p.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      period === p.id
                        ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                        : "bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]"
                    }`}
                  >
                    {p.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Name / Handle */}
            <label className="block space-y-1">
              <span className="text-xs font-bold">
                Display Name / Handle{" "}
                <span className="font-normal text-[var(--fg-muted)]">
                  (optional)
                </span>
              </span>
              <input
                type="text"
                maxLength={28}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g., Alex or @alex"
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs outline-none focus:border-[var(--brand)]"
              />
            </label>

            {/* Section Checkboxes */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--border)]">
              <div className="text-xs font-bold">Include on Card</div>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={showEquivalence}
                  onChange={(e) => setShowEquivalence(e.target.checked)}
                  className="accent-[var(--brand)]"
                />
                <span>&ldquo;Equivalent To…&rdquo; real-world highlight</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={showExercises}
                  onChange={(e) => setShowExercises(e.target.checked)}
                  className="accent-[var(--brand)]"
                />
                <span>Top cumulative exercises breakdown</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={showBadges}
                  onChange={(e) => setShowBadges(e.target.checked)}
                  className="accent-[var(--brand)]"
                />
                <span>Weekly Rhythm &amp; Full Spine Crowns</span>
              </label>
            </div>
          </div>

          {/* Live Canvas Preview Column */}
          <div className="lg:col-span-7 p-4 sm:p-5 bg-[var(--surface-muted)]/60 flex flex-col items-center justify-center gap-3">
            <div className="w-full flex items-center justify-center">
              <canvas
                ref={canvasRef}
                className="rounded-xl shadow-xl border border-[var(--border)] max-w-full max-h-[54vh] w-auto h-auto object-contain"
              />
            </div>

            {savedPath && isTauriRuntime() && (
              <div className="w-full rounded-xl bg-[var(--surface)] border border-[var(--success)]/50 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-[var(--fg-muted)]">
                  Saved: <strong className="text-[var(--fg)]">{savedPath}</strong>
                </span>
                <button
                  onClick={() => void api.revealSavedFile(savedPath)}
                  className="px-2.5 py-1 rounded-lg bg-[var(--surface-muted)] hover:border-[var(--brand)] border border-[var(--border)] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[var(--brand)]" />
                  <span>Show in Folder</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--bg)] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--fg-muted)]">
            Generated locally on your device — nothing is uploaded.
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={copying}
              onClick={() => void handleCopyImage()}
              className="px-3.5 py-2 rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-muted)] border border-[var(--border)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {copiedOk ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copying ? "Copying…" : "Copy Image"}</span>
                </>
              )}
            </button>
            <button
              disabled={saving}
              onClick={() => void handleDownloadPng()}
              className="px-4 py-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{saving ? "Saving PNG…" : "Save PNG"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
