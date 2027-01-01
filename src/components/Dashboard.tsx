import {
  ArrowUpCircle,
  Bell,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Download,
  Dumbbell,
  ExternalLink,
  Flame,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  ABSURD_NEWS_TICKER,
  CHEEKY_LOG_REACTIONS,
  COLOR_SWATCH,
  DIFFICULTY_TIERS,
  EXERCISE_LIBRARY,
  GROUP_DEFAULT_COLOR,
  MUSCLE_GROUPS,
  PRESET_PACKS,
  buildExerciseFromLib,
  buildPackExercises,
  formatAmount,
  formatMMSS,
  formatUnitLabel,
} from "../data/presets";
import { detectPendingRecap } from "../lib/achievements";
import { playChime } from "../lib/audio";
import { api, openExternalUrl } from "../lib/tauriApi";
import {
  checkForLatestEdition,
  loadCachedUpdateInfo,
  shouldRunAutoUpdateCheck,
} from "../lib/updater";
import type {
  ActivityCategory,
  DayRecord,
  Difficulty,
  Exercise,
  MuscleGroup,
  PopupCorner,
  RecapPeriod,
  RuntimeSnapshot,
  Unit,
  UpdateInfo,
} from "../types";
import { AchievementsTab } from "./AchievementsTab";
import { ExerciseGuideModal, type GuideTarget } from "./ExerciseGuideModal";
import { OnboardingWizard } from "./OnboardingWizard";
import { SpineCurvatureCard } from "./SpineCurvatureCard";
import { WeeklySchedulePlanner } from "./WeeklySchedulePlanner";

type TabId = "goals" | "presets" | "settings" | "achievements";

interface Props {
  snapshot: RuntimeSnapshot;
}

