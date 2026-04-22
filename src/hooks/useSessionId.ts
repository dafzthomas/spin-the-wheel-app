"use client";

import { useState } from "react";

const SESSION_KEY = "haven-session-id";

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function useSessionId(): string {
  const [sessionId] = useState(getOrCreateSessionId);
  return sessionId;
}
