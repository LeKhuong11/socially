import { getPostsByUserId, getProfileByUsername, getUserLikedPosts, isFollowing } from "@/features/user/server/profile.queries";
import { notFound } from "next/navigation";
import ProfilePage from "@/features/user/components/profile-page";
import { FriendsList } from "@/features/friends/components/friends-list";
import { getVisibleFriends } from "@/features/friends/server/queries";

async function Profile({params}: {params: Promise<{username: string}>}) {
    const userProfile = await getProfileByUsername((await params).username);
    if (!userProfile) notFound();

    const [posts, likedPosts, isCurrentUserFollowing, friends] = await Promise.all([
        getPostsByUserId(userProfile.id),
        getUserLikedPosts(userProfile.id),
        isFollowing(userProfile.id),
        getVisibleFriends(userProfile.id),
    ]);

  return (
    <ProfilePage 
        userProfile={userProfile} 
        posts={posts} 
        likedPosts={likedPosts} 
        isFollowing={isCurrentUserFollowing}
        friends={friends && <FriendsList friends={friends} />}
    />
  )
}

export default Profile
