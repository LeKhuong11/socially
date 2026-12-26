"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { insertComment } from "./server/insert-comment";
import { getDbUserId } from "@/server/auth";

const commentInput = z.object({
  postId: z.uuid(),
  content: z.string().trim().min(1).max(4000),
  parentId: z.uuid().optional(),
});

export async function createComment(postId: string, content: string, parentId?: string) {
  const input = commentInput.safeParse({ postId, content, parentId });
  const userId = await getDbUserId();
  if (!input.success || !userId) return { success: false, error: "Failed to create comment" };

  try {
    const comment = await insertComment(userId, input.data);

    if (!comment) return { success: false, error: "Failed to create comment" };
    revalidatePath("/[locale]", "layout");
    return { success: true, comment };
  } catch (error) {
    console.error("Failed to create comment:", error);
    return { success: false, error: "Failed to create comment" };
  }
}
