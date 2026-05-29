export const HAVEN_COLORS = {
  blue: "#0076b8",
  navy: "#1d3e73",
  orange: "#f88a30",
  gold: "#ffcf33",
  teal: "#4ac5bc",
  red: "#e0004d",
  lightBlue: "#80bde0",
  cyan: "#c0e8ff",
  amber: "#ffbb13",
  deepBlue: "#005180",
  midBlue: "#007cc2",
  darkBlue: "#006299",
} as const;

const SEGMENT_COLORS = [
  "#0076b8", "#f88a30", "#1d3e73", "#ffcf33",
  "#4ac5bc", "#007cc2", "#e0004d", "#80bde0",
  "#ffbb13", "#005180", "#c0e8ff", "#006299",
];

const TEXT_ON_COLOR: Record<string, string> = {
  "#0076b8": "#ffffff", "#1d3e73": "#ffffff", "#f88a30": "#262626",
  "#007cc2": "#ffffff", "#ffcf33": "#262626", "#006299": "#ffffff",
  "#80bde0": "#262626", "#ffbb13": "#262626", "#005180": "#ffffff",
  "#4ac5bc": "#262626", "#e0004d": "#ffffff", "#c0e8ff": "#1d3e73",
};

export function getSegmentColor(index: number): string {
  return SEGMENT_COLORS[index % SEGMENT_COLORS.length];
}

export function getTextColor(bgColor: string): string {
  return TEXT_ON_COLOR[bgColor] ?? "#ffffff";
}
