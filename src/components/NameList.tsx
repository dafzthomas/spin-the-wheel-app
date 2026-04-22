"use client";

import { useState, useRef } from "react";
import { WheelEntry } from "@/lib/weighting";

interface NameListProps {
  entries: WheelEntry[];
  onAdd: (names: string[]) => void;
  onRemove: (id: string) => void;
  onShuffle: () => void;
  onReset: () => void;
  onClear: () => void;
  disabled: boolean;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  canEdit?: boolean;
}

export default function NameList({
  entries,
  onAdd,
  onRemove,
  onShuffle,
  onReset,
  onClear,
  disabled,
  editing,
  onEditingChange,
  canEdit = true,
}: NameListProps) {
  const [inputValue, setInputValue] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [bulkValue, setBulkValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    onAdd([trimmed]);
    setInputValue("");
    inputRef.current?.focus();
  };

  const handleBulkAdd = () => {
    const names = bulkValue
      .split(/[\n,]+/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (names.length > 0) {
      onAdd(names);
      setBulkValue("");
      setShowBulk(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text");
    if (text.includes("\n") || text.includes(",")) {
      e.preventDefault();
      const names = text
        .split(/[\n,]+/)
        .map((n) => n.trim())
        .filter(Boolean);
      onAdd(names);
      setInputValue("");
    }
  };

  return (
    <div className="w-full animate-fade-in-up" style={{ animationDelay: "150ms" }}>
      <div className="flex items-center justify-between mb-4">
        <h2
          className="font-display text-haven-navy tracking-tight"
          style={{ fontSize: "clamp(18px, 2.5vw, 24px)", fontWeight: 650 }}
        >
          Participants
        </h2>
        <div className="flex items-center gap-2">
          <span
            className="text-haven-storm text-sm tabular-nums"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {entries.length} {entries.length === 1 ? "name" : "names"}
          </span>
          {canEdit && (
            <button
              onClick={() => onEditingChange(!editing)}
              disabled={disabled}
              className={`px-3 py-1 text-sm rounded-md transition-colors duration-150 disabled:opacity-40
                ${editing
                  ? "text-white bg-haven-blue hover:bg-haven-blue-dark"
                  : "text-haven-blue bg-haven-ice hover:bg-haven-sky/30"
                }`}
              style={{ fontWeight: 650 }}
            >
              {editing ? "Done" : "Edit"}
            </button>
          )}
        </div>
      </div>

      {editing && (
        <>
          <form onSubmit={handleSubmit} className="flex gap-2 mb-3 animate-fade-in-up">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onPaste={handlePaste}
              placeholder="Type a name..."
              disabled={disabled}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-lg bg-white
                border border-haven-cloud
                text-foreground placeholder:text-haven-rain
                focus:border-haven-blue focus:outline-none
                transition-colors duration-200
                disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={disabled || !inputValue.trim()}
              className="px-5 py-2.5 rounded-lg text-white
                bg-haven-blue hover:bg-haven-blue-dark
                active:scale-95
                transition-all duration-150
                disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ fontWeight: 650 }}
            >
              Add
            </button>
          </form>

          <div className="flex gap-2 mb-4 flex-wrap animate-fade-in-up">
            <button
              onClick={() => setShowBulk(!showBulk)}
              disabled={disabled}
              className="px-3 py-1.5 text-sm rounded-md
                text-haven-blue bg-haven-ice hover:bg-haven-sky/30
                transition-colors duration-150
                disabled:opacity-40"
              style={{ fontWeight: 650 }}
            >
              {showBulk ? "Close" : "Bulk Add"}
            </button>
            <button
              onClick={onShuffle}
              disabled={disabled || entries.length < 2}
              className="px-3 py-1.5 text-sm rounded-md
                text-haven-storm bg-haven-fog hover:bg-haven-cloud
                transition-colors duration-150
                disabled:opacity-40"
              style={{ fontWeight: 650 }}
            >
              Shuffle
            </button>
            <button
              onClick={onReset}
              disabled={disabled || entries.every((e) => e.hitCount === 0)}
              className="px-3 py-1.5 text-sm rounded-md
                text-haven-storm bg-haven-fog hover:bg-haven-cloud
                transition-colors duration-150
                disabled:opacity-40"
              style={{ fontWeight: 650 }}
            >
              Reset Scores
            </button>
            <button
              onClick={onClear}
              disabled={disabled || entries.length === 0}
              className="px-3 py-1.5 text-sm rounded-md
                text-haven-red bg-red-50 hover:bg-red-100
                transition-colors duration-150
                disabled:opacity-40"
              style={{ fontWeight: 650 }}
            >
              Clear All
            </button>
          </div>

          {showBulk && (
            <div className="mb-4 animate-scale-in">
              <textarea
                value={bulkValue}
                onChange={(e) => setBulkValue(e.target.value)}
                placeholder="Paste names here — one per line or comma-separated"
                rows={4}
                className="w-full px-4 py-3 rounded-lg bg-white
                  border border-haven-cloud text-foreground
                  placeholder:text-haven-rain
                  focus:border-haven-blue focus:outline-none
                  transition-colors duration-200 resize-none"
              />
              <button
                onClick={handleBulkAdd}
                disabled={!bulkValue.trim()}
                className="mt-2 px-4 py-2 rounded-lg text-sm
                  text-white bg-haven-blue hover:bg-haven-blue-dark
                  transition-colors duration-150
                  disabled:opacity-40"
                style={{ fontWeight: 650 }}
              >
                Add All
              </button>
            </div>
          )}
        </>
      )}

      <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
        {entries.length === 0 && (
          <p className="text-center text-haven-rain py-8 text-sm">
            No participants yet.{" "}
            {!editing && (
              <button
                onClick={() => onEditingChange(true)}
                className="text-haven-blue hover:underline"
                style={{ fontWeight: 650 }}
              >
                Add some names
              </button>
            )}
            {editing && "Add some names above to get spinning!"}
          </p>
        )}
        {entries.map((entry, i) => (
          <div
            key={entry.id}
            className={`group flex items-center gap-3 px-3 py-2 rounded-lg
              bg-white transition-colors duration-150
              ${editing ? "hover:bg-haven-ice/50" : ""}
              animate-slide-in-left`}
            style={{ animationDelay: `${Math.min(i * 30, 300)}ms` }}
          >
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ background: getEntryColor(i) }}
            />
            <span className="flex-1 text-sm truncate text-foreground" style={{ fontWeight: 650 }}>
              {entry.name}
            </span>
            {entry.hitCount > 0 && (
              <span
                className="text-xs tabular-nums px-2 py-0.5 rounded-full font-semibold"
                style={{
                  backgroundColor:
                    entry.hitCount >= 3
                      ? "#e5f1f8"
                      : entry.hitCount >= 1
                      ? "#fff8e1"
                      : "transparent",
                  color: entry.hitCount >= 3 ? "#0076b8" : "#b8860b",
                }}
              >
                {entry.hitCount}x
              </span>
            )}
            {editing && (
              <button
                onClick={() => onRemove(entry.id)}
                disabled={disabled}
                className="opacity-0 group-hover:opacity-100
                  w-6 h-6 flex items-center justify-center rounded
                  text-haven-rain hover:text-haven-red hover:bg-red-50
                  transition-all duration-150
                  disabled:hidden"
                aria-label={`Remove ${entry.name}`}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                  <path
                    d="M2 2l8 8M10 2l-8 8"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function getEntryColor(index: number): string {
  const colors = [
    "#0076b8", "#f88a30", "#1d3e73", "#ffcf33", "#4ac5bc",
    "#007cc2", "#e0004d", "#80bde0", "#ffbb13", "#005180",
    "#c0e8ff", "#006299",
  ];
  return colors[index % colors.length];
}
