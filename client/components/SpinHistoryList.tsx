import type { Spin } from "../../shared/types";

export type SpinHistoryListProps = {
  spins: Spin[];
  isOwner: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
};

export function SpinHistoryList({
  spins, isOwner, canUndo, canRedo, onUndo, onRedo, onClear,
}: SpinHistoryListProps) {
  return (
    <section className="border border-neutral-200 rounded-lg p-4">
      <header className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">History</h2>
        {isOwner ? (
          <div className="flex gap-2 text-xs">
            <button type="button" disabled={!canUndo} onClick={onUndo} className="disabled:opacity-30">Undo</button>
            <button type="button" disabled={!canRedo} onClick={onRedo} className="disabled:opacity-30">Redo</button>
            <button
              type="button"
              onClick={() => { if (confirm("Clear all history?")) onClear(); }}
              className="text-red-600"
            >
              Clear
            </button>
          </div>
        ) : null}
      </header>
      {spins.length === 0 ? (
        <p className="text-xs text-neutral-500">No spins yet.</p>
      ) : (
        <ul className="text-sm space-y-1 max-h-72 overflow-y-auto">
          {spins.map((s, i) => (
            <li key={s.id} className="flex justify-between">
              <span>#{spins.length - i} {s.winnerName}</span>
              <span className="text-xs text-neutral-500">{new Date(s.timestamp).toLocaleTimeString()}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
