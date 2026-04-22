"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";

export function useClaimWheels(sessionId: string) {
  const { isSignedIn } = useAuth();
  const claimWheels = useMutation(api.wheels.claimWheels);
  const claimed = useRef(false);

  useEffect(() => {
    if (isSignedIn && sessionId && !claimed.current) {
      claimed.current = true;
      claimWheels({ sessionId });
    }
  }, [isSignedIn, sessionId, claimWheels]);
}
