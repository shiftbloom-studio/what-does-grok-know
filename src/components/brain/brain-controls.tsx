"use client";

import type { ColorMode } from "@/lib/types/visualization";
import { cn } from "@/lib/utils/format-utils";

interface BrainControlsProps {
  colorMode: ColorMode;
  onColorModeChange: (mode: ColorMode) => void;
  onSaveImage: () => void;
}

const modes: { value: ColorMode; label: string }[] = [
  { value: "topic", label: "Topics" },
  { value: "sentiment", label: "Sentiment" },
  { value: "time", label: "Timeline" },
  { value: "model", label: "Model" },
  { value: "activity", label: "Activity" },
];

export function BrainControls({ colorMode, onColorModeChange, onSaveImage }: BrainControlsProps) {
  return (
    <div className="absolute bottom-6 left-6 z-10 flex max-w-[calc(100%-3rem)] flex-wrap gap-2 p-2 rounded-xl bg-brand-deep/80 backdrop-blur-md border border-white/10 shadow-xl">
      {modes.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          onClick={() => onColorModeChange(value)}
          className={cn(
            "px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200",
            colorMode === value
              ? "bg-brand-primary text-white border border-transparent"
              : "text-white/60 hover:text-white hover:bg-white/15 border border-white/10",
          )}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        onClick={onSaveImage}
        className="px-3 py-1.5 text-xs font-medium rounded-lg text-white underline underline-offset-4 decoration-white/40 hover:decoration-white"
      >
        Save image
      </button>
    </div>
  );
}
