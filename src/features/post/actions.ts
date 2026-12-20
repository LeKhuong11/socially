"use server"

import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";
import { revalidatePath } from "next/cache";

export async function createPost(content: string, mediaId: string | null) {
    // Create a new post
    // Return the new post 

    try {
        const userId = await getDbUserId();
        if (!userId) return;
        
        const media = mediaId ? await prisma.media.findFirst({
            where: { id: mediaId, uploaderId: userId, type: "IMAGE", deletedAt: null },
            select: { id: true },
        }) : null;
        if (mediaId && !media) return { success: false, error: "Invalid image" };

        const post = await prisma.post.create({
            data: {
                content,
                publishedAt: new Date(),
                media: media ? { create: { mediaId: media.id } } : undefined,
                authorId: userId,
            }
        });

        revalidatePath('/');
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
  
      revalidatePath("/"); // purge the cache
      return { success: true };
    } catch (error) {
      console.error("Failed to delete post:", error);
      return { success: false, error: "Failed to delete post" };
    }
  }
