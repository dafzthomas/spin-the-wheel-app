import { HAVEN_COLORS } from "../../shared/brand";

export function HavenLogo({ size = 28 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-lg font-bold"
      style={{
        width: size,
        height: size,
        background: HAVEN_COLORS.blue,
        color: "white",
      }}
    >
      H
    </span>
  );
}
