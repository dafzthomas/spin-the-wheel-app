import { useEffect, useMemo, useState } from "preact/hooks";
import { Link, useMutation, useNavigate, useParams, useQuery } from "lakebed/client";
import type { AccessLevel, Entry, Spin, Wheel } from "../../shared/types";
import type { WheelEntry } from "../../shared/weighting";
import { SpinWheel } from "../components/SpinWheel";
import { Confetti } from "../components/Confetti";
import { WinnerModal } from "../components/WinnerModal";
import { NameList } from "../components/NameList";
import { SpinHistoryList } from "../components/SpinHistoryList";
import { ShareButton } from "../components/ShareButton";
import { AccessLevelToggle } from "../components/AccessLevelToggle";

export function WheelPage() {
  const { slug } = useParams<{ slug: string }>();
  const wheels = useQuery<Wheel[]>("getAccessibleWheels") ?? [];
  const ownership = useQuery<Record<string, true>>("getMyWheelOwnership") ?? {};
  const allEntries = useQuery<Entry[]>("getAccessibleEntries") ?? [];
  const allSpins = useQuery<Spin[]>("getAccessibleSpins") ?? [];

  const enterWheel = useMutation<[slug: string], string | null>("enterWheel");
  const updateWheel = useMutation<
    [wheelId: string, patch: { name?: string; accessLevel?: AccessLevel }],
    void
  >("updateWheel");
  const deleteWheel = useMutation<[wheelId: string], void>("deleteWheel");
  const addEntries = useMutation<[wheelId: string, names: string[]], void>("addEntries");
  const removeEntry = useMutation<[entryId: string], void>("removeEntry");
  const shuffleEntries = useMutation<[wheelId: string], void>("shuffleEntries");
  const resetHitCounts = useMutation<[wheelId: string], void>("resetHitCounts");
  const clearEntries = useMutation<[wheelId: string], void>("clearEntries");
  const recordSpin = useMutation<[wheelId: string, entryId: string], void>("recordSpin");
  const undoLastSpin = useMutation<
    [wheelId: string],
    { entryId: string; winnerName: string } | null
  >("undoLastSpin");
  const clearSpinHistory = useMutation<[wheelId: string], void>("clearSpinHistory");

  const navigate = useNavigate();
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelEntry | null>(null);
  const [confettiRun, setConfettiRun] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [redoStack, setRedoStack] = useState<{ entryId: string; winnerName: string }[]>([]);
  const [enterAttempted, setEnterAttempted] = useState(false);
  const [enterFailed, setEnterFailed] = useState(false);

  const wheel = useMemo(() => wheels.find((w) => w.slug === slug) ?? null, [wheels, slug]);
  const isOwner = !!wheel && !!ownership[wheel.id];
  const canEdit = isOwner || (!!wheel && wheel.accessLevel === "editable");
  const canSpin = !!wheel;

  useEffect(() => {
    if (wheel || enterAttempted) return;
    setEnterAttempted(true);
    void enterWheel(slug).then((id) => {
      if (!id) setEnterFailed(true);
    });
  }, [slug, wheel, enterAttempted, enterWheel]);

  const entries = useMemo(
    () => (wheel ? allEntries.filter((e) => e.wheelId === wheel.id) : []),
    [allEntries, wheel]
  );
  const spins = useMemo(
    () =>
      wheel
        ? allSpins.filter((s) => s.wheelId === wheel.id).slice(0, 50)
        : [],
    [allSpins, wheel]
  );
  const wheelEntries = useMemo<WheelEntry[]>(
    () => entries.map((e) => ({ id: e.id, name: e.name, hitCount: e.hitCount })),
    [entries]
  );

  if (!wheel) {
    if (enterFailed) {
      return (
        <main className="p-8">
          <p>Wheel not found.</p>
          <Link to="/" className="text-blue-600 underline">Go home</Link>
        </main>
      );
    }
    return <main className="p-8">Loading…</main>;
  }

  const winnerEntry = winner ? entries.find((e) => e.id === winner.id) : null;
  const winnerHitCount = winnerEntry?.hitCount ?? 0;

  return (
    <main className="flex-1 px-6 py-6 grid lg:grid-cols-[1fr_360px] gap-6 max-w-6xl w-full mx-auto">
      <section className="flex flex-col gap-4 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {editingName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (nameDraft.trim()) void updateWheel(wheel.id, { name: nameDraft.trim() });
                setEditingName(false);
              }}
            >
              <input
                autoFocus
                value={nameDraft}
                onInput={(e) => setNameDraft((e.currentTarget as HTMLInputElement).value)}
                onBlur={() => setEditingName(false)}
                className="text-2xl font-semibold border-b border-neutral-300 focus:border-[#0076b8] outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (isOwner) {
                  setNameDraft(wheel.name);
                  setEditingName(true);
                }
              }}
              className="text-2xl font-semibold text-left"
              disabled={!isOwner}
            >
              {wheel.name}
            </button>
          )}

          <div className="flex items-center gap-2">
            <ShareButton slug={wheel.slug} />
            {isOwner ? (
              <AccessLevelToggle
                value={wheel.accessLevel}
                onChange={(next) => void updateWheel(wheel.id, { accessLevel: next })}
              />
            ) : null}
          </div>
        </div>

        <SpinWheel
          entries={wheelEntries}
          spinning={spinning}
          canSpin={canSpin}
          onSpinStart={() => {
            setSpinning(true);
            setWinner(null);
          }}
          onSpinEnd={async (w) => {
            setSpinning(false);
            setWinner(w);
            setConfettiRun(true);
            setRedoStack([]);
            await recordSpin(wheel.id, w.id);
          }}
        />

        <Confetti run={confettiRun} onDone={() => setConfettiRun(false)} />

        <p className="text-center text-sm text-neutral-500">
          {entries.length === 0
            ? "Add names to spin"
            : canSpin
              ? "Click the wheel to spin"
              : "You don't have access to spin"}
        </p>
      </section>

      <aside className="flex flex-col gap-4">
        <NameList
          entries={entries}
          canEdit={canEdit}
          isOwner={isOwner}
          onAdd={(names) => void addEntries(wheel.id, names)}
          onRemove={(id) => void removeEntry(id)}
          onShuffle={() => void shuffleEntries(wheel.id)}
          onResetHits={() => void resetHitCounts(wheel.id)}
          onClear={() => void clearEntries(wheel.id)}
        />

        <SpinHistoryList
          spins={spins}
          isOwner={isOwner}
          canUndo={spins.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={async () => {
            const popped = await undoLastSpin(wheel.id);
            if (popped) setRedoStack((s) => [...s, popped]);
          }}
          onRedo={async () => {
            const last = redoStack[redoStack.length - 1];
            if (!last || !last.entryId) return;
            await recordSpin(wheel.id, last.entryId);
            setRedoStack((s) => s.slice(0, -1));
          }}
          onClear={() => void clearSpinHistory(wheel.id)}
        />

        {isOwner ? (
          <button
            type="button"
            onClick={async () => {
              if (!confirm(`Delete "${wheel.name}"? This cannot be undone.`)) return;
              await deleteWheel(wheel.id);
              navigate("/");
            }}
            className="text-sm text-red-600 self-start"
          >
            Delete wheel
          </button>
        ) : null}
      </aside>

      <WinnerModal
        winner={winner}
        hitCount={winnerHitCount}
        canRemove={canEdit && !!winnerEntry}
        onSpinAgain={() => setWinner(null)}
        onRemoveAndSpin={async () => {
          if (!winnerEntry) return;
          await removeEntry(winnerEntry.id);
          setWinner(null);
        }}
        onClose={() => setWinner(null)}
      />
    </main>
  );
}
