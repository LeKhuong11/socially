import { getTranslations } from "next-intl/server";
import ProfilePage from "@/features/user/components/profile-page";
import { FriendsList } from "@/features/friends/components/friends-list";
import { demoCover, demoUser } from "@/features/feed/demo-data";
import { getLocalizedDemoPosts } from "@/features/feed/server/demo-posts";

export default async function DemoProfilePage() {
  const [posts, t] = await Promise.all([getLocalizedDemoPosts(), getTranslations("Demo")]);
  const ownPosts = posts.filter((post) => post.author.id === demoUser.id);
  return (
    <ProfilePage preview cover={demoCover} friends={<FriendsList />} posts={ownPosts} likedPosts={[]} isFollowing={false}
      userProfile={{ ...demoUser, bio: t("profileBio"), createdAt: new Date("2025-04-01T00:00:00Z"),
        profile: { currentCity: t("profileCity"), workplace: null },
        _count: { followers: 68, following: 42, posts: ownPosts.length } }} />
  );
}
