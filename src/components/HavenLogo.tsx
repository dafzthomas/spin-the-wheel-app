"use client";

export default function HavenLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Haven"
    >
      <text
        x="0"
        y="22"
        fontFamily="'Anybody', sans-serif"
        fontWeight="800"
        fontSize="26"
        fill="#1d3e73"
        letterSpacing="-0.5"
      >
        haven
      </text>
    </svg>
  );
}
