import {
  Check,
  Clock,
  ExternalLink,
  Info,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CHEEKY_REMINDERS,
  COLOR_SWATCH,
  POLITE_REMINDERS,
  formatAmount,
  formatMMSS,
  formatUnitLabel,
  getExerciseVideoUrl,
} from "../data/presets";
import { playChime } from "../lib/audio";
import { api, openExternalUrl } from "../lib/tauriApi";
import type { Exercise, RuntimeSnapshot } from "../types";

interface Props {
  snapshot: RuntimeSnapshot;
}

export function CornerPopup({ snapshot }: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(
    snapshot.suggestedExerciseId,
  );
  const [amountInput, setAmountInput] = useState<number>(20);
  const [showCues, setShowCues] = useState<boolean>(false);
  const [sessionLogs, setSessionLogs] = useState<
    Array<{ id: string; label: string }>
  >([]);

  // Timed hold countdown state
  const [holdRunning, setHoldRunning] = useState(false);
  const [holdTotal, setHoldTotal] = useState(30);
  const [holdRemaining, setHoldRemaining] = useState(30);

  // Transparent background for floating popup window
  useEffect(() => {
    document.documentElement.classList.add("popup-mode");
    document.body.classList.add("popup-mode");
    return () => {
      document.documentElement.classList.remove("popup-mode");
      document.body.classList.remove("popup-mode");
    };
  }, []);

  // Listen to backend chime triggers
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void api
      .subscribeChime((kind) => {
        if (snapshot.settings.soundEnabled) playChime(kind);
      })
      .then((fn) => {
        unlisten = fn;
      });
    return () => {
      if (unlisten) unlisten();
    };
  }, [snapshot.settings.soundEnabled]);

  const doneByExercise = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of snapshot.today.logs) {
      map.set(log.exerciseId, (map.get(log.exerciseId) ?? 0) + log.amount);
    }
    return map;
  }, [snapshot.today.logs]);

  const suggestedExercise: Exercise | undefined = useMemo(() => {
    return (
      snapshot.exercises.find((e) => e.id === snapshot.suggestedExerciseId) ??
      snapshot.exercises[0]
    );
  }, [snapshot.exercises, snapshot.suggestedExerciseId]);

  const activeExercise: Exercise | undefined = useMemo(() => {
    return (
      snapshot.exercises.find((e) => e.id === selectedId) ?? suggestedExercise
    );
  }, [snapshot.exercises, selectedId, suggestedExercise]);

  // Reset session logs & pick suggested exercise when transitioning into reminding or breaking
  const prevModeRef = useRef(snapshot.mode);
  useEffect(() => {
    const prev = prevModeRef.current;
    prevModeRef.current = snapshot.mode;
    if (snapshot.mode === "reminding" && prev !== "reminding") {
      setSelectedId(snapshot.suggestedExerciseId);
      setShowCues(false);
      setHoldRunning(false);
    }
    if (snapshot.mode === "breaking" && prev !== "breaking") {
      setSessionLogs([]);
      setShowCues(false);
      setHoldRunning(false);
      if (snapshot.suggestedExerciseId) {
        setSelectedId(snapshot.suggestedExerciseId);
      }
    }
  }, [snapshot.mode, snapshot.suggestedExerciseId]);

  // Update default log amount & hold timer whenever selected exercise changes
  useEffect(() => {
    if (!activeExercise) return;
    const done = doneByExercise.get(activeExercise.id) ?? 0;
    const left = Math.max(0, activeExercise.dailyGoal - done);
    const defaultAmt =
      left > 0 ? Math.min(activeExercise.perBreak, left) : activeExercise.perBreak;
    setAmountInput(defaultAmt);
    setHoldRunning(false);
    if (activeExercise.unit === "sec") {
      setHoldTotal(defaultAmt);
      setHoldRemaining(defaultAmt);
    }
  }, [activeExercise?.id]);

  // Hold countdown interval
  useEffect(() => {
    if (!holdRunning) return;
    const timer = window.setInterval(() => {
      setHoldRemaining((prev) => {
        if (prev <= 1) {
          setHoldRunning(false);
          if (snapshot.settings.soundEnabled) playChime("complete");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [holdRunning, snapshot.settings.soundEnabled]);

  // Auto-resize native corner window to hug card content smoothly
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        if (rect.height > 40) {
          void api.resizePopup(Math.ceil(rect.height));
        }
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [snapshot.mode, showCues, activeExercise?.id, sessionLogs.length, snapshot.exercises.length]);

  const cheeky = snapshot.settings.cheekyMode;
  const headlines = cheeky ? CHEEKY_REMINDERS : POLITE_REMINDERS;
  const reminderHeadline = headlines[snapshot.roastSeed % headlines.length];

  const handleAdjustAmount = (delta: number) => {
    setAmountInput((prev) => {
      const next = Math.max(1, prev + delta);
      if (activeExercise?.unit === "sec" && !holdRunning) {
        setHoldTotal(next);
        setHoldRemaining(next);
      }
      return next;
    });
  };

  const handleLog = async () => {
    if (!activeExercise) return;
    const amt = Math.max(1, Math.floor(amountInput) || activeExercise.perBreak);
    await api.logActivity(activeExercise.id, amt);
    if (snapshot.settings.soundEnabled) playChime("complete");
    setSessionLogs((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        label: `${formatUnitLabel(amt, activeExercise.unit)} ${activeExercise.name}`,
      },
    ]);
  };

  const handleToggleHold = () => {
    if (!activeExercise || activeExercise.unit !== "sec") return;
    if (holdRunning) {
      setHoldRunning(false);
    } else {
      if (holdRemaining <= 0) {
        const nextTotal = Math.max(1, amountInput || activeExercise.perBreak);
        setHoldTotal(nextTotal);
        setHoldRemaining(nextTotal);
      }
      setHoldRunning(true);
    }
  };

  const handleResetHold = () => {
    setHoldRunning(false);
    const nextTotal = Math.max(1, amountInput || activeExercise?.perBreak || 30);
    setHoldTotal(nextTotal);
    setHoldRemaining(nextTotal);
  };

  // ===========================================================
  // STATE A: MINIMALLY INTRUSIVE ACTIONABLE REMINDER
  // ===========================================================
  if (snapshot.mode !== "breaking") {
    const sug = suggestedExercise;
    const sugDone = sug ? (doneByExercise.get(sug.id) ?? 0) : 0;
    const sugLeft = sug ? Math.max(0, sug.dailyGoal - sugDone) : 0;
    const sugAmt = sug
      ? sugLeft > 0
        ? Math.min(sug.perBreak, sugLeft)
        : sug.perBreak
      : 0;

    return (
      <div ref={wrapperRef} className="p-2.5 w-full select-none">
        <div className="animate-pop-in rounded-2xl bg-[var(--surface)] border-2 border-[var(--brand)] shadow-xl p-4 space-y-3">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/unshrimp-icon.png"
                alt="Unshrimp"
                className="w-6 h-6 rounded-md shrink-0"
              />
              <span className="w-2 h-2 rounded-full bg-[var(--brand)] animate-gentle-pulse shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--brand)] truncate">
                {cheeky ? "Unshrimp Alert" : "Break Time"}
              </span>
              {sug && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)] shrink-0">
                  {sug.muscleGroup}
                </span>
              )}
            </div>
            <button
              onClick={() => void api.skipBreak()}
              title="Skip this break"
              className="p-1 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Cheeky headline & suggested exercise */}
          <div className="space-y-1">
            <div className="text-sm font-bold leading-snug">
              {reminderHeadline}
            </div>
            {sug ? (
              <div className="text-xs text-[var(--fg-muted)]">
                Suggested:{" "}
                <strong className="text-[var(--fg)]">
                  {formatUnitLabel(sugAmt, sug.unit)} {sug.name}
                </strong>{" "}
                {sugLeft > 0
                  ? `(${formatAmount(sugDone, sug.unit)}/${formatAmount(sug.dailyGoal, sug.unit)} today)`
                  : "(Daily goal complete — bonus set!)"}
              </div>
            ) : (
              <div className="text-xs text-[var(--fg-muted)]">
                Stand up, shake out your arms, and give your eyes 20 seconds off-screen.
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-0.5">
            <button
              onClick={() => void api.acceptBreak()}
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {cheeky ? "Unfold & Move" : "Take Break"}
            </button>
            <button
              onClick={() => void api.snoozeBreak()}
              className="px-3 py-2 rounded-xl bg-[var(--surface-muted)] hover:opacity-85 border border-[var(--border)] text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              {cheeky
                ? `Snooze ${snapshot.settings.snoozeMin}m`
                : `Snooze ${snapshot.settings.snoozeMin}m`}
            </button>
            <button
              onClick={() => void api.skipBreak()}
              className="px-2.5 py-2 rounded-xl border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer whitespace-nowrap"
            >
              {cheeky ? "Stay Prawn" : "Skip"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===========================================================
  // STATE B: ACTIVE BREAK TIMER & MICRO-WORKOUT LOGGER
  // ===========================================================
  const ex = activeExercise;
  const exDone = ex ? (doneByExercise.get(ex.id) ?? 0) : 0;
  const exLeft = ex ? Math.max(0, ex.dailyGoal - exDone) : 0;
  const holdPct = holdTotal > 0 ? Math.round((holdRemaining / holdTotal) * 100) : 0;

  return (
    <div ref={wrapperRef} className="p-2.5 w-full select-none">
      <div className="animate-pop-in rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-4 space-y-3">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--success)] animate-gentle-pulse" />
            <span className="text-xs font-bold">
              {cheeky ? "Unshrimping in Progress" : "Break Active"}
            </span>
            <span className="text-xs font-mono tabular-nums px-1.5 py-0.5 rounded-md bg-[var(--surface-muted)] text-[var(--fg-muted)] flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatMMSS(snapshot.breakElapsedSeconds)}
            </span>
          </div>
          <button
            onClick={() => void api.finishBreak()}
            className="px-3 py-1 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            {cheeky ? "Back to Desk" : "Done"}
          </button>
        </div>

        {/* Activity Selector Chips */}
        <div className="space-y-1.5">
          <div className="text-xs text-[var(--fg-muted)] font-medium">
            Pick an activity to log
          </div>
          <div className="flex flex-wrap gap-1.5">
            {snapshot.exercises.map((item) => {
              const selected = item.id === ex?.id;
              const met = (doneByExercise.get(item.id) ?? 0) >= item.dailyGoal;
              return (
                <button
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                    selected
                      ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                      : "bg-[var(--surface-muted)] text-[var(--fg)] border-[var(--border)] hover:border-[var(--brand)]"
                  }`}
                >
                  {item.name}
                  {met ? " ✓" : ""}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Exercise Card */}
        {ex && (
          <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-bold">{ex.name}</span>
                  <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]">
                    {ex.muscleGroup}
                  </span>
                </div>
                <div className="text-xs text-[var(--fg-muted)] mt-0.5">
                  {exLeft > 0
                    ? `${formatUnitLabel(exLeft, ex.unit)} remaining today`
                    : "Daily target crushed!"}
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums px-2 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--border)] shrink-0">
                {formatAmount(exDone, ex.unit)}/{formatAmount(ex.dailyGoal, ex.unit)}
              </span>
            </div>

            {/* Form Cues Toggle + Native Browser YouTube Link */}
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => setShowCues((v) => !v)}
                className="text-xs text-[var(--brand)] hover:underline flex items-center gap-1 cursor-pointer font-medium"
              >
                <Info className="w-3.5 h-3.5" />
                <span>{showCues ? "Hide form cues" : "Form cues"}</span>
              </button>
              <button
                onClick={() => void openExternalUrl(getExerciseVideoUrl(ex))}
                className="text-xs text-[var(--brand)] hover:underline flex items-center gap-1 cursor-pointer font-medium"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>YouTube Guide</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {showCues && (
              <div className="rounded-lg bg-[var(--surface)] border border-[var(--border)] p-2.5 space-y-1.5 text-xs">
                <div className="font-semibold">
                  Targets: {ex.muscles || ex.muscleGroup}
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[var(--fg-muted)]">
                  {(ex.cues.length
                    ? ex.cues
                    : ["Move with steady breathing and controlled posture."]
                  ).map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Built-in Hold Timer for Timed Exercises (Bridge, Plank, Wall Sit, Stretch) */}
            {ex.unit === "sec" && (
              <div className="rounded-lg bg-[var(--surface)] border border-[var(--border)] p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--fg-muted)]">
                    Hold Countdown
                  </span>
                  <span className="text-base font-mono font-bold tabular-nums text-[var(--brand)]">
                    {holdRemaining}s
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--brand)] transition-all duration-300"
                    style={{ width: `${holdPct}%` }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleToggleHold}
                    className="flex-1 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-semibold cursor-pointer"
                  >
                    {holdRunning
                      ? "Pause Timer"
                      : holdRemaining === 0
                        ? "Done! Restart"
                        : `Start ${holdRemaining}s Timer`}
                  </button>
                  <button
                    onClick={handleResetHold}
                    aria-label="Reset hold timer"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Stepper + Log Button */}
            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <button
                  onClick={() => handleAdjustAmount(-5)}
                  className="px-2.5 py-1.5 text-sm font-bold hover:bg-[var(--surface-muted)] cursor-pointer"
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={amountInput}
                  onChange={(e) => {
                    const v = Math.max(1, parseInt(e.target.value, 10) || 1);
                    setAmountInput(v);
                    if (ex.unit === "sec" && !holdRunning) {
                      setHoldTotal(v);
                      setHoldRemaining(v);
                    }
                  }}
                  className="w-12 text-center text-xs font-mono font-bold bg-transparent outline-none tabular-nums"
                />
                <span className="pr-2 text-xs text-[var(--fg-muted)]">
                  {ex.unit}
                </span>
                <button
                  onClick={() => handleAdjustAmount(5)}
                  className="px-2.5 py-1.5 text-sm font-bold hover:bg-[var(--surface-muted)] cursor-pointer"
                >
                  +
                </button>
              </div>
              <button
                onClick={() => void handleLog()}
                className="flex-1 py-1.5 px-3 rounded-lg bg-[var(--success)] hover:opacity-90 text-white text-xs font-semibold cursor-pointer flex items-center justify-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Log Set</span>
              </button>
            </div>
          </div>
        )}

        {/* Logged During This Break */}
        {sessionLogs.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs text-[var(--fg-muted)]">
              Logged this break:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sessionLogs.map((item) => (
                <span
                  key={item.id}
                  className="px-2 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-xs font-medium"
                >
                  ✓ {item.label}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Compact Daily Goal Bars */}
        <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--fg-muted)]">Today's Spine Tax</span>
            <span className="font-bold tabular-nums">{snapshot.overallPct}%</span>
          </div>
          <div className="space-y-1.5">
            {snapshot.exercises.map((item) => {
              const done = doneByExercise.get(item.id) ?? 0;
              const ratio = Math.min(
                100,
                Math.round((done / Math.max(1, item.dailyGoal)) * 100),
              );
              const color = COLOR_SWATCH[item.colorKey] ?? "#f97316";
              return (
                <div key={item.id} className="space-y-0.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate">{item.name}</span>
                    <span className="font-mono tabular-nums text-[var(--fg-muted)]">
                      {formatAmount(done, item.unit)}/
                      {formatAmount(item.dailyGoal, item.unit)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${ratio}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
