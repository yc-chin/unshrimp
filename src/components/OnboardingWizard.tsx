import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Briefcase,
  Calendar,
  Check,
  Clock,
  Dumbbell,
  Flame,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  X,
} from "lucide-react";
import { useState } from "react";
import {
  DIFFICULTY_TIERS,
  PRESET_PACKS,
  ROTATION_TEMPLATES,
  WEEKDAYS,
  buildPackExercises,
  formatUnitLabel,
} from "../data/presets";
import { playChime } from "../lib/audio";
import { api } from "../lib/tauriApi";
import type { Difficulty, PopupCorner, RuntimeSnapshot } from "../types";

interface Props {
  snapshot: RuntimeSnapshot;
  isRerun?: boolean;
  onComplete: (msg: string) => void;
  onSkip: () => void;
}

type RoutineFocus = "strength" | "mobility" | "weekly";

export function OnboardingWizard({
  snapshot,
  isRerun = false,
  onComplete,
  onSkip,
}: Props) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [saving, setSaving] = useState(false);

  // Step 1: Vibe & Startup
  const [cheekyMode, setCheekyMode] = useState<boolean>(
    snapshot.settings.cheekyMode,
  );
  const [autostart, setAutostart] = useState<boolean>(
    isRerun ? snapshot.autostartEnabled : true,
  );

  // Step 2: Break Rhythm
  const [workIntervalMin, setWorkIntervalMin] = useState<number>(
    snapshot.settings.workIntervalMin,
  );
  const [snoozeMin, setSnoozeMin] = useState<number>(
    snapshot.settings.snoozeMin,
  );
  const [idleResetEnabled, setIdleResetEnabled] = useState<boolean>(
    snapshot.settings.idleResetEnabled,
  );
  const [idleThresholdMin, setIdleThresholdMin] = useState<number>(
    snapshot.settings.idleThresholdMin,
  );

  // Step 3: Workouts (Strength, Mobility/Stretch, or Weekly Auto-Rotation)
  const initialActivePack = PRESET_PACKS.find(
    (p) => p.id === snapshot.activePreset.packId,
  );
  const [focus, setFocus] = useState<RoutineFocus>(
    snapshot.settings.weeklyRotation
      ? "weekly"
      : initialActivePack?.category === "mobility"
        ? "mobility"
        : "strength",
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(
    snapshot.activePreset.difficulty,
  );
  const [selectedPackId, setSelectedPackId] = useState<string>(
    initialActivePack ? initialActivePack.id : "balanced",
  );
  const [selectedRotationId, setSelectedRotationId] = useState<string>(
    snapshot.activeRotationId ?? "strength_recovery",
  );

  // Step 4: Popup Location, Mini Floating Pill & Chime
  const [popupCorner, setPopupCorner] = useState<PopupCorner>(
    snapshot.settings.popupCorner,
  );
  const [floatingPillEnabled, setFloatingPillEnabled] = useState<boolean>(
    snapshot.settings.floatingPillEnabled,
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    snapshot.settings.soundEnabled,
  );

  const visiblePacks = PRESET_PACKS.filter((p) =>
    focus === "mobility" ? p.category === "mobility" : p.category === "strength",
  );

  const handleSelectFocus = (next: RoutineFocus) => {
    setFocus(next);
    if (next === "mobility") {
      if (!PRESET_PACKS.find((p) => p.id === selectedPackId && p.category === "mobility")) {
        setSelectedPackId("desk_mobility");
      }
    } else if (next === "strength") {
      if (!PRESET_PACKS.find((p) => p.id === selectedPackId && p.category === "strength")) {
        setSelectedPackId("balanced");
      }
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await api.completeOnboarding({
        settings: {
          ...snapshot.settings,
          workIntervalMin: Math.max(1, Math.min(180, workIntervalMin)),
          snoozeMin: Math.max(1, Math.min(120, snoozeMin)),
          popupCorner,
          soundEnabled,
          idleResetEnabled,
          idleThresholdMin: Math.max(1, Math.min(60, idleThresholdMin)),
          weeklyRotation: focus === "weekly",
          cheekyMode,
          floatingPillEnabled,
          onboardingCompleted: true,
        },
        autostartEnabled: autostart,
        setupMode: focus === "weekly" ? "weekly" : "single",
        packId: focus === "weekly" ? null : selectedPackId,
        rotationTemplateId: focus === "weekly" ? selectedRotationId : null,
        difficulty,
      });
      if (soundEnabled) playChime("complete");
      onComplete(
        cheekyMode
          ? "Setup complete! Spine surveillance is officially online."
          : "Setup complete! Your break timer is running.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    if (!isRerun && !snapshot.settings.onboardingCompleted) {
      await api.updateSettings({
        ...snapshot.settings,
        onboardingCompleted: true,
      });
    }
    onSkip();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="animate-pop-in w-full max-w-2xl rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Progress Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border)] bg-[var(--bg)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/unshrimp-icon.png"
              alt="Unshrimp mascot"
              className="w-8 h-8 rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-extrabold truncate">
                {cheekyMode
                  ? "Unshrimp Quick Setup — Dept. of Ergonomics"
                  : "Welcome to Unshrimp — Quick Setup"}
              </div>
              <div className="text-xs text-[var(--fg-muted)]">
                Step {step} of 4 · Change anything anytime in Settings
              </div>
            </div>
          </div>

          <button
            onClick={() => void handleSkip()}
            className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
          >
            <span>{isRerun ? "Cancel" : "Skip"}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Stepper Bar */}
        <div className="px-5 pt-3 flex items-center gap-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                n <= step ? "bg-[var(--brand)]" : "bg-[var(--surface-muted)]"
              }`}
            />
          ))}
        </div>

        {/* Scrollable Step Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* ===================================================== */}
          {/* STEP 1: WELCOME, PERSONALITY & AUTO-START             */}
          {/* ===================================================== */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 rounded-2xl bg-[var(--brand-soft)] border border-[var(--brand)]/30 p-4">
                <img
                  src="/unshrimp-icon.png"
                  alt="Hunched office shrimp"
                  className="w-16 h-16 rounded-2xl shadow-sm shrink-0"
                />
                <div className="space-y-1">
                  <h2 className="text-base font-extrabold">
                    {cheekyMode
                      ? "Let's evict the desk shrimp in 60 seconds."
                      : "Let's personalize your break reminders."}
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
                    Unshrimp runs quietly near your clock, nudges you in the
                    corner without interrupting your typing, and helps you hit
                    bite-sized strength or stretch goals every day.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold">
                  1. Pick your reminder personality
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setCheekyMode(true)}
                    className={`text-left rounded-xl p-3.5 border transition-colors cursor-pointer space-y-1 ${
                      cheekyMode
                        ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)]"
                        : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--brand)]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-[var(--brand)]" />
                        Unhinged Shrimp
                      </span>
                      {cheekyMode && (
                        <Check className="w-4 h-4 text-[var(--brand)]" />
                      )}
                    </div>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Goofy posture roasts, live Spine-o-Meter™, Chiropractor
                      Yacht Fund, and Code Prawn alerts.
                    </p>
                  </button>

                  <button
                    onClick={() => setCheekyMode(false)}
                    className={`text-left rounded-xl p-3.5 border transition-colors cursor-pointer space-y-1 ${
                      !cheekyMode
                        ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)]"
                        : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--brand)]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold flex items-center gap-1.5">
                        <Briefcase className="w-4 h-4 text-[var(--brand)]" />
                        Polite HR Mode
                      </span>
                      {!cheekyMode && (
                        <Check className="w-4 h-4 text-[var(--brand)]" />
                      )}
                    </div>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Clean, calm, workplace-safe reminder labels. (You can
                      flip between both in 1 click anytime!)
                    </p>
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold">
                    Launch automatically when I log in
                  </div>
                  <div className="text-xs text-[var(--fg-muted)]">
                    Starts silently in your tray/menu bar so you never forget to
                    open it
                  </div>
                </div>
                <button
                  onClick={() => setAutostart((v) => !v)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                    autostart
                      ? "bg-[var(--brand)] text-white"
                      : "bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]"
                  }`}
                >
                  {autostart ? "Enabled" : "Off"}
                </button>
              </div>
            </div>
          )}

          {/* ===================================================== */}
          {/* STEP 2: BREAK INTERVAL, SNOOZE & IDLE RESET           */}
          {/* ===================================================== */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--brand)]" />
                <h2 className="text-base font-extrabold">
                  How often should Unshrimp nudge you?
                </h2>
              </div>

              {/* Work Interval */}
              <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">
                    Work interval between breaks
                  </span>
                  <span className="text-sm font-mono font-extrabold text-[var(--brand)] tabular-nums">
                    Every {workIntervalMin} min
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[25, 30, 45, 60, 90].map((m) => (
                    <button
                      key={m}
                      onClick={() => setWorkIntervalMin(m)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        workIntervalMin === m
                          ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                          : "bg-[var(--surface)] border-[var(--border)] hover:border-[var(--brand)]"
                      }`}
                    >
                      {m} min{m === 45 ? " (Popular)" : ""}
                    </button>
                  ))}
                </div>

                <input
                  type="range"
                  min={5}
                  max={120}
                  step={5}
                  value={Math.min(120, workIntervalMin)}
                  onChange={(e) =>
                    setWorkIntervalMin(parseInt(e.target.value, 10) || 45)
                  }
                  className="w-full accent-[var(--brand)] cursor-pointer"
                />
              </div>

              {/* Snooze Length */}
              <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold">
                      {cheekyMode
                        ? "Bribe / Snooze duration"
                        : "Snooze duration"}
                    </div>
                    <div className="text-xs text-[var(--fg-muted)]">
                      When you're mid-flow and need a few extra minutes
                    </div>
                  </div>
                  <span className="text-sm font-mono font-bold tabular-nums">
                    {snoozeMin} min
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[5, 10, 15, 20].map((m) => (
                    <button
                      key={m}
                      onClick={() => setSnoozeMin(m)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        snoozeMin === m
                          ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                          : "bg-[var(--surface)] border-[var(--border)] hover:border-[var(--brand)]"
                      }`}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>

              {/* Away Auto-Reset */}
              <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold">
                    Auto-reset when I step away
                  </div>
                  <div className="text-xs text-[var(--fg-muted)]">
                    If your mouse/keyboard is idle for {idleThresholdMin}+ min,
                    Unshrimp resets the work timer automatically
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {idleResetEnabled && (
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={idleThresholdMin}
                      onChange={(e) =>
                        setIdleThresholdMin(
                          Math.max(1, parseInt(e.target.value, 10) || 5),
                        )
                      }
                      aria-label="Idle threshold minutes"
                      className="w-14 px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-mono text-center"
                    />
                  )}
                  <button
                    onClick={() => setIdleResetEnabled((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      idleResetEnabled
                        ? "bg-[var(--brand)] text-white"
                        : "bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]"
                    }`}
                  >
                    {idleResetEnabled ? "Enabled" : "Off"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================== */}
          {/* STEP 3: STRENGTH VS MOBILITY VS WEEKLY ROTATION       */}
          {/* ===================================================== */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-extrabold">
                  Choose your movement style
                </h2>
                <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                  Go with strength/resistance, gentle mobility stretches, or an
                  auto-rotating weekly plan (every day is customisable later!).
                </p>
              </div>

              {/* 3 Mode Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: "strength",
                      title: "Strength & Resistance",
                      desc: "Push-ups, squats, sit-ups, planks, glute bridges",
                      icon: Dumbbell,
                    },
                    {
                      id: "mobility",
                      title: "Mobility & Stretch",
                      desc: "Shoulder shrugs, chin tucks, wrist & spine stretches",
                      icon: Wind,
                    },
                    {
                      id: "weekly",
                      title: "Weekly Rotation",
                      desc: "Auto-switches workouts by day (Strength + Stretch)",
                      icon: Calendar,
                    },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = focus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => handleSelectFocus(opt.id)}
                      className={`text-left rounded-xl p-3 border transition-colors cursor-pointer space-y-1 ${
                        active
                          ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)]"
                          : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--brand)]"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Icon className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
                        <span>{opt.title}</span>
                      </div>
                      <p className="text-[11px] text-[var(--fg-muted)] leading-snug">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Difficulty Picker */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Flame className="w-3.5 h-3.5 text-[var(--brand)]" />
                  <span>Daily intensity:</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {DIFFICULTY_TIERS.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setDifficulty(t.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                        difficulty === t.id
                          ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                          : "bg-[var(--surface)] border-[var(--border)] hover:border-[var(--brand)]"
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pack Picker OR Weekly Rotation Template Picker */}
              {focus !== "weekly" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {visiblePacks.map((pack) => {
                    const active = selectedPackId === pack.id;
                    const sample = buildPackExercises(pack.id, difficulty);
                    return (
                      <button
                        key={pack.id}
                        onClick={() => setSelectedPackId(pack.id)}
                        className={`text-left rounded-xl p-3 border transition-colors cursor-pointer space-y-1.5 ${
                          active
                            ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)]"
                            : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--brand)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold">{pack.name}</span>
                          {active && (
                            <Check className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {sample.map((ex) => (
                            <span
                              key={ex.id}
                              className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]"
                            >
                              {ex.name} ·{" "}
                              {formatUnitLabel(ex.dailyGoal, ex.unit)}
                            </span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ROTATION_TEMPLATES.map((tpl) => {
                    const active = selectedRotationId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        onClick={() => setSelectedRotationId(tpl.id)}
                        className={`text-left rounded-xl p-3 border transition-colors cursor-pointer space-y-1.5 ${
                          active
                            ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)]"
                            : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--brand)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold">{tpl.name}</span>
                          {active && (
                            <Check className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--fg-muted)] leading-snug">
                          {tpl.description}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {WEEKDAYS.slice(0, 5).map((d) => {
                            const pk = PRESET_PACKS.find(
                              (p) => p.id === tpl.days[d],
                            );
                            return (
                              <span
                                key={d}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)]"
                              >
                                <strong>{d}:</strong>{" "}
                                {pk?.category === "mobility"
                                  ? "Stretch"
                                  : pk?.name.split(" ")[0]}
                              </span>
                            );
                          })}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ===================================================== */}
          {/* STEP 4: POPUP CORNER, FLOATING PILL & CHIME           */}
          {/* ===================================================== */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[var(--brand)]" />
                <h2 className="text-base font-extrabold">
                  Where should reminders &amp; your mini timer appear?
                </h2>
              </div>

              {/* Visual 4-Corner Screen Picker */}
              <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-4 space-y-2.5">
                <div className="text-xs font-bold">
                  Popup screen corner (won't steal your typing cursor)
                </div>
                <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3 grid grid-cols-2 gap-3 h-36">
                  {(
                    [
                      { id: "top-left", label: "Top-Left", align: "items-start justify-start" },
                      { id: "top-right", label: "Top-Right", align: "items-start justify-end" },
                      { id: "bottom-left", label: "Bottom-Left", align: "items-end justify-start" },
                      { id: "bottom-right", label: "Bottom-Right", align: "items-end justify-end" },
                    ] as Array<{
                      id: PopupCorner;
                      label: string;
                      align: string;
                    }>
                  ).map((c) => {
                    const active = popupCorner === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => setPopupCorner(c.id)}
                        className={`rounded-lg border p-2 flex ${c.align} cursor-pointer transition-colors ${
                          active
                            ? "border-2 border-[var(--brand)] bg-[var(--brand-soft)]"
                            : "border-dashed border-[var(--border)] hover:border-[var(--brand)] bg-[var(--surface)]"
                        }`}
                      >
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                            active
                              ? "bg-[var(--brand)] text-white"
                              : "bg-[var(--surface-muted)] text-[var(--fg-muted)]"
                          }`}
                        >
                          {c.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Floating Mini-Timer Pill */}
              <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold">
                    {cheekyMode
                      ? "Show Floating Prawn Pill"
                      : "Show Mini Floating Timer Pill"}
                  </div>
                  <div className="text-xs text-[var(--fg-muted)]">
                    Keeps your countdown &amp; daily % always visible — drag it
                    anywhere on screen!
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-mono font-bold mt-1">
                    <span className="text-[var(--fg-muted)]">⋮⋮</span>
                    <img
                      src="/unshrimp-icon.png"
                      alt=""
                      className="w-4 h-4 rounded-full"
                    />
                    <span>{workIntervalMin}:00</span>
                    <span className="text-[var(--fg-muted)]">·</span>
                    <span className="text-[var(--brand)]">0%</span>
                  </div>
                </div>
                <button
                  onClick={() => setFloatingPillEnabled((v) => !v)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                    floatingPillEnabled
                      ? "bg-[var(--brand)] text-white"
                      : "bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]"
                  }`}
                >
                  {floatingPillEnabled ? "Visible" : "Hidden"}
                </button>
              </div>

              {/* Audio Chime */}
              <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold">Gentle audio chime</div>
                  <div className="text-xs text-[var(--fg-muted)]">
                    Soft tone when a break pops up or a hold timer ends
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => playChime("reminder")}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] text-xs font-medium cursor-pointer"
                  >
                    Test
                  </button>
                  <button
                    onClick={() => setSoundEnabled((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                      soundEnabled
                        ? "bg-[var(--brand)] text-white"
                        : "bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]"
                    }`}
                  >
                    {soundEnabled ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5" /> On
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5" /> Muted
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="px-5 py-3.5 border-t border-[var(--border)] bg-[var(--bg)] flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <span className="text-xs text-[var(--fg-muted)]">
              100% local &amp; private · No account needed
            </span>
          )}

          {step < 4 ? (
            <button
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              className="px-4 py-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              disabled={saving}
              onClick={() => void handleFinish()}
              className="px-5 py-2 rounded-xl bg-[var(--success)] hover:opacity-90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-opacity"
            >
              <Check className="w-4 h-4" />
              <span>
                {saving
                  ? "Saving..."
                  : cheekyMode
                    ? "Finish & Unshrimp!"
                    : "Finish Setup"}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
