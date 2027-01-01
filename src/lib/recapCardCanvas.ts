import type { ShareAspectRatio, ShareCardTheme } from "../types";
import {
  formatCompactNumber,
  formatDurationHuman,
  type PeriodStats,
} from "./achievements";

export interface ShareCardOptions {
  aspectRatio: ShareAspectRatio;
  theme: ShareCardTheme;
  displayName: string;
  showExercises: boolean;
  showEquivalence: boolean;
  showBadges: boolean;
  weeklyStreakWeeks: number;
  fullSpineCrowns: number;
}

export const ASPECT_RATIO_PRESETS: Record<
  ShareAspectRatio,
  {
    id: ShareAspectRatio;
    label: string;
    hint: string;
    width: number;
    height: number;
  }
> = {
  square: {
    id: "square",
    label: "Square (1:1)",
    hint: "Instagram · WhatsApp",
    width: 1080,
    height: 1080,
  },
  landscape: {
    id: "landscape",
    label: "Landscape (16:9)",
    hint: "Slack · LinkedIn · X",
    width: 1200,
    height: 630,
  },
  portrait: {
    id: "portrait",
    label: "Portrait (4:5)",
    hint: "Stories · Mobile",
    width: 1080,
    height: 1350,
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    let last = lines[maxLines - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

function loadMascotImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/unshrimp-icon.png";
  });
}

