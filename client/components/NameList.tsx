import { useState } from "preact/hooks";
import type { Entry } from "../../shared/types";

export type NameListProps = {
  entries: Entry[];
  canEdit: boolean;
  isOwner: boolean;
  onAdd: (names: string[]) => void;
  onRemove: (entryId: string) => void;
  onShuffle: () => void;
  onResetHits: () => void;
  onClear: () => void;
};

export function NameList({
  entries, canEdit, isOwner, onAdd, onRemove, onShuffle, onResetHits, onClear,
}: NameListProps) {
  const [text, setText] = useState("");

  function submit(e: Event) {
    e.preventDefault();
    const lines = text.split(/[\n,]/g).map((s) => s.trim()).filter(Boolean);
    if (lines.length === 0) return;
    onAdd(lines);
    setText("");
  }

  return (
    <section className="border border-neutral-200 rounded-lg p-4">
      <header className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">Participants ({entries.length})</h2>
        {canEdit ? (
          <button type="button" onClick={onShuffle} className="text-sm text-[#0076b8]">Shuffle</button>
        ) : null}
      </header>

      {canEdit ? (
        <form onSubmit={submit} className="mb-3 flex flex-col gap-2">
          <textarea
            value={text}
            onInput={(e) => setText((e.currentTarget as HTMLTextAreaElement).value)}
            placeholder="Add names (one per line or comma-separated)"
            rows={2}
            className="w-full border border-neutral-300 rounded px-2 py-1 text-sm"
          />
          <button type="submit" className="self-end bg-[#0076b8] text-white rounded px-3 py-1.5 text-sm">
            Add
          </button>
        </form>
      ) : null}

      <ul className="divide-y divide-neutral-100">
        {entries.map((e) => (
          <li key={e.id} className="flex items-center justify-between py-1.5 text-sm">
            <span>
              {e.name}
              {e.hitCount > 0 ? <span className="ml-2 text-xs text-neutral-500">×{e.hitCount}</span> : null}
            </span>
            {canEdit ? (
              <button
                type="button"
                onClick={() => onRemove(e.id)}
                className="text-xs text-red-600"
              >
                Remove
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      {isOwner ? (
        <div className="flex gap-3 pt-3 mt-3 border-t border-neutral-200 text-xs">
          <button type="button" onClick={onResetHits} className="text-neutral-600">Reset scores</button>
          <button
            type="button"
            onClick={() => { if (confirm("Remove all names?")) onClear(); }}
            className="text-red-600"
          >
            Clear all
          </button>
        </div>
      ) : null}
    </section>
  );
}
