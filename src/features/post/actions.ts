"use server"

import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MAX_POST_IMAGES } from "./image-upload";

const postInput = z.object({ content: z.string().trim(), mediaIds: z.array(z.uuid()).max(MAX_POST_IMAGES) });

export async function createPost(content: string, mediaIds: string[]) {
    const input = postInput.safeParse({ content, mediaIds });
    if (!input.success || (!input.data.content && !input.data.mediaIds.length)) {
        return { success: false, error: "Invalid post" };
    }
    const ids = [...new Set(input.data.mediaIds)];
    try {
        const userId = await getDbUserId();
        if (!userId) return;
        const post = await prisma.$transaction(async (tx) => {
            if (ids.length) {
                const count = await tx.media.count({
                    where: { id: { in: ids }, uploaderId: userId, type: "IMAGE", deletedAt: null },
                });
                if (count !== ids.length) return null;
            }

            return tx.post.create({
                data: {
                    content: input.data.content,
                    publishedAt: new Date(),
                    media: { create: ids.map((mediaId, position) => ({ mediaId, position })) },
                    authorId: userId,
                },
            });
        });
        if (!post) return { success: false, error: "Invalid image" };

        revalidatePath("/[locale]", "layout");
        return { success: true, post };
    } catch (error) {
        console.error("Failed to create post:", error);
        return { success: false, error: "Failed to create post" };
    }
}

  export async function deletePost(postId: string) {
    try {
      const userId = await getDbUserId();
  
      const post = await prisma.post.findUnique({
        where: { id: postId },
        select: { authorId: true },
      });
  
      if (!post) throw new Error("Post not found");
      if (post.authorId !== userId) throw new Error("Unauthorized - no delete permission");
  
      await prisma.post.update({
        data: { deletedAt: new Date() },
        where: { id: postId },
      });
  
      revalidatePath("/[locale]", "layout");
      return { success: true };
    } catch (error) {
      console.error("Failed to delete post:", error);
      return { success: false, error: "Failed to delete post" };
    }
  }
