import type { Difficulty, Exercise, MuscleGroup, Unit } from "../types";

export interface LibraryExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  muscles: string;
  unit: Unit;
  colorKey: string;
  videoUrl: string;
  videoTitle: string;
  cues: string[];
  tiers: Record<Difficulty, { perBreak: number; dailyGoal: number }>;
}

export interface PresetPack {
  id: string;
  name: string;
  cheekySubtitle: string;
  politeSubtitle: string;
  badge: string;
  description: string;
  groups: MuscleGroup[];
  items: Array<{
    libId: string;
    overrides?: Partial<
      Record<Difficulty, { perBreak: number; dailyGoal: number }>
    >;
  }>;
}

export interface DifficultyMeta {
  id: Difficulty;
  name: string;
  cheekyTagline: string;
  politeTagline: string;
  summary: string;
}

export const MUSCLE_GROUPS: MuscleGroup[] = [
  "Upper",
  "Core",
  "Lower",
  "Posture",
];

export const COLOR_SWATCH: Record<string, string> = {
  coral: "#f97316",
  sky: "#0ea5e9",
  emerald: "#10b981",
  violet: "#8b5cf6",
  amber: "#f59e0b",
  teal: "#14b8a6",
};

export const GROUP_DEFAULT_COLOR: Record<MuscleGroup, string> = {
  Upper: "coral",
  Core: "sky",
  Lower: "emerald",
  Posture: "violet",
};

export const DIFFICULTY_TIERS: DifficultyMeta[] = [
  {
    id: "light",
    name: "Light",
    cheekyTagline: "Barely Sweating",
    politeTagline: "Desk Starter",
    summary: "~30–45s per break · Gentle, low-sweat habit builder",
  },
  {
    id: "medium",
    name: "Medium",
    cheekyTagline: "Respectable Human",
    politeTagline: "Daily Fit",
    summary: "~1–2m per break · Balanced daily strength & energy",
  },
  {
    id: "hard",
    name: "Hard",
    cheekyTagline: "Desk Olympian",
    politeTagline: "Athletic",
    summary: "~2–3m per break · High-volume daily challenge",
  },
];

