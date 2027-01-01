import { EXERCISE_LIBRARY } from "../data/presets";
import type {
  ActivityCategory,
  DayRecord,
  Exercise,
  RecapPeriod,
  Unit,
} from "../types";

export interface ExerciseAggregate {
  id: string;
  name: string;
  unit: Unit;
  category: ActivityCategory;
  total: number;
  sessions: number;
}

export interface EquivalenceCard {
  id: string;
  categoryLabel: string;
  headline: string;
  metricBadge: string;
  cheekyText: string;
  politeText: string;
  basisNote: string;
}

export interface PeriodStats {
  period: RecapPeriod;
  periodLabel: string;
  dateRangeLabel: string;
  activeDays: number;
  totalBreaks: number;
  fullCrowns: number;
  totalReps: number;
  strengthReps: number;
  mobilityReps: number;
  totalHoldSec: number;
  strengthHoldSec: number;
  mobilityHoldSec: number;
  exerciseTotals: ExerciseAggregate[];
  equivalences: EquivalenceCard[];
  rankCheeky: string;
  rankPolite: string;
}

export interface AchievementBadge {
  id: string;
  titleCheeky: string;
  titlePolite: string;
  description: string;
  currentValue: number;
  unitLabel: string;
  tierName: string;
  tierIndex: number; // 0 = locked, 1 = Bronze, 2 = Silver, 3 = Gold, 4 = Apex
  nextThreshold: number | null;
  progressPct: number;
  thresholds: number[];
}

export interface PendingRecapTouchpoint {
  key: string;
  period: RecapPeriod;
  titleCheeky: string;
  titlePolite: string;
  summary: string;
}

