"use client";

import Image from "next/image";

export default function HavenLogo({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/haven-logo.svg"
      alt="Haven"
      width={110}
      height={40}
      className={className}
      priority
    />
  );
}