export const EXERCISE_LIBRARY: Record<string, LibraryExercise> = {
  pushups: {
    id: "pushups",
    name: "Push-ups",
    muscleGroup: "Upper",
    muscles: "Chest, Triceps, Front Delts",
    unit: "reps",
    colorKey: "coral",
    videoUrl: "https://www.youtube.com/watch?v=IODxDxX7oi4",
    videoTitle: "The Perfect Push Up | Do it right!",
    cues: [
      "Keep a straight plank from head to heels — brace abs and glutes.",
      "Tuck elbows roughly 45° from your torso rather than flaring wide.",
      "Lower with control until elbows bend near 90°, then press cleanly up.",
    ],
    tiers: {
      light: { perBreak: 10, dailyGoal: 30 },
      medium: { perBreak: 20, dailyGoal: 50 },
      hard: { perBreak: 25, dailyGoal: 100 },
    },
  },
  squats: {
    id: "squats",
    name: "Bodyweight Squats",
    muscleGroup: "Lower",
    muscles: "Quads, Glutes, Hips",
    unit: "reps",
    colorKey: "emerald",
    videoUrl: "https://www.youtube.com/watch?v=P-yaD24bUE8",
    videoTitle: "Bodyweight Squat Tutorial - Proper Form",
    cues: [
      "Stand shoulder-width apart with toes slightly turned out and weight balanced over mid-foot.",
      "Sit hips back and down while tracking knees over toes (avoid caving inward).",
      "Keep chest proud and drive through full feet to stand tall.",
    ],
    tiers: {
      light: { perBreak: 10, dailyGoal: 30 },
      medium: { perBreak: 20, dailyGoal: 50 },
      hard: { perBreak: 30, dailyGoal: 120 },
    },
  },
  situps: {
    id: "situps",
    name: "Sit-ups",
    muscleGroup: "Core",
    muscles: "Upper & Mid Abs, Hip Flexors",
    unit: "reps",
    colorKey: "sky",
    videoUrl: "https://www.youtube.com/watch?v=pCX65Mtc_Kk",
    videoTitle: "How To Do a Sit Up Correctly",
    cues: [
      "Bend knees with feet flat; cross arms over chest or fingertips lightly by temples.",
      "Exhale as you curl up smoothly without yanking on your neck.",
      "Lower back down with control instead of flopping to the floor.",
    ],
    tiers: {
      light: { perBreak: 10, dailyGoal: 30 },
      medium: { perBreak: 20, dailyGoal: 50 },
      hard: { perBreak: 25, dailyGoal: 100 },
    },
  },
  bridge: {
    id: "bridge",
    name: "Glute Bridge Hold",
    muscleGroup: "Posture",
    muscles: "Glutes, Hamstrings, Lower Back",
    unit: "sec",
    colorKey: "violet",
    videoUrl: "https://www.youtube.com/watch?v=OUgsJ8-Vi0E",
    videoTitle: "How to Perform the Perfect Glute Bridge",
    cues: [
      "Lie on your back with knees bent and feet hip-width apart near your glutes.",
      "Drive through your heels until shoulders, hips, and knees form a straight line.",
      "Squeeze glutes and keep ribs tucked down — avoid overarching your lower back.",
    ],
    tiers: {
      light: { perBreak: 20, dailyGoal: 60 },
      medium: { perBreak: 30, dailyGoal: 90 },
      hard: { perBreak: 45, dailyGoal: 180 },
    },
  },
  chair_dips: {
    id: "chair_dips",
    name: "Chair / Bench Dips",
    muscleGroup: "Upper",
    muscles: "Triceps, Front Shoulders",
    unit: "reps",
    colorKey: "amber",
    videoUrl: "https://www.youtube.com/watch?v=AWz_7B1cch0",
    videoTitle: "How To Properly Do Tricep Chair Dips",
    cues: [
      "Use a sturdy non-rolling chair with hands shoulder-width on the edge.",
      "Keep shoulders pulled down away from ears and hips close to the seat.",
      "Lower to ~90° elbow bend (bend knees to scale down, straighten to scale up).",
    ],
    tiers: {
      light: { perBreak: 8, dailyGoal: 24 },
      medium: { perBreak: 15, dailyGoal: 45 },
      hard: { perBreak: 20, dailyGoal: 80 },
    },
  },
  superman: {
    id: "superman",
    name: "Superman Hold",
    muscleGroup: "Posture",
    muscles: "Upper & Lower Back, Glutes",
    unit: "sec",
    colorKey: "violet",
    videoUrl: "https://www.youtube.com/watch?v=ATly_pW0i6g",
    videoTitle: "How to do a Superman | The Right Way",
    cues: [
      "Lie face down with arms extended overhead and legs straight.",
      "Lift chest, arms, and thighs slightly by squeezing upper back and glutes.",
      "Look down at the floor for a neutral neck and breathe steadily.",
    ],
    tiers: {
      light: { perBreak: 20, dailyGoal: 60 },
      medium: { perBreak: 30, dailyGoal: 90 },
      hard: { perBreak: 45, dailyGoal: 180 },
    },
  },
  wall_angels: {
    id: "wall_angels",
    name: "Wall Angels",
    muscleGroup: "Posture",
    muscles: "Rear Delts, Mid-Back, Shoulder Mobility",
    unit: "reps",
    colorKey: "teal",
    videoUrl: "https://www.youtube.com/watch?v=1UU4VvklQ44",
    videoTitle: "How to Perform Wall Angel for Tight Upper Back",
    cues: [
      "Stand with heels ~6 inches from a wall; press tailbone, mid-back, and head lightly into it.",
      "Hold arms in a goalpost shape with elbows and backs of wrists touching the wall.",
      "Slide arms up and down slowly without letting your ribs flare off the wall.",
    ],
    tiers: {
      light: { perBreak: 10, dailyGoal: 30 },
      medium: { perBreak: 15, dailyGoal: 45 },
      hard: { perBreak: 20, dailyGoal: 60 },
    },
  },
  plank: {
    id: "plank",
    name: "Forearm Plank Hold",
    muscleGroup: "Core",
    muscles: "Deep Transverse Core, Shoulders",
    unit: "sec",
    colorKey: "teal",
    videoUrl: "https://www.youtube.com/watch?v=mH5Sfb_KTGg",
    videoTitle: "How to do a Forearm Plank | The Right Way",
    cues: [
      "Stack elbows directly under shoulders and press forearms firmly into the floor.",
      "Squeeze glutes and brace your core so hips stay level — no sagging or piking.",
      "Keep neck long looking between your hands and breathe calmly.",
    ],
    tiers: {
      light: { perBreak: 20, dailyGoal: 60 },
      medium: { perBreak: 30, dailyGoal: 90 },
      hard: { perBreak: 60, dailyGoal: 180 },
    },
  },
  bicycle_crunches: {
    id: "bicycle_crunches",
    name: "Bicycle Crunches",
    muscleGroup: "Core",
    muscles: "Obliques, Lower & Upper Abs",
    unit: "reps",
    colorKey: "amber",
    videoUrl: "https://www.youtube.com/watch?v=wpRI3xBhJmo",
    videoTitle: "How To Do A Bicycle Crunch | The Right Way",
    cues: [
      "Press lower back into the floor and lift shoulder blades slightly off the mat.",
      "Rotate your ribcage (not just elbows) smoothly toward the opposite knee.",
      "Extend the opposite leg low with control — slow reps hit harder.",
    ],
    tiers: {
      light: { perBreak: 12, dailyGoal: 36 },
      medium: { perBreak: 20, dailyGoal: 60 },
      hard: { perBreak: 30, dailyGoal: 120 },
    },
  },
  lunges: {
    id: "lunges",
    name: "Alternating Lunges",
    muscleGroup: "Lower",
    muscles: "Quads, Glutes, Hamstrings, Balance",
    unit: "reps",
    colorKey: "teal",
    videoUrl: "https://www.youtube.com/watch?v=tTej-ax9XiA",
    videoTitle: "Lunge, Alternating (Bodyweight Form)",
    cues: [
      "Step forward (or backward for gentler knees) with an upright torso.",
      "Lower until both knees approach 90°, front knee tracking over mid-foot.",
      "Push cleanly off the front heel to stand and alternate legs.",
    ],
    tiers: {
      light: { perBreak: 10, dailyGoal: 30 },
      medium: { perBreak: 16, dailyGoal: 48 },
      hard: { perBreak: 24, dailyGoal: 96 },
    },
  },
  wall_sit: {
    id: "wall_sit",
    name: "Wall Sit Hold",
    muscleGroup: "Lower",
    muscles: "Quad Endurance, Glutes",
    unit: "sec",
    colorKey: "sky",
    videoUrl: "https://www.youtube.com/watch?v=JaZNYM3zAP0",
    videoTitle: "How To Do a Wall Sit | The Right Way",
    cues: [
      "Slide down a flat wall until thighs are parallel to the floor (or slightly higher on Light).",
      "Keep shins vertical with knees directly over ankles — keep hands off thighs.",
      "Press lower back into the wall and breathe calmly through the burn.",
    ],
    tiers: {
      light: { perBreak: 20, dailyGoal: 60 },
      medium: { perBreak: 30, dailyGoal: 90 },
      hard: { perBreak: 60, dailyGoal: 180 },
    },
  },
  calf_raises: {
    id: "calf_raises",
    name: "Standing Calf Raises",
    muscleGroup: "Lower",
    muscles: "Calves, Ankle Stability, Circulation",
    unit: "reps",
    colorKey: "amber",
    videoUrl: "https://www.youtube.com/watch?v=k8ipHzKeAkQ",
    videoTitle: "Standing Calf Raises — Proper Form",
    cues: [
      "Stand tall hip-width apart (touch a desk or wall lightly for balance).",
      "Rise smoothly onto the balls of your feet and pause for 1 second at the top.",
      "Lower heels down with control — avoid bouncing.",
    ],
    tiers: {
      light: { perBreak: 15, dailyGoal: 45 },
      medium: { perBreak: 25, dailyGoal: 75 },
      hard: { perBreak: 35, dailyGoal: 140 },
    },
  },
  desk_pushups: {
    id: "desk_pushups",
    name: "Desk / Wall Push-ups",
    muscleGroup: "Upper",
    muscles: "Chest, Shoulders, Triceps (Low-Sweat)",
    unit: "reps",
    colorKey: "coral",
    videoUrl: "https://www.youtube.com/watch?v=vPojzSvc-58",
    videoTitle: "Push Up Using a Table or Desk (WFH Guide)",
    cues: [
      "Place hands slightly wider than shoulders on a sturdy desk edge or wall.",
      "Step feet back to form a straight diagonal plank with core braced.",
      "Lower chest toward the edge with elbows at 45° and press back smoothly.",
    ],
    tiers: {
      light: { perBreak: 10, dailyGoal: 30 },
      medium: { perBreak: 20, dailyGoal: 60 },
      hard: { perBreak: 30, dailyGoal: 100 },
    },
  },
  chair_squats: {
    id: "chair_squats",
    name: "Chair Sit-to-Stands",
    muscleGroup: "Lower",
    muscles: "Glutes, Quads (Office Friendly)",
    unit: "reps",
    colorKey: "emerald",
    videoUrl: "https://www.youtube.com/watch?v=qveKmiXEkIQ",
    videoTitle: "How to Do a Sit to Stand (Physical Therapists)",
    cues: [
      "Stand in front of a sturdy chair, feet shoulder-width apart.",
      "Hinge hips back, tap the seat lightly without plopping, and keep knees tracking straight.",
      "Drive through heels to stand tall and squeeze glutes at the top.",
    ],
    tiers: {
      light: { perBreak: 10, dailyGoal: 30 },
      medium: { perBreak: 15, dailyGoal: 50 },
      hard: { perBreak: 25, dailyGoal: 100 },
    },
  },
  doorway_stretch: {
    id: "doorway_stretch",
    name: "Doorway Chest Stretch",
    muscleGroup: "Posture",
    muscles: "Pecs, Front Shoulders, Desk Posture",
    unit: "sec",
    colorKey: "violet",
    videoUrl: "https://www.youtube.com/watch?v=jOdUiWMfWlw",
    videoTitle: "Doorway Chest Stretch — Two Ways (Pec Major & Minor)",
    cues: [
      "Place forearms on both sides of a doorway with elbows around shoulder height (90°).",
      "Step one foot gently forward until you feel a comfortable chest opening.",
      "Keep shoulders relaxed down away from ears — no pinching in the shoulder joint.",
    ],
    tiers: {
      light: { perBreak: 20, dailyGoal: 60 },
      medium: { perBreak: 30, dailyGoal: 90 },
      hard: { perBreak: 45, dailyGoal: 135 },
    },
  },
};

