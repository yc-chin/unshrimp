export type MuscleGroup = "Upper" | "Core" | "Lower" | "Posture";
export type Unit = "reps" | "sec";
export type Difficulty = "light" | "medium" | "hard";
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
  muscles: string;
  unit: Unit;
  perBreak: number;
  dailyGoal: number;
  colorKey: string;
  videoUrl: string;
  videoTitle: string;
  cues: string[];
}

export interface ActivityLog {
  id: string;
  exerciseId: string;
  exerciseName: string;
  unit: Unit;
  amount: number;
  time: string;
  timestamp: number;
}

export interface DayRecord {
  date: string;
  logs: ActivityLog[];
  breaksTaken: number;
  snoozed: number;
  skipped: number;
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
  today: DayRecord;
  recentDays: DaySummary[];
  streakDays: number;
  overallPct: number;
  mode: TimerMode;
  secondsRemaining: number;
  breakElapsedSeconds: number;
  suggestedExerciseId: string | null;
  roastSeed: number;
  autostartEnabled: boolean;
  idleSeconds: number;
}
