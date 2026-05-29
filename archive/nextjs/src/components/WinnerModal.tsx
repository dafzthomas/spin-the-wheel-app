"use client";

import { useEffect, useRef } from "react";
import { WheelEntry } from "@/lib/weighting";

interface WinnerModalProps {
  winner: WheelEntry | null;
  onClose: () => void;
  onSpinAgain: () => void;
  onRemoveWinner: () => void;
  canRemove?: boolean;
}

export default function WinnerModal({
  winner,
  onClose,
  onSpinAgain,
  onRemoveWinner,
  canRemove = true,
}: WinnerModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!winner) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [winner, onClose]);

  if (!winner) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="absolute inset-0 bg-haven-navy/60 backdrop-blur-sm"
        style={{
          animation: "fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) both",
        }}
      />

      <div
        ref={modalRef}
        className="relative z-10 max-w-md w-full animate-winner-reveal"
        role="dialog"
        aria-modal="true"
        aria-label="Winner"
      >
        <div className="bg-white rounded-lg overflow-hidden">
          <div
            className="py-8 px-6 text-center"
            style={{
              background: "linear-gradient(90deg, #007cc2 0%, #1d3e73 100%)",
            }}
          >
            <p className="text-haven-sky text-sm uppercase tracking-widest mb-2" style={{ fontWeight: 650 }}>
              Winner
            </p>
            <h2
              className="font-display text-white leading-tight"
              style={{ fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 775 }}
            >
              {winner.name}
            </h2>
            <p className="text-haven-sky/70 text-sm mt-2 tabular-nums">
              Selected {winner.hitCount}x total
            </p>
          </div>

          <div className="p-5 flex flex-col gap-2.5">
            <button
              onClick={onSpinAgain}
              className="w-full py-3 rounded-lg text-white
                bg-haven-blue hover:bg-haven-blue-dark
                active:scale-[0.98]
                transition-all duration-150"
              style={{ fontWeight: 650 }}
            >
              Spin Again
            </button>
            {canRemove && (
              <button
                onClick={onRemoveWinner}
                className="w-full py-3 rounded-lg
                  text-haven-red bg-red-50 hover:bg-red-100
                  active:scale-[0.98]
                  transition-all duration-150"
                style={{ fontWeight: 650 }}
              >
                Remove &amp; Spin
              </button>
            )}
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-lg
                text-haven-storm hover:bg-haven-fog
                transition-colors duration-150"
              style={{ fontWeight: 650 }}
            >
              Close
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
