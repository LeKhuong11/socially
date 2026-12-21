import { getTranslations } from "next-intl/server";
import { getPosts } from "@/features/post/server/queries";
import { getDbUserId } from "@/server/auth";
import CreatePost from "@/features/post/components/create-post";
import PostCard from "@/features/post/components/post-card";
import WhoToFollow from "@/features/follow/components/who-to-follow";
import { RightSidebar } from "@/components/layout/right-sidebar";
import { FriendRequests } from "@/features/friends/components/friend-requests";

export default async function Home({ searchParams }: {
  searchParams: Promise<{ q?: string | string[]; saved?: string }>;
}) {
  const { q, saved } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const isSavedFeed = saved === "1";
  const [posts, dbUserId, t] = await Promise.all([getPosts(query, isSavedFeed), getDbUserId(), getTranslations("Home")]);

  return (
    <div className={dbUserId ? "grid gap-5 xl:grid-cols-[minmax(0,1fr)_17rem]" : "mx-auto max-w-3xl"}>
      <section className="min-w-0">
        {isSavedFeed && <h1 className="mb-3 text-xl font-semibold">{t("savedPosts")}</h1>}
        {dbUserId && !query && !isSavedFeed && <CreatePost />}
        {posts.length === 0 && (
          <p className="rounded-lg border bg-card p-5 text-muted-foreground">
            {query ? t("noResults", { query }) : t(isSavedFeed ? "noSavedPosts" : "noPosts")}
          </p>
        )}
        {posts.map((post) => (
          <PostCard key={post.id} post={post} dbUserId={dbUserId} isOwnPost={post.authorId === dbUserId} />
        ))}
      </section>
      {dbUserId && (
        <RightSidebar>
          <FriendRequests preview />
          <WhoToFollow />
        </RightSidebar>
      )}
    </div>
  );
}
