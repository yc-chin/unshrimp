import type {
  ActivityCategory,
  DayWorkoutConfig,
  Difficulty,
  Exercise,
  MuscleGroup,
  Unit,
  WeekdayKey,
} from "../types";

export interface LibraryExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  category: ActivityCategory;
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
  category: ActivityCategory;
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

export interface RotationTemplate {
  id: string;
  name: string;
  cheekyTagline: string;
  politeTagline: string;
  description: string;
  days: Record<WeekdayKey, string>;
}

export interface DifficultyMeta {
  id: Difficulty;
  name: string;
  cheekyTagline: string;
  politeTagline: string;
  summary: string;
}

export const WEEKDAYS: WeekdayKey[] = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
];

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
    cheekyTagline: "Delicate Cocktail Shrimp",
    politeTagline: "Desk Starter",
    summary: "~30–45s per break · Gentle, low-sweat crustacean rehab",
  },
  {
    id: "medium",
    name: "Medium",
    cheekyTagline: "Functional Vertebrate",
    politeTagline: "Daily Fit",
    summary: "~1–2m per break · Respectable daily strength & spine tax",
  },
  {
    id: "hard",
    name: "Hard",
    cheekyTagline: "Unhinged Desk Olympian",
    politeTagline: "Athletic",
    summary: "~2–3m per break · High-volume dominance over gravity",
  },
];

