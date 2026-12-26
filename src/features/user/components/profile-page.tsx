"use client";

import { useState } from "react";
import { OpenChatButton } from "@/features/chat/components/open-chat-button";
import { FriendsList } from "@/features/friends/components/friends-list";
import { FriendshipControls } from "@/features/friends/components/friendship-controls";
import type { getFriendStatus, getVisibleFriends } from "@/features/friends/server/queries";
import { useTranslations } from "next-intl";
import { EditIcon } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "@/i18n/routing";
import { useAppContext } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { updateProfile } from "@/features/user/actions";
import { toggleFollow } from "@/features/follow/actions";
import PostCard from "@/features/post/components/post-card";
import CreatePost from "@/features/post/components/create-post";
import type { PostView } from "@/features/post/post.types";
import type { getProfileByUsername } from "@/features/user/server/profile.queries";
import { ProfileHeader, ProfileIntro, ProfilePhotos, ProfileSeeAll } from "./profile-sections";

type UserProfile = NonNullable<Awaited<ReturnType<typeof getProfileByUsername>>>;

export default function ProfilePage({
  userProfile,
  posts,
  likedPosts,
  isFollowing: initialFollowing,
  friends,
  friendStatus,
}: {
  userProfile: UserProfile;
  posts: PostView[];
  likedPosts: PostView[];
  isFollowing: boolean;
  friends: Awaited<ReturnType<typeof getVisibleFriends>>;
  friendStatus: Awaited<ReturnType<typeof getFriendStatus>>;
}) {
  const t = useTranslations("Profile");
  const { user } = useAppContext();
  const [activeTab, setActiveTab] = useState("posts");
  const [isFollowing, setIsFollowing] = useState(initialFollowing);
  const [isFollowingPending, setIsFollowingPending] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const isOwnProfile = user?.id === userProfile.id;
  const name =
    [userProfile.firstName, userProfile.lastName].filter(Boolean).join(" ") || userProfile.username;
  const photos = Array.from(new Set(posts.flatMap((post) => post.media.map(({ media }) => media.url))));

  async function follow() {
    if (!user || isFollowingPending) return;
    setIsFollowingPending(true);
    try {
      const result = await toggleFollow(userProfile.id);
      if (!result?.success) throw new Error();
      setIsFollowing((current) => !current);
    } catch {
      toast.error(t("Follow error"));
    } finally {
      setIsFollowingPending(false);
    }
  }

  async function save(formData: FormData) {
    setIsSaving(true);
    try {
      const result = await updateProfile(formData);
      if (!result.success) throw new Error();
      setEditOpen(false);
      toast.success(t("Saved"));
    } catch {
      toast.error(t("Save error"));
    } finally {
      setIsSaving(false);
    }
  }

  function renderPosts(items: PostView[], empty: "No posts yet" | "No liked posts") {
    return items.length ? (
      items.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          dbUserId={user?.id ?? null}
          isOwnPost={post.author.id === user?.id}
        />
      ))
    ) : (
      <p className="rounded-lg border bg-card p-4 text-muted-foreground">{t(empty)}</p>
    );
  }

  const editFields = [
    { name: "firstName", label: "First name", value: userProfile.firstName },
    { name: "lastName", label: "Last name", value: userProfile.lastName },
    { name: "bio", label: "Bio", value: userProfile.bio },
    { name: "address", label: "Location", value: userProfile.profile?.currentCity },
    { name: "occupation", label: "Workplace", value: userProfile.profile?.workplace },
  ] as const;

  return (
    <Tabs
      value={activeTab}
      onValueChange={setActiveTab}
      className="mx-auto min-w-0 max-w-screen-2xl space-y-4"
    >
      <ProfileHeader
        name={name}
        username={userProfile.username}
        avatar={userProfile.avatarUrl}
        cover={userProfile.coverUrl ?? undefined}
        counts={{ ...userProfile._count, posts: posts.length }}
        actions={
          isOwnProfile ? (
            <Button type="button" variant="secondary" onClick={() => setEditOpen(true)}>
              <EditIcon />
              {t("Edit Profile")}
            </Button>
          ) : user ? (
            <div className="flex flex-wrap justify-center gap-2 sm:justify-end">
              {friendStatus && <FriendshipControls otherId={userProfile.id} status={friendStatus} />}
              {friendStatus === "friends" && <OpenChatButton otherId={userProfile.id} />}
              <Button type="button" variant="outline" disabled={isFollowingPending} onClick={follow}>
                {t(isFollowing ? "Unfollow" : "Follow")}
              </Button>
            </div>
          ) : (
            <Button asChild>
              <Link href="/auth">{t("Sign in to follow")}</Link>
            </Button>
          )
        }
      >
        <TabsList className="flex h-auto w-full justify-start overflow-x-auto rounded-none border-t bg-card px-2 py-0 sm:px-4">
          {(["posts", "photos", ...(friends ? (["friends"] as const) : []), "likes"] as const).map((tab) => (
            <TabsTrigger
              key={tab}
              value={tab}
              className="flex-none rounded-none border-b-2 border-transparent px-4 py-3 data-[state=active]:border-blue-500 data-[state=active]:bg-transparent data-[state=active]:text-blue-600 data-[state=active]:shadow-none dark:data-[state=active]:text-blue-400"
            >
              {t({ posts: "Posts", photos: "Photos", friends: "Friends", likes: "Likes" }[tab])}
            </TabsTrigger>
          ))}
        </TabsList>
      </ProfileHeader>
      <TabsContent value="posts" className="mt-0">
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4">
            <ProfileIntro
              bio={userProfile.bio}
              city={userProfile.profile?.currentCity}
              workplace={userProfile.profile?.workplace}
              school={userProfile.profile?.school}
              hometown={userProfile.profile?.hometown}
              joined={userProfile.createdAt}
            >
              {isOwnProfile && (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => setEditOpen(true)}
                >
                  {t("Edit details")}
                </Button>
              )}
            </ProfileIntro>
            <ProfilePhotos photos={photos} onSeeAll={() => setActiveTab("photos")} />
            {friends && (
              <FriendsList
                friends={friends.slice(0, 6)}
                action={<ProfileSeeAll onClick={() => setActiveTab("friends")} />}
              />
            )}
          </div>
          <div className="min-w-0 space-y-4">
            {isOwnProfile && <CreatePost />}
            {renderPosts(posts, "No posts yet")}
          </div>
        </div>
      </TabsContent>
      <TabsContent value="photos" className="mt-0">
        <ProfilePhotos photos={photos} />
      </TabsContent>
      {friends && (
        <TabsContent value="friends" className="mt-0">
          <FriendsList friends={friends} />
        </TabsContent>
      )}
      <TabsContent value="likes" className="mt-0">
        {renderPosts(likedPosts, "No liked posts")}
      </TabsContent>

      {isOwnProfile && (
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent
            aria-describedby={undefined}
            className="max-h-[90dvh] w-[calc(100%-1rem)] overflow-y-auto rounded-lg"
          >
            <DialogHeader>
              <DialogTitle>{t("Edit Profile")}</DialogTitle>
            </DialogHeader>
            <form action={save} className="space-y-4">
              {editFields.map(({ name: field, label, value }) => (
                <div key={field} className="space-y-2">
                  <Label htmlFor={`profile-${field}`}>{t(label)}</Label>
                  {field === "bio" ? (
                    <Textarea id={`profile-${field}`} name={field} defaultValue={value ?? ""} />
                  ) : (
                    <Input id={`profile-${field}`} name={field} defaultValue={value ?? ""} />
                  )}
                </div>
              ))}
              <div className="flex justify-end gap-2">
                <DialogClose asChild>
                  <Button type="button" variant="outline">
                    {t("Cancel")}
                  </Button>
                </DialogClose>
                <Button type="submit" disabled={isSaving}>
                  {t(isSaving ? "Saving" : "Save")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </Tabs>
  );
}
