import { Doc } from "../_generated/dataModel";
import { QueryCtx } from "../_generated/server";

export type AccessLevel = "owner" | "editor" | "viewer" | "none";

export async function checkWheelAccess(
  ctx: QueryCtx,
  wheel: Doc<"wheels">,
  sessionId: string
): Promise<AccessLevel> {
  const identity = await ctx.auth.getUserIdentity();

  if (wheel.ownerId && identity && identity.tokenIdentifier === wheel.ownerId) {
    return "owner";
  }

  if (!wheel.ownerId && wheel.sessionId === sessionId) {
    return "owner";
  }

  if (wheel.accessLevel === "editable") {
    return "editor";
  }

  return "viewer";
}
