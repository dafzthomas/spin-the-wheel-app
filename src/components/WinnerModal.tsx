"use client";

import { useEffect, useRef } from "react";
import { WheelEntry } from "@/lib/weighting";

interface WinnerModalProps {
  winner: WheelEntry | null;
  onClose: () => void;
  onSpinAgain: () => void;
  onRemoveWinner: () => void;
}

export default function WinnerModal({
  winner,
  onClose,
  onSpinAgain,
  onRemoveWinner,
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
        <div className="bg-white rounded-2xl overflow-hidden">
          <div
            className="py-8 px-6 text-center"
            style={{
              background: "linear-gradient(135deg, #0076b8 0%, #1d3e73 100%)",
            }}
          >
            <p className="text-haven-sky text-sm font-semibold uppercase tracking-widest mb-2">
              Winner
            </p>
            <h2
              className="font-display font-black text-white leading-tight"
              style={{ fontSize: "clamp(28px, 5vw, 48px)" }}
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
              className="w-full py-3 rounded-xl font-semibold text-white
                bg-haven-blue hover:bg-haven-navy
                active:scale-[0.98]
                transition-all duration-150"
            >
              Spin Again
            </button>
            <button
              onClick={onRemoveWinner}
              className="w-full py-3 rounded-xl font-semibold
                text-haven-red bg-red-50 hover:bg-red-100
                active:scale-[0.98]
                transition-all duration-150"
            >
              Remove &amp; Spin
            </button>
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl font-medium
                text-haven-storm hover:bg-haven-fog
                transition-colors duration-150"
            >
              Close
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
