import type { getPosts } from "./server/queries";

type StoredPost = Awaited<ReturnType<typeof getPosts>>[number];
type StoredComment = StoredPost["comments"][number];

export type PostComment = StoredComment & {
  replies?: PostComment[];
};

export type PostView = Omit<StoredPost, "comments"> & {
  comments: PostComment[];
};
