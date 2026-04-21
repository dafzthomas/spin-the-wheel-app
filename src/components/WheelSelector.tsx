"use client";

import { useState, useRef, useEffect } from "react";
import { SavedWheel } from "@/lib/storage";

interface WheelSelectorProps {
  savedWheels: SavedWheel[];
  activeWheelId: string | null;
  onSave: (name: string) => void;
  onLoad: (wheel: SavedWheel) => void;
  onOverwrite: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  hasEntries: boolean;
  disabled: boolean;
}

export default function WheelSelector({
  savedWheels,
  activeWheelId,
  onSave,
  onLoad,
  onOverwrite,
  onDelete,
  onRename,
  hasEntries,
  disabled,
}: WheelSelectorProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const saveInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSaving(false);
        setRenamingId(null);
        setConfirmDeleteId(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  useEffect(() => {
    if (saving) saveInputRef.current?.focus();
  }, [saving]);

  useEffect(() => {
    if (renamingId) renameInputRef.current?.focus();
  }, [renamingId]);

  const handleSave = () => {
    const trimmed = saveName.trim();
    if (!trimmed) return;
    onSave(trimmed);
    setSaveName("");
    setSaving(false);
  };

  const handleRename = (id: string) => {
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    onRename(id, trimmed);
    setRenamingId(null);
  };

  const sorted = [...savedWheels].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div ref={panelRef} className="relative z-50">
      <button
        onClick={() => setOpen(!open)}
        disabled={disabled}
        className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-md
          text-haven-blue bg-haven-ice hover:bg-haven-sky/30
          transition-colors duration-150
          disabled:opacity-40"
        style={{ fontWeight: 650 }}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <rect x="1" y="1" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4 4h6M4 7h6M4 10h3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
        Saved Wheels
        {savedWheels.length > 0 && (
          <span className="text-xs text-haven-storm tabular-nums">
            ({savedWheels.length})
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute top-full mt-2 right-0 z-40 w-72
            bg-white rounded-xl shadow-lg border border-haven-cloud
            animate-scale-in origin-top-right"
        >
          <div className="p-3 border-b border-haven-cloud/50">
            {!saving ? (
              <button
                onClick={() => setSaving(true)}
                disabled={!hasEntries}
                className="w-full py-2 rounded-lg text-sm text-white
                  bg-haven-blue hover:bg-haven-blue-dark
                  transition-colors duration-150
                  disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ fontWeight: 650 }}
              >
                Save Current Wheel
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSave();
                }}
                className="flex gap-2"
              >
                <input
                  ref={saveInputRef}
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="Wheel name..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm
                    bg-haven-fog border border-haven-cloud
                    text-foreground placeholder:text-haven-rain
                    focus:border-haven-blue focus:outline-none
                    transition-colors duration-200"
                />
                <button
                  type="submit"
                  disabled={!saveName.trim()}
                  className="px-3 py-2 rounded-lg text-sm text-white
                    bg-haven-blue hover:bg-haven-blue-dark
                    transition-colors duration-150
                    disabled:opacity-40"
                  style={{ fontWeight: 650 }}
                >
                  Save
                </button>
              </form>
            )}
          </div>

          <div className="max-h-[300px] overflow-y-auto">
            {sorted.length === 0 ? (
              <p className="text-center text-haven-rain text-sm py-6">
                No saved wheels yet
              </p>
            ) : (
              sorted.map((wheel) => (
                <div
                  key={wheel.id}
                  className={`group px-3 py-2.5 border-b border-haven-cloud/30 last:border-0
                    hover:bg-haven-ice/50 transition-colors duration-150
                    ${wheel.id === activeWheelId ? "bg-haven-ice/70" : ""}`}
                >
                  {renamingId === wheel.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleRename(wheel.id);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        className="flex-1 min-w-0 px-2 py-1 rounded text-sm
                          bg-white border border-haven-cloud
                          focus:border-haven-blue focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!renameValue.trim()}
                        className="text-xs text-haven-blue hover:text-haven-blue-dark
                          disabled:opacity-40"
                        style={{ fontWeight: 650 }}
                      >
                        OK
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        className="text-xs text-haven-storm"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : confirmDeleteId === wheel.id ? (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-haven-red" style={{ fontWeight: 650 }}>
                        Delete &ldquo;{wheel.name}&rdquo;?
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            onDelete(wheel.id);
                            setConfirmDeleteId(null);
                          }}
                          className="text-xs text-white bg-haven-red px-2 py-1 rounded
                            hover:opacity-80 transition-opacity"
                          style={{ fontWeight: 650 }}
                        >
                          Delete
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs text-haven-storm"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onLoad(wheel)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="text-sm text-foreground truncate"
                            style={{ fontWeight: 650 }}
                          >
                            {wheel.name}
                          </span>
                          {wheel.id === activeWheelId && (
                            <span className="shrink-0 w-1.5 h-1.5 rounded-full bg-haven-blue" />
                          )}
                        </div>
                        <span className="text-xs text-haven-rain">
                          {wheel.entries.length} {wheel.entries.length === 1 ? "name" : "names"}
                          {" · "}
                          {formatRelativeTime(wheel.updatedAt)}
                        </span>
                      </button>
                      <div className="shrink-0 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {wheel.id === activeWheelId && (
                          <button
                            onClick={() => onOverwrite(wheel.id)}
                            title="Update with current wheel"
                            className="w-6 h-6 flex items-center justify-center rounded
                              text-haven-rain hover:text-haven-blue hover:bg-haven-ice
                              transition-colors"
                          >
                            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                              <path d="M10 6A4 4 0 1 1 6 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              <path d="M6 1v2h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setRenamingId(wheel.id);
                            setRenameValue(wheel.name);
                          }}
                          title="Rename"
                          className="w-6 h-6 flex items-center justify-center rounded
                            text-haven-rain hover:text-haven-storm hover:bg-haven-fog
                            transition-colors"
                        >
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                            <path d="M8.5 1.5l2 2L4 10H2v-2l6.5-6.5z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(wheel.id)}
                          title="Delete"
                          className="w-6 h-6 flex items-center justify-center rounded
                            text-haven-rain hover:text-haven-red hover:bg-red-50
                            transition-colors"
                        >
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                            <path d="M2 3h8M4.5 3V2h3v1M3 3l.5 7h5l.5-7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}
