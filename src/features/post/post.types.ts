import type { getPosts } from "./server/queries";

type StoredPost = Awaited<ReturnType<typeof getPosts>>[number];
type StoredComment = StoredPost["comments"][number];

export type PostComment = Pick<StoredComment, "id" | "content" | "createdAt" | "author"> & {
  replies?: PostComment[];
};

export type PostView = Pick<StoredPost, "id" | "content" | "createdAt" | "author" | "reactions" | "_count"> & {
  media: { media: { url: string } }[];
  comments: PostComment[];
};
