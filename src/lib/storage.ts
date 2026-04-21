import { WheelEntry } from "./weighting";

const STORAGE_KEY = "haven-wheel";
const SAVED_WHEELS_KEY = "haven-saved-wheels";

interface StoredState {
  entries: WheelEntry[];
  history: { name: string; timestamp: number }[];
  version: 1;
}

export interface SavedWheel {
  id: string;
  name: string;
  entries: WheelEntry[];
  history: { name: string; timestamp: number }[];
  createdAt: number;
  updatedAt: number;
}

export function loadState(): {
  entries: WheelEntry[];
  history: { name: string; timestamp: number }[];
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: StoredState = JSON.parse(raw);
    if (parsed.version !== 1) return null;
    if (!Array.isArray(parsed.entries) || !Array.isArray(parsed.history))
      return null;
    return { entries: parsed.entries, history: parsed.history };
  } catch {
    return null;
  }
}

export function saveState(
  entries: WheelEntry[],
  history: { name: string; timestamp: number }[]
): void {
  if (typeof window === "undefined") return;
  try {
    const state: StoredState = { entries, history, version: 1 };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function clearState(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

export function loadSavedWheels(): SavedWheel[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SAVED_WHEELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function persistSavedWheels(wheels: SavedWheel[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SAVED_WHEELS_KEY, JSON.stringify(wheels));
  } catch {}
}

export function saveWheel(
  name: string,
  entries: WheelEntry[],
  history: { name: string; timestamp: number }[]
): SavedWheel {
  const wheels = loadSavedWheels();
  const now = Date.now();
  const wheel: SavedWheel = {
    id: `wheel-${now}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    entries: structuredClone(entries),
    history: structuredClone(history),
    createdAt: now,
    updatedAt: now,
  };
  wheels.push(wheel);
  persistSavedWheels(wheels);
  return wheel;
}

export function updateSavedWheel(
  id: string,
  updates: Partial<Pick<SavedWheel, "name" | "entries" | "history">>
): void {
  const wheels = loadSavedWheels();
  const idx = wheels.findIndex((w) => w.id === id);
  if (idx === -1) return;
  if (updates.name !== undefined) wheels[idx].name = updates.name;
  if (updates.entries !== undefined) wheels[idx].entries = structuredClone(updates.entries);
  if (updates.history !== undefined) wheels[idx].history = structuredClone(updates.history);
  wheels[idx].updatedAt = Date.now();
  persistSavedWheels(wheels);
}

export function deleteSavedWheel(id: string): void {
  const wheels = loadSavedWheels();
  persistSavedWheels(wheels.filter((w) => w.id !== id));
}
