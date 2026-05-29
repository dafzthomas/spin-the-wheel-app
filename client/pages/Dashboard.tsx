import { useState } from "preact/hooks";
import { Link, useMutation, useNavigate, useQuery } from "lakebed/client";
import type { Wheel } from "../../shared/types";

export function Dashboard() {
  const wheels = useQuery<Wheel[]>("getAccessibleWheels") ?? [];
  const ownership = useQuery<Record<string, true>>("getMyWheelOwnership") ?? {};
  const createWheel = useMutation<[name: string], string>("createWheel");
  const deleteWheel = useMutation<[wheelId: string], void>("deleteWheel");
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  async function onCreate(e: Event) {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const slug = await createWheel(name.trim() || "New wheel");
      setName("");
      if (slug) navigate(`/wheel/${slug}`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-10 w-full">
      <h1 className="text-2xl font-semibold mb-6">Your wheels</h1>

      <form onSubmit={onCreate} className="flex gap-2 mb-8">
        <input
          value={name}
          onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)}
          placeholder="Wheel name"
          className="flex-1 border border-neutral-300 rounded px-3 py-2"
        />
        <button
          type="submit"
          disabled={creating}
          className="bg-[#0076b8] text-white rounded px-4 py-2 font-medium disabled:opacity-50"
        >
          New wheel
        </button>
      </form>

      {wheels.length === 0 ? (
        <p className="text-neutral-500">No wheels yet. Create one above.</p>
      ) : (
        <ul className="divide-y divide-neutral-200 border border-neutral-200 rounded">
          {wheels.map((w) => (
            <li key={w.id} className="flex items-center justify-between px-4 py-3">
              <Link to={`/wheel/${w.slug}`} className="font-medium hover:underline">{w.name}</Link>
              {ownership[w.id] ? (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Delete "${w.name}"?`)) void deleteWheel(w.id);
                  }}
                  className="text-sm text-red-600 hover:underline"
                >
                  Delete
                </button>
              ) : (
                <span className="text-xs text-neutral-400">shared</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
