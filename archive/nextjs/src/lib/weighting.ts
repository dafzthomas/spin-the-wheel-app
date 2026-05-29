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

export function weightedAngles(weights: number[]): number[] {
  return weights.map((w) => w * Math.PI * 2);
}

export function pickWinner(
  entries: WheelEntry[],
  weights: number[],
  finalAngle: number
): number {
  const norm = ((finalAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const pointerAngle = (Math.PI * 2 - norm) % (Math.PI * 2);

  let cumulative = 0;
  for (let i = 0; i < entries.length; i++) {
    cumulative += weights[i] * Math.PI * 2;
    if (pointerAngle < cumulative) return i;
  }
  return entries.length - 1;
}
