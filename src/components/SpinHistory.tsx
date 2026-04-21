"use client";

interface HistoryEntry {
  name: string;
  timestamp: number;
}

interface SpinHistoryProps {
  history: HistoryEntry[];
  onClear: () => void;
}

export default function SpinHistory({ history, onClear }: SpinHistoryProps) {
  if (history.length === 0) return null;

  return (
    <div className="w-full animate-fade-in-up" style={{ animationDelay: "300ms" }}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-display text-haven-navy text-sm tracking-tight" style={{ fontWeight: 650 }}>
          History
        </h3>
        <button
          onClick={onClear}
          className="text-xs text-haven-rain hover:text-haven-storm transition-colors"
        >
          Clear
        </button>
      </div>
      <div className="space-y-1 max-h-[200px] overflow-y-auto">
        {history.map((entry, i) => (
          <div
            key={entry.timestamp}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md
              bg-white/80 text-sm animate-slide-in-left"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <span className="w-5 h-5 rounded-full bg-haven-ice text-haven-navy
              text-xs flex items-center justify-center shrink-0" style={{ fontWeight: 650 }}>
              {history.length - i}
            </span>
            <span className="text-foreground truncate" style={{ fontWeight: 650 }}>{entry.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
