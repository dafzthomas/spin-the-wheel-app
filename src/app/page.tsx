"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { WheelEntry } from "@/lib/weighting";
import {
  loadState,
  saveState,
  loadSavedWheels,
  saveWheel,
  updateSavedWheel,
  deleteSavedWheel,
  SavedWheel,
} from "@/lib/storage";
import SpinWheel from "@/components/SpinWheel";
import NameList from "@/components/NameList";
import WheelSelector from "@/components/WheelSelector";
import WinnerModal from "@/components/WinnerModal";
import SpinHistory from "@/components/SpinHistory";
import Celebration3D from "@/components/Celebration3D";
import HavenLogo from "@/components/HavenLogo";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";

let idCounter = 0;
function nextId(): string {
  return `entry-${++idCounter}-${Date.now()}`;
}

interface HistoryEntry {
  name: string;
  timestamp: number;
}

interface UndoSnapshot {
  entries: WheelEntry[];
  history: HistoryEntry[];
}

const MAX_UNDO = 50;

export default function Home() {
  const [entries, setEntries] = useState<WheelEntry[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelEntry | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [savedWheels, setSavedWheels] = useState<SavedWheel[]>([]);
  const [activeWheelId, setActiveWheelId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const historyRef = useRef(history);
  historyRef.current = history;
  const hydrated = useRef(false);

  useEffect(() => {
    const saved = loadState();
    if (saved) {
      setEntries(saved.entries);
      setHistory(saved.history);
      const maxId = saved.entries.reduce((max, e) => {
        const match = e.id.match(/^entry-(\d+)/);
        return match ? Math.max(max, parseInt(match[1], 10)) : max;
      }, 0);
      idCounter = maxId;
    }
    setSavedWheels(loadSavedWheels());
    if (!saved || saved.entries.length === 0) setEditing(true);
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    saveState(entries, history);
  }, [entries, history]);

  const handleAdd = useCallback((names: string[]) => {
    setEntries((prev) => [
      ...prev,
      ...names.map((name) => ({ id: nextId(), name, hitCount: 0 })),
    ]);
  }, []);

  const handleRemove = useCallback((id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const handleShuffle = useCallback(() => {
    setEntries((prev) => {
      const shuffled = [...prev];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled;
    });
  }, []);

  const handleReset = useCallback(() => {
    setEntries((prev) => prev.map((e) => ({ ...e, hitCount: 0 })));
  }, []);

  const handleClear = useCallback(() => {
    setEntries([]);
    setHistory([]);
  }, []);

  const handleSpinStart = useCallback(() => {
    setSpinning(true);
    setWinner(null);
    setShowCelebration(false);
  }, []);

  const handleSpinEnd = useCallback((winner: WheelEntry) => {
    setSpinning(false);
    setEntries((prev) => {
      setUndoStack((stack) => [
        ...stack.slice(-(MAX_UNDO - 1)),
        { entries: prev, history: historyRef.current },
      ]);
      return prev.map((e) =>
        e.id === winner.id ? { ...e, hitCount: e.hitCount + 1 } : e
      );
    });
    setWinner({ ...winner, hitCount: winner.hitCount + 1 });
    setHistory((prev) => [{ name: winner.name, timestamp: Date.now() }, ...prev]);
    setShowCelebration(true);
  }, []);

  const handleCloseWinner = useCallback(() => {
    setWinner(null);
    setShowCelebration(false);
  }, []);

  const handleSpinAgain = useCallback(() => {
    setWinner(null);
    setShowCelebration(false);
  }, []);

  const handleRemoveWinner = useCallback(() => {
    if (winner) {
      setEntries((prev) => prev.filter((e) => e.id !== winner.id));
      setWinner(null);
      setShowCelebration(false);
    }
  }, [winner]);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    setUndoStack([]);
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const snapshot = stack[stack.length - 1];
      setEntries(snapshot.entries);
      setHistory(snapshot.history);
      return stack.slice(0, -1);
    });
  }, []);

  const handleSaveWheel = useCallback(
    (name: string) => {
      const wheel = saveWheel(name, entries, history);
      setSavedWheels(loadSavedWheels());
      setActiveWheelId(wheel.id);
    },
    [entries, history]
  );

  const handleLoadWheel = useCallback((wheel: SavedWheel) => {
    setEntries(wheel.entries);
    setHistory(wheel.history);
    setActiveWheelId(wheel.id);
    const maxId = wheel.entries.reduce((max, e) => {
      const match = e.id.match(/^entry-(\d+)/);
      return match ? Math.max(max, parseInt(match[1], 10)) : max;
    }, 0);
    idCounter = maxId;
  }, []);

  const handleOverwriteWheel = useCallback(
    (id: string) => {
      updateSavedWheel(id, { entries, history });
      setSavedWheels(loadSavedWheels());
    },
    [entries, history]
  );

  const handleDeleteWheel = useCallback(
    (id: string) => {
      deleteSavedWheel(id);
      setSavedWheels(loadSavedWheels());
      if (activeWheelId === id) setActiveWheelId(null);
    },
    [activeWheelId]
  );

  const handleRenameWheel = useCallback((id: string, name: string) => {
    updateSavedWheel(id, { name });
    setSavedWheels(loadSavedWheels());
  }, []);

  const handleNewWheel = useCallback(() => {
    setEntries([]);
    setHistory([]);
    setActiveWheelId(null);
    setUndoStack([]);
    setEditing(true);
    idCounter = 0;
  }, []);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--background)" }}>
      <header
        className="relative z-50 w-full py-4 px-6 flex items-center justify-between animate-fade-in-up"
        style={{ borderBottom: "1px solid var(--haven-cloud)" }}
      >
        <div className="flex items-center gap-3">
          <HavenLogo className="h-10 w-auto" />
          <div className="w-px h-6 bg-haven-cloud" />
          <span
            className="font-display text-haven-blue tracking-tight"
            style={{ fontSize: "clamp(14px, 2vw, 18px)", fontWeight: 650 }}
          >
            Spin the Wheel
          </span>
        </div>
        <div className="flex items-center gap-3">
          {entries.some((e) => e.hitCount > 0) && (
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-haven-storm">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" />
                <path d="M7 3.5V7.5L9.5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              Mario Kart mode active
            </div>
          )}
          <button
            onClick={handleNewWheel}
            disabled={spinning}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md
              text-haven-storm bg-haven-fog hover:bg-haven-cloud
              transition-colors duration-150
              disabled:opacity-40"
            style={{ fontWeight: 650 }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            New Wheel
          </button>
          <WheelSelector
            savedWheels={savedWheels}
            activeWheelId={activeWheelId}
            onSave={handleSaveWheel}
            onLoad={handleLoadWheel}
            onOverwrite={handleOverwriteWheel}
            onDelete={handleDeleteWheel}
            onRename={handleRenameWheel}
            hasEntries={entries.length > 0}
            disabled={spinning}
          />
          <div className="w-px h-6 bg-haven-cloud" />
          <Show when="signed-out">
            <SignInButton>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md
                  text-white transition-colors duration-150"
                style={{ fontWeight: 650, background: "var(--haven-blue)" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--haven-blue-dark)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "var(--haven-blue)")}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <circle cx="7" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M2.5 12.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                Sign in
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: "w-8 h-8",
                },
              }}
            />
          </Show>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row gap-6 lg:gap-10 p-4 sm:p-6 lg:p-10 max-w-[1400px] mx-auto w-full">
        <section className="flex-1 flex items-center justify-center animate-scale-in">
          <SpinWheel
            entries={entries}
            onSpinEnd={handleSpinEnd}
            spinning={spinning}
            onSpinStart={handleSpinStart}
          />
        </section>

        <aside className="w-full lg:w-[360px] xl:w-[400px] shrink-0 flex flex-col gap-6">
          <NameList
            entries={entries}
            onAdd={handleAdd}
            onRemove={handleRemove}
            onShuffle={handleShuffle}
            onReset={handleReset}
            onClear={handleClear}
            disabled={spinning}
            editing={editing}
            onEditingChange={setEditing}
          />
          <SpinHistory
            history={history}
            onClear={handleClearHistory}
            canUndo={undoStack.length > 0}
            onUndo={handleUndo}
          />

          {entries.some((e) => e.hitCount > 0) && (
            <div
              className="rounded-xl p-4 animate-fade-in-up"
              style={{
                background: "var(--haven-sand)",
                border: "1px solid var(--haven-cloud)",
              }}
            >
              <h3 className="font-display text-haven-navy text-sm mb-2" style={{ fontWeight: 650 }}>
                Weighting
              </h3>
              <p className="text-xs text-haven-storm leading-relaxed">
                Mario Kart rules active. Those selected fewer times get a bigger
                slice next spin. Nobody escapes forever.
              </p>
              <div className="mt-3 space-y-1">
                {[...entries]
                  .sort((a, b) => a.hitCount - b.hitCount)
                  .slice(0, 5)
                  .map((e) => (
                    <div key={e.id} className="flex items-center gap-2 text-xs">
                      <span className="font-medium text-foreground truncate flex-1">
                        {e.name}
                      </span>
                      <span className="text-haven-storm tabular-nums">
                        {e.hitCount}x
                      </span>
                      <div className="w-16 h-1.5 rounded-full bg-haven-cloud overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(
                              10,
                              100 -
                                (e.hitCount /
                                  Math.max(1, Math.max(...entries.map((x) => x.hitCount)))) *
                                  80
                            )}%`,
                            background: "var(--haven-blue)",
                          }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </aside>
      </main>

      <Celebration3D active={showCelebration} />
      <WinnerModal
        winner={winner}
        onClose={handleCloseWinner}
        onSpinAgain={handleSpinAgain}
        onRemoveWinner={handleRemoveWinner}
      />
    </div>
  );
}
