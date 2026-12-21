"use server";

import { CommentPermission, PostVisibility, ReportReason } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVisibleFriends } from "@/features/friends/server/queries";
import { getDbUserId } from "@/server/auth";
import { prisma } from "@/server/db";
import { MAX_POST_IMAGES } from "./image-upload";
import { visiblePosts } from "./server/visibility";
import type { PostOptions } from "./post-options";

const postOptions = z.object({
  visibility: z.enum(PostVisibility),
  audienceIds: z.array(z.uuid()),
  commentPermission: z.enum(CommentPermission),
  allowShare: z.boolean(),
  hideReactionCount: z.boolean(),
  feeling: z.string().trim().max(100),
  locationName: z.string().trim().max(255),
});
const draftInput = z.object({ content: z.string().trim(), options: postOptions });
const mediaInput = z.array(z.uuid()).max(MAX_POST_IMAGES);
const uuid = z.uuid();
const success = { success: true } as const;
const failure = { success: false, error: "Could not update post" } as const;

async function audienceFor(tx: Prisma.TransactionClient, userId: string, options: PostOptions) {
  const include = options.visibility === "SPECIFIC_FRIENDS";
  if (!include && options.visibility !== "FRIENDS_EXCEPT") return [];

  const ids = [...new Set(options.audienceIds)];
  if (include && !ids.length) return null;
  const count = await tx.friendship.count({ where: { userId, friendId: { in: ids } } });
  if (count !== ids.length) return null;

  const mode = include ? "INCLUDE" as const : "EXCLUDE" as const;
  return ids.map((userId) => ({ userId, mode }));
}

function postFields(content: string, options: PostOptions) {
  return {
    content,
    visibility: options.visibility,
    commentPermission: options.commentPermission,
    allowShare: options.allowShare,
    hideReactionCount: options.hideReactionCount,
    feeling: options.feeling || null,
    locationName: options.locationName || null,
  };
}

export async function getPostAudienceChoices() {
  const userId = await getDbUserId();
  if (!userId) return [];
  const friends = await getVisibleFriends(userId);
  return (friends ?? []).map(({ friend }) => ({
    id: friend.id,
    name: [friend.firstName, friend.lastName].filter(Boolean).join(" ") || friend.username,
  }));
}

export async function createPost(content: string, mediaIds: string[], options: PostOptions) {
  const input = draftInput.safeParse({ content, options });
  const media = mediaInput.safeParse(mediaIds);
  const userId = await getDbUserId();
  if (!input.success || !media.success || !userId || (!input.data.content && !media.data.length)) return failure;

  try {
    const ids = [...new Set(media.data)];
    const post = await prisma.$transaction(async (tx) => {
      const validMedia = await tx.media.count({
        where: { id: { in: ids }, uploaderId: userId, type: "IMAGE", deletedAt: null },
      });
      if (validMedia !== ids.length) return null;
      const audience = await audienceFor(tx, userId, input.data.options);
      if (!audience) return null;

      return tx.post.create({
        data: {
          ...postFields(input.data.content, input.data.options),
          authorId: userId,
          publishedAt: new Date(),
          media: { create: ids.map((mediaId, position) => ({ mediaId, position })) },
          audiences: { create: audience },
        },
      });
    });
    if (!post) return failure;
    revalidatePath("/[locale]", "layout");
    return { success: true, post };
  } catch (error) {
    console.error("Failed to create post:", error);
    return failure;
  }
}

export async function editPost(postId: string, content: string, options: PostOptions) {
  const input = draftInput.safeParse({ content, options });
  const userId = await getDbUserId();
  if (!uuid.safeParse(postId).success || !input.success || !userId) return failure;

  try {
    const saved = await prisma.$transaction(async (tx) => {
      const post = await tx.post.findFirst({
        where: { id: postId, authorId: userId, deletedAt: null },
        select: { content: true, _count: { select: { media: { where: { media: { deletedAt: null } } } } } },
      });
      if (!post || (!input.data.content && !post._count.media)) return false;
      const audience = await audienceFor(tx, userId, input.data.options);
      if (!audience) return false;

      await tx.post.update({
        where: { id: postId, authorId: userId, deletedAt: null },
        data: {
          ...postFields(input.data.content, input.data.options),
          editedAt: new Date(),
          audiences: { deleteMany: {} },
          ...(post.content !== input.data.content && { editHistory: { create: { content: post.content } } }),
        },
      });
      await tx.postAudience.createMany({ data: audience.map((entry) => ({ ...entry, postId })) });
      return true;
    });
    if (!saved) return failure;
    revalidatePath("/[locale]", "layout");
    return success;
  } catch (error) {
    console.error("Failed to edit post:", error);
    return failure;
  }
}

export async function managePost(postId: string, operation: "delete" | "pin" | "unpin" | "save" | "unsave" | "hide" | "report", reason?: ReportReason) {
  const userId = await getDbUserId();
  if (!uuid.safeParse(postId).success || !userId) return failure;

  try {
    const saved = await prisma.$transaction(async (tx) => {
      const post = await tx.post.findFirst({
        where: { id: postId, ...visiblePosts(userId) },
        select: { authorId: true },
      });
      if (!post) return false;
      const key = { postId, userId };

      if (operation === "delete" || operation === "pin" || operation === "unpin") {
        if (post.authorId !== userId) return false;
        const result = await tx.post.updateMany({
          where: { id: postId, authorId: userId, deletedAt: null },
          data: operation === "delete" ? { deletedAt: new Date() } : { isPinned: operation === "pin" },
        });
        return result.count === 1;
      }
      if (operation === "save") {
        await tx.savedPost.upsert({ where: { userId_postId: key }, create: key, update: {} });
      } else if (operation === "unsave") {
        await tx.savedPost.deleteMany({ where: key });
      } else if (operation === "hide" && post.authorId !== userId) {
        await tx.hiddenPost.upsert({ where: { userId_postId: key }, create: key, update: {} });
      } else if (operation === "report" && post.authorId !== userId && z.enum(ReportReason).safeParse(reason).success && reason) {
        const reportKey = { reporterId: userId, targetType: "POST" as const, targetId: postId };
        await tx.report.upsert({ where: { reporterId_targetType_targetId: reportKey }, create: { ...reportKey, reason }, update: {} });
      } else {
        return false;
      }
      return true;
    });

    if (!saved) return failure;
    revalidatePath("/[locale]", "layout");
    return success;
  } catch (error) {
    console.error("Failed to manage post:", error);
    return failure;
  }
}