export const PRESET_PACKS: PresetPack[] = [
  {
    id: "balanced",
    name: "Balanced Full-Body",
    cheekySubtitle: "The Anti-Prawn Special",
    politeSubtitle: "Recommended Default",
    badge: "Default",
    description:
      "Even mix of upper push, legs, core, and posterior-chain activation across the workday.",
    groups: ["Upper", "Lower", "Core", "Posture"],
    items: [
      { libId: "pushups" },
      { libId: "squats" },
      { libId: "situps" },
      { libId: "bridge" },
    ],
  },
  {
    id: "upper_posture",
    name: "Upper Body & Desk Posture",
    cheekySubtitle: "Undo the Keyboard Hunch",
    politeSubtitle: "Posture & Upper Push",
    badge: "Anti-Hunch",
    description:
      "Builds upper-body pressing strength while counteracting rounded shoulders and tech neck.",
    groups: ["Upper", "Posture"],
    items: [
      {
        libId: "pushups",
        overrides: { medium: { perBreak: 20, dailyGoal: 60 } },
      },
      { libId: "chair_dips" },
      { libId: "superman" },
      { libId: "wall_angels" },
    ],
  },
  {
    id: "core_spine",
    name: "Core & Spine Stability",
    cheekySubtitle: "Abs Over Emails",
    politeSubtitle: "Back-Friendly Core",
    badge: "Spine Care",
    description:
      "Strengthens deep trunk stabilizers, obliques, and glutes to support long desk sessions.",
    groups: ["Core", "Posture"],
    items: [
      { libId: "situps" },
      { libId: "plank" },
      { libId: "bridge" },
      { libId: "bicycle_crunches" },
    ],
  },
  {
    id: "lower_circulation",
    name: "Lower Body & Circulation",
    cheekySubtitle: "Remember You Have Legs",
    politeSubtitle: "Standing Leg Flow",
    badge: "No Floor",
    description:
      "Wakes up tight hips and sluggish legs with standing movements — no floor mat required.",
    groups: ["Lower"],
    items: [
      {
        libId: "squats",
        overrides: { medium: { perBreak: 20, dailyGoal: 60 } },
      },
      { libId: "lunges" },
      { libId: "wall_sit" },
      { libId: "calf_raises" },
    ],
  },
  {
    id: "office_mobility",
    name: "Office / No-Floor Mobility",
    cheekySubtitle: "Zero Floor, Zero Judgment",
    politeSubtitle: "Low-Sweat Office",
    badge: "Low-Sweat",
    description:
      "Work-clothes friendly routine using just a desk, chair, and doorway — zero floor contact.",
    groups: ["Upper", "Lower", "Posture"],
    items: [
      { libId: "desk_pushups" },
      {
        libId: "calf_raises",
        overrides: { hard: { perBreak: 35, dailyGoal: 120 } },
      },
      { libId: "chair_squats" },
      { libId: "doorway_stretch" },
    ],
  },
];