export const RECAP_PERIODS: Array<{ id: RecapPeriod; label: string; shortLabel: string }> = [
  { id: "this_week", label: "This Week", shortLabel: "This Week" },
  { id: "last_week", label: "Last Week", shortLabel: "Last Week" },
  { id: "this_month", label: "This Month", shortLabel: "This Month" },
  { id: "last_month", label: "Last Month", shortLabel: "Last Month" },
  { id: "this_year", label: "This Year", shortLabel: "This Year" },
  { id: "all_time", label: "All-Time", shortLabel: "All-Time" },
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function startOfIsoWeek(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay(); // 0 = Sun .. 6 = Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diffToMon);
  return copy;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatMonthYear(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function getPeriodBounds(
  period: RecapPeriod,
  now: Date = new Date(),
): {
  startKey: string | null;
  endKey: string | null;
  periodLabel: string;
  dateRangeLabel: string;
} {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (period) {
    case "this_week": {
      const mon = startOfIsoWeek(today);
      const sun = addDays(mon, 6);
      return {
        startKey: toDateKey(mon),
        endKey: toDateKey(sun),
        periodLabel: "This Week",
        dateRangeLabel: `${formatShortDate(mon)} – ${formatShortDate(sun)}`,
      };
    }
    case "last_week": {
      const mon = addDays(startOfIsoWeek(today), -7);
      const sun = addDays(mon, 6);
      return {
        startKey: toDateKey(mon),
        endKey: toDateKey(sun),
        periodLabel: "Last Week",
        dateRangeLabel: `${formatShortDate(mon)} – ${formatShortDate(sun)}`,
      };
    }
    case "this_month": {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      const last = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      return {
        startKey: toDateKey(first),
        endKey: toDateKey(last),
        periodLabel: formatMonthYear(first),
        dateRangeLabel: `${formatShortDate(first)} – ${formatShortDate(last)}, ${first.getFullYear()}`,
      };
    }
    case "last_month": {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const last = new Date(today.getFullYear(), today.getMonth(), 0);
      return {
        startKey: toDateKey(first),
        endKey: toDateKey(last),
        periodLabel: formatMonthYear(first),
        dateRangeLabel: `${formatShortDate(first)} – ${formatShortDate(last)}, ${first.getFullYear()}`,
      };
    }
    case "this_year": {
      const first = new Date(today.getFullYear(), 0, 1);
      const last = new Date(today.getFullYear(), 11, 31);
      return {
        startKey: toDateKey(first),
        endKey: toDateKey(last),
        periodLabel: `${today.getFullYear()} Year in Review`,
        dateRangeLabel: `Jan 1 – Dec 31, ${today.getFullYear()}`,
      };
    }
    case "all_time":
    default:
      return {
        startKey: null,
        endKey: null,
        periodLabel: "All-Time Spine Record",
        dateRangeLabel: "Since day one",
      };
  }
}

export function formatDurationHuman(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMin = Math.floor(totalSeconds / 60);
  const remSec = totalSeconds % 60;
  if (totalMin < 60) {
    return remSec > 0 ? `${totalMin}m ${remSec}s` : `${totalMin}m`;
  }
  const hrs = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  return remMin > 0 ? `${hrs}h ${remMin}m` : `${hrs}h`;
}

export function formatCompactNumber(n: number): string {
  return n.toLocaleString("en-US");
}

function resolveLogCategory(
  exerciseId: string,
  explicitCategory: ActivityCategory | null | undefined,
  activeExercises: Exercise[],
): ActivityCategory {
  if (explicitCategory === "mobility" || explicitCategory === "strength") {
    return explicitCategory;
  }
  const active = activeExercises.find((e) => e.id === exerciseId);
  if (active) return active.category;
  const lib = EXERCISE_LIBRARY[exerciseId];
  if (lib) return lib.category;
  const lower = exerciseId.toLowerCase();
  if (
    lower.includes("stretch") ||
    lower.includes("shrug") ||
    lower.includes("chin") ||
    lower.includes("twist") ||
    lower.includes("mobility") ||
    lower.includes("cat_cow")
  ) {
    return "mobility";
  }
  return "strength";
}

function didDayEarnCrown(rec: DayRecord, activeExercises: Exercise[]): boolean {
  if (rec.fullCrown) return true;
  if (!activeExercises.length || !rec.logs.length) return false;
  const doneMap = new Map<string, number>();
  for (const l of rec.logs) {
    doneMap.set(l.exerciseId, (doneMap.get(l.exerciseId) ?? 0) + l.amount);
  }
  const sum = activeExercises.reduce((acc, ex) => {
    const done = doneMap.get(ex.id) ?? 0;
    return acc + Math.min(1, done / Math.max(1, ex.dailyGoal));
  }, 0);
  return Math.round((sum / activeExercises.length) * 100) >= 100;
}

function isPushType(id: string, name: string): boolean {
  const s = `${id} ${name}`.toLowerCase();
  return (
    s.includes("push") ||
    s.includes("dip") ||
    s.includes("pull") ||
    s.includes("press")
  );
}

function isLowerLiftType(id: string, name: string): boolean {
  const s = `${id} ${name}`.toLowerCase();
  return (
    s.includes("squat") ||
    s.includes("lunge") ||
    s.includes("calf") ||
    s.includes("step")
  );
}

function isCoreRepType(id: string, name: string): boolean {
  const s = `${id} ${name}`.toLowerCase();
  return (
    s.includes("situp") ||
    s.includes("sit-up") ||
    s.includes("crunch") ||
    s.includes("deadbug") ||
    s.includes("dead bug") ||
    s.includes("bicycle")
  );
}

function roundNice(val: number): string {
  if (val >= 100) return Math.round(val).toLocaleString("en-US");
  if (val >= 10) return val.toFixed(1).replace(/\.0$/, "");
  return val.toFixed(1).replace(/\.0$/, "");
}

/**
 * Generates internationally recognizable real-world equivalences from a period's logs.
 * Uses globally known landmarks & objects (Eiffel Tower, Burj Khalifa, Great Pyramid of Giza,
 * Statue of Liberty, Mount Fuji, Mount Everest, Olympic swimming pools, concert grand pianos,
 * compact cars, African elephants, Boeing 737 airliners, blue whales, pop songs, sitcoms, films).
 */
export function buildEquivalences(stats: {
  totalReps: number;
  strengthReps: number;
  mobilityReps: number;
  totalHoldSec: number;
  mobilityHoldSec: number;
  totalBreaks: number;
  exerciseTotals: ExerciseAggregate[];
}): EquivalenceCard[] {
  const cards: EquivalenceCard[] = [];

  const pushReps = stats.exerciseTotals
    .filter((e) => e.unit === "reps" && isPushType(e.id, e.name))
    .reduce((s, e) => s + e.total, 0);

  const squatReps = stats.exerciseTotals
    .filter((e) => e.unit === "reps" && isLowerLiftType(e.id, e.name))
    .reduce((s, e) => s + e.total, 0);

  const coreReps = stats.exerciseTotals
    .filter((e) => e.unit === "reps" && isCoreRepType(e.id, e.name))
    .reduce((s, e) => s + e.total, 0);

  // 1. Push-ups & Upper Pressing Force (~45 kg moved per rep: ~64% of a 70 kg adult)
  if (pushReps >= 10) {
    const kg = pushReps * 45;
    const tonnes = kg / 1000;
    let compare = "";
    let cheekyFlavor = "";
    if (kg < 700) {
      const pianos = kg / 350;
      compare = `~${roundNice(pianos)} concert grand piano${pianos >= 1.5 ? "s" : ""}`;
      cheekyFlavor = `You pressed ${formatCompactNumber(kg)} kg away from the floor—about ${compare}. Your keyboard fears you now.`;
    } else if (tonnes < 10) {
      const cars = tonnes / 1.4;
      compare = `~${roundNice(cars)} compact car${cars >= 1.5 ? "s" : ""}`;
      cheekyFlavor = `You hoisted ${roundNice(tonnes)} tonnes (${compare}) purely through desk-break defiance.`;
    } else if (tonnes < 60) {
      const elephants = tonnes / 6;
      compare = `~${roundNice(elephants)} African elephant${elephants >= 1.5 ? "s" : ""}`;
      cheekyFlavor = `${roundNice(tonnes)} tonnes pushed off Planet Earth—roughly ${compare}. Gravity filed a formal complaint.`;
    } else if (tonnes < 250) {
      const planes = tonnes / 41;
      compare = `~${roundNice(planes)} Boeing 737 airliner${planes >= 1.5 ? "s" : ""}`;
      cheekyFlavor = `${roundNice(tonnes)} tonnes of cumulative push force—equivalent to bench-pressing ${compare}.`;
    } else {
      const whales = tonnes / 140;
      compare = `~${roundNice(whales)} blue whale${whales >= 1.5 ? "s" : ""}`;
      cheekyFlavor = `${roundNice(tonnes)} tonnes pushed—literally ${compare}. Even the ocean's largest mammals salute your chest day.`;
    }

    cards.push({
      id: "eq_push",
      categoryLabel: "Upper-Body Force",
      headline: `Lifted ${compare}`,
      metricBadge: `${formatCompactNumber(pushReps)} reps · ${tonnes >= 1 ? `${roundNice(tonnes)} t` : `${formatCompactNumber(kg)} kg`}`,
      cheekyText: cheekyFlavor,
      politeText: `${formatCompactNumber(pushReps)} upper-body reps ≈ ${tonnes >= 1 ? `${roundNice(tonnes)} tonnes` : `${formatCompactNumber(kg)} kg`} of cumulative load (${compare}).`,
      basisNote: "Estimated at ~45 kg (~64% of average bodyweight) lifted per rep.",
    });
  }

  // 2. Squats & Lower-Body Vertical Elevation (~0.45 m vertical rise per rep)
  if (squatReps >= 10) {
    const meters = Math.round(squatReps * 0.45);
    let compare = "";
    let cheekyFlavor = "";
    if (meters < 90) {
      const flights = Math.max(1, Math.round(meters / 3));
      compare = `${flights} flights of stairs`;
      cheekyFlavor = `You climbed ${meters} m vertically without leaving your desk—about ${compare}. Elevators are shaking.`;
    } else if (meters < 300) {
      const pyramids = meters / 139;
      if (meters < 130) {
        const statues = meters / 93;
        compare = `${roundNice(statues)}× the Statue of Liberty`;
      } else {
        compare = `${roundNice(pyramids)}× the Great Pyramid of Giza`;
      }
      cheekyFlavor = `${meters} m of vertical squat elevation—that's ${compare}, zero hiking boots required.`;
    } else if (meters < 1500) {
      if (meters < 700) {
        const eiffels = meters / 330;
        compare = `${roundNice(eiffels)}× the Eiffel Tower`;
      } else {
        const burj = meters / 828;
        compare = `${roundNice(burj)}× the Burj Khalifa`;
      }
      cheekyFlavor = `${formatCompactNumber(meters)} m climbed via micro-breaks—roughly ${compare}. Your legs officially resigned from the desk chair.`;
    } else if (meters < 6000) {
      const fuji = meters / 3776;
      compare = `${roundNice(fuji)}× Mount Fuji`;
      cheekyFlavor = `${formatCompactNumber(meters)} m of pure vertical elevation—equivalent to ${compare}.`;
    } else {
      const everest = meters / 8849;
      compare = `${roundNice(everest)}× Mount Everest`;
      cheekyFlavor = `${formatCompactNumber(meters)} m climbed (${compare}). Sherpas are asking for your break interval settings.`;
    }

    cards.push({
      id: "eq_squat",
      categoryLabel: "Vertical Climb",
      headline: `Climbed ${compare}`,
      metricBadge: `${formatCompactNumber(squatReps)} reps · ${formatCompactNumber(meters)} m`,
      cheekyText: cheekyFlavor,
      politeText: `${formatCompactNumber(squatReps)} lower-body reps ≈ ${formatCompactNumber(meters)} m of vertical elevation (${compare}).`,
      basisNote: "Estimated at ~0.45 m vertical center-of-mass travel per rep.",
    });
  }

  // 3. Core / Sit-up Spine Unfolds (~0.5 m arc per rep -> Olympic pools / football pitches)
  if (coreReps >= 10) {
    const arcMeters = Math.round(coreReps * 0.5);
    const pools = arcMeters / 50;
    const compare =
      pools >= 1
        ? `${roundNice(pools)} Olympic swimming pool${pools >= 1.5 ? "s" : ""}`
        : `${arcMeters} m of torso travel`;

    cards.push({
      id: "eq_core",
      categoryLabel: "Spine Uncurling",
      headline:
        pools >= 1
          ? `Uncurled across ${compare}`
          : `${formatCompactNumber(coreReps)} anti-slouch core reps`,
      metricBadge: `${formatCompactNumber(coreReps)} reps · ${formatCompactNumber(arcMeters)} m`,
      cheekyText:
        pools >= 1
          ? `You folded and unfolded your spine ${formatCompactNumber(coreReps)} times—spanning ${compare} of pure anti-shrimp core resistance.`
          : `${formatCompactNumber(coreReps)} core reps logged—your lumbar vertebrae just sent a thank-you bouquet.`,
      politeText: `${formatCompactNumber(coreReps)} core repetitions totaling ~${formatCompactNumber(arcMeters)} m of controlled movement (${compare}).`,
      basisNote: "Olympic pool length = 50 m (~0.5 m torso arc per core rep).",
    });
  }

  // 4. Timed Holds (Planks, Bridges, Wall Sits, Timed Stretches)
  if (stats.totalHoldSec >= 30) {
    const mins = stats.totalHoldSec / 60;
    let compare = "";
    let cheekyFlavor = "";
    if (mins < 5) {
      const songs = Math.max(0.5, mins / 3.5);
      compare = `${roundNice(songs)} pop song${songs >= 1.5 ? "s" : ""}`;
      cheekyFlavor = `Held against gravity for ${formatDurationHuman(stats.totalHoldSec)}—about ${compare} of silent core heroism.`;
    } else if (mins < 25) {
      const songs = mins / 3.5;
      compare = `${roundNice(songs)} pop songs`;
      cheekyFlavor = `${formatDurationHuman(stats.totalHoldSec)} of static holds—that's ${compare} where gravity lost every single chorus.`;
    } else if (mins < 120) {
      const episodes = mins / 22;
      compare = `${roundNice(episodes)} sitcom episode${episodes >= 1.5 ? "s" : ""}`;
      cheekyFlavor = `You held strong for ${formatDurationHuman(stats.totalHoldSec)}—longer than ${compare} without collapsing into a prawn.`;
    } else {
      const movies = mins / 120;
      compare = `${roundNice(movies)} full feature film${movies >= 1.5 ? "s" : ""}`;
      cheekyFlavor = `${formatDurationHuman(stats.totalHoldSec)} of isometric holds—equivalent to ${compare} of pure stillness and steel.`;
    }

    cards.push({
      id: "eq_holds",
      categoryLabel: "Time Under Tension",
      headline: `Held for ${compare}`,
      metricBadge: formatDurationHuman(stats.totalHoldSec),
      cheekyText: cheekyFlavor,
      politeText: `${formatDurationHuman(stats.totalHoldSec)} of cumulative timed holds & stretches—equivalent to ${compare}.`,
      basisNote: "Benchmark: 3.5 min pop song · 22 min sitcom episode · 2 hr feature film.",
    });
  }

  // 5. Mobility & Stretch Decompression
  const mobilityActivityScore = stats.mobilityReps + Math.round(stats.mobilityHoldSec / 10);
  if (mobilityActivityScore >= 10) {
    const estDecompMin = Math.max(
      1,
      Math.round((stats.mobilityReps * 3 + stats.mobilityHoldSec) / 60),
    );
    cards.push({
      id: "eq_mobility",
      categoryLabel: "Joint & Spine Relief",
      headline: `${formatCompactNumber(estDecompMin)} min of active decompression`,
      metricBadge:
        stats.mobilityReps > 0 && stats.mobilityHoldSec > 0
          ? `${formatCompactNumber(stats.mobilityReps)} reps + ${formatDurationHuman(stats.mobilityHoldSec)}`
          : stats.mobilityReps > 0
            ? `${formatCompactNumber(stats.mobilityReps)} stretch reps`
            : formatDurationHuman(stats.mobilityHoldSec),
      cheekyText: `${formatCompactNumber(estDecompMin)} minutes spent evicting neck gremlins and loosening desk-welded shoulders.`,
      politeText: `~${formatCompactNumber(estDecompMin)} minutes of targeted neck, shoulder, wrist, and hip mobility relief.`,
      basisNote: "Combines timed stretch holds plus ~3 seconds per controlled mobility rep.",
    });
  }

  // 6. Universal fallback if the user only did custom exercises (e.g. Jumping Jacks, Burpees)
  if (cards.length === 0 && (stats.totalReps > 0 || stats.totalBreaks > 0)) {
    const estMeters = Math.max(10, Math.round(stats.totalReps * 0.4));
    const pools = estMeters / 50;
    const compare =
      pools >= 1
        ? `${roundNice(pools)} Olympic swimming pool${pools >= 1.5 ? "s" : ""}`
        : `${Math.max(1, Math.round(estMeters / 3))} flights of stairs`;

    cards.push({
      id: "eq_general",
      categoryLabel: "Total Movement",
      headline: `Moved the distance of ${compare}`,
      metricBadge: `${formatCompactNumber(stats.totalReps)} total reps`,
      cheekyText: `${formatCompactNumber(stats.totalReps)} reps logged across ${stats.totalBreaks} breaks—your office chair has never felt so abandoned.`,
      politeText: `${formatCompactNumber(stats.totalReps)} repetitions completed across ${stats.totalBreaks} active breaks (~${compare} of movement).`,
      basisNote: "Estimated at ~0.4 m of body movement per general repetition.",
    });
  }

  return cards.slice(0, 4);
}

function pickPeriodRank(
  activeDays: number,
  totalVolume: number,
): { cheeky: string; polite: string } {
  if (totalVolume === 0 && activeDays === 0) {
    return { cheeky: "Unseasoned Shrimp (Warming Up)", polite: "Getting Started" };
  }
  if (totalVolume >= 5000 || activeDays >= 60) {
    return { cheeky: "Apex Upright Demigod", polite: "Consistency Legend" };
  }
  if (totalVolume >= 1500 || activeDays >= 20) {
    return { cheeky: "Certified Non-Prawn", polite: "Movement Champion" };
  }
  if (totalVolume >= 400 || activeDays >= 8) {
    return { cheeky: "Recovering Crustacean", polite: "Steady Mover" };
  }
  return { cheeky: "Apprentice Spine Unfolder", polite: "Active Starter" };
}

export function computePeriodStats(
  history: Record<string, DayRecord>,
  activeExercises: Exercise[],
  period: RecapPeriod,
  now: Date = new Date(),
): PeriodStats {
  const { startKey, endKey, periodLabel, dateRangeLabel } = getPeriodBounds(
    period,
    now,
  );

  let activeDays = 0;
  let totalBreaks = 0;
  let fullCrowns = 0;
  let totalReps = 0;
  let strengthReps = 0;
  let mobilityReps = 0;
  let totalHoldSec = 0;
  let strengthHoldSec = 0;
  let mobilityHoldSec = 0;

  const exMap = new Map<string, ExerciseAggregate>();

  for (const [dateKey, rec] of Object.entries(history)) {
    if (startKey && dateKey < startKey) continue;
    if (endKey && dateKey > endKey) continue;

    const isActive = rec.logs.length > 0 || rec.breaksTaken > 0;
    if (isActive) activeDays += 1;
    totalBreaks += rec.breaksTaken;
    if (didDayEarnCrown(rec, activeExercises)) fullCrowns += 1;

    for (const log of rec.logs) {
      const cat = resolveLogCategory(
        log.exerciseId,
        log.category,
        activeExercises,
      );
      if (log.unit === "reps") {
        totalReps += log.amount;
        if (cat === "mobility") mobilityReps += log.amount;
        else strengthReps += log.amount;
      } else {
        totalHoldSec += log.amount;
        if (cat === "mobility") mobilityHoldSec += log.amount;
        else strengthHoldSec += log.amount;
      }

      const existing = exMap.get(log.exerciseId);
      if (existing) {
        existing.total += log.amount;
        existing.sessions += 1;
      } else {
        exMap.set(log.exerciseId, {
          id: log.exerciseId,
          name: log.exerciseName,
          unit: log.unit,
          category: cat,
          total: log.amount,
          sessions: 1,
        });
      }
    }
  }

  const exerciseTotals = Array.from(exMap.values()).sort((a, b) => {
    // Normalize seconds (~10s ≈ 1 rep scale) for visual ranking while keeping huge rep counts on top
    const scoreA = a.unit === "sec" ? a.total * 0.5 : a.total;
    const scoreB = b.unit === "sec" ? b.total * 0.5 : b.total;
    return scoreB - scoreA;
  });

  const equivalences = buildEquivalences({
    totalReps,
    strengthReps,
    mobilityReps,
    totalHoldSec,
    mobilityHoldSec,
    totalBreaks,
    exerciseTotals,
  });

  const combinedVolume = totalReps + Math.round(totalHoldSec / 5);
  const rank = pickPeriodRank(activeDays, combinedVolume);

  return {
    period,
    periodLabel,
    dateRangeLabel,
    activeDays,
    totalBreaks,
    fullCrowns,
    totalReps,
    strengthReps,
    mobilityReps,
    totalHoldSec,
    strengthHoldSec,
    mobilityHoldSec,
    exerciseTotals,
    equivalences,
    rankCheeky: rank.cheeky,
    rankPolite: rank.polite,
  };
}

const TIER_NAMES = ["Locked", "Bronze", "Silver", "Gold", "Apex"];

function buildBadge(params: {
  id: string;
  titleCheeky: string;
  titlePolite: string;
  description: string;
  currentValue: number;
  unitLabel: string;
  thresholds: number[];
}): AchievementBadge {
  let tierIndex = 0;
  for (let i = 0; i < params.thresholds.length; i++) {
    if (params.currentValue >= params.thresholds[i]) {
      tierIndex = i + 1;
    }
  }
  const nextThreshold =
    tierIndex < params.thresholds.length ? params.thresholds[tierIndex] : null;
  const prevThreshold = tierIndex > 0 ? params.thresholds[tierIndex - 1] : 0;
  const progressPct =
    nextThreshold === null
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((params.currentValue - prevThreshold) /
                Math.max(1, nextThreshold - prevThreshold)) *
                100,
            ),
          ),
        );

  return {
    ...params,
    tierIndex,
    tierName: TIER_NAMES[tierIndex] ?? "Apex",
    nextThreshold,
    progressPct,
  };
}

