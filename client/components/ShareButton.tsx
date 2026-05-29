import { useState } from "preact/hooks";

export function ShareButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = `${window.location.origin}/wheel/${slug}`;
        try { await navigator.clipboard.writeText(url); } catch { /* noop */ }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="text-sm border border-neutral-300 rounded px-3 py-1.5"
    >
      {copied ? "Copied!" : "Share"}
    </button>
  );
}