export async function renderRecapCardToCanvas(
  canvas: HTMLCanvasElement,
  stats: PeriodStats,
  opts: ShareCardOptions,
): Promise<void> {
  const preset = ASPECT_RATIO_PRESETS[opts.aspectRatio];
  canvas.width = preset.width;
  canvas.height = preset.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = preset.width;
  const H = preset.height;
  const isCrustacean = opts.theme === "crustacean";
  const isLandscape = opts.aspectRatio === "landscape";
  const isPortrait = opts.aspectRatio === "portrait";

  // Palette
  const palette = isCrustacean
    ? {
        bgStart: "#fff7ed",
        bgEnd: "#ffedd5",
        surface: "#ffffff",
        surfaceAlt: "#fef3c7",
        border: "#fed7aa",
        fg: "#1c1917",
        muted: "#78716c",
        brand: "#ea580c",
        brandSoft: "rgba(234, 88, 12, 0.12)",
        teal: "#0d9488",
        tealSoft: "rgba(13, 148, 136, 0.13)",
        accentBarBg: "#f5f0eb",
      }
    : {
        bgStart: "#0f172a",
        bgEnd: "#1e293b",
        surface: "rgba(30, 41, 59, 0.92)",
        surfaceAlt: "rgba(15, 23, 42, 0.72)",
        border: "rgba(148, 163, 184, 0.22)",
        fg: "#f8fafc",
        muted: "#94a3b8",
        brand: "#f97316",
        brandSoft: "rgba(249, 115, 22, 0.16)",
        teal: "#2dd4bf",
        tealSoft: "rgba(45, 212, 191, 0.14)",
        accentBarBg: "rgba(148, 163, 184, 0.18)",
      };

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative radial glows
  const glow1 = ctx.createRadialGradient(W * 0.88, H * 0.12, 10, W * 0.88, H * 0.12, W * 0.45);
  glow1.addColorStop(0, isCrustacean ? "rgba(249, 115, 22, 0.15)" : "rgba(249, 115, 22, 0.20)");
  glow1.addColorStop(1, "rgba(249, 115, 22, 0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(W * 0.12, H * 0.88, 10, W * 0.12, H * 0.88, W * 0.42);
  glow2.addColorStop(0, isCrustacean ? "rgba(13, 148, 136, 0.10)" : "rgba(45, 212, 191, 0.14)");
  glow2.addColorStop(1, "rgba(45, 212, 191, 0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Outer editorial frame
  const pad = isLandscape ? 38 : 54;
  drawRoundedRect(ctx, pad / 2, pad / 2, W - pad, H - pad, 30);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  const mascot = await loadMascotImage();
  const fontSans =
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const fontMono =
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  const contentX = pad;
  const contentW = W - pad * 2;
  let y = pad + 4;

  // =========================
  // HEADER
  // =========================
  const iconSize = isLandscape ? 60 : 76;
  if (mascot) {
    ctx.save();
    drawRoundedRect(ctx, contentX, y, iconSize, iconSize, 18);
    ctx.clip();
    ctx.drawImage(mascot, contentX, y, iconSize, iconSize);
    ctx.restore();
  }

  const titleX = contentX + iconSize + 20;
  ctx.fillStyle = palette.brand;
  ctx.font = `800 ${isLandscape ? 16 : 19}px ${fontSans}`;
  ctx.fillText(
    isCrustacean
      ? "DEPT. OF CRUSTACEAN ERGONOMICS · OFFICIAL SPINE AUDIT"
      : "UNSHRIMP · MOVEMENT & POSTURE RECAP",
    titleX,
    y + (isLandscape ? 22 : 26),
  );

  ctx.fillStyle = palette.fg;
  ctx.font = `900 ${isLandscape ? 32 : 40}px ${fontSans}`;
  const headlineTitle = opts.displayName.trim()
    ? `${opts.displayName.trim()} · ${stats.periodLabel}`
    : stats.periodLabel;
  const truncatedTitle = wrapText(ctx, headlineTitle, contentW - iconSize - 250, 1)[0];
  ctx.fillText(truncatedTitle, titleX, y + (isLandscape ? 54 : 66));

  // Right-side rank / stamp pill
  const rankLabel = isCrustacean ? stats.rankCheeky : stats.rankPolite;
  ctx.font = `800 ${isLandscape ? 15 : 17}px ${fontSans}`;
  const badgeW = Math.min(310, ctx.measureText(rankLabel).width + 36);
  const badgeH = isLandscape ? 38 : 44;
  const badgeX = contentX + contentW - badgeW;
  const badgeY = y + (iconSize - badgeH) / 2;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 999);
  ctx.fillStyle = palette.brandSoft;
  ctx.fill();
  ctx.strokeStyle = palette.brand;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = palette.brand;
  ctx.textAlign = "center";
  ctx.fillText(rankLabel, badgeX + badgeW / 2, badgeY + badgeH / 2 + 6);
  ctx.textAlign = "left";

  y += iconSize + (isLandscape ? 22 : 30);

  // =========================
  // BODY LAYOUT (Landscape = 2 columns, Square/Portrait = stacked)
  // =========================
  const kpiItems = [
    {
      label: "TOTAL REPS",
      value: formatCompactNumber(stats.totalReps),
      sub:
        stats.mobilityReps > 0
          ? `${formatCompactNumber(stats.strengthReps)} str · ${formatCompactNumber(stats.mobilityReps)} stretch`
          : "micro-workout reps",
    },
    {
      label: "TIMED HOLDS",
      value: stats.totalHoldSec > 0 ? formatDurationHuman(stats.totalHoldSec) : "0m",
      sub: "planks, bridges & stretches",
    },
    {
      label: "ACTIVE BREAKS",
      value: formatCompactNumber(stats.totalBreaks),
      sub: `${stats.activeDays} active day${stats.activeDays === 1 ? "" : "s"}`,
    },
  ];

  if (isLandscape) {
    // 3 KPI tiles across the top
    const gap = 16;
    const tileW = (contentW - gap * 2) / 3;
    const tileH = 112;
    kpiItems.forEach((k, idx) => {
      const tx = contentX + idx * (tileW + gap);
      drawRoundedRect(ctx, tx, y, tileW, tileH, 20);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.font = `700 13px ${fontSans}`;
      ctx.fillText(k.label, tx + 20, y + 28);

      ctx.fillStyle = palette.fg;
      ctx.font = `900 38px ${fontMono}`;
      ctx.fillText(k.value, tx + 20, y + 72);

      ctx.fillStyle = palette.muted;
      ctx.font = `600 13px ${fontSans}`;
      ctx.fillText(k.sub, tx + 20, y + 96);
    });

    y += tileH + 18;

    // Two-column bottom body: Left = Equivalence + Badges, Right = Top Exercises
    const colGap = 20;
    const leftW = opts.showExercises ? Math.round(contentW * 0.52) : contentW;
    const rightX = contentX + leftW + colGap;
    const rightW = contentW - leftW - colGap;
    const bodyH = H - y - pad - 42;

    // Left column: Equivalence highlight
    if (opts.showEquivalence) {
      const eq = stats.equivalences[0];
      const eqH = opts.showBadges ? bodyH - 72 : bodyH;
      drawRoundedRect(ctx, contentX, y, leftW, eqH, 22);
      ctx.fillStyle = isCrustacean ? palette.surfaceAlt : palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.brand;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = palette.brand;
      ctx.font = `800 14px ${fontSans}`;
      ctx.fillText(
        eq
          ? `THAT'S EQUIVALENT TO · ${eq.categoryLabel.toUpperCase()}`
          : "REAL-WORLD PERSPECTIVE",
        contentX + 22,
        y + 32,
      );

      ctx.fillStyle = palette.fg;
      ctx.font = `900 28px ${fontSans}`;
      const eqHead = eq
        ? eq.headline
        : "Every micro-break adds up over time";
      const headLines = wrapText(ctx, eqHead, leftW - 44, 2);
      headLines.forEach((line, i) => {
        ctx.fillText(line, contentX + 22, y + 66 + i * 34);
      });

      const bodyY = y + 66 + headLines.length * 34 + 6;
      ctx.fillStyle = palette.muted;
      ctx.font = `500 16px ${fontSans}`;
      const eqDesc = eq
        ? isCrustacean
          ? eq.cheekyText
          : eq.politeText
        : "Log push-ups, squats, planks, or stretches to unlock real-world comparisons.";
      const descLines = wrapText(ctx, eqDesc, leftW - 44, 3);
      descLines.forEach((line, i) => {
        ctx.fillText(line, contentX + 22, bodyY + i * 22);
      });

      if (opts.showBadges) {
        const bY = y + eqH + 12;
        drawRoundedRect(ctx, contentX, bY, leftW, 60, 16);
        ctx.fillStyle = palette.surface;
        ctx.fill();
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = palette.fg;
        ctx.font = `800 16px ${fontSans}`;
        ctx.fillText(
          `Weekly Rhythm: ${opts.weeklyStreakWeeks}w  ·  Full Spine Crowns: ${opts.fullSpineCrowns}`,
          contentX + 20,
          bY + 36,
        );
      }
    }

    // Right column: Top Exercises
    if (opts.showExercises) {
      drawRoundedRect(ctx, rightX, y, rightW, bodyH, 22);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.font = `800 14px ${fontSans}`;
      ctx.fillText("TOP CUMULATIVE MOVEMENTS", rightX + 22, y + 32);

      const topList = stats.exerciseTotals.slice(0, 4);
      const maxVal = Math.max(1, ...topList.map((e) => (e.unit === "sec" ? e.total * 0.5 : e.total)));
      if (topList.length === 0) {
        ctx.fillStyle = palette.muted;
        ctx.font = `500 16px ${fontSans}`;
        ctx.fillText("No movements logged in this window yet.", rightX + 22, y + 80);
      } else {
        const rowStep = Math.floor((bodyH - 54) / Math.max(1, topList.length));
        topList.forEach((ex, i) => {
          const ry = y + 58 + i * rowStep;
          const valLabel =
            ex.unit === "sec"
              ? formatDurationHuman(ex.total)
              : `${formatCompactNumber(ex.total)} reps`;
          ctx.fillStyle = palette.fg;
          ctx.font = `700 16px ${fontSans}`;
          ctx.fillText(wrapText(ctx, ex.name, rightW - 140, 1)[0], rightX + 22, ry);

          ctx.fillStyle = ex.category === "mobility" ? palette.teal : palette.brand;
          ctx.font = `800 16px ${fontMono}`;
          ctx.textAlign = "right";
          ctx.fillText(valLabel, rightX + rightW - 22, ry);
          ctx.textAlign = "left";

          const barW = rightW - 44;
          const ratio = Math.max(
            0.08,
            (ex.unit === "sec" ? ex.total * 0.5 : ex.total) / maxVal,
          );
          drawRoundedRect(ctx, rightX + 22, ry + 10, barW, 10, 999);
          ctx.fillStyle = palette.accentBarBg;
          ctx.fill();
          drawRoundedRect(ctx, rightX + 22, ry + 10, Math.round(barW * ratio), 10, 999);
          ctx.fillStyle = ex.category === "mobility" ? palette.teal : palette.brand;
          ctx.fill();
        });
      }
    }
  } else {
    // SQUARE (1080×1080) & PORTRAIT (1080×1350) STACKED LAYOUT
    const gap = 18;
    const tileW = (contentW - gap * 2) / 3;
    const tileH = isPortrait ? 156 : 138;

    kpiItems.forEach((k, idx) => {
      const tx = contentX + idx * (tileW + gap);
      drawRoundedRect(ctx, tx, y, tileW, tileH, 24);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.font = `800 15px ${fontSans}`;
      ctx.fillText(k.label, tx + 22, y + 36);

      ctx.fillStyle = palette.fg;
      ctx.font = `900 ${isPortrait ? 48 : 44}px ${fontMono}`;
      ctx.fillText(k.value, tx + 22, y + (isPortrait ? 96 : 88));

      ctx.fillStyle = palette.muted;
      ctx.font = `600 15px ${fontSans}`;
      ctx.fillText(wrapText(ctx, k.sub, tileW - 40, 1)[0], tx + 22, y + tileH - 22);
    });

    y += tileH + (isPortrait ? 28 : 22);

    // Equivalence hero box
    if (opts.showEquivalence) {
      const eq = stats.equivalences[0];
      const eq2 = isPortrait ? stats.equivalences[1] : undefined;
      const eqBoxH = eq2 ? 290 : isPortrait ? 228 : 196;

      drawRoundedRect(ctx, contentX, y, contentW, eqBoxH, 26);
      ctx.fillStyle = isCrustacean ? palette.surfaceAlt : palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.brand;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = palette.brand;
      ctx.font = `800 16px ${fontSans}`;
      ctx.fillText(
        eq
          ? `THAT'S EQUIVALENT TO · ${eq.categoryLabel.toUpperCase()}`
          : "REAL-WORLD PERSPECTIVE",
        contentX + 28,
        y + 38,
      );

      ctx.fillStyle = palette.fg;
      ctx.font = `900 ${isPortrait ? 38 : 34}px ${fontSans}`;
      const eqHeadline = eq ? eq.headline : "Every micro-break adds up";
      const hLines = wrapText(ctx, eqHeadline, contentW - 56, 2);
      hLines.forEach((line, i) => {
        ctx.fillText(line, contentX + 28, y + 82 + i * 42);
      });

      const descStart = y + 82 + hLines.length * 42 + 6;
      ctx.fillStyle = palette.muted;
      ctx.font = `500 19px ${fontSans}`;
      const descText = eq
        ? isCrustacean
          ? eq.cheekyText
          : eq.politeText
        : "Complete push-ups, squats, planks, or desk stretches to unlock real-world comparisons.";
      const dLines = wrapText(ctx, descText, contentW - 56, 2);
      dLines.forEach((line, i) => {
        ctx.fillText(line, contentX + 28, descStart + i * 26);
      });

      if (eq2) {
        const subY = y + eqBoxH - 72;
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(contentX + 28, subY - 12);
        ctx.lineTo(contentX + contentW - 28, subY - 12);
        ctx.stroke();

        ctx.fillStyle = palette.teal;
        ctx.font = `800 16px ${fontSans}`;
        ctx.fillText(`ALSO · ${eq2.categoryLabel.toUpperCase()}:`, contentX + 28, subY + 14);
        ctx.fillStyle = palette.fg;
        ctx.font = `800 22px ${fontSans}`;
        ctx.fillText(
          `${eq2.headline} (${eq2.metricBadge})`,
          contentX + 28,
          subY + 46,
        );
      }

      y += eqBoxH + (isPortrait ? 26 : 20);
    }

    // Top Cumulative Exercises
    if (opts.showExercises) {
      const topCount = isPortrait ? 5 : 4;
      const topList = stats.exerciseTotals.slice(0, topCount);
      const reserveBottom = (opts.showBadges ? 94 : 0) + 56 + pad;
      const exBoxH = Math.max(200, H - y - reserveBottom);

      drawRoundedRect(ctx, contentX, y, contentW, exBoxH, 26);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.font = `800 16px ${fontSans}`;
      ctx.fillText("TOP CUMULATIVE MOVEMENTS", contentX + 28, y + 38);

      if (topList.length === 0) {
        ctx.fillStyle = palette.muted;
        ctx.font = `500 20px ${fontSans}`;
        ctx.fillText("Log a few sets to populate your movement breakdown.", contentX + 28, y + 96);
      } else {
        const maxVal = Math.max(
          1,
          ...topList.map((e) => (e.unit === "sec" ? e.total * 0.5 : e.total)),
        );
        const step = Math.min(82, Math.floor((exBoxH - 64) / topList.length));
        topList.forEach((ex, i) => {
          const ry = y + 72 + i * step;
          const valLabel =
            ex.unit === "sec"
              ? formatDurationHuman(ex.total)
              : `${formatCompactNumber(ex.total)} reps`;

          ctx.fillStyle = palette.fg;
          ctx.font = `700 21px ${fontSans}`;
          ctx.fillText(wrapText(ctx, ex.name, contentW - 220, 1)[0], contentX + 28, ry);

          ctx.fillStyle = ex.category === "mobility" ? palette.teal : palette.brand;
          ctx.font = `800 21px ${fontMono}`;
          ctx.textAlign = "right";
          ctx.fillText(valLabel, contentX + contentW - 28, ry);
          ctx.textAlign = "left";

          const barW = contentW - 56;
          const ratio = Math.max(
            0.07,
            (ex.unit === "sec" ? ex.total * 0.5 : ex.total) / maxVal,
          );
          drawRoundedRect(ctx, contentX + 28, ry + 13, barW, 13, 999);
          ctx.fillStyle = palette.accentBarBg;
          ctx.fill();
          drawRoundedRect(ctx, contentX + 28, ry + 13, Math.round(barW * ratio), 13, 999);
          ctx.fillStyle = ex.category === "mobility" ? palette.teal : palette.brand;
          ctx.fill();
        });
      }

      y += exBoxH + 18;
    }

    // Weekly Rhythm + Full Spine Crowns footer strip
    if (opts.showBadges) {
      const stripH = 74;
      const halfW = (contentW - 18) / 2;

      // Left pill: Weekly Rhythm
      drawRoundedRect(ctx, contentX, y, halfW, stripH, 20);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.font = `700 14px ${fontSans}`;
      ctx.fillText("WEEKLY RHYTHM (3+ DAYS/WK)", contentX + 22, y + 28);
      ctx.fillStyle = palette.fg;
      ctx.font = `900 24px ${fontMono}`;
      ctx.fillText(
        `${opts.weeklyStreakWeeks} week${opts.weeklyStreakWeeks === 1 ? "" : "s"} strong`,
        contentX + 22,
        y + 58,
      );

      // Right pill: Full Spine Crowns
      const rx = contentX + halfW + 18;
      drawRoundedRect(ctx, rx, y, halfW, stripH, 20);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.font = `700 14px ${fontSans}`;
      ctx.fillText("FULL SPINE CROWNS (100% DAYS)", rx + 22, y + 28);
      ctx.fillStyle = palette.brand;
      ctx.font = `900 24px ${fontMono}`;
      ctx.fillText(
        `${opts.fullSpineCrowns} crown${opts.fullSpineCrowns === 1 ? "" : "s"} earned`,
        rx + 22,
        y + 58,
      );
    }
  }

  // =========================
  // BOTTOM FOOTER WATERMARK
  // =========================
  const footY = H - pad + 4;
  ctx.fillStyle = palette.muted;
  ctx.font = `700 ${isLandscape ? 14 : 16}px ${fontSans}`;
  ctx.fillText(stats.dateRangeLabel, contentX, footY);

  ctx.textAlign = "right";
  ctx.fillStyle = palette.muted;
  ctx.font = `700 ${isLandscape ? 14 : 16}px ${fontSans}`;
  ctx.fillText(
    isCrustacean
      ? "unshrimp · fight desk-shrimp posture · github.com/yc-chin/unshrimp"
      : "Unshrimp · Desktop Break & Movement Tracker",
    contentX + contentW,
    footY,
  );
  ctx.textAlign = "left";
}
