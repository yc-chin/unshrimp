import { Calendar, Check, Play, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  COLOR_SWATCH,
  DIFFICULTY_TIERS,
  EXERCISE_LIBRARY,
  PRESET_PACKS,
  ROTATION_TEMPLATES,
  WEEKDAYS,
  buildDayConfig,
  buildExerciseFromLib,
  formatUnitLabel,
} from "../data/presets";
import { api } from "../lib/tauriApi";
import type {
  ActivityCategory,
  DayWorkoutConfig,
  Difficulty,
  Exercise,
  RuntimeSnapshot,
  WeekdayKey,
} from "../types";
import type { GuideTarget } from "./ExerciseGuideModal";

interface Props {
  snapshot: RuntimeSnapshot;
  previewTier: Difficulty;
  cheeky: boolean;
  onOpenGuide: (target: GuideTarget) => void;
  onNotify: (msg: string) => void;
}

export function WeeklySchedulePlanner({
  snapshot,
  previewTier,
  cheeky,
  onOpenGuide,
  onNotify,
}: Props) {
  const [selectedDay, setSelectedDay] = useState<WeekdayKey>(
    snapshot.todayWeekday || "Mon",
  );
  const [pickerCategory, setPickerCategory] = useState<
    "all" | ActivityCategory
  >("all");
  const [showAddPicker, setShowAddPicker] = useState(false);

  const selectedConfig: DayWorkoutConfig =
    snapshot.weeklySchedule[selectedDay] ??
    buildDayConfig("balanced", previewTier);

  const handleToggleRotation = async () => {
    const next = !snapshot.settings.weeklyRotation;
    await api.updateSettings({ ...snapshot.settings, weeklyRotation: next });
    onNotify(
      next
        ? `Weekly schedule enabled · Loaded ${snapshot.todayWeekday}'s workout!`
        : "Weekly auto-rotation paused (using single daily plan)",
    );
  };

  const handleApplyTemplate = async (templateId: string) => {
    const tpl = ROTATION_TEMPLATES.find((t) => t.id === templateId);
    await api.applyRotationTemplate(templateId, previewTier);
    onNotify(
      `Applied "${tpl?.name ?? templateId}" (${previewTier}) — customize any day below!`,
    );
  };

  const saveDay = async (
    day: WeekdayKey,
    nextConfig: DayWorkoutConfig,
    toastMsg?: string,
  ) => {
    try {
      await api.saveDaySchedule(day, nextConfig);
      if (toastMsg) onNotify(toastMsg);
    } catch (err) {
      onNotify(String(err));
    }
  };

  const handleAssignPackToDay = async (
    packId: string,
    difficulty: Difficulty,
  ) => {
    const cfg = buildDayConfig(packId, difficulty);
    await saveDay(
      selectedDay,
      cfg,
      `${selectedDay} set to ${cfg.label} (${difficulty})`,
    );
  };

  const handleUpdateDayExercise = async (
    exId: string,
    patch: Partial<Exercise>,
  ) => {
    const nextExercises = selectedConfig.exercises.map((e) =>
      e.id === exId ? { ...e, ...patch } : e,
    );
    await saveDay(selectedDay, {
      ...selectedConfig,
      packId: null,
      label: selectedConfig.label.startsWith("Custom")
        ? selectedConfig.label
        : `${selectedConfig.label} (Custom)`,
      exercises: nextExercises,
    });
  };

  const handleRemoveDayExercise = async (exId: string) => {
    if (selectedConfig.exercises.length <= 1) {
      onNotify("Keep at least one activity on this day");
      return;
    }
    const nextExercises = selectedConfig.exercises.filter((e) => e.id !== exId);
    await saveDay(
      selectedDay,
      {
        ...selectedConfig,
        packId: null,
        label: `Custom ${selectedDay}`,
        exercises: nextExercises,
      },
      `Removed activity from ${selectedDay}`,
    );
  };

  const handleAddExerciseToDay = async (libId: string) => {
    if (selectedConfig.exercises.some((e) => e.id === libId)) {
      onNotify(`Already scheduled on ${selectedDay}`);
      return;
    }
    const ex = buildExerciseFromLib(libId, selectedConfig.difficulty);
    await saveDay(
      selectedDay,
      {
        ...selectedConfig,
        packId: null,
        label: `Custom ${selectedDay}`,
        exercises: [...selectedConfig.exercises, ex],
      },
      `Added ${ex.name} to ${selectedDay}`,
    );
  };

  const handleCopyDayToWeekdays = async () => {
    const weekdays: WeekdayKey[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];
    for (const d of weekdays) {
      await api.saveDaySchedule(d, structuredClone(selectedConfig));
    }
    onNotify(`Copied ${selectedDay}'s routine to Mon–Fri`);
  };

  return (
    <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft)] text-[var(--brand)] flex items-center justify-center shrink-0 mt-0.5">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold">
                {cheeky
                  ? "Weekly Anti-Prawn Schedule & Auto-Rotation"
                  : "Weekly Workout Schedule & Auto-Rotation"}
              </h2>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                  snapshot.settings.weeklyRotation
                    ? "bg-[var(--success)] text-white"
                    : "bg-[var(--surface-muted)] text-[var(--fg-muted)] border border-[var(--border)]"
                }`}
              >
                {snapshot.settings.weeklyRotation ? "Active" : "Off"}
              </span>
            </div>
            <p className="text-xs text-[var(--fg-muted)] mt-0.5">
              Start with a recommended weekly rotation, or click any day (Mon–Sun)
              to assign a preset pack or hand-pick custom exercises for that day.
            </p>
          </div>
        </div>

        <button
          onClick={() => void handleToggleRotation()}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
            snapshot.settings.weeklyRotation
              ? "bg-[var(--brand)] text-white"
              : "bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg)] hover:border-[var(--brand)]"
          }`}
        >
          {snapshot.settings.weeklyRotation
            ? "Auto-Rotate: ON"
            : "Enable Weekly Schedule"}
        </button>
      </div>

      {/* Recommended Weekly Rotation Templates */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--brand)]" />
            <span>
              Recommended Weekly Rotations (applies at{" "}
              {DIFFICULTY_TIERS.find((t) => t.id === previewTier)?.name ??
                previewTier}{" "}
              tier)
            </span>
          </div>
          <span className="text-[11px] text-[var(--fg-muted)] hidden sm:inline">
            1-click apply, still customizable per day
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ROTATION_TEMPLATES.map((tpl) => {
            const isSelected =
              snapshot.settings.weeklyRotation &&
              snapshot.activeRotationId === tpl.id;
            return (
              <div
                key={tpl.id}
                className={`rounded-xl p-3 border flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)]"
                    : "bg-[var(--surface-muted)] border-[var(--border)]"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{tpl.name}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] shrink-0">
                      {cheeky ? tpl.cheekyTagline : tpl.politeTagline}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--fg-muted)] leading-snug">
                    {tpl.description}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {WEEKDAYS.map((d) => {
                      const p = PRESET_PACKS.find(
                        (pk) => pk.id === tpl.days[d],
                      );
                      const isMob = p?.category === "mobility";
                      return (
                        <span
                          key={d}
                          className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)]"
                          title={`${d}: ${p?.name ?? tpl.days[d]}`}
                        >
                          <strong>{d}:</strong>{" "}
                          <span
                            className={
                              isMob
                                ? "text-[var(--success)] font-medium"
                                : "text-[var(--fg-muted)]"
                            }
                          >
                            {isMob
                              ? "Stretch"
                              : (p?.name.split(" ")[0] ?? "Pack")}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={() => void handleApplyTemplate(tpl.id)}
                  className={`w-full py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center justify-center gap-1 ${
                    isSelected
                      ? "bg-[var(--brand)] text-white"
                      : "bg-[var(--surface)] hover:bg-[var(--brand)] hover:text-white border border-[var(--border)]"
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                  <span>
                    {isSelected ? "Active Rotation" : `Use ${tpl.name}`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 7-Day Custom Schedule Strip */}
      <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold">
            Customise Any Day of the Week
          </div>
          <span className="text-[11px] text-[var(--fg-muted)]">
            Click a day to swap its pack or edit its individual exercises
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((day) => {
            const cfg = snapshot.weeklySchedule[day];
            const isSelected = selectedDay === day;
            const isToday = snapshot.todayWeekday === day;
            const allMobility =
              cfg?.exercises.every((e) => e.category === "mobility") ?? false;
            const shortTitle = cfg
              ? cfg.label.split(" ")[0]
              : "Balanced";

            return (
              <button
                key={day}
                onClick={() => {
                  setSelectedDay(day);
                  setShowAddPicker(false);
                }}
                className={`rounded-xl p-2 border text-left transition-colors cursor-pointer flex flex-col gap-0.5 min-w-0 ${
                  isSelected
                    ? "bg-[var(--brand)] text-white border-[var(--brand)] shadow-sm"
                    : "bg-[var(--surface-muted)] border-[var(--border)] hover:border-[var(--brand)]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold">{day}</span>
                  {isToday && (
                    <span
                      className={`text-[9px] font-bold uppercase px-1 rounded ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : "bg-[var(--brand-soft)] text-[var(--brand)]"
                      }`}
                    >
                      Now
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] truncate ${
                    isSelected ? "text-white/90" : "text-[var(--fg-muted)]"
                  }`}
                >
                  {allMobility ? "Stretch" : shortTitle}
                </span>
                <span
                  className={`text-[10px] font-mono ${
                    isSelected ? "text-white/75" : "text-[var(--fg-muted)]"
                  }`}
                >
                  {cfg?.exercises.length ?? 4} moves
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Day Editor Card */}
        <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold">
                  {selectedDay}'s Routine
                </span>
                {selectedDay === snapshot.todayWeekday && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand)] font-semibold">
                    Today — edits apply immediately
                  </span>
                )}
              </div>
              <div className="text-xs text-[var(--fg-muted)]">
                {selectedConfig.label} · {selectedConfig.exercises.length}{" "}
                activities
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={selectedConfig.packId ?? "__custom__"}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val !== "__custom__") {
                    void handleAssignPackToDay(val, selectedConfig.difficulty);
                  }
                }}
                aria-label={`Preset pack for ${selectedDay}`}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-medium cursor-pointer"
              >
                {!selectedConfig.packId && (
                  <option value="__custom__">Custom Mix</option>
                )}
                <optgroup label="Strength & Resistance">
                  {PRESET_PACKS.filter((p) => p.category === "strength").map(
                    (p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ),
                  )}
                </optgroup>
                <optgroup label="Mobility & Stretch">
                  {PRESET_PACKS.filter((p) => p.category === "mobility").map(
                    (p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ),
                  )}
                </optgroup>
              </select>

              <select
                value={selectedConfig.difficulty}
                onChange={(e) => {
                  const diff = e.target.value as Difficulty;
                  if (selectedConfig.packId) {
                    void handleAssignPackToDay(selectedConfig.packId, diff);
                  } else {
                    void saveDay(
                      selectedDay,
                      { ...selectedConfig, difficulty: diff },
                      `Updated ${selectedDay} difficulty to ${diff}`,
                    );
                  }
                }}
                aria-label={`Difficulty for ${selectedDay}`}
                className="px-2 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-medium cursor-pointer"
              >
                {DIFFICULTY_TIERS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>

              <button
                onClick={() => void handleCopyDayToWeekdays()}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] text-xs font-medium cursor-pointer"
                title="Copy this day's exercises to Monday–Friday"
              >
                Copy to Mon–Fri
              </button>
            </div>
          </div>

          {/* Exercises scheduled on selectedDay */}
          <div className="space-y-1.5">
            {selectedConfig.exercises.map((ex) => {
              const color = COLOR_SWATCH[ex.colorKey] ?? "#f97316";
              return (
                <div
                  key={ex.id}
                  className="rounded-lg bg-[var(--surface)] border border-[var(--border)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-[140px]">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-semibold truncate">{ex.name}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                        ex.category === "mobility"
                          ? "bg-[var(--success)]/15 text-[var(--success)]"
                          : "bg-[var(--surface-muted)] text-[var(--fg-muted)]"
                      }`}
                    >
                      {ex.category === "mobility" ? "Stretch" : "Strength"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1 text-[var(--fg-muted)]">
                      Set:
                      <input
                        type="number"
                        min={1}
                        value={ex.perBreak}
                        onChange={(e) =>
                          void handleUpdateDayExercise(ex.id, {
                            perBreak: Math.max(
                              1,
                              parseInt(e.target.value, 10) || 1,
                            ),
                          })
                        }
                        className="w-12 px-1 py-0.5 rounded bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg)] font-mono text-center tabular-nums"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[var(--fg-muted)]">
                      Goal:
                      <input
                        type="number"
                        min={1}
                        value={ex.dailyGoal}
                        onChange={(e) =>
                          void handleUpdateDayExercise(ex.id, {
                            dailyGoal: Math.max(
                              1,
                              parseInt(e.target.value, 10) || 1,
                            ),
                          })
                        }
                        className="w-12 px-1 py-0.5 rounded bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg)] font-mono text-center tabular-nums"
                      />
                    </label>
                    <span className="text-[var(--fg-muted)] w-7">
                      {ex.unit}
                    </span>
                    <button
                      onClick={() => onOpenGuide(ex)}
                      title="Form cues & YouTube video"
                      className="p-1 text-[var(--brand)] hover:opacity-80 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </button>
                    <button
                      onClick={() => void handleRemoveDayExercise(ex.id)}
                      title={`Remove ${ex.name} from ${selectedDay}`}
                      className="p-1 text-[var(--fg-muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Any Exercise to Selected Day */}
          <div>
            <button
              onClick={() => setShowAddPicker((v) => !v)}
              className="text-xs font-semibold text-[var(--brand)] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {showAddPicker
                  ? "Hide activity picker"
                  : `Add an exercise or stretch to ${selectedDay}`}
              </span>
            </button>

            {showAddPicker && (
              <div className="mt-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "strength", label: "Strength & Resistance" },
                      { id: "mobility", label: "Mobility & Stretch" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setPickerCategory(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                        pickerCategory === f.id
                          ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                          : "bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-48 overflow-y-auto">
                  {Object.values(EXERCISE_LIBRARY)
                    .filter(
                      (item) =>
                        pickerCategory === "all" ||
                        item.category === pickerCategory,
                    )
                    .map((item) => {
                      const already = selectedConfig.exercises.some(
                        (e) => e.id === item.id,
                      );
                      const tierCfg = item.tiers[selectedConfig.difficulty];
                      return (
                        <button
                          key={item.id}
                          disabled={already}
                          onClick={() => void handleAddExerciseToDay(item.id)}
                          className={`text-left px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                            already
                              ? "bg-[var(--surface-muted)] border-[var(--border)] opacity-55 cursor-default"
                              : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--brand)] cursor-pointer"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-[var(--fg-muted)]">
                              {formatUnitLabel(tierCfg.dailyGoal, item.unit)}
                              /day
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-[var(--brand)] shrink-0">
                            {already ? "✓" : "+ Add"}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
