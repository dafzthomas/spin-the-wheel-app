// src/components/ShareButton.tsx
"use client";

import { useState } from "react";

export default function ShareButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const url = `${window.location.origin}/wheel/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md
        text-haven-blue bg-haven-ice hover:bg-haven-sky/30
        transition-colors duration-150"
      style={{ fontWeight: 650 }}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <path d="M5 9l4-4M5.5 5.5L3.7 7.3a2 2 0 0 0 2.8 2.8l1.8-1.8M8.5 8.5l1.8-1.8a2 2 0 0 0-2.8-2.8L5.7 5.7"
          stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      {copied ? "Copied!" : "Share"}
    </button>
  );
}
