import { getPosts } from "@/features/post/server/queries";
import { getDbUserId } from "@/server/auth";
import CreatePost from "@/features/post/components/create-post";
import PostCard from "@/features/post/components/post-card";
import WhoToFollow from "@/features/follow/components/who-to-follow";

export default async function Home() {
  const user = true;
  const post = await getPosts();  
  const dbUserId = await getDbUserId();
  
  return (
    <div className='grid grid-cols-1 lg:grid-cols-10 gap-6' >
      <div className="lg:col-span-6">
        {user ? <CreatePost /> : null}
        {post.map((post) => (
          <PostCard key={post.id} post={post} dbUserId={dbUserId} isOwnPost={post.authorId == dbUserId} />
        ))}
      </div>

      <div className="hidden lg:block lg:col-span-4 sticky top-20">
        <WhoToFollow />
      </div>
    </div>
  );
}
