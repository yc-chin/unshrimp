import { ExternalLink, Play, X } from "lucide-react";
import { getExerciseVideoUrl } from "../data/presets";
import { openExternalUrl } from "../lib/tauriApi";
import type { MuscleGroup } from "../types";

export interface GuideTarget {
  name: string;
  muscleGroup: MuscleGroup;
  muscles: string;
  videoUrl: string;
  videoTitle: string;
  cues: string[];
}

interface Props {
  exercise: GuideTarget | null;
  onClose: () => void;
}

export function ExerciseGuideModal({ exercise, onClose }: Props) {
  if (!exercise) return null;

  const url = getExerciseVideoUrl(exercise);
  const isFallbackSearch = !exercise.videoUrl?.trim();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-pop-in w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold">{exercise.name}</h3>
              <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--fg-muted)] font-medium">
                {exercise.muscleGroup}
              </span>
            </div>
            <p className="text-xs text-[var(--fg-muted)]">
              Targets: {exercise.muscles || exercise.muscleGroup}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close guide"
            className="p-1 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-3.5 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-muted)]">
            Key Form Cues
          </div>
          <ul className="list-disc pl-4 space-y-1.5 text-xs leading-relaxed">
            {(exercise.cues.length
              ? exercise.cues
              : ["Move with control, neutral posture, and steady breathing."]
            ).map((cue, idx) => (
              <li key={idx}>{cue}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--brand)] text-white flex items-center justify-center shrink-0">
              <Play className="w-4 h-4 fill-current" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">
                {exercise.videoTitle ||
                  (isFallbackSearch
                    ? `Search "${exercise.name}" tutorial`
                    : "Custom Form Guide")}
              </div>
              <div className="text-xs text-[var(--fg-muted)] truncate">
                {isFallbackSearch
                  ? "Opens YouTube search in your browser"
                  : "Opens YouTube tutorial in your browser"}
              </div>
            </div>
          </div>
          <button
            onClick={() => void openExternalUrl(url)}
            className="px-3 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
          >
            <span>Watch</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