export const WEEKLY_SPLIT = [
  { day: "Mon", packId: "upper_posture" },
  { day: "Tue", packId: "lower_circulation" },
  { day: "Wed", packId: "core_spine" },
  { day: "Thu", packId: "upper_posture" },
  { day: "Fri", packId: "lower_circulation" },
  { day: "Sat", packId: "balanced" },
  { day: "Sun", packId: "office_mobility" },
];

export const CHEEKY_REMINDERS = [
  "Shrimp posture detected. Time to unfold!",
  "Your spine just filed an HR complaint.",
  "The chair has had custody of you long enough.",
  "Pay the Spine Tax — your lower back is begging.",
  "Mandatory human maintenance required.",
  "Warning: You are morphing into a decorative prawn.",
  "Uncurl that question-mark spine, legend.",
];

export const POLITE_REMINDERS = [
  "Time to stand up and move.",
  "Quick posture & movement break.",
  "Step away from the keyboard for a minute.",
];

export function getPostureRank(pct: number, cheeky: boolean): string {
  if (!cheeky) {
    if (pct >= 100) return "Daily Goal Complete";
    if (pct >= 70) return "Almost There";
    if (pct >= 35) return "On Track";
    if (pct > 0) return "Getting Started";
    return "Ready to Begin";
  }
  if (pct >= 100) return "Apex Upright Legend";
  if (pct >= 70) return "Spine Tax Collector";
  if (pct >= 35) return "Moderately Upright Human";
  if (pct > 0) return "Cautiously Uncurling";
  return "Certified Desk Prawn";
}

