import { Sparkles } from "lucide-react";
import { getPostureRank, getSpineDiagnostics } from "../data/presets";

interface Props {
  overallPct: number;
  completedGoals: number;
  totalGoals: number;
  cheeky: boolean;
}

export function SpineCurvatureCard({
  overallPct,
  completedGoals,
  totalGoals,
  cheeky,
}: Props) {
  const rank = getPostureRank(overallPct, cheeky);

  // Polite HR Mode: clean clinical ring
  if (!cheeky) {
    const ringCirc = 125.66;
    const ringOffset =
      ringCirc - (ringCirc * Math.min(100, overallPct)) / 100;
    return (
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="text-xs text-[var(--fg-muted)] font-medium">
            Daily Goal Completion
          </div>
          <div className="text-3xl font-extrabold tabular-nums">
            {overallPct}%
          </div>
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand)] text-xs font-semibold">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="truncate">{rank}</span>
          </div>
          <div className="text-xs text-[var(--fg-muted)] pt-0.5">
            {completedGoals} of {totalGoals} targets reached
          </div>
        </div>
        <svg className="w-16 h-16 -rotate-90 shrink-0" viewBox="0 0 48 48">
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke="var(--surface-muted)"
            strokeWidth="5"
          />
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke="var(--brand)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={ringCirc}
            strokeDashoffset={ringOffset}
            className="transition-all duration-500"
          />
        </svg>
      </div>
    );
  }

  // Unhinged Crustacean Mode: Live Bending Spine X-Ray + Absurd Clinical Readouts
  const diag = getSpineDiagnostics(overallPct);
  const t = Math.max(0, Math.min(1, overallPct / 100));

  // Spine curve interpolates from curled C-shrimp (t=0) to laser vertical (t=1)
  const headX = 56 - t * 24; // 56 -> 32
  const headY = 24 - t * 10; // 24 -> 14
  const ctrlX = 8 + t * 24; // 8 -> 32 (huge outward hunch at t=0!)
  const ctrlY = 22 + t * 22; // 22 -> 44
  const baseX = 32;
  const baseY = 74;

  // Sample 5 vertebral nodes along the quadratic Bezier
  const vertebrae = [0.18, 0.36, 0.54, 0.72, 0.9].map((u) => {
    const inv = 1 - u;
    const x = inv * inv * baseX + 2 * inv * u * ctrlX + u * u * headX;
    const y = inv * inv * baseY + 2 * inv * u * ctrlY + u * u * headY;
    return { x, y };
  });

  const spineColor =
    diag.stampTone === "success"
      ? "var(--success)"
      : diag.stampTone === "warning"
        ? "var(--warning)"
        : "var(--brand)";

  return (
    <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
              Spine-o-Meter™
            </span>
            <span
              className={`text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                diag.stampTone === "success"
                  ? "text-[var(--success)] border-[var(--success)]/40 bg-[var(--success)]/10"
                  : diag.stampTone === "warning"
                    ? "text-[var(--warning)] border-[var(--warning)]/40 bg-[var(--warning)]/10"
                    : "text-[var(--danger)] border-[var(--danger)]/40 bg-[var(--danger)]/10"
              }`}
            >
              {diag.stampText}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tabular-nums">
              {overallPct}%
            </span>
            <span className="text-xs font-mono text-[var(--fg-muted)] tabular-nums">
              {diag.curvatureDeg}° hunch
            </span>
          </div>
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand)] text-xs font-bold max-w-full">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="truncate">{rank}</span>
          </div>
        </div>

        {/* Live Uncurling Spine SVG Diagram */}
        <div
          title={`Curvature: ${diag.curvatureDeg}° · Shape: ${diag.geometryLabel}`}
          className="w-16 h-20 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center shrink-0 relative overflow-hidden"
        >
          <svg viewBox="0 0 72 86" className="w-full h-full">
            {/* Ideal vertical reference dashed axis */}
            <line
              x1="32"
              y1="8"
              x2="32"
              y2="78"
              stroke="var(--border)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            {/* Spine Bezier Curve */}
            <path
              d={`M ${baseX} ${baseY} Q ${ctrlX} ${ctrlY} ${headX} ${headY}`}
              fill="none"
              stroke={spineColor}
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Vertebral discs */}
            {vertebrae.map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r="2.4"
                fill="var(--surface)"
                stroke={spineColor}
                strokeWidth="1.6"
              />
            ))}
            {/* Tiny head circle */}
            <circle cx={headX} cy={headY} r="5.5" fill={spineColor} />
            {/* Tiny glasses glint when hunched */}
            {t < 0.8 && (
              <circle cx={headX + 2.3} cy={headY - 0.5} r="1.4" fill="#fff" />
            )}
          </svg>
        </div>
      </div>

      {/* Ridiculous Clinical Telemetry Strip */}
      <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[var(--border)] text-[11px]">
        <div className="rounded-lg bg-[var(--surface-muted)] px-2 py-1 min-w-0">
          <div className="text-[var(--fg-muted)] truncate">Geometry</div>
          <div className="font-bold truncate">{diag.geometryLabel}</div>
        </div>
        <div className="rounded-lg bg-[var(--surface-muted)] px-2 py-1 min-w-0">
          <div className="text-[var(--fg-muted)] truncate">Prawn Risk</div>
          <div className="font-bold font-mono tabular-nums">
            {diag.prawnRiskPct}%
          </div>
        </div>
        <div className="rounded-lg bg-[var(--surface-muted)] px-2 py-1 min-w-0">
          <div className="text-[var(--fg-muted)] truncate">Chiro Fund</div>
          <div className="font-bold font-mono tabular-nums">
            ${diag.chiroYachtFundUsd.toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
}
