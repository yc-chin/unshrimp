import {
  Check,
  Clock,
  ExternalLink,
  Info,
  Play,
  RotateCcw,
  Siren,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CHEEKY_LOG_REACTIONS,
  CHEEKY_REMINDERS,
  COLOR_SWATCH,
  POLITE_REMINDERS,
  formatAmount,
  formatMMSS,
  formatUnitLabel,
  getExerciseVideoUrl,
  getPostureRank,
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
  const [lastReaction, setLastReaction] = useState<string | null>(null);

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

  const prevModeRef = useRef(snapshot.mode);
  useEffect(() => {
    const prev = prevModeRef.current;
    prevModeRef.current = snapshot.mode;
    if (snapshot.mode === "reminding" && prev !== "reminding") {
      setSelectedId(snapshot.suggestedExerciseId);
      setShowCues(false);
      setHoldRunning(false);
      setLastReaction(null);
    }
    if (snapshot.mode === "breaking" && prev !== "breaking") {
      setSessionLogs([]);
      setShowCues(false);
      setHoldRunning(false);
      setLastReaction(null);
      if (snapshot.suggestedExerciseId) {
        setSelectedId(snapshot.suggestedExerciseId);
      }
    }
  }, [snapshot.mode, snapshot.suggestedExerciseId]);

  useEffect(() => {
    if (!activeExercise) return;
    const done = doneByExercise.get(activeExercise.id) ?? 0;
    const left = Math.max(0, activeExercise.dailyGoal - done);
    const defaultAmt =
      left > 0
        ? Math.min(activeExercise.perBreak, left)
        : activeExercise.perBreak;
    setAmountInput(defaultAmt);
    setHoldRunning(false);
    if (activeExercise.unit === "sec") {
      setHoldTotal(defaultAmt);
      setHoldRemaining(defaultAmt);
    }
  }, [activeExercise?.id]);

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
  }, [
    snapshot.mode,
    showCues,
    activeExercise?.id,
    sessionLogs.length,
    snapshot.exercises.length,
    lastReaction,
  ]);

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
    if (cheeky) {
      const idx = (sessionLogs.length + snapshot.roastSeed) % CHEEKY_LOG_REACTIONS.length;
      setLastReaction(CHEEKY_LOG_REACTIONS[idx]);
    }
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
                alt="Unshrimp office shrimp"
                className="w-8 h-8 rounded-lg shadow-sm shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {cheeky && (
                    <Siren className="w-3.5 h-3.5 text-[var(--brand)] animate-gentle-pulse shrink-0" />
                  )}
                  <span className="text-xs font-extrabold uppercase tracking-wide text-[var(--brand)] truncate">
                    {cheeky ? "Code Prawn Dispatch" : "Break Time"}
                  </span>
                </div>
                {sug && (
                  <span className="text-[11px] text-[var(--fg-muted)]">
                    {cheeky
                      ? `Target: ${sug.muscleGroup} · Dept. of Ergonomics`
                      : `Target: ${sug.muscleGroup}`}
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => void api.skipBreak()}
              title={cheeky ? "Embrace the prawn" : "Skip this break"}
              className="p-1 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Absurd / Polite Headline & Suggested Exercise */}
          <div className="space-y-1">
            <div className="text-sm font-extrabold leading-snug">
              {reminderHeadline}
            </div>
            {sug ? (
              <div className="text-xs text-[var(--fg-muted)]">
                {cheeky ? "Required Spine Tax: " : "Suggested: "}
                <strong className="text-[var(--fg)]">
                  {formatUnitLabel(sugAmt, sug.unit)} {sug.name}
                </strong>{" "}
                {sugLeft > 0
                  ? `(${formatAmount(sugDone, sug.unit)}/${formatAmount(sug.dailyGoal, sug.unit)} today)`
                  : "(Quota crushed — bonus reps for intimidation!)"}
              </div>
            ) : (
              <div className="text-xs text-[var(--fg-muted)]">
                Stand up, unfold your spine, and remember what the ceiling looks like.
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-0.5">
            <button
              onClick={() => void api.acceptBreak()}
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              {cheeky ? "Unfold & Pay Tax" : "Take Break"}
            </button>
            <button
              onClick={() => void api.snoozeBreak()}
              className="px-2.5 py-2 rounded-xl bg-[var(--surface-muted)] hover:opacity-85 border border-[var(--border)] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {cheeky
                ? `Bribe ${snapshot.settings.snoozeMin}m`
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
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--success)] animate-gentle-pulse shrink-0" />
            <span className="text-xs font-extrabold truncate">
              {cheeky ? "Operation: Becoming Vertical" : "Break Active"}
            </span>
            <span className="text-xs font-mono tabular-nums px-1.5 py-0.5 rounded-md bg-[var(--surface-muted)] text-[var(--fg-muted)] flex items-center gap-1 shrink-0">
              <Clock className="w-3 h-3" />
              {formatMMSS(snapshot.breakElapsedSeconds)}
            </span>
          </div>
          <button
            onClick={() => void api.finishBreak()}
            className="px-2.5 py-1 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
          >
            {cheeky ? "Back to Salt Mines" : "Done"}
          </button>
        </div>

        {/* Activity Selector Chips */}
        <div className="space-y-1.5">
          <div className="text-xs text-[var(--fg-muted)] font-medium">
            {cheeky ? "Choose your anti-prawn weapon" : "Pick an activity to log"}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {snapshot.exercises.map((item) => {
              const selected = item.id === ex?.id;
              const met = (doneByExercise.get(item.id) ?? 0) >= item.dailyGoal;
              return (
                <button
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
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
                    : cheeky
                      ? "Quota annihilated. Pure bonus glory."
                      : "Daily target reached!"}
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
                className="text-xs text-[var(--brand)] hover:underline flex items-center gap-1 cursor-pointer font-semibold"
              >
                <Info className="w-3.5 h-3.5" />
                <span>{showCues ? "Hide form cues" : "Form cues"}</span>
              </button>
              <button
                onClick={() => void openExternalUrl(getExerciseVideoUrl(ex))}
                className="text-xs text-[var(--brand)] hover:underline flex items-center gap-1 cursor-pointer font-semibold"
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

            {/* Built-in Hold Timer for Timed Exercises */}
            {ex.unit === "sec" && (
              <div className="rounded-lg bg-[var(--surface)] border border-[var(--border)] p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--fg-muted)]">
                    {cheeky ? "Suffer Countdown" : "Hold Countdown"}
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
                    className="flex-1 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold cursor-pointer"
                  >
                    {holdRunning
                      ? "Pause Timer"
                      : holdRemaining === 0
                        ? "Survived! Restart"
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
                className="flex-1 py-1.5 px-3 rounded-lg bg-[var(--success)] hover:opacity-90 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{cheeky ? "Feed the Spine" : "Log Set"}</span>
              </button>
            </div>

            {lastReaction && cheeky && (
              <div className="text-[11px] font-semibold text-[var(--success)] text-center">
                {lastReaction}
              </div>
            )}
          </div>
        )}

        {/* Logged During This Break */}
        {sessionLogs.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs text-[var(--fg-muted)]">
              {cheeky ? "Evidence of movement:" : "Logged this break:"}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sessionLogs.map((item) => (
                <span
                  key={item.id}
                  className="px-2 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-xs font-semibold"
                >
                  ✓ {item.label}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Compact Daily Goal Bars */}
        <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-[var(--fg-muted)] truncate">
              {cheeky
                ? getPostureRank(snapshot.overallPct, true)
                : "Today's Goals"}
            </span>
            <span className="font-bold tabular-nums shrink-0">
              {snapshot.overallPct}%
            </span>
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