export const EXERCISE_LIBRARY: Record<string, LibraryExercise> = {
  // ===== STRENGTH & RESISTANCE =====
  pushups: {
    id: "pushups",
    name: "Push-ups",
    muscleGroup: "Upper",
    category: "strength",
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
    category: "strength",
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
    category: "strength",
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
    category: "strength",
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
    category: "strength",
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
    category: "strength",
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
  plank: {
    id: "plank",
    name: "Forearm Plank Hold",
    muscleGroup: "Core",
    category: "strength",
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
    category: "strength",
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
    category: "strength",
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
    category: "strength",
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
    category: "strength",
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
    category: "strength",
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
    category: "strength",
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

  // ===== MOBILITY & STRETCHING =====
  shoulder_shrugs: {
    id: "shoulder_shrugs",
    name: "Shoulder Shrugs & Rolls",
    muscleGroup: "Upper",
    category: "mobility",
    muscles: "Upper Traps, Shoulders, Neck Tension",
    unit: "reps",
    colorKey: "teal",
    videoUrl: "https://www.youtube.com/watch?v=JpaYwJLzElM",
    videoTitle: "Workstation Exercises | Neck & Shoulder Roll",
    cues: [
      "Sit or stand tall with arms relaxed loosely by your sides.",
      "Lift shoulders toward your ears on an inhale, then roll them back and down slowly.",
      "Complete half your reps rolling backward and half forward with an unclenched jaw.",
    ],
    tiers: {
      light: { perBreak: 10, dailyGoal: 30 },
      medium: { perBreak: 15, dailyGoal: 45 },
      hard: { perBreak: 20, dailyGoal: 80 },
    },
  },
  chin_tucks: {
    id: "chin_tucks",
    name: "Chin Tucks & Neck Reset",
    muscleGroup: "Posture",
    category: "mobility",
    muscles: "Deep Neck Flexors, Tech-Neck Relief",
    unit: "reps",
    colorKey: "violet",
    videoUrl: "https://www.youtube.com/watch?v=7rnlAVhAK-8",
    videoTitle: "Chin Tucks Sitting — Ask Doctor Jo",
    cues: [
      "Sit tall looking straight ahead (don't tilt your chin up or down).",
      "Gently glide your chin straight backward to make a light double chin, lengthening the back of your neck.",
      "Hold 3–5 seconds per rep, then relax smoothly.",
    ],
    tiers: {
      light: { perBreak: 8, dailyGoal: 24 },
      medium: { perBreak: 12, dailyGoal: 36 },
      hard: { perBreak: 15, dailyGoal: 60 },
    },
  },
  wrist_stretch: {
    id: "wrist_stretch",
    name: "Wrist & Forearm Stretch",
    muscleGroup: "Upper",
    category: "mobility",
    muscles: "Forearms, Wrist Flexors & Extensors (Typing Relief)",
    unit: "sec",
    colorKey: "teal",
    videoUrl: "https://www.youtube.com/watch?v=_uINTR_7X-g",
    videoTitle: "Wrist Extensor & Forearm Stretch",
    cues: [
      "Extend one arm straight ahead at shoulder height with elbow gently straight.",
      "Use your other hand to softly bend fingers down (and then back) until you feel a mild forearm stretch.",
      "Split the hold evenly across left and right wrists — never force into sharp pain.",
    ],
    tiers: {
      light: { perBreak: 20, dailyGoal: 60 },
      medium: { perBreak: 30, dailyGoal: 90 },
      hard: { perBreak: 45, dailyGoal: 135 },
    },
  },
  seated_twist: {
    id: "seated_twist",
    name: "Seated Thoracic Spine Twist",
    muscleGroup: "Core",
    category: "mobility",
    muscles: "Mid-Back Rotation, Ribcage, Spine",
    unit: "sec",
    colorKey: "sky",
    videoUrl: "https://www.youtube.com/watch?v=pLerj04KsHw",
    videoTitle: "Seated Thoracic Rotation for Spine Flexibility",
    cues: [
      "Sit tall near the front of your chair with feet flat and hips facing forward.",
      "Exhale as you gently rotate your upper back and ribs to one side (light hand on backrest).",
      "Hold half the time on each side — rotate from the mid-back, not by yanking your lower back.",
    ],
    tiers: {
      light: { perBreak: 20, dailyGoal: 60 },
      medium: { perBreak: 30, dailyGoal: 90 },
      hard: { perBreak: 45, dailyGoal: 135 },
    },
  },
  seated_cat_cow: {
    id: "seated_cat_cow",
    name: "Seated Cat-Cow Stretch",
    muscleGroup: "Posture",
    category: "mobility",
    muscles: "Full Spine Mobility, Lower Back, Chest",
    unit: "reps",
    colorKey: "violet",
    videoUrl: "https://www.youtube.com/watch?v=7Tnyx5hkFwA",
    videoTitle: "Seated Cat Cow Exercise: Great Computer Break",
    cues: [
      "Sit tall away from the backrest with hands resting on your knees.",
      "Inhale: lift chest forward, roll shoulders back, and gently arch your upper back (Cow).",
      "Exhale: tuck chin slightly and round your spine smoothly toward the backrest (Cat).",
    ],
    tiers: {
      light: { perBreak: 8, dailyGoal: 24 },
      medium: { perBreak: 12, dailyGoal: 36 },
      hard: { perBreak: 16, dailyGoal: 64 },
    },
  },
  figure4_stretch: {
    id: "figure4_stretch",
    name: "Seated Figure-4 Glute Stretch",
    muscleGroup: "Lower",
    category: "mobility",
    muscles: "Glutes, Piriformis, Outer Hips",
    unit: "sec",
    colorKey: "emerald",
    videoUrl: "https://www.youtube.com/watch?v=2E8WWX4cOc4",
    videoTitle: "Seated Figure Four Stretch for Piriformis",
    cues: [
      "Sit upright in your chair and rest one ankle across the opposite knee (making a '4').",
      "Keep your spine tall and hinge gently forward at the hips until you feel a deep glute stretch.",
      "Switch sides halfway through the timer and breathe into tight hips.",
    ],
    tiers: {
      light: { perBreak: 20, dailyGoal: 60 },
      medium: { perBreak: 30, dailyGoal: 90 },
      hard: { perBreak: 45, dailyGoal: 135 },
    },
  },
  hip_flexor_stretch: {
    id: "hip_flexor_stretch",
    name: "Standing Hip Flexor Stretch",
    muscleGroup: "Lower",
    category: "mobility",
    muscles: "Hip Flexors, Psoas, Front Thighs",
    unit: "sec",
    colorKey: "sky",
    videoUrl: "https://www.youtube.com/watch?v=tsGPYSQbZx4",
    videoTitle: "Hip Flexor Stretch Lunge Position — Ask Doctor Jo",
    cues: [
      "Take a split-stance step back behind your chair (rest one hand on desk for balance).",
      "Tuck your tailbone slightly under and squeeze the back glute to open the front of that hip.",
      "Hold upright (avoid arching your lower back), switching sides halfway through.",
    ],
    tiers: {
      light: { perBreak: 20, dailyGoal: 60 },
      medium: { perBreak: 30, dailyGoal: 90 },
      hard: { perBreak: 45, dailyGoal: 135 },
    },
  },
  wall_angels: {
    id: "wall_angels",
    name: "Wall Angels",
    muscleGroup: "Posture",
    category: "mobility",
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
  doorway_stretch: {
    id: "doorway_stretch",
    name: "Doorway Chest Stretch",
    muscleGroup: "Posture",
    category: "mobility",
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
  // Strength & Resistance
  {
    id: "balanced",
    name: "Balanced Full-Body",
    category: "strength",
    cheekySubtitle: "The Anti-Prawn Protocol",
    politeSubtitle: "Recommended Default",
    badge: "Strength",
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
    category: "strength",
    cheekySubtitle: "Evict the Quasimodo",
    politeSubtitle: "Posture & Upper Push",
    badge: "Strength",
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
    category: "strength",
    cheekySubtitle: "Six-Pack Under a Button-Down",
    politeSubtitle: "Back-Friendly Core",
    badge: "Strength",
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
    category: "strength",
    cheekySubtitle: "Proof of Leg Ownership",
    politeSubtitle: "Standing Leg Flow",
    badge: "Strength",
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
    name: "Office / No-Floor Strength",
    category: "strength",
    cheekySubtitle: "Zero Floor, Plausible Deniability",
    politeSubtitle: "Low-Sweat Office",
    badge: "Low-Sweat",
    description:
      "Work-clothes friendly strength routine using just a desk, chair, and doorway — zero floor contact.",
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

  // Mobility & Stretch
  {
    id: "desk_mobility",
    name: "Desk Mobility & Full-Body Stretch",
    category: "mobility",
    cheekySubtitle: "WD-40 For Your Skeleton",
    politeSubtitle: "Gentle Mobility Flow",
    badge: "Mobility",
    description:
      "Zero-sweat shoulder shrugs, chin tucks, spine twists, and chest opening to melt desk stiffness.",
    groups: ["Upper", "Core", "Posture"],
    items: [
      { libId: "shoulder_shrugs" },
      { libId: "chin_tucks" },
      { libId: "seated_twist" },
      { libId: "doorway_stretch" },
    ],
  },
  {
    id: "neck_wrist_relief",
    name: "Neck, Wrist & Hip Desk Relief",
    category: "mobility",
    cheekySubtitle: "Anti-Carpal-Tunnel Rehab",
    politeSubtitle: "Typing & Sitting Relief",
    badge: "Mobility",
    description:
      "Targeted stretches for heavy keyboard & chair days — wrists, spine cat-cow, tight glutes, and hip flexors.",
    groups: ["Upper", "Lower", "Posture"],
    items: [
      { libId: "wrist_stretch" },
      { libId: "seated_cat_cow" },
      { libId: "figure4_stretch" },
      { libId: "hip_flexor_stretch" },
    ],
  },
];

export const ROTATION_TEMPLATES: RotationTemplate[] = [
  {
    id: "strength_recovery",
    name: "Strength & Recovery Split",
    cheekyTagline: "Lift Heavy, Un-Creak Midweek",
    politeTagline: "Recommended Default",
    description:
      "Alternates upper, lower, core, and full-body strength with midweek and weekend mobility recovery.",
    days: {
      Mon: "upper_posture",
      Tue: "lower_circulation",
      Wed: "desk_mobility",
      Thu: "core_spine",
      Fri: "balanced",
      Sat: "neck_wrist_relief",
      Sun: "desk_mobility",
    },
  },
  {
    id: "alternating_mix",
    name: "Strength + Stretch Alternating",
    cheekyTagline: "One Day Spicy, One Day Bendy",
    politeTagline: "Every-Other-Day Recovery",
    description:
      "Alternates strength days (Mon/Wed/Fri) with pure mobility & desk-relief stretches (Tue/Thu/Weekend).",
    days: {
      Mon: "balanced",
      Tue: "desk_mobility",
      Wed: "upper_posture",
      Thu: "neck_wrist_relief",
      Fri: "lower_circulation",
      Sat: "desk_mobility",
      Sun: "neck_wrist_relief",
    },
  },
  {
    id: "office_zero_sweat",
    name: "Zero-Sweat Office Week",
    cheekyTagline: "Button-Down Approved",
    politeTagline: "No-Floor All Week",
    description:
      "Standing/desk-friendly resistance paired with seated stretches — never touch the office carpet.",
    days: {
      Mon: "office_mobility",
      Tue: "desk_mobility",
      Wed: "office_mobility",
      Thu: "neck_wrist_relief",
      Fri: "office_mobility",
      Sat: "balanced",
      Sun: "desk_mobility",
    },
  },
  {
    id: "pure_mobility",
    name: "Pure Mobility & Anti-Stiffness",
    cheekyTagline: "Maximum Limber Noodle",
    politeTagline: "Stretch-First Routine",
    description:
      "Gentle daily stretching and joint mobility for shoulders, neck, wrists, spine, and hips.",
    days: {
      Mon: "desk_mobility",
      Tue: "neck_wrist_relief",
      Wed: "desk_mobility",
      Thu: "neck_wrist_relief",
      Fri: "desk_mobility",
      Sat: "office_mobility",
      Sun: "desk_mobility",
    },
  },
];

export const ABSURD_NEWS_TICKER = [
  "BREAKING: Local L4 vertebra files paperwork for legal emancipation.",
  "MEMO FROM YOUR KNEES: Remember us? We used to walk places.",
  "URGENT: Scans indicate you are currently 73% cocktail prawn by volume.",
  "HR BULLETIN: Folding into a cashew is not a leadership competency.",
  "SCIENCE FACT: Doing 20 squats deeply confuses your ergonomic swivel chair.",
  "ALERT: Your chin has crossed into a different postal code than your torso.",
  "REPORT: Local chiropractor just upgraded his yacht after seeing your posture.",
  "NOTICE: Gravity has held an undefeated streak against your shoulders since 9 AM.",
  "PSA: Your skeleton is trapped in a chair-shaped prison. Negotiate its release.",
  "UPDATE: Marine biologists have officially classified your desk posture as 'benthic'.",
];

export const CHEEKY_REMINDERS = [
  "CODE PRAWN: Uncurl immediately or we notify your chiropractor.",
  "Your spine has assumed the geometry of a butter croissant. Stand up.",
  "HR summoned you for unlawful impersonation of a shrimp.",
  "The Ergonomic Police have surrounded your swivel chair.",
  "Your hip flexors just left a scathing 1-star Yelp review.",
  "Step away from the glowing rectangle, boneless one.",
  "Spine Tax overdue! Pay in reps before your neck becomes purely decorative.",
  "WARNING: Prolonged desk gremlinry may trigger spontaneous shell growth.",
  "Your chair has filed a restraining order. Please vacate.",
  "Mandatory bipedalism audit! Prove you still own two functioning legs.",
];

export const POLITE_REMINDERS = [
  "Time to stand up and move.",
  "Quick posture & movement break.",
  "Step away from the keyboard for a minute.",
];

export const CHEEKY_LOG_REACTIONS = [
  "Gravity is visibly sweating right now.",
  "Your chiropractor just cancelled his boat order.",
  "Your swivel chair is trembling in fear.",
  "Exoskeleton shedding at 400% efficiency.",
  "Local vertebrae are throwing a tiny parade.",
  "Marine biologists are baffled by your sudden verticality.",
  "The desk gremlin inside you just lost 25 HP.",
  "Spine Tax receipt issued. Keep it up, vertebrate.",
];

export function getPostureRank(pct: number, cheeky: boolean): string {
  if (!cheeky) {
    if (pct >= 100) return "Daily Goal Complete";
    if (pct >= 70) return "Almost There";
    if (pct >= 35) return "On Track";
    if (pct > 0) return "Getting Started";
    return "Ready to Begin";
  }
  if (pct >= 100) return "Apex Upright Demigod (HR Is Concerned)";
  if (pct >= 80) return "Vertical Corporate Anomaly";
  if (pct >= 60) return "Senior Spine Tax Auditor";
  if (pct >= 40) return "Legally Distinct From A Prawn";
  if (pct >= 20) return "Semi-Bipedal Keyboard Gremlin";
  if (pct > 0) return "Suspiciously Curved Intern";
  return "Sentient Croissant (Level 0)";
}

export interface SpineDiagnostics {
  curvatureDeg: number;
  geometryLabel: string;
  prawnRiskPct: number;
  chiroYachtFundUsd: number;
  stampText: string;
  stampTone: "danger" | "warning" | "success";
}

export function getSpineDiagnostics(pct: number): SpineDiagnostics {
  const clamped = Math.max(0, Math.min(100, pct));
  const curvatureDeg = Math.round(94 * (1 - clamped / 100));
  const prawnRiskPct = Math.max(1, Math.round(99 - clamped * 0.98));
  const chiroYachtFundUsd = Math.round((4800 * (100 - clamped)) / 100);

  if (clamped >= 100) {
    return {
      curvatureDeg: 0,
      geometryLabel: "Absolute Pipe (|)",
      prawnRiskPct: 0,
      chiroYachtFundUsd: 0,
      stampText: "CERTIFIED VERTEBRATE",
      stampTone: "success",
    };
  }
  if (clamped >= 60) {
    return {
      curvatureDeg,
      geometryLabel: "Italic I (I)",
      prawnRiskPct,
      chiroYachtFundUsd,
      stampText: "UNSHRIMPING",
      stampTone: "success",
    };
  }
  if (clamped >= 25) {
    return {
      curvatureDeg,
      geometryLabel: "Semicolon (;)",
      prawnRiskPct,
      chiroYachtFundUsd,
      stampText: "MILDLY CURVED",
      stampTone: "warning",
    };
  }
  return {
    curvatureDeg,
    geometryLabel: "Question Mark (?)",
    prawnRiskPct,
    chiroYachtFundUsd,
    stampText: "CRITICAL PRAWN",
    stampTone: "danger",
  };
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
    category: lib.category,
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

export function buildDayConfig(
  packId: string,
  difficulty: Difficulty,
): DayWorkoutConfig {
  const pack = PRESET_PACKS.find((p) => p.id === packId) ?? PRESET_PACKS[0];
  return {
    label: pack.name,
    packId: pack.id,
    difficulty,
    exercises: buildPackExercises(pack.id, difficulty),
  };
}

export function buildRotationSchedule(
  templateId: string,
  difficulty: Difficulty,
): Record<WeekdayKey, DayWorkoutConfig> {
  const tpl =
    ROTATION_TEMPLATES.find((t) => t.id === templateId) ??
    ROTATION_TEMPLATES[0];
  const out = {} as Record<WeekdayKey, DayWorkoutConfig>;
  for (const day of WEEKDAYS) {
    out[day] = buildDayConfig(tpl.days[day], difficulty);
  }
  return out;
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
