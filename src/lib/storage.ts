import { WheelEntry } from "./weighting";

const STORAGE_KEY = "haven-wheel";

interface StoredState {
  entries: WheelEntry[];
  history: { name: string; timestamp: number }[];
  version: 1;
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
  } catch {
    // storage full or unavailable — silently fail
  }
}

export function clearState(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // noop
  }
}
