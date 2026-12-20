import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import type { getVisibleFriends } from "../server/queries";

export async function FriendsList({ friends }: { friends: NonNullable<Awaited<ReturnType<typeof getVisibleFriends>>> }) {
  const t = await getTranslations("Profile");
  return (
    <Card className="shadow-sm">
      <CardHeader className="p-4 pb-2"><CardTitle>{t("Friends")}</CardTitle></CardHeader>
      <CardContent className="p-4 pt-2">
        {friends.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {friends.map(({ friend }) => (
              <li key={friend.id} className="min-w-0">
                <Link href={`/profile/${friend.username}`} className="block space-y-2 rounded-lg p-2 hover:bg-muted">
                  <Image src={friend.avatarUrl || "/images/avatar-default.jpg"} alt="" width={64} height={64}
                    unoptimized={Boolean(friend.avatarUrl && !friend.avatarUrl.startsWith("/images/"))} className="mx-auto size-16 rounded-full object-cover" />
                  <span className="block break-words text-center text-sm font-medium">
                    {[friend.firstName, friend.lastName].filter(Boolean).join(" ") || friend.username}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">{t("No friends")}</p>}
      </CardContent>
    </Card>
  );
}
