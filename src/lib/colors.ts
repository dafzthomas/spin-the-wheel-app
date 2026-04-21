const SEGMENT_COLORS = [
  "#0076b8",
  "#1d3e73",
  "#80bde0",
  "#ffbb13",
  "#e5f1f8",
  "#0091e0",
  "#ffcf33",
  "#2c5494",
  "#80deff",
  "#003d6b",
  "#ffa726",
  "#4a90c4",
];

const TEXT_ON_COLOR: Record<string, string> = {
  "#0076b8": "#ffffff",
  "#1d3e73": "#ffffff",
  "#80bde0": "#1a2a3a",
  "#ffbb13": "#1a2a3a",
  "#e5f1f8": "#1d3e73",
  "#0091e0": "#ffffff",
  "#ffcf33": "#1a2a3a",
  "#2c5494": "#ffffff",
  "#80deff": "#1a2a3a",
  "#003d6b": "#ffffff",
  "#ffa726": "#1a2a3a",
  "#4a90c4": "#ffffff",
};

export function getSegmentColor(index: number): string {
  return SEGMENT_COLORS[index % SEGMENT_COLORS.length];
}

export function getTextColor(bgColor: string): string {
  return TEXT_ON_COLOR[bgColor] ?? "#ffffff";
}
