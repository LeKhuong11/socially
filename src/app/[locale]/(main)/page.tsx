import { getPosts } from "@/features/post/server/queries";
import { getDbUserId } from "@/server/auth";
import CreatePost from "@/features/post/components/create-post";
import PostCard from "@/features/post/components/post-card";
import WhoToFollow from "@/features/follow/components/who-to-follow";

export default async function Home() {
  const [posts, dbUserId] = await Promise.all([getPosts(), getDbUserId()]);
  
  return (
    <div className='grid gap-6 xl:grid-cols-[minmax(0,1fr)_17rem]' >
      <div className="min-w-0">
        {dbUserId && <CreatePost />}
        {posts.length === 0 && <p className="rounded-xl border bg-card p-6 text-muted-foreground">No posts yet.</p>}
        {posts.map((post) => (
          <PostCard key={post.id} post={post} dbUserId={dbUserId} isOwnPost={post.authorId == dbUserId} />
        ))}
      </div>

      <div className="hidden xl:block self-start sticky top-24">
        <WhoToFollow />
      </div>
    </div>
  );
}
