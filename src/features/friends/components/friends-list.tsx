import Image from "next/image";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import type { getVisibleFriends } from "../server/queries";

export function FriendsList({
  friends,
  action,
}: {
  friends: NonNullable<Awaited<ReturnType<typeof getVisibleFriends>>>;
  action?: ReactNode;
}) {
  const t = useTranslations("Profile");
  return (
    <Card className="shadow-sm">
      <CardHeader className="flex-row items-center justify-between space-y-0 p-5 pb-3">
        <CardTitle className="text-sm">{t("Friends")}</CardTitle>
        {action}
      </CardHeader>
      <CardContent className="p-5 pt-0">
        {friends.length ? (
          <ul
            className={
              action ? "grid grid-cols-3 gap-2.5" : "grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6"
            }
          >
            {friends.map(({ friend }) => (
              <li key={friend.id} className="min-w-0">
                <Link
                  href={`/profile/${friend.username}`}
                  className="block space-y-1 rounded-md hover:underline"
                >
                  <Image
                    src={friend.avatarUrl || "/images/avatar-default.jpg"}
                    alt=""
                    width={64}
                    height={64}
                    unoptimized={Boolean(friend.avatarUrl && !friend.avatarUrl.startsWith("/images/"))}
                    className="aspect-square w-full rounded-md object-cover"
                  />
                  <span className="block break-words text-xs font-medium">
                    {[friend.firstName, friend.lastName].filter(Boolean).join(" ") || friend.username}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("No friends")}</p>
        )}
      </CardContent>
    </Card>
  );
}
