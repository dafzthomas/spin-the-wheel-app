// src/app/wheel/[slug]/page.tsx
"use client";

import { use, useState, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { useSessionId } from "@/hooks/useSessionId";
import { useClaimWheels } from "@/hooks/useClaimWheels";
import { WheelEntry } from "@/lib/weighting";
import SpinWheel from "@/components/SpinWheel";
import NameList from "@/components/NameList";
import SpinHistory from "@/components/SpinHistory";
import WinnerModal from "@/components/WinnerModal";
import Celebration3D from "@/components/Celebration3D";
import HavenLogo from "@/components/HavenLogo";
import ShareButton from "@/components/ShareButton";
import AccessLevelToggle from "@/components/AccessLevelToggle";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { useRouter } from "next/navigation";

export default function WheelPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const sessionId = useSessionId();
  useClaimWheels(sessionId);
  const router = useRouter();

  const wheel = useQuery(api.wheels.getBySlug, { slug });
  const rawEntries = useQuery(
    api.entries.getByWheel,
    wheel ? { wheelId: wheel._id } : "skip"
  );
  const rawHistory = useQuery(
    api.spinHistory.getByWheel,
    wheel ? { wheelId: wheel._id } : "skip"
  );
  const accessLevel = useQuery(
    api.wheels.getAccessLevel,
    wheel ? { wheelId: wheel._id, sessionId } : "skip"
  );

  const addEntries = useMutation(api.entries.add);
  const removeEntry = useMutation(api.entries.remove);
  const shuffleEntries = useMutation(api.entries.shuffle);
  const resetHitCounts = useMutation(api.entries.resetHitCounts);
  const clearEntries = useMutation(api.entries.clear);
  const recordSpin = useMutation(api.spinHistory.recordSpin);
  const clearHistory = useMutation(api.spinHistory.clear);
  const undoSpin = useMutation(api.spinHistory.undoSpin);
  const updateWheel = useMutation(api.wheels.update);
  const deleteWheel = useMutation(api.wheels.remove);

  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelEntry | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState("");
  const [redoStack, setRedoStack] = useState<
    { winnerName: string; entryId: string | null }[]
  >([]);

  const winnerEntryIdRef = useRef<Id<"entries"> | null>(null);

  if (wheel === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--background)" }}>
        <p className="text-haven-rain">Loading...</p>
      </div>
    );
  }

  if (wheel === null) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: "var(--background)" }}>
        <p className="text-haven-storm text-lg" style={{ fontWeight: 650 }}>Wheel not found</p>
        <button
          onClick={() => router.push("/")}
          className="px-4 py-2 rounded-lg text-white bg-haven-blue hover:bg-haven-blue-dark transition-colors"
          style={{ fontWeight: 650 }}
        >
          Go home
        </button>
      </div>
    );
  }

  const canEdit = accessLevel === "owner" || accessLevel === "editor";
  const canSpin = accessLevel !== "none";
  const canManage = accessLevel === "owner";

  const entries: WheelEntry[] = (rawEntries ?? []).map((e) => ({
    id: e._id,
    name: e.name,
    hitCount: e.hitCount,
  }));

  const entryIdMap = new Map(
    (rawEntries ?? []).map((e) => [e._id as string, e._id])
  );

  const history = (rawHistory ?? []).map((h) => ({
    name: h.winnerName,
    timestamp: h.timestamp,
  }));

  const handleAdd = async (names: string[]) => {
    await addEntries({ wheelId: wheel._id, sessionId, names });
  };

  const handleRemove = async (id: string) => {
    const entryId = entryIdMap.get(id);
    if (!entryId) return;
    await removeEntry({ wheelId: wheel._id, sessionId, entryId });
  };

  const handleShuffle = () => {
    shuffleEntries({ wheelId: wheel._id, sessionId });
  };

  const handleReset = () => {
    resetHitCounts({ wheelId: wheel._id, sessionId });
  };

  const handleClear = () => {
    clearEntries({ wheelId: wheel._id, sessionId });
  };

  const handleSpinStart = () => {
    setSpinning(true);
    setWinner(null);
    setShowCelebration(false);
  };

  const handleSpinEnd = (winner: WheelEntry) => {
    setSpinning(false);
    const entryId = entryIdMap.get(winner.id);
    if (entryId) {
      winnerEntryIdRef.current = entryId;
      recordSpin({ wheelId: wheel._id, sessionId, entryId });
    }
    setRedoStack([]);
    setWinner({ ...winner, hitCount: winner.hitCount + 1 });
    setShowCelebration(true);
  };

  const handleCloseWinner = () => {
    setWinner(null);
    setShowCelebration(false);
  };

  const handleSpinAgain = () => {
    setWinner(null);
    setShowCelebration(false);
  };

  const handleRemoveWinner = () => {
    if (winner && winnerEntryIdRef.current) {
      removeEntry({
        wheelId: wheel._id,
        sessionId,
        entryId: winnerEntryIdRef.current,
      });
      setWinner(null);
      setShowCelebration(false);
    }
  };

  const handleClearHistory = () => {
    clearHistory({ wheelId: wheel._id, sessionId });
    setRedoStack([]);
  };

  const handleUndo = async () => {
    const result = await undoSpin({ wheelId: wheel._id, sessionId });
    if (result) {
      setRedoStack((prev) => [...prev, result]);
    }
  };

  const handleRedo = async () => {
    const item = redoStack[redoStack.length - 1];
    if (!item || !item.entryId) return;
    const entryId = entryIdMap.get(item.entryId);
    if (!entryId) return;
    await recordSpin({ wheelId: wheel._id, sessionId, entryId });
    setRedoStack((prev) => prev.slice(0, -1));
  };

  const handleAccessLevelChange = (level: "view_and_spin" | "editable") => {
    updateWheel({ wheelId: wheel._id, sessionId, accessLevel: level });
  };

  const handleDeleteWheel = async () => {
    await deleteWheel({ wheelId: wheel._id, sessionId });
    router.push("/");
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--background)" }}>
      <header
        className="relative z-50 w-full py-4 px-6 flex items-center justify-between animate-fade-in-up"
        style={{ borderBottom: "1px solid var(--haven-cloud)" }}
      >
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/")} className="shrink-0">
            <HavenLogo className="h-10 w-auto" />
          </button>
          <div className="w-px h-6 bg-haven-cloud" />
          {editingName && canManage ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = nameValue.trim();
                if (trimmed && trimmed !== wheel.name) {
                  updateWheel({ wheelId: wheel._id, sessionId, name: trimmed });
                }
                setEditingName(false);
              }}
              className="flex items-center gap-2"
            >
              <input
                autoFocus
                type="text"
                value={nameValue}
                onChange={(e) => setNameValue(e.target.value)}
                onBlur={() => setEditingName(false)}
                className="font-display text-haven-blue tracking-tight bg-transparent
                  border-b-2 border-haven-blue focus:outline-none"
                style={{ fontSize: "clamp(14px, 2vw, 18px)", fontWeight: 650 }}
              />
            </form>
          ) : (
            <button
              onClick={() => {
                if (canManage) {
                  setNameValue(wheel.name);
                  setEditingName(true);
                }
              }}
              className={`font-display text-haven-blue tracking-tight truncate ${
                canManage ? "hover:underline cursor-pointer" : ""
              }`}
              style={{ fontSize: "clamp(14px, 2vw, 18px)", fontWeight: 650 }}
              disabled={!canManage}
            >
              {wheel.name}
            </button>
          )}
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
          <ShareButton slug={slug} />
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
                Sign in
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <UserButton
              appearance={{ elements: { avatarBox: "w-8 h-8" } }}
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
            canSpin={canSpin}
          />
        </section>

        <aside className="w-full lg:w-[360px] xl:w-[400px] shrink-0 flex flex-col gap-6">
          {canManage && (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <AccessLevelToggle
                accessLevel={wheel.accessLevel}
                onChange={handleAccessLevelChange}
                disabled={spinning}
              />
              {!confirmDelete ? (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="text-xs text-haven-rain hover:text-haven-red transition-colors"
                  style={{ fontWeight: 650 }}
                >
                  Delete wheel
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDeleteWheel}
                    className="text-xs text-white bg-haven-red px-2 py-1 rounded hover:opacity-80"
                    style={{ fontWeight: 650 }}
                  >
                    Confirm delete
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-haven-storm"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}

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
            canEdit={canEdit}
          />
          <SpinHistory
            history={history}
            onClear={handleClearHistory}
            canUndo={canManage && history.length > 0}
            onUndo={handleUndo}
            canRedo={canManage && redoStack.length > 0}
            onRedo={handleRedo}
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
        canRemove={canEdit}
      />
    </div>
  );
}
