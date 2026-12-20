"use client";

import { useState } from "react";
import type { ReactNode } from "react";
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
import type { PostView } from "@/features/post/post.types";
import type { getProfileByUsername } from "@/features/user/server/profile.queries";
import { ProfileHeader, ProfileIntro, ProfilePhotos } from "./profile-sections";

type UserProfile = NonNullable<Awaited<ReturnType<typeof getProfileByUsername>>>;

export default function ProfilePage({ userProfile, posts, likedPosts, isFollowing: initialFollowing, preview = false, cover, friends }: {
  userProfile: UserProfile;
  posts: PostView[];
  likedPosts: PostView[];
  isFollowing: boolean;
  preview?: boolean;
  cover?: string;
  friends?: ReactNode;
}) {
  const t = useTranslations("Profile");
  const { user } = useAppContext();
  const [isFollowing, setIsFollowing] = useState(initialFollowing);
  const [isFollowingPending, setIsFollowingPending] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const isOwnProfile = !preview && user?.id === userProfile.id;
  const name = [userProfile.firstName, userProfile.lastName].filter(Boolean).join(" ") || userProfile.username;
  const photos = Array.from(new Set(posts.flatMap((post) => post.media.map(({ media }) => media.url))));

  async function follow() {
    if (preview) {
      setIsFollowing((current) => !current);
      return;
    }
    if (!user || isFollowingPending) return;
    setIsFollowingPending(true);
    try {
      await toggleFollow(userProfile.id);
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
    return items.length ? items.map((post) => (
      <PostCard key={post.id} post={post} dbUserId={user?.id ?? null} isOwnPost={!preview && post.author.id === user?.id} preview={preview} />
    )) : <p className="rounded-lg border bg-card p-4 text-muted-foreground">{t(empty)}</p>;
  }

  const editFields = [
    { name: "firstName", label: "First name", value: userProfile.firstName },
    { name: "lastName", label: "Last name", value: userProfile.lastName },
    { name: "bio", label: "Bio", value: userProfile.bio },
    { name: "address", label: "Location", value: userProfile.profile?.currentCity },
    { name: "occupation", label: "Workplace", value: userProfile.profile?.workplace },
  ] as const;

  return (
    <div className="mx-auto min-w-0 max-w-5xl space-y-4">
      <ProfileHeader name={name} username={userProfile.username} avatar={userProfile.avatarUrl} cover={cover} counts={userProfile._count}
        actions={isOwnProfile ? (
          <Button type="button" variant="outline" onClick={() => setEditOpen(true)}><EditIcon />{t("Edit Profile")}</Button>
        ) : preview || user ? (
          <Button type="button" variant={isFollowing ? "outline" : "default"} disabled={isFollowingPending} onClick={follow}>
            {t(isFollowing ? "Unfollow" : "Follow")}
          </Button>
        ) : (
          <Button asChild><Link href="/auth">{t("Sign in to follow")}</Link></Button>
        )} />

      <Tabs defaultValue="posts" className="min-w-0">
        <TabsList className="mb-4 flex h-auto justify-start overflow-x-auto rounded-lg border bg-card">
          <TabsTrigger value="posts">{t("Posts")}</TabsTrigger>
          <TabsTrigger value="photos">{t("Photos")}</TabsTrigger>
          {friends && <TabsTrigger value="friends">{t("Friends")}</TabsTrigger>}
          {!preview && <TabsTrigger value="likes">{t("Likes")}</TabsTrigger>}
        </TabsList>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
          <ProfileIntro bio={userProfile.bio} city={userProfile.profile?.currentCity} workplace={userProfile.profile?.workplace} joined={userProfile.createdAt} />
          <div className="min-w-0">
            <TabsContent value="posts" className="mt-0">{renderPosts(posts, "No posts yet")}</TabsContent>
            <TabsContent value="photos" className="mt-0"><ProfilePhotos photos={photos} /></TabsContent>
            {friends && <TabsContent value="friends" className="mt-0">{friends}</TabsContent>}
            {!preview && <TabsContent value="likes" className="mt-0">{renderPosts(likedPosts, "No liked posts")}</TabsContent>}
          </div>
        </div>
      </Tabs>

      {isOwnProfile && (
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent aria-describedby={undefined} className="max-h-[90dvh] w-[calc(100%-1rem)] overflow-y-auto rounded-lg">
            <DialogHeader><DialogTitle>{t("Edit Profile")}</DialogTitle></DialogHeader>
            <form action={save} className="space-y-4">
              {editFields.map(({ name: field, label, value }) => (
                <div key={field} className="space-y-2">
                  <Label htmlFor={`profile-${field}`}>{t(label)}</Label>
                  {field === "bio" ? <Textarea id={`profile-${field}`} name={field} defaultValue={value ?? ""} />
                    : <Input id={`profile-${field}`} name={field} defaultValue={value ?? ""} />}
                </div>
              ))}
              <div className="flex justify-end gap-2">
                <DialogClose asChild><Button type="button" variant="outline">{t("Cancel")}</Button></DialogClose>
                <Button type="submit" disabled={isSaving}>{t(isSaving ? "Saving" : "Save")}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
