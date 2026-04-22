// src/components/WheelDashboard.tsx
"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useSessionId } from "@/hooks/useSessionId";
import { useClaimWheels } from "@/hooks/useClaimWheels";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import HavenLogo from "./HavenLogo";

export default function WheelDashboard() {
  const sessionId = useSessionId();
  useClaimWheels(sessionId);
  const router = useRouter();
  const wheels = useQuery(api.wheels.getMyWheels, { sessionId });
  const createWheel = useMutation(api.wheels.create);
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const slug = await createWheel({
        name: "Untitled Wheel",
        sessionId,
      });
      router.push(`/wheel/${slug}`);
    } finally {
      setCreating(false);
    }
  };

  const sorted = wheels
    ? [...wheels].sort((a, b) => b._creationTime - a._creationTime)
    : null;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--background)" }}>
      <header
        className="relative z-50 w-full py-4 px-6 flex items-center justify-between animate-fade-in-up"
        style={{ borderBottom: "1px solid var(--haven-cloud)" }}
      >
        <div className="flex items-center gap-3">
          <HavenLogo className="h-10 w-auto" />
          <div className="w-px h-6 bg-haven-cloud" />
          <span
            className="font-display text-haven-blue tracking-tight"
            style={{ fontSize: "clamp(14px, 2vw, 18px)", fontWeight: 650 }}
          >
            Spin the Wheel
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Show when="signed-out">
            <SignInButton>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md
                  text-white transition-colors duration-150"
                style={{ fontWeight: 650, background: "var(--haven-blue)" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--haven-blue-dark)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "var(--haven-blue)")}
              >
                Sign in
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <UserButton
              appearance={{ elements: { avatarBox: "w-8 h-8" } }}
            />
          </Show>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 lg:p-10 max-w-[900px] mx-auto w-full">
        <div className="flex items-center justify-between mb-8">
          <h1
            className="font-display text-haven-navy tracking-tight"
            style={{ fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 775 }}
          >
            Your Wheels
          </h1>
          <button
            onClick={handleCreate}
            disabled={creating}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-white
              bg-haven-blue hover:bg-haven-blue-dark active:scale-[0.98]
              transition-all duration-150 disabled:opacity-50"
            style={{ fontWeight: 650 }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            New Wheel
          </button>
        </div>

        {sorted === null ? (
          <div className="text-center py-12 text-haven-rain">Loading...</div>
        ) : sorted.length === 0 ? (
          <div className="text-center py-20 animate-fade-in-up">
            <p className="text-haven-storm text-lg mb-4">No wheels yet</p>
            <button
              onClick={handleCreate}
              disabled={creating}
              className="px-6 py-3 rounded-lg text-white
                bg-haven-blue hover:bg-haven-blue-dark
                transition-colors duration-150 disabled:opacity-50"
              style={{ fontWeight: 650 }}
            >
              Create your first wheel
            </button>
          </div>
        ) : (
          <div className="grid gap-3">
            {sorted.map((wheel) => (
              <button
                key={wheel._id}
                onClick={() => router.push(`/wheel/${wheel.slug}`)}
                className="group flex items-center gap-4 p-4 rounded-xl bg-white
                  border border-haven-cloud hover:border-haven-blue/30
                  hover:shadow-md transition-all duration-200 text-left"
              >
                <div className="flex-1 min-w-0">
                  <p
                    className="text-foreground truncate"
                    style={{ fontWeight: 650, fontSize: "16px" }}
                  >
                    {wheel.name}
                  </p>
                  <p className="text-xs text-haven-rain mt-0.5">
                    {formatRelativeTime(wheel._creationTime)}
                  </p>
                </div>
                <svg
                  width="16" height="16" viewBox="0 0 16 16" fill="none"
                  className="text-haven-rain group-hover:text-haven-blue transition-colors shrink-0"
                >
                  <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}
