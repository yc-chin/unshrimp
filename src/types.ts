export type MuscleGroup = "Upper" | "Core" | "Lower" | "Posture";
export type ActivityCategory = "strength" | "mobility";
export type Unit = "reps" | "sec";
export type Difficulty = "light" | "medium" | "hard";
export type WeekdayKey = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
export type PopupCorner =
  | "bottom-right"
  | "top-right"
  | "bottom-left"
  | "top-left";
export type TimerMode =
  | "working"
  | "snoozed"
  | "paused"
  | "reminding"
  | "breaking";

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  category: ActivityCategory;
  muscles: string;
  unit: Unit;
  perBreak: number;
  dailyGoal: number;
  colorKey: string;
  videoUrl: string;
  videoTitle: string;
  cues: string[];
}

export interface DayWorkoutConfig {
  label: string;
  packId?: string | null;
  difficulty: Difficulty;
  exercises: Exercise[];
}

export interface ActivityLog {
  id: string;
  exerciseId: string;
  exerciseName: string;
  unit: Unit;
  amount: number;
  time: string;
  timestamp: number;
  category?: ActivityCategory | null;
}

export interface DayRecord {
  date: string;
  logs: ActivityLog[];
  breaksTaken: number;
  snoozed: number;
  skipped: number;
  fullCrown?: boolean;
}

export interface Settings {
  workIntervalMin: number;
  snoozeMin: number;
  popupCorner: PopupCorner;
  soundEnabled: boolean;
  idleResetEnabled: boolean;
  idleThresholdMin: number;
  weeklyRotation: boolean;
  cheekyMode: boolean;
  autostartInitialized: boolean;
  floatingPillEnabled: boolean;
  pillPosition?: [number, number] | null;
  onboardingCompleted: boolean;
  updateChecksEnabled: boolean;
  dismissedUpdateVersion?: string | null;
  dismissedRecapKey?: string | null;
}

export interface ActivePreset {
  packId: string;
  difficulty: Difficulty;
  customized: boolean;
  lastRotationDate?: string | null;
}

export interface DaySummary {
  date: string;
  label: string;
  breaksTaken: number;
  totalEntries: number;
  goalPct: number;
  isToday: boolean;
}

export interface RuntimeSnapshot {
  settings: Settings;
  activePreset: ActivePreset;
  exercises: Exercise[];
  weeklySchedule: Record<string, DayWorkoutConfig>;
  activeRotationId: string | null;
  todayWeekday: WeekdayKey;
  today: DayRecord;
  recentDays: DaySummary[];
  streakDays: number;
  weeklyStreakWeeks: number;
  thisWeekActiveDays: number;
  fullSpineCrowns: number;
  overallPct: number;
  mode: TimerMode;
  secondsRemaining: number;
  breakElapsedSeconds: number;
  suggestedExerciseId: string | null;
  roastSeed: number;
  autostartEnabled: boolean;
  idleSeconds: number;
  appVersion: string;
  platformOs: string;
  platformArch: string;
}

export type RecapPeriod =
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "this_year"
  | "all_time";

export type ShareAspectRatio = "square" | "landscape" | "portrait";
export type ShareCardTheme = "crustacean" | "clean";

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseUrl: string;
  downloadUrl: string;
  assetName: string | null;
  platformLabel: string;
  publishedAt: string | null;
  highlights: string[];
}
