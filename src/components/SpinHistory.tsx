"use client";

interface HistoryEntry {
  name: string;
  timestamp: number;
}

interface SpinHistoryProps {
  history: HistoryEntry[];
  onClear: () => void;
  canUndo: boolean;
  onUndo: () => void;
  canRedo: boolean;
  onRedo: () => void;
}

export default function SpinHistory({ history, onClear, canUndo, onUndo, canRedo, onRedo }: SpinHistoryProps) {
  if (history.length === 0) return null;

  return (
    <div className="w-full animate-fade-in-up" style={{ animationDelay: "300ms" }}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-display text-haven-navy text-sm tracking-tight" style={{ fontWeight: 650 }}>
          History
        </h3>
        <div className="flex items-center gap-2">
          {canUndo && (
            <button
              onClick={onUndo}
              className="flex items-center gap-1 text-xs text-haven-blue hover:text-haven-blue-dark transition-colors"
              style={{ fontWeight: 650 }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M3 5l-2-2 2-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M1 3h7a3 3 0 0 1 0 6H6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              Undo
            </button>
          )}
          {canRedo && (
            <button
              onClick={onRedo}
              className="flex items-center gap-1 text-xs text-haven-blue hover:text-haven-blue-dark transition-colors"
              style={{ fontWeight: 650 }}
            >
              Redo
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M9 5l2-2-2-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M11 3H4a3 3 0 0 0 0 6h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          )}
          <button
            onClick={onClear}
            className="text-xs text-haven-rain hover:text-haven-storm transition-colors"
          >
            Clear
          </button>
        </div>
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
