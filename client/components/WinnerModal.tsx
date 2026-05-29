import type { WheelEntry } from "../../shared/weighting";

export type WinnerModalProps = {
  winner: WheelEntry | null;
  hitCount: number;
  canRemove: boolean;
  onSpinAgain: () => void;
  onRemoveAndSpin: () => void;
  onClose: () => void;
};

export function WinnerModal({
  winner, hitCount, canRemove, onSpinAgain, onRemoveAndSpin, onClose,
}: WinnerModalProps) {
  if (!winner) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-br from-[#0076b8] to-[#1d3e73] text-white">
          <p className="text-sm uppercase tracking-wide opacity-80">Winner</p>
          <p className="text-3xl font-bold mt-1 break-words">{winner.name}</p>
          <p className="text-sm opacity-80 mt-1">Selected {hitCount} time{hitCount === 1 ? "" : "s"}</p>
        </div>
        <div className="p-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onSpinAgain}
            className="w-full bg-[#0076b8] text-white font-medium rounded px-4 py-2"
          >
            Spin again
          </button>
          {canRemove ? (
            <button
              type="button"
              onClick={onRemoveAndSpin}
              className="w-full border border-neutral-300 rounded px-4 py-2"
            >
              Remove & spin
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="w-full text-neutral-500 px-4 py-2"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