export function computeAchievements(
  allTime: PeriodStats,
  weeklyStreakWeeks: number,
  fullSpineCrowns: number,
): AchievementBadge[] {
  const holdMinutes = Math.floor(allTime.totalHoldSec / 60);
  const mobilityPoints =
    allTime.mobilityReps + Math.round(allTime.mobilityHoldSec / 10);

  return [
    buildBadge({
      id: "weekly_rhythm",
      titleCheeky: "Weekly Anti-Prawn Rhythm",
      titlePolite: "Weekly Consistency Streak",
      description:
        "Consecutive weeks with 3+ active desk days (weekends & movie nights never break it)",
      currentValue: weeklyStreakWeeks,
      unitLabel: "weeks",
      thresholds: [1, 4, 12, 26],
    }),
    buildBadge({
      id: "full_crowns",
      titleCheeky: "Full Spine Crowns",
      titlePolite: "100% Goal Days",
      description: "Days where you conquered 100% of every daily activity goal",
      currentValue: fullSpineCrowns,
      unitLabel: "crowns",
      thresholds: [1, 5, 15, 50],
    }),
    buildBadge({
      id: "strength_volume",
      titleCheeky: "Iron Exoskeleton",
      titlePolite: "Strength Volume",
      description: "Cumulative strength & resistance reps logged all-time",
      currentValue: allTime.strengthReps,
      unitLabel: "reps",
      thresholds: [100, 500, 2000, 10000],
    }),
    buildBadge({
      id: "mobility_volume",
      titleCheeky: "Limber Lobster",
      titlePolite: "Mobility & Stretch",
      description: "Cumulative stretch reps & decompression sets logged all-time",
      currentValue: mobilityPoints,
      unitLabel: "pts",
      thresholds: [100, 500, 2000, 10000],
    }),
    buildBadge({
      id: "gravity_holds",
      titleCheeky: "Gravity Defier",
      titlePolite: "Timed Hold Endurance",
      description: "Total minutes spent in planks, bridges, wall sits & timed holds",
      currentValue: holdMinutes,
      unitLabel: "min",
      thresholds: [10, 60, 300, 1000],
    }),
    buildBadge({
      id: "break_collector",
      titleCheeky: "Chair Escapee",
      titlePolite: "Active Break Collector",
      description: "Total mindful breaks completed away from your screen",
      currentValue: allTime.totalBreaks,
      unitLabel: "breaks",
      thresholds: [5, 25, 100, 500],
    }),
  ];
}

