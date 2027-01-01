import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { buildPackExercises, buildRotationSchedule } from "../data/presets";
import type {
  ActivePreset,
  DayRecord,
  DayWorkoutConfig,
  Difficulty,
  Exercise,
  RuntimeSnapshot,
  Settings,
  WeekdayKey,
} from "../types";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriRuntime()) {
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

// Lightweight browser fallback so `npm run dev` also works outside Tauri
let browserMockState: RuntimeSnapshot | null = null;
const browserListeners = new Set<(snap: RuntimeSnapshot) => void>();

function getBrowserWeekday(): WeekdayKey {
  const days: WeekdayKey[] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return days[new Date().getDay()];
}

function ensureBrowserMock(): RuntimeSnapshot {
  if (browserMockState) return browserMockState;
  const exercises = buildPackExercises("balanced", "medium");
  const today = new Date().toISOString().slice(0, 10);
  browserMockState = {
    settings: {
      workIntervalMin: 45,
      snoozeMin: 10,
      popupCorner: "bottom-right",
      soundEnabled: true,
      idleResetEnabled: true,
      idleThresholdMin: 5,
      weeklyRotation: false,
      cheekyMode: true,
      autostartInitialized: true,
      floatingPillEnabled: true,
      pillPosition: null,
      onboardingCompleted: false,
      updateChecksEnabled: true,
      dismissedUpdateVersion: null,
      dismissedRecapKey: null,
    },
    activePreset: {
      packId: "balanced",
      difficulty: "medium",
      customized: false,
      lastRotationDate: today,
    },
    exercises,
    weeklySchedule: buildRotationSchedule("strength_recovery", "medium"),
    activeRotationId: "strength_recovery",
    todayWeekday: getBrowserWeekday(),
    today: {
      date: today,
      logs: [],
      breaksTaken: 0,
      snoozed: 0,
      skipped: 0,
      fullCrown: false,
    },
    recentDays: [
      {
        date: today,
        label: "Today",
        breaksTaken: 0,
        totalEntries: 0,
        goalPct: 0,
        isToday: true,
      },
    ],
    streakDays: 0,
    weeklyStreakWeeks: 0,
    thisWeekActiveDays: 0,
    fullSpineCrowns: 0,
    overallPct: 0,
    mode: "working",
    secondsRemaining: 45 * 60,
    breakElapsedSeconds: 0,
    suggestedExerciseId: exercises[0]?.id ?? null,
    roastSeed: 0,
    autostartEnabled: true,
    idleSeconds: 0,
    appVersion: "0.5.0",
    platformOs: "linux",
    platformArch: "x86_64",
  };
  return browserMockState;
}

function recalcBrowserMock(s: RuntimeSnapshot): RuntimeSnapshot {
  const doneMap = new Map<string, number>();
  for (const log of s.today.logs) {
    doneMap.set(log.exerciseId, (doneMap.get(log.exerciseId) ?? 0) + log.amount);
  }
  const sum = s.exercises.reduce((acc, ex) => {
    const done = doneMap.get(ex.id) ?? 0;
    return acc + Math.min(1, done / Math.max(1, ex.dailyGoal));
  }, 0);
  s.overallPct = s.exercises.length
    ? Math.round((sum / s.exercises.length) * 100)
    : 0;
  const sorted = [...s.exercises].sort((a, b) => {
    const ra = (doneMap.get(a.id) ?? 0) / Math.max(1, a.dailyGoal);
    const rb = (doneMap.get(b.id) ?? 0) / Math.max(1, b.dailyGoal);
    return ra - rb;
  });
  s.suggestedExerciseId = sorted[0]?.id ?? null;
  const clone = structuredClone(s);
  browserListeners.forEach((cb) => cb(clone));
  return clone;
}

export const api = {
  async getState(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("get_state");
    return structuredClone(ensureBrowserMock());
  },
  async triggerReminder(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("trigger_reminder");
    const s = ensureBrowserMock();
    s.mode = "reminding";
    s.roastSeed += 1;
    return recalcBrowserMock(s);
  },
  async startBreak(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("start_break");
    const s = ensureBrowserMock();
    s.mode = "breaking";
    s.breakElapsedSeconds = 0;
    return recalcBrowserMock(s);
  },
  async acceptBreak(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("accept_break");
    return this.startBreak();
  },
  async snoozeBreak(minutes?: number): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("snooze_break", {
        minutes: minutes ?? null,
      });
    const s = ensureBrowserMock();
    s.today.snoozed += 1;
    s.mode = "snoozed";
    s.secondsRemaining = (minutes ?? s.settings.snoozeMin) * 60;
    return recalcBrowserMock(s);
  },
  async skipBreak(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("skip_break");
    const s = ensureBrowserMock();
    s.today.skipped += 1;
    s.mode = "working";
    s.secondsRemaining = s.settings.workIntervalMin * 60;
    return recalcBrowserMock(s);
  },
  async finishBreak(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("finish_break");
    const s = ensureBrowserMock();
    s.today.breaksTaken += 1;
    s.mode = "working";
    s.breakElapsedSeconds = 0;
    s.secondsRemaining = s.settings.workIntervalMin * 60;
    return recalcBrowserMock(s);
  },
  async togglePause(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("toggle_pause");
    const s = ensureBrowserMock();
    s.mode = s.mode === "paused" ? "working" : "paused";
    return recalcBrowserMock(s);
  },
  async resetTimer(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("reset_timer");
    const s = ensureBrowserMock();
    s.mode = "working";
    s.secondsRemaining = s.settings.workIntervalMin * 60;
    return recalcBrowserMock(s);
  },
  async logActivity(
    exerciseId: string,
    amount: number,
  ): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("log_activity", { exerciseId, amount });
    const s = ensureBrowserMock();
    const ex = s.exercises.find((e) => e.id === exerciseId);
    if (ex) {
      s.today.logs.unshift({
        id: String(Date.now()),
        exerciseId: ex.id,
        exerciseName: ex.name,
        unit: ex.unit,
        amount,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        timestamp: Date.now(),
      });
    }
    return recalcBrowserMock(s);
  },
  async deleteLog(logId: string): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("delete_log", { logId });
    const s = ensureBrowserMock();
    s.today.logs = s.today.logs.filter((l) => l.id !== logId);
    return recalcBrowserMock(s);
  },
  async clearTodayLogs(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime()) return invoke<RuntimeSnapshot>("clear_today_logs");
    const s = ensureBrowserMock();
    s.today.logs = [];
    s.today.breaksTaken = 0;
    s.today.snoozed = 0;
    s.today.skipped = 0;
    return recalcBrowserMock(s);
  },
  async updateSettings(settings: Settings): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("update_settings", { settings });
    const s = ensureBrowserMock();
    s.settings = { ...settings };
    return recalcBrowserMock(s);
  },
  async saveExercises(
    exercises: Exercise[],
    activePreset?: ActivePreset,
  ): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("save_exercises", {
        exercises,
        activePreset: activePreset ?? null,
      });
    const s = ensureBrowserMock();
    s.exercises = exercises;
    if (activePreset) s.activePreset = activePreset;
    else s.activePreset.customized = true;
    return recalcBrowserMock(s);
  },
  async applyPreset(
    packId: string,
    difficulty: Difficulty,
    merge: boolean,
  ): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("apply_preset", {
        packId,
        difficulty,
        merge,
      });
    const s = ensureBrowserMock();
    const list = buildPackExercises(packId, difficulty);
    if (merge) {
      for (const ex of list) {
        if (!s.exercises.some((e) => e.id === ex.id)) s.exercises.push(ex);
      }
      s.activePreset.customized = true;
    } else {
      s.settings.weeklyRotation = false;
      s.exercises = list;
      s.activePreset = { packId, difficulty, customized: false };
    }
    return recalcBrowserMock(s);
  },
  async applyRotationTemplate(
    templateId: string,
    difficulty: Difficulty,
  ): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("apply_rotation_template", {
        templateId,
        difficulty,
      });
    const s = ensureBrowserMock();
    s.weeklySchedule = buildRotationSchedule(templateId, difficulty);
    s.activeRotationId = templateId;
    s.settings.weeklyRotation = true;
    const todayCfg = s.weeklySchedule[s.todayWeekday];
    if (todayCfg) s.exercises = todayCfg.exercises;
    return recalcBrowserMock(s);
  },
  async saveDaySchedule(
    day: WeekdayKey,
    config: DayWorkoutConfig,
  ): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("save_day_schedule", { day, config });
    const s = ensureBrowserMock();
    s.weeklySchedule[day] = config;
    s.activeRotationId = null;
    s.settings.weeklyRotation = true;
    if (day === s.todayWeekday) {
      s.exercises = config.exercises;
    }
    return recalcBrowserMock(s);
  },
  async completeOnboarding(params: {
    settings: Settings;
    autostartEnabled: boolean;
    setupMode: "single" | "weekly";
    packId?: string | null;
    rotationTemplateId?: string | null;
    difficulty: Difficulty;
  }): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("complete_onboarding", {
        settings: params.settings,
        autostartEnabled: params.autostartEnabled,
        setupMode: params.setupMode,
        packId: params.packId ?? null,
        rotationTemplateId: params.rotationTemplateId ?? null,
        difficulty: params.difficulty,
      });
    const s = ensureBrowserMock();
    s.settings = { ...params.settings, onboardingCompleted: true };
    s.autostartEnabled = params.autostartEnabled;
    if (params.setupMode === "weekly") {
      const tpl = params.rotationTemplateId ?? "strength_recovery";
      s.weeklySchedule = buildRotationSchedule(tpl, params.difficulty);
      s.activeRotationId = tpl;
      s.settings.weeklyRotation = true;
      s.exercises = s.weeklySchedule[s.todayWeekday].exercises;
    } else {
      const pid = params.packId ?? "balanced";
      s.settings.weeklyRotation = false;
      s.exercises = buildPackExercises(pid, params.difficulty);
      s.activePreset = {
        packId: pid,
        difficulty: params.difficulty,
        customized: false,
      };
    }
    s.secondsRemaining = s.settings.workIntervalMin * 60;
    return recalcBrowserMock(s);
  },
  async resizePopup(height: number): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("resize_popup", { height });
    }
  },
  async openDashboard(): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("open_dashboard");
    }
  },
  async setAutostart(enabled: boolean): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("set_autostart", { enabled });
    const s = ensureBrowserMock();
    s.autostartEnabled = enabled;
    return recalcBrowserMock(s);
  },
  async toggleFloatingPill(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("toggle_floating_pill");
    const s = ensureBrowserMock();
    s.settings.floatingPillEnabled = !s.settings.floatingPillEnabled;
    return recalcBrowserMock(s);
  },
  async resetPillPosition(): Promise<RuntimeSnapshot> {
    if (isTauriRuntime())
      return invoke<RuntimeSnapshot>("reset_pill_position");
    const s = ensureBrowserMock();
    s.settings.pillPosition = null;
    s.settings.floatingPillEnabled = true;
    return recalcBrowserMock(s);
  },
  async getHistory(): Promise<Record<string, DayRecord>> {
    if (isTauriRuntime()) {
      return invoke<Record<string, DayRecord>>("get_history");
    }
    const s = ensureBrowserMock();
    return { [s.today.date]: structuredClone(s.today) };
  },
  async saveRecapPng(filename: string, dataUrl: string): Promise<string> {
    const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
    if (isTauriRuntime()) {
      return invoke<string>("save_recap_png", {
        filename,
        pngBase64: base64,
      });
    }
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename.endsWith(".png") ? filename : `${filename}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return link.download;
  },
  async revealSavedFile(path: string): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("reveal_saved_file", { path });
    }
  },
  async subscribeState(
    handler: (snap: RuntimeSnapshot) => void,
  ): Promise<UnlistenFn> {
    if (isTauriRuntime()) {
      return listen<RuntimeSnapshot>("state-changed", (event) => {
        handler(event.payload);
      });
    }
    browserListeners.add(handler);
    return () => {
      browserListeners.delete(handler);
    };
  },
  async subscribeChime(
    handler: (kind: "reminder" | "complete") => void,
  ): Promise<UnlistenFn> {
    if (isTauriRuntime()) {
      return listen<string>("play-chime", (event) => {
        handler(event.payload === "complete" ? "complete" : "reminder");
      });
    }
    return () => {};
  },
};