export function buildExerciseFromLib(
  libId: string,
  difficulty: Difficulty,
  overrides?: Partial<
    Record<Difficulty, { perBreak: number; dailyGoal: number }>
  >,
): Exercise {
  const lib = EXERCISE_LIBRARY[libId];
  const cfg = overrides?.[difficulty] ?? lib.tiers[difficulty];
  return {
    id: lib.id,
    name: lib.name,
    muscleGroup: lib.muscleGroup,
    muscles: lib.muscles,
    unit: lib.unit,
    perBreak: cfg.perBreak,
    dailyGoal: cfg.dailyGoal,
    colorKey: lib.colorKey,
    videoUrl: lib.videoUrl,
    videoTitle: lib.videoTitle,
    cues: [...lib.cues],
  };
}

export function buildPackExercises(
  packId: string,
  difficulty: Difficulty,
): Exercise[] {
  const pack = PRESET_PACKS.find((p) => p.id === packId) ?? PRESET_PACKS[0];
  return pack.items.map((item) =>
    buildExerciseFromLib(item.libId, difficulty, item.overrides),
  );
}

export function getExerciseVideoUrl(ex: {
  name: string;
  videoUrl?: string;
}): string {
  if (ex.videoUrl && ex.videoUrl.trim()) return ex.videoUrl.trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `how to do ${ex.name} proper form`,
  )}`;
}

export function formatMMSS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function formatAmount(amount: number, unit: Unit): string {
  return unit === "sec" ? `${amount}s` : `${amount}`;
}

export function formatUnitLabel(amount: number, unit: Unit): string {
  return unit === "sec" ? `${amount}s` : `${amount} reps`;
}
