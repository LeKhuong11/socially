"use server";

import { Prisma, ReactionType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDbUserId } from "@/server/auth";
import { savePostReaction } from "./server/save-post-reaction";

const reactionInput = z.object({ postId: z.uuid(), type: z.enum(ReactionType).nullable() });
const MAX_ATTEMPTS = 3;

export async function setPostReaction(postId: string, type: ReactionType | null) {
  const input = reactionInput.safeParse({ postId, type });
  const userId = await getDbUserId();
  if (!input.success || !userId) return { success: false };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const saved = await savePostReaction(userId, postId, type);

      if (saved) revalidatePath("/[locale]", "layout");
      return { success: saved };
    } catch (error) {
      const retryable = error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === "P2034" || error.code === "P2002");
      if (retryable && attempt < MAX_ATTEMPTS) continue;
      console.error("Failed to update post reaction:", error);
      return { success: false };
    }
  }

  return { success: false };
}
