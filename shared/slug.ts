const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

export function generateSlug(): string {
  let s = "";
  for (let i = 0; i < 8; i++) {
    s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return s;
}

export function padNum(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(6, "0");
}

export function unpadNum(s: string): number {
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : 0;
}