export function Dashboard({ snapshot }: Props) {
  const [tab, setTab] = useState<TabId>("goals");
  const [achievementsInitialPeriod, setAchievementsInitialPeriod] =
    useState<RecapPeriod>("this_month");
  const [history, setHistory] = useState<Record<string, DayRecord>>(() => ({
    [snapshot.today.date]: snapshot.today,
  }));
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(() =>
    loadCachedUpdateInfo(snapshot.appVersion),
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [previewTier, setPreviewTier] = useState<Difficulty>(
    snapshot.activePreset.difficulty,
  );
  const [packCategoryFilter, setPackCategoryFilter] = useState<
    "all" | ActivityCategory
  >("all");
  const [libCategoryFilter, setLibCategoryFilter] = useState<
    "all" | ActivityCategory
  >("all");
  const [libFilter, setLibFilter] = useState<"All" | MuscleGroup>("All");
  const [guideTarget, setGuideTarget] = useState<GuideTarget | null>(null);
  const [editingExId, setEditingExId] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(false);
  const [wizardDismissed, setWizardDismissed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tickerIdx, setTickerIdx] = useState<number>(
    () => Math.floor(Date.now() / 60000) % ABSURD_NEWS_TICKER.length,
  );

  // New custom activity form state
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<ActivityCategory>("strength");
  const [newGroup, setNewGroup] = useState<MuscleGroup>("Upper");
  const [newUnit, setNewUnit] = useState<Unit>("reps");
  const [newMuscles, setNewMuscles] = useState("");
  const [newVideoUrl, setNewVideoUrl] = useState("");
  const [newCues, setNewCues] = useState("");
  const [newPerBreak, setNewPerBreak] = useState(15);
  const [newDailyGoal, setNewDailyGoal] = useState(60);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  // Load full history on demand & whenever today's activity count changes
  useEffect(() => {
    let cancelled = false;
    void api
      .getHistory()
      .then((h) => {
        if (!cancelled) setHistory(h);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    snapshot.today.date,
    snapshot.today.logs.length,
    snapshot.today.breaksTaken,
    tab,
  ]);

  // Quiet background check for newer editions of Unshrimp (at most once every 12h)
  useEffect(() => {
    if (!snapshot.settings.updateChecksEnabled) return;
    if (!shouldRunAutoUpdateCheck()) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void checkForLatestEdition({
        currentVersion: snapshot.appVersion,
        platformOs: snapshot.platformOs,
        platformArch: snapshot.platformArch,
      })
        .then((info) => {
          if (!cancelled) {
            setUpdateInfo(info);
            setUpdateError(null);
          }
        })
        .catch(() => {
          // Stay silent on background offline checks
        });
    }, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    snapshot.settings.updateChecksEnabled,
    snapshot.appVersion,
    snapshot.platformOs,
    snapshot.platformArch,
  ]);

  const handleCheckUpdates = async (manual = false) => {
    setCheckingUpdate(true);
    setUpdateError(null);
    try {
      const info = await checkForLatestEdition({
        currentVersion: snapshot.appVersion,
        platformOs: snapshot.platformOs,
        platformArch: snapshot.platformArch,
      });
      setUpdateInfo(info);
      if (manual) {
        notify(
          info.hasUpdate
            ? `Unshrimp v${info.latestVersion} is available to download!`
            : `You're up to date on Unshrimp v${info.currentVersion}`,
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setUpdateError(msg);
      if (manual) notify("Could not reach GitHub to check for updates");
    } finally {
      setCheckingUpdate(false);
    }
  };

  const doneByExercise = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of snapshot.today.logs) {
      map.set(log.exerciseId, (map.get(log.exerciseId) ?? 0) + log.amount);
    }
    return map;
  }, [snapshot.today.logs]);

  const completedGoalsCount = useMemo(() => {
    return snapshot.exercises.filter(
      (ex) => (doneByExercise.get(ex.id) ?? 0) >= ex.dailyGoal,
    ).length;
  }, [snapshot.exercises, doneByExercise]);

  const pendingRecap = useMemo(
    () =>
      detectPendingRecap(
        history,
        snapshot.exercises,
        snapshot.settings.dismissedRecapKey,
      ),
    [history, snapshot.exercises, snapshot.settings.dismissedRecapKey],
  );

  const showUpdateBanner = Boolean(
    updateInfo?.hasUpdate &&
      snapshot.settings.dismissedUpdateVersion !== updateInfo.latestVersion,
  );

  const cheeky = snapshot.settings.cheekyMode;
  const activePack = PRESET_PACKS.find(
    (p) => p.id === snapshot.activePreset.packId,
  );
  const activeTierMeta = DIFFICULTY_TIERS.find(
    (t) => t.id === snapshot.activePreset.difficulty,
  );
  const todayScheduledSlot = snapshot.weeklySchedule[snapshot.todayWeekday];
  const activePlanLabel = snapshot.settings.weeklyRotation
    ? `Weekly (${snapshot.todayWeekday}): ${
        todayScheduledSlot?.label ?? activePack?.name ?? "Custom"
      } · ${activeTierMeta?.name ?? "Medium"}`
    : `${activePack?.name ?? "Custom Plan"} · ${
        activeTierMeta?.name ?? "Medium"
      }${snapshot.activePreset.customized ? " (Custom)" : ""}`;

  const wizardOpen =
    showWizard || (!snapshot.settings.onboardingCompleted && !wizardDismissed);

  const patchSettings = async (partial: Partial<typeof snapshot.settings>) => {
    await api.updateSettings({ ...snapshot.settings, ...partial });
  };

  const handleToggleBossMode = async () => {
    const nextCheeky = !cheeky;
    await patchSettings({ cheekyMode: nextCheeky });
    notify(
      nextCheeky
        ? "Unhinged Crustacean Mode restored. Resume shrimp shaming."
        : "Boss Mode engaged. All prawn propaganda concealed.",
    );
  };

  const handleToggleAutostart = async () => {
    try {
      const next = !snapshot.autostartEnabled;
      await api.setAutostart(next);
      notify(
        next
          ? cheeky
            ? "Unshrimp will ambush your spine automatically on login!"
            : "Launch at login enabled"
          : "Launch at login disabled",
      );
    } catch (err) {
      notify(`Could not update startup setting: ${String(err)}`);
    }
  };

  const handleQuickLog = async (ex: Exercise) => {
    await api.logActivity(ex.id, ex.perBreak);
    if (snapshot.settings.soundEnabled) playChime("complete");
    if (cheeky) {
      const reaction =
        CHEEKY_LOG_REACTIONS[
          (snapshot.today.logs.length + tickerIdx) % CHEEKY_LOG_REACTIONS.length
        ];
      notify(
        `+${formatUnitLabel(ex.perBreak, ex.unit)} ${ex.name}! ${reaction}`,
      );
      setTickerIdx((i) => (i + 1) % ABSURD_NEWS_TICKER.length);
    } else {
      notify(`Logged ${formatUnitLabel(ex.perBreak, ex.unit)} ${ex.name}`);
    }
  };

  const handleApplyPack = async (packId: string, merge: boolean) => {
    await api.applyPreset(packId, previewTier, merge);
    const pack = PRESET_PACKS.find((p) => p.id === packId);
    const tier = DIFFICULTY_TIERS.find((t) => t.id === previewTier);
    notify(
      merge
        ? `Merged missing activities from ${pack?.name ?? "pack"}`
        : `Switched to ${pack?.name ?? "pack"} (${tier?.name ?? previewTier})`,
    );
  };

  const handleAddFromLibrary = async (libId: string) => {
    if (snapshot.exercises.some((e) => e.id === libId)) {
      notify("Already in your active plan");
      return;
    }
    const ex = buildExerciseFromLib(libId, previewTier);
    await api.saveExercises([...snapshot.exercises, ex]);
    notify(`Added ${ex.name} to your active plan`);
  };

  const handleUpdateExercise = async (
    exId: string,
    patch: Partial<Exercise>,
  ) => {
    const next = snapshot.exercises.map((e) => {
      if (e.id !== exId) return e;
      const updated = { ...e, ...patch };
      if (patch.muscleGroup) {
        updated.colorKey = GROUP_DEFAULT_COLOR[patch.muscleGroup];
      }
      return updated;
    });
    await api.saveExercises(next);
  };

  const handleDeleteExercise = async (exId: string) => {
    if (snapshot.exercises.length <= 1) {
      notify("Keep at least one activity configured");
      return;
    }
    const next = snapshot.exercises.filter((e) => e.id !== exId);
    if (editingExId === exId) setEditingExId(null);
    await api.saveExercises(next);
    notify("Removed activity from active plan");
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const cuesList = newCues
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    const custom: Exercise = {
      id: `custom_${Date.now()}`,
      name: trimmed,
      category: newCategory,
      muscleGroup: newGroup,
      muscles: newMuscles.trim() || newGroup,
      unit: newUnit,
      perBreak: Math.max(1, newPerBreak),
      dailyGoal: Math.max(Math.max(1, newPerBreak), newDailyGoal),
      colorKey: GROUP_DEFAULT_COLOR[newGroup],
      videoUrl: newVideoUrl.trim(),
      videoTitle: newVideoUrl.trim() ? `${trimmed} — Custom Guide` : "",
      cues: cuesList.length
        ? cuesList
        : ["Focus on controlled reps and steady posture."],
    };
    await api.saveExercises([...snapshot.exercises, custom]);
    setNewName("");
    setNewMuscles("");
    setNewVideoUrl("");
    setNewCues("");
    notify(`Created custom activity: ${trimmed}`);
  };

  const timerPillText =
    snapshot.mode === "working"
      ? formatMMSS(snapshot.secondsRemaining)
      : snapshot.mode === "snoozed"
        ? `zz ${formatMMSS(snapshot.secondsRemaining)}`
        : snapshot.mode === "paused"
          ? "Paused"
          : snapshot.mode === "reminding"
            ? cheeky
              ? "UNFOLD!"
              : "Break!"
            : `Break ${formatMMSS(snapshot.breakElapsedSeconds)}`;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--fg)]">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 bg-[var(--surface)]/95 backdrop-blur border-b border-[var(--border)] px-4 sm:px-6 py-2.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand + Tabs */}
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              onClick={() => {
                if (cheeky) {
                  setTickerIdx((i) => (i + 1) % ABSURD_NEWS_TICKER.length);
                  notify("🦐 *angry exoskeleton clicking noises*");
                }
              }}
              className="flex items-center gap-2.5 shrink-0 text-left cursor-pointer"
              title={
                cheeky
                  ? "Click for next ergonomic bulletin"
                  : "Unshrimp"
              }
            >
              <img
                src="/unshrimp-icon.png"
                alt="Unshrimp office-shrimp mascot"
                className="w-9 h-9 rounded-xl shadow-sm"
              />
              <div className="leading-tight">
                <div className="font-extrabold text-sm tracking-tight flex items-center gap-1">
                  <span>Unshrimp</span>
                  {cheeky && (
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[var(--brand-soft)] text-[var(--brand)]">
                      HQ
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--fg-muted)] hidden sm:block">
                  {cheeky
                    ? "Dept. of Crustacean Ergonomics"
                    : "Break & movement tracker"}
                </div>
              </div>
            </button>

            <nav className="flex items-center gap-1 bg-[var(--surface-muted)] p-1 rounded-xl border border-[var(--border)]">
              {(
                [
                  { id: "goals", label: cheeky ? "Spine HQ" : "Daily Goals" },
                  { id: "presets", label: "Presets & Library" },
                  { id: "settings", label: "Settings" },
                  { id: "achievements", label: "Achievements" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                    tab === item.id
                      ? "bg-[var(--surface)] text-[var(--fg)] shadow-sm"
                      : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  {item.id === "achievements" && (
                    <Trophy className="w-3 h-3 text-[var(--brand)]" />
                  )}
                  <span>{item.label}</span>
                  {item.id === "settings" && updateInfo?.hasUpdate && (
                    <span
                      title={`New edition v${updateInfo.latestVersion} available`}
                      className="w-1.5 h-1.5 rounded-full bg-[var(--brand)]"
                    />
                  )}
                </button>
              ))}
            </nav>
          </div>

          {/* Live Timer, Boss Disguise & Quick Actions */}
          <div className="flex items-center gap-2">
            {/* 1-Click Panic Boss Mode Switch */}
            <button
              onClick={() => void handleToggleBossMode()}
              title={
                cheeky
                  ? "Boss walking by? Switch to Polite HR Disguise"
                  : "Return to Unhinged Crustacean Mode"
              }
              className={`px-2 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                cheeky
                  ? "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  : "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {cheeky ? "Boss Mode" : "HR Disguise ON"}
              </span>
            </button>

            <button
              onClick={() => void api.togglePause()}
              title={
                snapshot.mode === "paused"
                  ? "Resume countdown"
                  : "Pause countdown"
              }
              className="px-2.5 py-1.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] hover:border-[var(--brand)] text-xs font-mono font-semibold tabular-nums flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  snapshot.mode === "working"
                    ? "bg-[var(--success)]"
                    : snapshot.mode === "snoozed"
                      ? "bg-[var(--warning)]"
                      : snapshot.mode === "paused"
                        ? "bg-[var(--fg-muted)]"
                        : "bg-[var(--brand)] animate-gentle-pulse"
                }`}
              />
              <span>{timerPillText}</span>
              {snapshot.mode === "paused" ? (
                <Play className="w-3 h-3 text-[var(--fg-muted)]" />
              ) : (
                <Pause className="w-3 h-3 text-[var(--fg-muted)]" />
              )}
            </button>

            <button
              onClick={() => void api.triggerReminder()}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-[var(--brand)]" />
              <span className="hidden sm:inline">
                {cheeky ? "Test Alert" : "Test Popup"}
              </span>
            </button>

            <button
              onClick={() => void api.startBreak()}
              className="px-3 py-1.5 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              {cheeky ? "Emergency Unfold" : "Take Break"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Newer Edition Available Notification Banner */}
        {showUpdateBanner && updateInfo && (
          <div className="rounded-2xl bg-[var(--surface)] border-2 border-[var(--brand)] p-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <ArrowUpCircle className="w-5 h-5 text-[var(--brand)] shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold">
                    {cheeky
                      ? `Fresh Molt Available: Unshrimp v${updateInfo.latestVersion}!`
                      : `New Edition Available: Unshrimp v${updateInfo.latestVersion}`}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand)] font-semibold">
                    v{updateInfo.currentVersion} → v{updateInfo.latestVersion}
                  </span>
                </div>
                <p className="text-xs text-[var(--fg-muted)] truncate">
                  {updateInfo.highlights[0] ??
                    "A newer installer is ready on GitHub. Your saved logs & settings stay intact when updating."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => void openExternalUrl(updateInfo.downloadUrl)}
                className="px-3 py-1.5 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download ({updateInfo.platformLabel.split(" ")[0]})</span>
              </button>
              <button
                onClick={() => void openExternalUrl(updateInfo.releaseUrl)}
                className="px-2.5 py-1.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] hover:border-[var(--brand)] text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <span>What&apos;s New</span>
                <ExternalLink className="w-3 h-3" />
              </button>
              <button
                onClick={() =>
                  void patchSettings({
                    dismissedUpdateVersion: updateInfo.latestVersion,
                  })
                }
                aria-label="Dismiss update notification"
                title="Dismiss for this version (still available in Settings)"
                className="p-1.5 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Periodic Weekly / Monthly Recap Touchpoint Banner */}
        {tab === "goals" && pendingRecap && (
          <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft)] text-[var(--brand)] flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold">
                  {cheeky ? pendingRecap.titleCheeky : pendingRecap.titlePolite}
                </div>
                <div className="text-xs text-[var(--fg-muted)] truncate">
                  {pendingRecap.summary}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  setAchievementsInitialPeriod(pendingRecap.period);
                  setTab("achievements");
                  void patchSettings({ dismissedRecapKey: pendingRecap.key });
                }}
                className="px-3 py-1.5 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold cursor-pointer"
              >
                View &amp; Share →
              </button>
              <button
                onClick={() =>
                  void patchSettings({ dismissedRecapKey: pendingRecap.key })
                }
                aria-label="Dismiss recap"
                className="p-1.5 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Absurd Ergonomic Breaking News Strip (Unhinged Mode Only) */}
        {cheeky && (
          <button
            onClick={() =>
              setTickerIdx((i) => (i + 1) % ABSURD_NEWS_TICKER.length)
            }
            className="w-full text-left rounded-xl bg-[var(--brand-soft)] border border-[var(--brand)]/30 px-3.5 py-2 flex items-center justify-between gap-3 hover:border-[var(--brand)]/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Megaphone className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
              <span className="text-xs font-semibold text-[var(--fg)] truncate">
                {ABSURD_NEWS_TICKER[tickerIdx]}
              </span>
            </div>
            <span className="text-[11px] font-medium text-[var(--brand)] shrink-0 hidden sm:inline">
              Next memo →
            </span>
          </button>
        )}

        {/* ======================================================= */}
        {/* TAB 1: DAILY GOALS & SPINE HQ DASHBOARD                 */}
        {/* ======================================================= */}
        {tab === "goals" && (
          <div className="space-y-5">
            {/* Hero Summary Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Spine-o-Meter SVG Card (or Clean Ring in Boss Mode) */}
              <SpineCurvatureCard
                overallPct={snapshot.overallPct}
                completedGoals={completedGoalsCount}
                totalGoals={snapshot.exercises.length}
                cheeky={cheeky}
              />

              {/* Muscle Group Balance + Weekly Rhythm & Crowns */}
              <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--fg-muted)]">
                    {cheeky ? "Vertebrate Coverage" : "Muscle Balance"}
                  </span>
                  <button
                    onClick={() => setTab("achievements")}
                    title="Weekly rhythm (3+ active days/wk) & Full Spine Crowns — click for Achievements"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand)] hover:underline cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>
                      {snapshot.weeklyStreakWeeks > 0
                        ? `${snapshot.weeklyStreakWeeks}w rhythm`
                        : `${snapshot.thisWeekActiveDays}/3d this wk`}
                    </span>
                    {snapshot.fullSpineCrowns > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-yellow-600 dark:text-yellow-400">
                        <Crown className="w-3 h-3" />
                        {snapshot.fullSpineCrowns}
                      </span>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {MUSCLE_GROUPS.map((g) => {
                    const list = snapshot.exercises.filter(
                      (e) => e.muscleGroup === g,
                    );
                    const color = COLOR_SWATCH[GROUP_DEFAULT_COLOR[g]];
                    if (!list.length) {
                      return (
                        <div
                          key={g}
                          className="rounded-lg bg-[var(--surface-muted)] px-2 py-1.5 opacity-50 flex items-center justify-between text-xs"
                        >
                          <span>{g}</span>
                          <span className="text-[var(--fg-muted)]">—</span>
                        </div>
                      );
                    }
                    const pct = Math.round(
                      (list.reduce(
                        (sum, e) =>
                          sum +
                          Math.min(
                            1,
                            (doneByExercise.get(e.id) ?? 0) /
                              Math.max(1, e.dailyGoal),
                          ),
                        0,
                      ) /
                        list.length) *
                        100,
                    );
                    return (
                      <div
                        key={g}
                        className="rounded-lg bg-[var(--surface-muted)] px-2 py-1.5 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium">{g}</span>
                          <span className="font-mono tabular-nums text-[var(--fg-muted)]">
                            {pct}%
                          </span>
                        </div>
                        <div className="w-full h-1 rounded-full bg-[var(--surface)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Mini 7-day strip */}
                <div className="flex items-center justify-between gap-1 pt-1 border-t border-[var(--border)]">
                  {snapshot.recentDays.map((d) => (
                    <div
                      key={d.date}
                      title={`${d.date}: ${d.breaksTaken} breaks · ${d.goalPct}%`}
                      className="flex flex-col items-center gap-1 flex-1"
                    >
                      <span
                        className={`w-5 h-1.5 rounded-full ${
                          d.goalPct >= 100
                            ? "bg-[var(--success)]"
                            : d.totalEntries > 0 || d.breaksTaken > 0
                              ? "bg-[var(--brand)]"
                              : "bg-[var(--surface-muted)]"
                        }`}
                      />
                      <span
                        className={`text-[11px] ${
                          d.isToday
                            ? "font-bold text-[var(--fg)]"
                            : "text-[var(--fg-muted)]"
                        }`}
                      >
                        {d.label.slice(0, 2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Background Daemon Status Card */}
              <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-[var(--fg-muted)] font-semibold">
                      {snapshot.mode === "snoozed"
                        ? cheeky
                          ? "Bribe Expires In"
                          : "Snoozed Until"
                        : cheeky
                          ? "Next Spine Tax In"
                          : "Next Break In"}
                    </div>
                    <div className="text-3xl font-extrabold font-mono tabular-nums">
                      {snapshot.mode === "paused"
                        ? cheeky
                          ? "Frozen"
                          : "Paused"
                        : snapshot.mode === "reminding"
                          ? "NOW!"
                          : snapshot.mode === "breaking"
                            ? formatMMSS(snapshot.breakElapsedSeconds)
                            : formatMMSS(snapshot.secondsRemaining)}
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-bold tabular-nums">
                      {snapshot.today.breaksTaken}{" "}
                      {cheeky ? "unfolds" : "breaks"}
                    </div>
                    <div className="text-[var(--fg-muted)]">
                      {snapshot.today.snoozed}{" "}
                      {cheeky ? "bribes" : "snz"} · {snapshot.today.skipped}{" "}
                      {cheeky ? "shame-skips" : "skp"}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-[var(--fg-muted)] leading-snug">
                  Timer &amp; logs persist across restarts and run quietly in
                  your system tray.
                  {snapshot.autostartEnabled && " Auto-launches at login."}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => void api.togglePause()}
                    className="flex-1 py-1.5 rounded-lg bg-[var(--surface-muted)] hover:opacity-85 border border-[var(--border)] text-xs font-semibold cursor-pointer"
                  >
                    {snapshot.mode === "paused"
                      ? cheeky
                        ? "Unfreeze"
                        : "Resume"
                      : cheeky
                        ? "Freeze Clock"
                        : "Pause"}
                  </button>
                  <button
                    onClick={() => void api.resetTimer()}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium cursor-pointer flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Active Plan Targets Grid */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-bold">
                    {cheeky
                      ? "Today's Mandatory Spine Tax"
                      : "Today's Physical Activity Targets"}
                  </h2>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)] font-medium">
                    {activePlanLabel}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <button
                    onClick={() => setTab("presets")}
                    className="text-[var(--brand)] hover:underline cursor-pointer"
                  >
                    Switch preset pack
                  </button>
                  <button
                    onClick={() => setTab("settings")}
                    className="text-[var(--brand)] hover:underline cursor-pointer"
                  >
                    Customize goals
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {snapshot.exercises.map((ex) => {
                  const done = doneByExercise.get(ex.id) ?? 0;
                  const left = Math.max(0, ex.dailyGoal - done);
                  const ratio = Math.min(
                    100,
                    Math.round((done / Math.max(1, ex.dailyGoal)) * 100),
                  );
                  const met = done >= ex.dailyGoal;
                  const color = COLOR_SWATCH[ex.colorKey] ?? "#f97316";

                  return (
                    <div
                      key={ex.id}
                      className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)] font-medium">
                              {ex.muscleGroup}
                            </span>
                            {ex.category === "mobility" && (
                              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-300 font-semibold">
                                Stretch
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                              met
                                ? "bg-[var(--success)] text-white"
                                : "bg-[var(--surface-muted)] text-[var(--fg-muted)]"
                            }`}
                          >
                            {met ? (cheeky ? "Tax Paid ✓" : "Done ✓") : `${ratio}%`}
                          </span>
                        </div>
                        <div>
                          <div className="text-sm font-bold truncate">
                            {ex.name}
                          </div>
                          <div className="text-xs text-[var(--fg-muted)] truncate">
                            {ex.muscles}
                          </div>
                        </div>
                        <div className="text-xl font-extrabold font-mono tabular-nums pt-0.5">
                          {formatAmount(done, ex.unit)}{" "}
                          <span className="text-xs font-normal text-[var(--fg-muted)]">
                            / {formatUnitLabel(ex.dailyGoal, ex.unit)}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--fg-muted)]">
                          {met
                            ? cheeky
                              ? "Spine thoroughly un-shrimped!"
                              : "Daily goal conquered!"
                            : `${formatUnitLabel(left, ex.unit)} left · ${formatUnitLabel(ex.perBreak, ex.unit)}/set`}
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="w-full h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${ratio}%`, backgroundColor: color }}
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => void handleQuickLog(ex)}
                            className="flex-1 py-1.5 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--brand)] hover:text-white border border-[var(--border)] text-xs font-semibold cursor-pointer transition-colors"
                          >
                            + {formatUnitLabel(ex.perBreak, ex.unit)}
                          </button>
                          <button
                            onClick={() => setGuideTarget(ex)}
                            title="Form cues & YouTube tutorial"
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Guide</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Today's Activity Log */}
            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold">
                    {cheeky
                      ? "Today's Anti-Prawn Evidence Log"
                      : "Today's Activity Log"}
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)]">
                    {cheeky
                      ? "Admissible in court to prove you are not legally a crustacean"
                      : "Every micro-workout logged during breaks or manually"}
                  </p>
                </div>
                {snapshot.today.logs.length > 0 && (
                  <button
                    onClick={() => void api.clearTodayLogs()}
                    className="text-xs text-[var(--fg-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    Clear today
                  </button>
                )}
              </div>

              {snapshot.today.logs.length === 0 ? (
                <div className="py-6 text-center text-xs text-[var(--fg-muted)] max-w-md mx-auto leading-relaxed">
                  {cheeky
                    ? "Zero reps logged today. Archaeologists will someday find your skeleton fused to this swivel chair. Click Emergency Unfold above to alter your destiny."
                    : "No activities logged yet today. Take a break or quick-log a set above."}
                </div>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {snapshot.today.logs.map((entry) => {
                    const ex = snapshot.exercises.find(
                      (e) => e.id === entry.exerciseId,
                    );
                    const color =
                      COLOR_SWATCH[ex?.colorKey ?? "coral"] ?? "#f97316";
                    return (
                      <div
                        key={entry.id}
                        className="py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          <span className="font-semibold truncate">
                            {entry.exerciseName}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[var(--surface-muted)] font-mono tabular-nums">
                            +{formatUnitLabel(entry.amount, entry.unit)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[var(--fg-muted)] tabular-nums">
                            {entry.time}
                          </span>
                          <button
                            onClick={() => void api.deleteLog(entry.id)}
                            className="text-[var(--fg-muted)] hover:text-[var(--danger)] cursor-pointer"
                          >
                            Undo
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================================================= */}
        {/* TAB 2: PRESET PACKS, DIFFICULTY & EXERCISE LIBRARY      */}
        {/* ======================================================= */}
        {tab === "presets" && (
          <div className="space-y-5">
            {/* Step 1: Difficulty Tier & Weekly Auto-Rotation */}
            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold">
                    {cheeky
                      ? "Rehabilitation Protocols by Muscle Group & Intensity"
                      : "Preset Goal Packs by Muscle Group & Difficulty"}
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                    Pick a difficulty tier and muscle group focus to load a
                    ready-made daily routine — or merge &amp; customize anything
                    freely.
                  </p>
                </div>
                <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] font-semibold shrink-0">
                  Active: {activePlanLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {DIFFICULTY_TIERS.map((tier) => {
                  const selected = tier.id === previewTier;
                  return (
                    <button
                      key={tier.id}
                      onClick={() => setPreviewTier(tier.id)}
                      className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                        selected
                          ? "bg-[var(--brand-soft)] border-2 border-[var(--brand)]"
                          : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--brand)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{tier.name}</span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                            selected
                              ? "bg-[var(--brand)] text-white"
                              : "bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]"
                          }`}
                        >
                          {cheeky ? tier.cheekyTagline : tier.politeTagline}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--fg-muted)] mt-1">
                        {tier.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 1B: Customizable Weekly Schedule & Recommended Rotations */}
            <WeeklySchedulePlanner
              snapshot={snapshot}
              previewTier={previewTier}
              cheeky={cheeky}
              onOpenGuide={setGuideTarget}
              onNotify={notify}
            />

            {/* Step 2: Single-Day Preset Packs (Strength vs. Mobility & Stretch) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold">
                    Single-Day Preset Packs
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Choose between Strength &amp; Resistance or gentle Mobility
                    &amp; Stretch packs — or click + Merge to combine them
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "All Packs", icon: null },
                      {
                        id: "strength",
                        label: "Strength & Resistance",
                        icon: Dumbbell,
                      },
                      {
                        id: "mobility",
                        label: "Mobility & Stretch",
                        icon: Wind,
                      },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setPackCategoryFilter(opt.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer flex items-center gap-1.5 ${
                          packCategoryFilter === opt.id
                            ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                            : "bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]"
                        }`}
                      >
                        {Icon && <Icon className="w-3.5 h-3.5" />}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {PRESET_PACKS.filter(
                  (pack) =>
                    packCategoryFilter === "all" ||
                    pack.category === packCategoryFilter,
                ).map((pack) => {
                  const isCurrent =
                    !snapshot.settings.weeklyRotation &&
                    snapshot.activePreset.packId === pack.id &&
                    snapshot.activePreset.difficulty === previewTier &&
                    !snapshot.activePreset.customized;
                  const previewItems = buildPackExercises(pack.id, previewTier);

                  return (
                    <div
                      key={pack.id}
                      className={`rounded-2xl bg-[var(--surface)] p-4 flex flex-col justify-between gap-3.5 ${
                        isCurrent
                          ? "border-2 border-[var(--brand)]"
                          : "border border-[var(--border)]"
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-bold">{pack.name}</h3>
                              <span
                                className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                                  pack.category === "mobility"
                                    ? "bg-teal-500/15 text-teal-600 dark:text-teal-300"
                                    : "bg-orange-500/15 text-orange-600 dark:text-orange-300"
                                }`}
                              >
                                {pack.category === "mobility"
                                  ? "Mobility & Stretch"
                                  : "Strength"}
                              </span>
                              <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)]">
                                {cheeky
                                  ? pack.cheekySubtitle
                                  : pack.politeSubtitle}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--fg-muted)] mt-1">
                              {pack.description}
                            </p>
                          </div>
                          {isCurrent && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--success)] text-white font-semibold shrink-0">
                              Active
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {pack.groups.map((g) => (
                            <span
                              key={g}
                              className="text-xs px-2 py-0.5 rounded-md bg-[var(--surface-muted)] font-medium"
                              style={{
                                borderLeft: `3px solid ${COLOR_SWATCH[GROUP_DEFAULT_COLOR[g]]}`,
                              }}
                            >
                              {g}
                            </span>
                          ))}
                        </div>

                        <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] divide-y divide-[var(--border)]">
                          {previewItems.map((ex) => (
                            <div
                              key={ex.id}
                              className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <button
                                  onClick={() => setGuideTarget(ex)}
                                  title="Form cues & YouTube guide"
                                  className="w-6 h-6 rounded-md bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] text-[var(--brand)] flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                </button>
                                <div className="min-w-0">
                                  <div className="font-semibold truncate">
                                    {ex.name}
                                  </div>
                                  <div className="text-[var(--fg-muted)] truncate">
                                    {ex.muscles}
                                  </div>
                                </div>
                              </div>
                              <div className="text-right font-mono tabular-nums shrink-0">
                                <div className="font-bold">
                                  {formatUnitLabel(ex.dailyGoal, ex.unit)}/day
                                </div>
                                <div className="text-[var(--fg-muted)]">
                                  {formatUnitLabel(ex.perBreak, ex.unit)}/set
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => void handleApplyPack(pack.id, false)}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-semibold cursor-pointer transition-colors"
                        >
                          {isCurrent
                            ? "Active Plan"
                            : `Use ${previewTier[0].toUpperCase() + previewTier.slice(1)} Pack`}
                        </button>
                        <button
                          onClick={() => void handleApplyPack(pack.id, true)}
                          className="px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] hover:opacity-85 border border-[var(--border)] text-xs font-semibold cursor-pointer"
                        >
                          + Merge
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Filterable Exercise Library */}
            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
                <div>
                  <h3 className="text-sm font-bold">
                    Exercise Library — Mix &amp; Match
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Add individual strength or mobility/stretch movements to
                    your active plan or watch their form guide first
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "all", label: "All Types" },
                        { id: "strength", label: "Strength" },
                        { id: "mobility", label: "Mobility & Stretch" },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setLibCategoryFilter(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                          libCategoryFilter === cat.id
                            ? "bg-[var(--fg)] text-[var(--bg)] border-[var(--fg)]"
                            : "bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]"
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["All", ...MUSCLE_GROUPS] as const).map((g) => (
                      <button
                        key={g}
                        onClick={() => setLibFilter(g)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                          libFilter === g
                            ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                            : "bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]"
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {Object.values(EXERCISE_LIBRARY)
                  .filter(
                    (item) =>
                      (libCategoryFilter === "all" ||
                        item.category === libCategoryFilter) &&
                      (libFilter === "All" || item.muscleGroup === libFilter),
                  )
                  .map((item) => {
                    const inPlan = snapshot.exercises.some(
                      (e) => e.id === item.id,
                    );
                    const cfg = item.tiers[previewTier];
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold truncate">
                              {item.name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              {item.category === "mobility" && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-600 dark:text-teal-300 font-semibold">
                                  Stretch
                                </span>
                              )}
                              <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]">
                                {item.muscleGroup}
                              </span>
                            </div>
                          </div>
                          <div className="text-xs text-[var(--fg-muted)] truncate">
                            {item.muscles}
                          </div>
                          <div className="text-xs font-mono tabular-nums pt-0.5">
                            <strong>
                              {formatUnitLabel(cfg.perBreak, item.unit)}
                            </strong>
                            /set ·{" "}
                            <strong>
                              {formatUnitLabel(cfg.dailyGoal, item.unit)}
                            </strong>
                            /day
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            disabled={inPlan}
                            onClick={() => void handleAddFromLibrary(item.id)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                              inPlan
                                ? "bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] cursor-default"
                                : "bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white cursor-pointer"
                            }`}
                          >
                            {inPlan ? "✓ In Active Plan" : "+ Add to Plan"}
                          </button>
                          <button
                            onClick={() => setGuideTarget(item)}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-xs font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Video</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================= */}
        {/* TAB 3: SETTINGS, AUTOSTART & SELF-CUSTOMISATION         */}
        {/* ======================================================= */}
        {tab === "settings" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column: Timer, Popup, Autostart & Personality */}
            <div className="lg:col-span-5 space-y-4">
              {/* System & Startup */}
              <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3.5">
                <div className="border-b border-[var(--border)] pb-2.5 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[var(--brand)]" />
                  <div>
                    <h2 className="text-sm font-bold">
                      Startup, Idle &amp; Personality
                    </h2>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Background daemon behavior across reboots
                    </p>
                  </div>
                </div>

                {/* Launch at Login */}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold">Launch at Login</div>
                    <div className="text-xs text-[var(--fg-muted)]">
                      Starts silently in the menu bar / tray on OS startup
                    </div>
                  </div>
                  <button
                    onClick={() => void handleToggleAutostart()}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                      snapshot.autostartEnabled
                        ? "bg-[var(--brand)] text-white"
                        : "bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)]"
                    }`}
                  >
                    {snapshot.autostartEnabled ? "Enabled" : "Off"}
                  </button>
                </div>

                {/* Idle Auto-Reset */}
                <div className="pt-2.5 border-t border-[var(--border)] space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold">
                        Auto-Reset When Away
                      </div>
                      <div className="text-xs text-[var(--fg-muted)]">
                        Resets work timer if idle for{" "}
                        {snapshot.settings.idleThresholdMin} min
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        void patchSettings({
                          idleResetEnabled: !snapshot.settings.idleResetEnabled,
                        })
                      }
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                        snapshot.settings.idleResetEnabled
                          ? "bg-[var(--brand)] text-white"
                          : "bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)]"
                      }`}
                    >
                      {snapshot.settings.idleResetEnabled ? "Enabled" : "Off"}
                    </button>
                  </div>
                  {snapshot.settings.idleResetEnabled && (
                    <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                      <span>Idle threshold (minutes)</span>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={snapshot.settings.idleThresholdMin}
                        onChange={(e) =>
                          void patchSettings({
                            idleThresholdMin: Math.max(
                              1,
                              parseInt(e.target.value, 10) || 5,
                            ),
                          })
                        }
                        className="w-16 px-2 py-1 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg)] font-mono text-center"
                      />
                    </div>
                  )}
                </div>

                {/* Tone of Voice: Unhinged Crustacean vs Boss Mode (Polite HR) */}
                <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold">Personality Engine</div>
                    <div className="text-xs text-[var(--fg-muted)]">
                      Toggle Boss Mode anytime when screen-sharing
                    </div>
                  </div>
                  <button
                    onClick={() => void handleToggleBossMode()}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                      cheeky
                        ? "bg-[var(--brand)] text-white"
                        : "bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg)]"
                    }`}
                  >
                    {cheeky ? "Unhinged Shrimp" : "Polite HR Mode"}
                  </button>
                </div>

                {/* Re-run Setup Wizard */}
                <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold">Quick Setup Wizard</div>
                    <div className="text-xs text-[var(--fg-muted)]">
                      Guided walkthrough for schedule, workouts, pill &amp; popup
                    </div>
                  </div>
                  <button
                    onClick={() => setShowWizard(true)}
                    className="px-3 py-1 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] hover:border-[var(--brand)] text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[var(--brand)]" />
                    <span>Run Wizard</span>
                  </button>
                </div>
              </div>

              {/* App Updates & Newer Editions */}
              <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
                <div className="border-b border-[var(--border)] pb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ArrowUpCircle className="w-4 h-4 text-[var(--brand)]" />
                    <div>
                      <h2 className="text-sm font-bold">
                        App Updates &amp; Editions
                      </h2>
                      <p className="text-xs text-[var(--fg-muted)]">
                        Installed: Unshrimp v{snapshot.appVersion}
                      </p>
                    </div>
                  </div>
                  <button
                    disabled={checkingUpdate}
                    onClick={() => void handleCheckUpdates(true)}
                    className="px-2.5 py-1 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] hover:border-[var(--brand)] text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${checkingUpdate ? "animate-spin" : ""}`}
                    />
                    <span>{checkingUpdate ? "Checking…" : "Check Now"}</span>
                  </button>
                </div>

                {/* Auto-check toggle */}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold">
                      Notify About Newer Editions
                    </div>
                    <div className="text-xs text-[var(--fg-muted)]">
                      Checks GitHub Releases quietly so you never miss updates
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      void patchSettings({
                        updateChecksEnabled: !snapshot.settings.updateChecksEnabled,
                      })
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                      snapshot.settings.updateChecksEnabled
                        ? "bg-[var(--brand)] text-white"
                        : "bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)]"
                    }`}
                  >
                    {snapshot.settings.updateChecksEnabled ? "Enabled" : "Off"}
                  </button>
                </div>

                {/* Update status / download box */}
                {updateError && (
                  <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-2.5 text-xs text-[var(--fg-muted)]">
                    Could not check for updates ({updateError}). You can always
                    check{" "}
                    <button
                      onClick={() =>
                        void openExternalUrl(
                          "https://github.com/yc-chin/unshrimp/releases/latest",
                        )
                      }
                      className="text-[var(--brand)] font-semibold hover:underline cursor-pointer"
                    >
                      GitHub Releases
                    </button>{" "}
                    directly.
                  </div>
                )}

                {updateInfo?.hasUpdate ? (
                  <div className="rounded-xl bg-[var(--brand-soft)] border border-[var(--brand)]/40 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold">
                        Unshrimp v{updateInfo.latestVersion} is ready!
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-[var(--brand)]">
                        {updateInfo.platformLabel}
                      </span>
                    </div>
                    {updateInfo.highlights.length > 0 && (
                      <ul className="space-y-1 text-[11px] text-[var(--fg)]/85 list-disc pl-4">
                        {updateInfo.highlights.slice(0, 3).map((item, i) => (
                          <li key={i} className="leading-snug">
                            {item}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => void openExternalUrl(updateInfo.downloadUrl)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download v{updateInfo.latestVersion}</span>
                      </button>
                      <button
                        onClick={() => void openExternalUrl(updateInfo.releaseUrl)}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>All Installers</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ) : (
                  updateInfo && (
                    <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--fg-muted)]">
                        You&apos;re on the latest edition (v
                        {updateInfo.currentVersion}).
                      </span>
                      <button
                        onClick={() => void openExternalUrl(updateInfo.releaseUrl)}
                        className="text-[var(--brand)] font-semibold hover:underline cursor-pointer shrink-0"
                      >
                        Releases ↗
                      </button>
                    </div>
                  )
                )}
              </div>

              {/* Interval & Corner Popup */}
              <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-4">
                <div className="border-b border-[var(--border)] pb-2.5">
                  <h2 className="text-sm font-bold">
                    Interval &amp; Corner Popup
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Tune work cadence, snooze length, corner anchor, and chime
                  </p>
                </div>

                {/* Work Interval */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="work-interval" className="font-bold">
                      Work Interval
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="work-interval"
                        type="number"
                        min={1}
                        max={180}
                        value={snapshot.settings.workIntervalMin}
                        onChange={(e) =>
                          void patchSettings({
                            workIntervalMin: Math.max(
                              1,
                              parseInt(e.target.value, 10) || 45,
                            ),
                          })
                        }
                        className="w-16 px-2 py-0.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] font-mono font-bold text-center tabular-nums"
                      />
                      <span className="text-[var(--fg-muted)]">min</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={120}
                    step={5}
                    value={Math.min(120, snapshot.settings.workIntervalMin)}
                    onChange={(e) =>
                      void patchSettings({
                        workIntervalMin: parseInt(e.target.value, 10) || 45,
                      })
                    }
                    className="w-full accent-[var(--brand)] cursor-pointer"
                  />
                  <div className="flex justify-between text-xs text-[var(--fg-muted)]">
                    <span>5m</span>
                    <span>30m</span>
                    <span>60m</span>
                    <span>90m</span>
                    <span>120m</span>
                  </div>
                </div>

                {/* Snooze Duration */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">
                      {cheeky ? "Bribe / Snooze Duration" : "Snooze Duration"}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {snapshot.settings.snoozeMin} min
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[5, 10, 15, 20].map((m) => (
                      <button
                        key={m}
                        onClick={() => void patchSettings({ snoozeMin: m })}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                          snapshot.settings.snoozeMin === m
                            ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                            : "bg-[var(--surface-muted)] border-[var(--border)] hover:border-[var(--brand)]"
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={snapshot.settings.snoozeMin}
                      onChange={(e) =>
                        void patchSettings({
                          snoozeMin: Math.max(
                            1,
                            parseInt(e.target.value, 10) || 10,
                          ),
                        })
                      }
                      aria-label="Custom snooze minutes"
                      className="w-16 px-2 py-1 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs font-mono text-center"
                    />
                  </div>
                </div>

                {/* 4-Corner Placement */}
                <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">Popup Screen Corner</span>
                    <button
                      onClick={() => void api.triggerReminder()}
                      className="text-[var(--brand)] hover:underline cursor-pointer font-medium"
                    >
                      Preview popup
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: "top-left", label: "Top-Left" },
                        { id: "top-right", label: "Top-Right" },
                        { id: "bottom-left", label: "Bottom-Left" },
                        { id: "bottom-right", label: "Bottom-Right" },
                      ] as Array<{ id: PopupCorner; label: string }>
                    ).map((c) => (
                      <button
                        key={c.id}
                        onClick={() =>
                          void patchSettings({ popupCorner: c.id })
                        }
                        className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          snapshot.settings.popupCorner === c.id
                            ? "bg-[var(--brand)] text-white border-[var(--brand)]"
                            : "bg-[var(--surface-muted)] border-[var(--border)] hover:border-[var(--brand)]"
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Floating Mini-Timer Pill */}
                <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">
                      {cheeky ? "Floating Prawn Pill" : "Mini Floating Timer Pill"}
                    </div>
                    <div className="text-xs text-[var(--fg-muted)]">
                      Always-visible draggable timer &amp; % pill (great for Windows)
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {snapshot.settings.floatingPillEnabled && (
                      <button
                        onClick={() => {
                          void api.resetPillPosition();
                          notify("Mini pill snapped back to corner");
                        }}
                        className="px-2 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs cursor-pointer"
                        title="Snap mini pill back to your selected screen corner"
                      >
                        Reset pos
                      </button>
                    )}
                    <button
                      onClick={() => {
                        const next = !snapshot.settings.floatingPillEnabled;
                        void api.toggleFloatingPill();
                        notify(
                          next
                            ? "Mini floating timer pill enabled — drag it anywhere!"
                            : "Mini floating timer pill hidden",
                        );
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        snapshot.settings.floatingPillEnabled
                          ? "bg-[var(--brand)] text-white"
                          : "bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)]"
                      }`}
                    >
                      {snapshot.settings.floatingPillEnabled ? "Visible" : "Hidden"}
                    </button>
                  </div>
                </div>

                {/* Chime */}
                <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">Gentle Audio Chime</div>
                    <div className="text-xs text-[var(--fg-muted)]">
                      Soft tone on reminder &amp; hold completion
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => playChime("reminder")}
                      className="px-2.5 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs cursor-pointer"
                    >
                      Test
                    </button>
                    <button
                      onClick={() =>
                        void patchSettings({
                          soundEnabled: !snapshot.settings.soundEnabled,
                        })
                      }
                      className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                        snapshot.settings.soundEnabled
                          ? "bg-[var(--brand)] text-white"
                          : "bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)]"
                      }`}
                    >
                      {snapshot.settings.soundEnabled ? (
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
            </div>

            {/* Right Column: Active Activities Self-Customisation + Create Custom */}
            <div className="lg:col-span-7 rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-4 h-fit">
              <div className="border-b border-[var(--border)] pb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold">
                    My Active Activities &amp; Self-Customisation
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Edit any goal, muscle tag, form cues, or attach your own
                    YouTube/guide link
                  </p>
                </div>
                <button
                  onClick={() => setTab("presets")}
                  className="text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                >
                  Browse presets →
                </button>
              </div>

              <div className="space-y-2.5">
                {snapshot.exercises.map((ex) => {
                  const isOpen = editingExId === ex.id;
                  const color = COLOR_SWATCH[ex.colorKey] ?? "#f97316";
                  return (
                    <div
                      key={ex.id}
                      className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-[140px]">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold truncate">
                                {ex.name}
                              </span>
                              <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]">
                                {ex.muscleGroup}
                              </span>
                            </div>
                            <div className="text-xs text-[var(--fg-muted)]">
                              {ex.unit === "sec"
                                ? "Timed hold (sec)"
                                : "Repetitions"}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <label className="flex items-center gap-1 text-[var(--fg-muted)]">
                            Set:
                            <input
                              type="number"
                              min={1}
                              value={ex.perBreak}
                              onChange={(e) =>
                                void handleUpdateExercise(ex.id, {
                                  perBreak: Math.max(
                                    1,
                                    parseInt(e.target.value, 10) || 1,
                                  ),
                                })
                              }
                              className="w-14 px-1.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)] font-mono text-center tabular-nums"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[var(--fg-muted)]">
                            Goal:
                            <input
                              type="number"
                              min={1}
                              value={ex.dailyGoal}
                              onChange={(e) =>
                                void handleUpdateExercise(ex.id, {
                                  dailyGoal: Math.max(
                                    1,
                                    parseInt(e.target.value, 10) || 1,
                                  ),
                                })
                              }
                              className="w-14 px-1.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)] font-mono text-center tabular-nums"
                            />
                          </label>
                          <button
                            onClick={() => setGuideTarget(ex)}
                            className="px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] text-[var(--brand)] font-medium cursor-pointer"
                          >
                            Video
                          </button>
                          <button
                            onClick={() =>
                              setEditingExId(isOpen ? null : ex.id)
                            }
                            className="px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] font-medium flex items-center gap-0.5 cursor-pointer"
                          >
                            <span>{isOpen ? "Close" : "Edit"}</span>
                            {isOpen ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            onClick={() => void handleDeleteExercise(ex.id)}
                            aria-label={`Remove ${ex.name}`}
                            className="p-1 text-[var(--fg-muted)] hover:text-[var(--danger)] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="pt-2.5 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <label className="flex flex-col gap-1 text-[var(--fg-muted)]">
                            Activity Name
                            <input
                              type="text"
                              value={ex.name}
                              onChange={(e) =>
                                void handleUpdateExercise(ex.id, {
                                  name: e.target.value,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[var(--fg-muted)]">
                            Activity Type
                            <select
                              value={ex.category ?? "strength"}
                              onChange={(e) =>
                                void handleUpdateExercise(ex.id, {
                                  category: e.target.value as ActivityCategory,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]"
                            >
                              <option value="strength">
                                Strength &amp; Resistance
                              </option>
                              <option value="mobility">
                                Mobility &amp; Stretch
                              </option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1 text-[var(--fg-muted)]">
                            Muscle Group
                            <select
                              value={ex.muscleGroup}
                              onChange={(e) =>
                                void handleUpdateExercise(ex.id, {
                                  muscleGroup: e.target.value as MuscleGroup,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]"
                            >
                              {MUSCLE_GROUPS.map((g) => (
                                <option key={g} value={g}>
                                  {g}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="flex flex-col gap-1 text-[var(--fg-muted)]">
                            Unit
                            <select
                              value={ex.unit}
                              onChange={(e) =>
                                void handleUpdateExercise(ex.id, {
                                  unit: e.target.value as Unit,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]"
                            >
                              <option value="reps">Count (reps)</option>
                              <option value="sec">Timed hold (seconds)</option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1 text-[var(--fg-muted)] sm:col-span-2">
                            Target Muscles
                            <input
                              type="text"
                              value={ex.muscles}
                              onChange={(e) =>
                                void handleUpdateExercise(ex.id, {
                                  muscles: e.target.value,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[var(--fg-muted)] sm:col-span-2">
                            YouTube / Tutorial Resource URL
                            <input
                              type="url"
                              value={ex.videoUrl}
                              placeholder="https://www.youtube.com/watch?v=..."
                              onChange={(e) =>
                                void handleUpdateExercise(ex.id, {
                                  videoUrl: e.target.value,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[var(--fg-muted)] sm:col-span-2">
                            Quick Form Cues (separate tips with ;)
                            <input
                              type="text"
                              value={ex.cues.join("; ")}
                              onChange={(e) =>
                                void handleUpdateExercise(ex.id, {
                                  cues: e.target.value
                                    .split(";")
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Create Custom Activity Form */}
              <form
                onSubmit={(e) => void handleCreateCustom(e)}
                className="pt-3 border-t border-[var(--border)] space-y-2.5"
              >
                <div className="text-xs font-bold">
                  Create Custom Physical Activity
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Name (e.g., Jumping Jacks or Neck Rolls)"
                    className="px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs outline-none focus:border-[var(--brand)]"
                  />
                  <select
                    value={newCategory}
                    onChange={(e) =>
                      setNewCategory(e.target.value as ActivityCategory)
                    }
                    className="px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs outline-none focus:border-[var(--brand)]"
                  >
                    <option value="strength">Strength &amp; Resistance</option>
                    <option value="mobility">Mobility &amp; Stretch</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={newGroup}
                    onChange={(e) => setNewGroup(e.target.value as MuscleGroup)}
                    className="px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs outline-none focus:border-[var(--brand)]"
                  >
                    {MUSCLE_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value as Unit)}
                    className="px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs outline-none focus:border-[var(--brand)]"
                  >
                    <option value="reps">Count (reps)</option>
                    <option value="sec">Timed hold (seconds)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newMuscles}
                    onChange={(e) => setNewMuscles(e.target.value)}
                    placeholder="Target muscles (optional)"
                    className="px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs outline-none focus:border-[var(--brand)]"
                  />
                  <input
                    type="url"
                    value={newVideoUrl}
                    onChange={(e) => setNewVideoUrl(e.target.value)}
                    placeholder="YouTube / guide URL (optional)"
                    className="px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs outline-none focus:border-[var(--brand)]"
                  />
                </div>

                <input
                  type="text"
                  value={newCues}
                  onChange={(e) => setNewCues(e.target.value)}
                  placeholder="Quick form cues separated by ; (optional)"
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs outline-none focus:border-[var(--brand)]"
                />

                <div className="grid grid-cols-3 gap-2">
                  <label className="text-xs text-[var(--fg-muted)] flex flex-col gap-1">
                    Per break
                    <input
                      type="number"
                      min={1}
                      required
                      value={newPerBreak}
                      onChange={(e) =>
                        setNewPerBreak(
                          Math.max(1, parseInt(e.target.value, 10) || 1),
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs text-[var(--fg)] font-mono"
                    />
                  </label>
                  <label className="text-xs text-[var(--fg-muted)] flex flex-col gap-1">
                    Daily goal
                    <input
                      type="number"
                      min={1}
                      required
                      value={newDailyGoal}
                      onChange={(e) =>
                        setNewDailyGoal(
                          Math.max(1, parseInt(e.target.value, 10) || 1),
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs text-[var(--fg)] font-mono"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full py-1.5 px-3 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Custom</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ======================================================= */}
        {/* TAB 4: CUMULATIVE ACHIEVEMENTS, RECAPS & SHAREABLE CARD */}
        {/* ======================================================= */}
        {tab === "achievements" && (
          <AchievementsTab
            snapshot={snapshot}
            history={history}
            initialPeriod={achievementsInitialPeriod}
            cheeky={cheeky}
            onNotify={notify}
          />
        )}
      </main>

      {/* Initial Setup / Onboarding Wizard Modal */}
      {wizardOpen && (
        <OnboardingWizard
          snapshot={snapshot}
          isRerun={showWizard}
          onComplete={(msg) => {
            setShowWizard(false);
            setWizardDismissed(true);
            notify(msg);
          }}
          onSkip={() => {
            setShowWizard(false);
            setWizardDismissed(true);
          }}
        />
      )}

      {/* Exercise Form Guide & YouTube Video Modal */}
      <ExerciseGuideModal
        exercise={guideTarget}
        onClose={() => setGuideTarget(null)}
      />

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-full bg-[var(--fg)] text-[var(--bg)] text-xs font-semibold shadow-lg flex items-center gap-1.5 animate-pop-in max-w-[90vw]">
          <Check className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
