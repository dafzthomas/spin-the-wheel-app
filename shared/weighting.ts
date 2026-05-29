export interface WheelEntry {
  id: string;
  name: string;
  hitCount: number;
}

export function computeWeights(entries: WheelEntry[]): number[] {
  if (entries.length === 0) return [];
  if (entries.length === 1) return [1];

  const maxHits = Math.max(...entries.map((e) => e.hitCount));

  const rawWeights = entries.map((entry) => {
    const gap = maxHits - entry.hitCount;
    return 1 + gap * 1.8 + Math.pow(gap, 1.4) * 0.5;
  });

  const total = rawWeights.reduce((a, b) => a + b, 0);
  return rawWeights.map((w) => w / total);
}

export function pickWinnerIndex(weights: number[], r: number): number {
  let cum = 0;
  for (let i = 0; i < weights.length; i++) {
    cum += weights[i];
    if (r < cum) return i;
  }
  return weights.length - 1;
}

export function pickWinnerByAngle(weights: number[], finalAngle: number): number {
  const TAU = Math.PI * 2;
  const norm = ((finalAngle % TAU) + TAU) % TAU;
  const pointerAngle = (TAU - norm) % TAU;
  let cumulative = 0;
  for (let i = 0; i < weights.length; i++) {
    cumulative += weights[i] * TAU;
    if (pointerAngle < cumulative) return i;
  }
  return weights.length - 1;
}
