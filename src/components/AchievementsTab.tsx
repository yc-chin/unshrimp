import {
  Award,
  Calendar,
  Crown,
  Dumbbell,
  Flame,
  Globe,
  Share2,
  Sparkles,
  Timer,
  Trophy,
  Wind,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  RECAP_PERIODS,
  computeAchievements,
  computePeriodStats,
  formatCompactNumber,
  formatDurationHuman,
} from "../lib/achievements";
import type { DayRecord, RecapPeriod, RuntimeSnapshot } from "../types";
import { ShareCardModal } from "./ShareCardModal";

interface Props {
  snapshot: RuntimeSnapshot;
  history: Record<string, DayRecord>;
  initialPeriod?: RecapPeriod;
  cheeky: boolean;
  onNotify: (msg: string) => void;
}

const TIER_STYLES: Record<number, { pill: string; border: string }> = {
  0: {
    pill: "bg-[var(--surface-muted)] text-[var(--fg-muted)] border border-[var(--border)]",
    border: "border-[var(--border)]",
  },
  1: {
    pill: "bg-amber-700/15 text-amber-700 dark:text-amber-300 border border-amber-700/30",
    border: "border-amber-700/35",
  },
  2: {
    pill: "bg-slate-400/20 text-slate-700 dark:text-slate-200 border border-slate-400/40",
    border: "border-slate-400/45",
  },
  3: {
    pill: "bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 border border-yellow-500/45",
    border: "border-yellow-500/45",
  },
  4: {
    pill: "bg-[var(--brand-soft)] text-[var(--brand)] border border-[var(--brand)]/50",
    border: "border-[var(--brand)]",
  },
};

