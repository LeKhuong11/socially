import type { ReactNode } from "react";
import Image from "next/image";
import { CalendarDays, MapPin, Briefcase } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PostImages } from "@/features/post/components/post-images";

export function ProfileHeader({ name, username, avatar, cover, counts, actions }: {
  name: string;
  username: string;
  avatar: string | null;
  cover?: string;
  counts: { following: number; followers: number; posts: number };
  actions: ReactNode;
}) {
  const t = useTranslations("Profile");
  const format = useFormatter();
  return (
    <Card className="overflow-hidden rounded-xl shadow-sm">
      <div className="relative h-36 bg-gradient-to-br from-blue-500/25 via-violet-500/15 to-muted sm:h-52">
        {cover && <Image src={cover} alt="" fill sizes="(max-width: 1024px) 100vw, 1024px"
          unoptimized={!cover.startsWith("/images/")} className="object-cover" />}
      </div>
      <CardContent className="relative flex flex-col items-center gap-3 p-4 pt-0 text-center sm:flex-row sm:items-end sm:gap-5 sm:p-5 sm:pt-0 sm:text-left">
        <Image src={avatar || "/images/avatar-default.jpg"} alt="" width={112} height={112}
          unoptimized={Boolean(avatar && !avatar.startsWith("/images/"))}
          className="-mt-12 size-24 shrink-0 rounded-full border-4 border-card bg-card object-cover sm:size-28" />
        <div className="min-w-0 flex-1 sm:pt-3">
          <h1 className="break-words text-2xl font-bold tracking-tight">{name}</h1>
          <p className="break-all text-muted-foreground">@{username}</p>
          <dl className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs sm:justify-start">
            <div className="flex gap-1"><dt>{t("Following")}</dt><dd className="font-semibold">{format.number(counts.following)}</dd></div>
            <div className="flex gap-1"><dt>{t("Followers")}</dt><dd className="font-semibold">{format.number(counts.followers)}</dd></div>
            <div className="flex gap-1"><dt>{t("Posts")}</dt><dd className="font-semibold">{format.number(counts.posts)}</dd></div>
          </dl>
        </div>
        {actions}
      </CardContent>
    </Card>
  );
}

export function ProfileIntro({ bio, city, workplace, joined }: {
  bio: string | null;
  city?: string | null;
  workplace?: string | null;
  joined: Date;
}) {
  const t = useTranslations("Profile");
  const format = useFormatter();
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader className="p-4 pb-2"><CardTitle>{t("Intro")}</CardTitle></CardHeader>
      <CardContent className="space-y-3 p-4 pt-2 text-sm">
        {bio && <p className="whitespace-pre-wrap break-words">{bio}</p>}
        {city && <p className="flex items-start gap-2 break-words"><MapPin className="size-4 shrink-0 text-muted-foreground" />{city}</p>}
        {workplace && <p className="flex items-start gap-2 break-words"><Briefcase className="size-4 shrink-0 text-muted-foreground" />{workplace}</p>}
        <p className="flex items-start gap-2 text-muted-foreground">
          <CalendarDays className="size-4 shrink-0" />{t("Joined", { date: format.dateTime(joined, { month: "long", year: "numeric" }) })}
        </p>
      </CardContent>
    </Card>
  );
}

export function ProfilePhotos({ photos }: { photos: string[] }) {
  const t = useTranslations("Profile");
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader className="p-4 pb-2"><CardTitle>{t("Photos")}</CardTitle></CardHeader>
      <CardContent className="p-4 pt-2">
        {photos.length ? <PostImages images={photos} /> : <p className="text-muted-foreground">{t("No photos")}</p>}
      </CardContent>
    </Card>
  );
}
