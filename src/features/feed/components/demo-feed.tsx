"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import CreatePost from "@/features/post/components/create-post";
import PostCard from "@/features/post/components/post-card";
import type { PostView } from "@/features/post/post.types";
import { demoPhotos, demoUser } from "../demo-data";

export function DemoFeed({ initialPosts, query = "", composer = true }: {
  initialPosts: PostView[];
  query?: string;
  composer?: boolean;
}) {
  const t = useTranslations("Demo");
  const [drafts, setDrafts] = useState<PostView[]>([]);
  const posts = [...drafts, ...initialPosts].filter((post) =>
    [post.content, post.author.firstName, post.author.lastName].join(" ").toLowerCase().includes(query.toLowerCase())
  );

  function addPost(content: string, image?: string) {
    setDrafts((existing) => [{
      id: crypto.randomUUID(), content, author: demoUser, createdAt: new Date(),
      media: image ? [{ media: { url: image } }] : [], comments: [], reactions: [],
      _count: { reactions: 0, comments: 0 },
    }, ...existing]);
  }

  return (
    <div className="min-w-0">
      {composer && <CreatePost onPreviewPost={addPost} previewImage={demoPhotos[0]} />}
      {posts.length === 0 && <p className="rounded-lg border bg-card p-4 text-muted-foreground">{t("noPosts")}</p>}
      {posts.map((post) => <PostCard key={post.id} post={post} dbUserId={null} isOwnPost={false} preview />)}
    </div>
  );
}
