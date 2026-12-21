import type { ReactNode } from "react";
import Image from "next/image";
import { Clock, MapPin, Briefcase, GraduationCap, House } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PostImages } from "@/features/post/components/post-images";

export function ProfileHeader({
  name,
  username,
  avatar,
  cover,
  counts,
  actions,
  children,
}: {
  name: string;
  username: string;
  avatar: string | null;
  cover?: string;
  counts: { following: number; followers: number; posts: number };
  actions: ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations("Profile");
  const format = useFormatter();
  return (
    <Card className="overflow-hidden rounded-xl shadow-sm">
      <div className="relative h-40 bg-gradient-to-br from-blue-500/30 via-indigo-500/20 to-muted sm:h-60 lg:h-80">
        {cover && (
          <Image
            src={cover}
            alt=""
            fill
            sizes="(max-width: 1536px) 100vw, 1536px"
            unoptimized={!cover.startsWith("/images/")}
            className="object-cover"
          />
        )}
      </div>
      <CardContent className="relative flex flex-col items-center gap-3 p-4 pt-0 text-center sm:flex-row sm:items-end sm:gap-5 sm:p-5 sm:pt-0 sm:text-left">
        <Image
          src={avatar || "/images/avatar-default.jpg"}
          alt=""
          width={144}
          height={144}
          unoptimized={Boolean(avatar && !avatar.startsWith("/images/"))}
          className="-mt-12 size-24 shrink-0 rounded-full border-4 border-card bg-card object-cover sm:size-36"
        />
        <div className="min-w-0 flex-1 sm:pt-3">
          <h1 className="break-words text-2xl font-bold tracking-tight">{name}</h1>
          <p className="break-all text-muted-foreground">@{username}</p>
          <dl className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs sm:justify-start">
            <div className="flex gap-1">
              <dt>{t("Following")}</dt>
              <dd className="font-semibold">{format.number(counts.following)}</dd>
            </div>
            <div className="flex gap-1">
              <dt>{t("Followers")}</dt>
              <dd className="font-semibold">{format.number(counts.followers)}</dd>
            </div>
            <div className="flex gap-1">
              <dt>{t("Posts")}</dt>
              <dd className="font-semibold">{format.number(counts.posts)}</dd>
            </div>
          </dl>
        </div>
        {actions}
      </CardContent>
      {children}
    </Card>
  );
}

export function ProfileIntro({
  bio,
  city,
  workplace,
  school,
  hometown,
  joined,
  children,
}: {
  bio: string | null;
  city?: string | null;
  workplace?: string | null;
  school?: string | null;
  hometown?: string | null;
  joined: Date;
  children?: ReactNode;
}) {
  const t = useTranslations("Profile");
  const format = useFormatter();
  const details = [
    { key: "Works at", value: workplace, icon: Briefcase },
    { key: "Studied at", value: school, icon: GraduationCap },
    { key: "Lives in", value: city, icon: House },
    { key: "From", value: hometown, icon: MapPin },
  ] as const;
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader className="p-5 pb-2">
        <CardTitle className="text-sm">{t("Intro")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-5 pt-1 text-sm">
        {bio && (
          <p className="whitespace-pre-wrap break-words border-b pb-4 text-center leading-6 text-muted-foreground">
            {bio}
          </p>
        )}
        {details.map(
          ({ key, value, icon: Icon }) =>
            value && (
              <p key={key} className="flex items-start gap-4 text-muted-foreground">
                <Icon className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 break-words">
                  {t.rich(key, {
                    value,
                    strong: (chunk) => <strong className="text-foreground">{chunk}</strong>,
                  })}
                </span>
              </p>
            ),
        )}
        <p className="flex items-center gap-4 text-muted-foreground">
          <Clock className="size-4 shrink-0" />
          {t("Joined", { date: format.dateTime(joined, { month: "long", year: "numeric" }) })}
        </p>
        {children}
      </CardContent>
    </Card>
  );
}

export function ProfilePhotos({ photos, onSeeAll }: { photos: string[]; onSeeAll?: () => void }) {
  const t = useTranslations("Profile");
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader className="flex-row items-center justify-between space-y-0 p-5 pb-3">
        <CardTitle className="text-sm">{t("Photos")}</CardTitle>
        {onSeeAll && <ProfileSeeAll onClick={onSeeAll} />}
      </CardHeader>
      <CardContent className="p-5 pt-0">
        {photos.length ? (
          <PostImages images={photos} gallery preview={Boolean(onSeeAll)} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("No photos")}</p>
        )}
      </CardContent>
    </Card>
  );
}

export function ProfileSeeAll({ onClick }: { onClick: () => void }) {
  const t = useTranslations("Profile");
  return (
    <button
      type="button"
      className="rounded text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
      onClick={onClick}
    >
      {t("See all")}
    </button>
  );
}