/**
 * Checks whether a periodic touchpoint recap (Last Month, Last Week, or Last Year)
 * is ready to celebrate on Spine HQ without nagging once dismissed.
 */
export function detectPendingRecap(
  history: Record<string, DayRecord>,
  activeExercises: Exercise[],
  dismissedKey: string | null | undefined,
  now: Date = new Date(),
): PendingRecapTouchpoint | null {
  const dayOfMonth = now.getDate();
  const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed

  // Priority 1: Monthly touchpoint during the first 10 days of a new month
  if (dayOfMonth <= 10) {
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const key = `month:${prevMonth.getFullYear()}-${pad2(prevMonth.getMonth() + 1)}`;
    if (dismissedKey !== key) {
      const stats = computePeriodStats(history, activeExercises, "last_month", now);
      if (stats.activeDays > 0 && (stats.totalReps > 0 || stats.totalHoldSec > 0)) {
        const monthName = prevMonth.toLocaleDateString("en-US", { month: "long" });
        const bits: string[] = [];
        if (stats.totalReps > 0) bits.push(`${formatCompactNumber(stats.totalReps)} reps`);
        if (stats.totalHoldSec > 0) bits.push(`${formatDurationHuman(stats.totalHoldSec)} held`);
        if (stats.equivalences[0]) bits.push(stats.equivalences[0].headline);
        return {
          key,
          period: "last_month",
          titleCheeky: `Your ${monthName} Spine Audit is ready!`,
          titlePolite: `Your ${monthName} Movement Recap is ready`,
          summary: bits.join(" · "),
        };
      }
    }
  }

  // Priority 2: Weekly touchpoint on Mon–Wed if last week had activity
  if (dayOfWeek >= 1 && dayOfWeek <= 3) {
    const lastMon = addDays(startOfIsoWeek(now), -7);
    const key = `week:${toDateKey(lastMon)}`;
    if (dismissedKey !== key) {
      const stats = computePeriodStats(history, activeExercises, "last_week", now);
      if (stats.activeDays > 0 && (stats.totalReps > 0 || stats.totalHoldSec > 0)) {
        const bits: string[] = [];
        if (stats.totalReps > 0) bits.push(`${formatCompactNumber(stats.totalReps)} reps`);
        if (stats.totalHoldSec > 0) bits.push(`${formatDurationHuman(stats.totalHoldSec)} held`);
        bits.push(`${stats.activeDays} active day${stats.activeDays === 1 ? "" : "s"}`);
        return {
          key,
          period: "last_week",
          titleCheeky: "Last Week's Anti-Prawn Report is in!",
          titlePolite: "Last Week's Activity Recap is ready",
          summary: bits.join(" · "),
        };
      }
    }
  }

  return null;
}
