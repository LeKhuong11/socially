import {
  getPostsByUserId,
  getProfileByUsername,
  getUserLikedPosts,
  isFollowing,
} from "@/features/user/server/profile.queries";
import { notFound } from "next/navigation";
import ProfilePage from "@/features/user/components/profile-page";
import { getFriendStatus, getVisibleFriends } from "@/features/friends/server/queries";

async function Profile({ params }: { params: Promise<{ username: string }> }) {
  const userProfile = await getProfileByUsername((await params).username);
  if (!userProfile) notFound();

  const [posts, likedPosts, isCurrentUserFollowing, friends, friendStatus] = await Promise.all([
    getPostsByUserId(userProfile.id),
    getUserLikedPosts(userProfile.id),
    isFollowing(userProfile.id),
    getVisibleFriends(userProfile.id),
    getFriendStatus(userProfile.id),
  ]);

  return (
    <ProfilePage
      userProfile={userProfile}
      posts={posts}
      likedPosts={likedPosts}
      isFollowing={isCurrentUserFollowing}
      friends={friends}
      friendStatus={friendStatus}
    />
  );
}

export default Profile;