export function AchievementsTab({
  snapshot,
  history,
  initialPeriod = "this_month",
  cheeky,
  onNotify,
}: Props) {
  const [period, setPeriod] = useState<RecapPeriod>(initialPeriod);
  const [shareOpen, setShareOpen] = useState(false);

  // Merge live `snapshot.today` into history so newly logged reps appear immediately
  const liveHistory = useMemo(() => {
    return {
      ...history,
      [snapshot.today.date]: snapshot.today,
    };
  }, [history, snapshot.today]);

  const periodStats = useMemo(
    () => computePeriodStats(liveHistory, snapshot.exercises, period),
    [liveHistory, snapshot.exercises, period],
  );

  const allTimeStats = useMemo(
    () => computePeriodStats(liveHistory, snapshot.exercises, "all_time"),
    [liveHistory, snapshot.exercises],
  );

  const badges = useMemo(
    () =>
      computeAchievements(
        allTimeStats,
        snapshot.weeklyStreakWeeks,
        snapshot.fullSpineCrowns,
      ),
    [allTimeStats, snapshot.weeklyStreakWeeks, snapshot.fullSpineCrowns],
  );

  const unlockedCount = badges.filter((b) => b.tierIndex > 0).length;
  const topExerciseMax = Math.max(
    1,
    ...periodStats.exerciseTotals.map((e) =>
      e.unit === "sec" ? e.total * 0.5 : e.total,
    ),
  );

  return (
    <div className="space-y-5">
      {/* Header & Period Touchpoint Bar */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[var(--brand)]" />
                <span>
                  {cheeky
                    ? "Cumulative Spine Audits & Trophy Vault"
                    : "Cumulative Achievements & Recaps"}
                </span>
              </h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand)] font-semibold">
                {cheeky ? periodStats.rankCheeky : periodStats.rankPolite}
              </span>
            </div>
            <p className="text-xs text-[var(--fg-muted)] mt-0.5">
              {periodStats.periodLabel} ({periodStats.dateRangeLabel}) — every
              micro-break compounds permanently, with zero guilt for days away
              from your desk.
            </p>
          </div>

          <button
            onClick={() => setShareOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 shadow-sm"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Create Shareable Card</span>
          </button>
        </div>

        {/* Period Switcher Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border)]">
          {RECAP_PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                period === p.id
                  ? "bg-[var(--fg)] text-[var(--bg)] border-[var(--fg)]"
                  : "bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Cumulative Hero Stat Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)] font-semibold">
            <span>Total Reps</span>
            <Dumbbell className="w-3.5 h-3.5 text-[var(--brand)]" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums">
            {formatCompactNumber(periodStats.totalReps)}
          </div>
          <div className="text-xs text-[var(--fg-muted)]">
            {formatCompactNumber(periodStats.strengthReps)} strength ·{" "}
            {formatCompactNumber(periodStats.mobilityReps)} stretch
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)] font-semibold">
            <span>Timed Holds &amp; Stretches</span>
            <Timer className="w-3.5 h-3.5 text-teal-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums">
            {periodStats.totalHoldSec > 0
              ? formatDurationHuman(periodStats.totalHoldSec)
              : "0m"}
          </div>
          <div className="text-xs text-[var(--fg-muted)]">
            Planks, bridges, wall sits &amp; holds
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)] font-semibold">
            <span>Active Days &amp; Breaks</span>
            <Calendar className="w-3.5 h-3.5 text-[var(--brand)]" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums">
            {periodStats.activeDays}{" "}
            <span className="text-sm font-semibold text-[var(--fg-muted)]">
              day{periodStats.activeDays === 1 ? "" : "s"}
            </span>
          </div>
          <div className="text-xs text-[var(--fg-muted)]">
            {formatCompactNumber(periodStats.totalBreaks)} completed breaks
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)] font-semibold">
            <span>Weekly Rhythm &amp; Crowns</span>
            <Crown className="w-3.5 h-3.5 text-yellow-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums flex items-baseline gap-2">
            <span>{snapshot.weeklyStreakWeeks}w</span>
            <span className="text-sm font-bold text-[var(--brand)]">
              · {periodStats.fullCrowns} 👑
            </span>
          </div>
          <div className="text-xs text-[var(--fg-muted)]">
            {snapshot.thisWeekActiveDays}/3 days this wk ·{" "}
            {snapshot.fullSpineCrowns} all-time crowns
          </div>
        </div>
      </div>

      {/* Real-World International Contextualizations ("That's Equivalent To...") */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[var(--brand)]" />
              <span>
                {cheeky
                  ? "What Your Cumulative Effort Is Equivalent To"
                  : "In Real-World Terms"}
              </span>
            </h3>
            <p className="text-xs text-[var(--fg-muted)]">
              Translating your {periodStats.periodLabel.toLowerCase()} micro-sets
              into global landmarks, tonnage &amp; time benchmarks
            </p>
          </div>
          <button
            onClick={() => setShareOpen(true)}
            className="text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Turn into shareable card →</span>
          </button>
        </div>

        {periodStats.equivalences.length === 0 ? (
          <div className="rounded-xl bg-[var(--surface-muted)] border border-dashed border-[var(--border)] p-5 text-center space-y-1.5">
            <div className="text-xs font-bold">
              No cumulative comparisons for {periodStats.periodLabel} yet
            </div>
            <p className="text-xs text-[var(--fg-muted)] max-w-lg mx-auto leading-relaxed">
              Log a few sets of push-ups, squats, sit-ups, planks, or stretches
              and Unshrimp will translate your totals into real-world milestones
              (like lifting compact cars, climbing the Eiffel Tower, or holding
              through entire sitcom episodes).
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {periodStats.equivalences.map((eq) => (
              <div
                key={eq.id}
                className="rounded-xl bg-[var(--brand-soft)]/55 border border-[var(--brand)]/30 p-3.5 flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--brand)]">
                      {eq.categoryLabel}
                    </span>
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]">
                      {eq.metricBadge}
                    </span>
                  </div>
                  <div className="text-base font-extrabold tracking-tight">
                    {eq.headline}
                  </div>
                  <p className="text-xs text-[var(--fg)]/85 leading-relaxed">
                    {cheeky ? eq.cheekyText : eq.politeText}
                  </p>
                </div>
                <div className="text-[11px] text-[var(--fg-muted)] pt-1 border-t border-[var(--border)]/60">
                  {eq.basisNote}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Period Exercise Breakdown */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
          <div>
            <h3 className="text-sm font-bold">
              {periodStats.periodLabel} Breakdown by Movement
            </h3>
            <p className="text-xs text-[var(--fg-muted)]">
              Cumulative reps and hold durations logged across every break
            </p>
          </div>
          <span className="text-xs text-[var(--fg-muted)] font-mono">
            {periodStats.exerciseTotals.length} movement
            {periodStats.exerciseTotals.length === 1 ? "" : "s"}
          </span>
        </div>

        {periodStats.exerciseTotals.length === 0 ? (
          <div className="py-5 text-center text-xs text-[var(--fg-muted)]">
            Nothing logged in {periodStats.periodLabel} yet. Try switching to{" "}
            <button
              onClick={() => setPeriod("all_time")}
              className="text-[var(--brand)] font-semibold hover:underline cursor-pointer"
            >
              All-Time
            </button>{" "}
            or log a quick set in Spine HQ.
          </div>
        ) : (
          <div className="space-y-2.5">
            {periodStats.exerciseTotals.map((ex) => {
              const score = ex.unit === "sec" ? ex.total * 0.5 : ex.total;
              const pct = Math.max(6, Math.round((score / topExerciseMax) * 100));
              const isMobility = ex.category === "mobility";
              return (
                <div key={ex.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isMobility ? (
                        <Wind className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                      ) : (
                        <Dumbbell className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
                      )}
                      <span className="font-bold truncate">{ex.name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                          isMobility
                            ? "bg-teal-500/15 text-teal-600 dark:text-teal-300"
                            : "bg-orange-500/15 text-orange-600 dark:text-orange-300"
                        }`}
                      >
                        {isMobility ? "Stretch" : "Strength"}
                      </span>
                      <span className="text-[11px] text-[var(--fg-muted)] hidden sm:inline">
                        ({ex.sessions} set{ex.sessions === 1 ? "" : "s"})
                      </span>
                    </div>
                    <span className="font-mono font-bold tabular-nums shrink-0">
                      {ex.unit === "sec"
                        ? formatDurationHuman(ex.total)
                        : `${formatCompactNumber(ex.total)} reps`}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isMobility ? "#14b8a6" : "var(--brand)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* All-Time Achievement Badges & Milestones (incl. Weekly Rhythm & Full Spine Crowns) */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[var(--brand)]" />
              <span>
                {cheeky
                  ? "Permanent Badges & Anti-Prawn Milestones"
                  : "All-Time Milestones & Badges"}
              </span>
            </h3>
            <p className="text-xs text-[var(--fg-muted)]">
              Includes Weekly Rhythm (3+ active days/week) and Full Spine Crowns
              (100% goal days) — never wiped by rest days or movie nights
            </p>
          </div>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] font-semibold">
            {unlockedCount}/{badges.length} tracks unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {badges.map((b) => {
            const style = TIER_STYLES[b.tierIndex] ?? TIER_STYLES[0];
            return (
              <div
                key={b.id}
                className={`rounded-xl bg-[var(--surface-muted)]/70 border p-3.5 flex flex-col justify-between gap-3 ${style.border}`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold leading-snug flex items-center gap-1.5">
                      {b.id === "full_crowns" ? (
                        <Crown className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                      ) : b.id === "weekly_rhythm" ? (
                        <Flame className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
                      ) : (
                        <Trophy className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
                      )}
                      <span>{cheeky ? b.titleCheeky : b.titlePolite}</span>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${style.pill}`}
                    >
                      {b.tierName}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--fg-muted)] leading-snug">
                    {b.description}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
                    <span className="font-extrabold">
                      {formatCompactNumber(b.currentValue)} {b.unitLabel}
                    </span>
                    <span className="text-[11px] text-[var(--fg-muted)]">
                      {b.nextThreshold !== null
                        ? `Next: ${formatCompactNumber(b.nextThreshold)}`
                        : "Max Tier!"}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--surface)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300 bg-[var(--brand)]"
                      style={{ width: `${b.progressPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[var(--fg-muted)] font-mono">
                    {b.thresholds.map((t, idx) => (
                      <span
                        key={t}
                        className={
                          idx < b.tierIndex
                            ? "font-bold text-[var(--brand)]"
                            : ""
                        }
                      >
                        {t >= 1000 ? `${t / 1000}k` : t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Shareable Recap Card Studio Modal */}
      {shareOpen && (
        <ShareCardModal
          history={liveHistory}
          exercises={snapshot.exercises}
          initialPeriod={period}
          weeklyStreakWeeks={snapshot.weeklyStreakWeeks}
          fullSpineCrowns={snapshot.fullSpineCrowns}
          defaultCheeky={cheeky}
          onClose={() => setShareOpen(false)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
