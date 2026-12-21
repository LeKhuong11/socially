import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import { getPendingFriendRequests } from "../server/queries";
import { FriendshipControls } from "./friendship-controls";

export async function FriendRequests({ direction = "incoming", preview = false }: {
  direction?: "incoming" | "outgoing";
  preview?: boolean;
}) {
  const [requests, t] = await Promise.all([
    getPendingFriendRequests(direction, preview ? 3 : undefined),
    getTranslations("Friendship"),
  ]);

  if (preview && requests.length === 0) return null;

  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader className="flex-row items-center justify-between space-y-0 border-b p-5">
        <CardTitle className="text-sm">{t(preview ? "requests" : direction)}</CardTitle>
        {preview && <Link href="/friends" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">{t("all")}</Link>}
      </CardHeader>
      <CardContent className="p-5">
        {requests.length ? (
          <ul className="space-y-7">
            {requests.map(({ id, person, mutualCount }) => {
              const name = [person.firstName, person.lastName].filter(Boolean).join(" ") || person.username;

              return (
                <li key={id} className="space-y-3">
                  <Link href={`/profile/${person.username}`} className="flex items-center gap-3 hover:underline">
                    <Image
                      src={person.avatarUrl || "/images/avatar-default.jpg"}
                      alt=""
                      width={46}
                      height={46}
                      unoptimized={Boolean(person.avatarUrl && !person.avatarUrl.startsWith("/images/"))}
                      className="size-[46px] shrink-0 rounded-full object-cover"
                    />
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">{name}</p>
                      <p className="text-xs text-muted-foreground">{t("mutual", { count: mutualCount })}</p>
                    </div>
                  </Link>
                  <FriendshipControls otherId={person.id} status={direction} />
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-muted-foreground">{t("empty")}</p>}
      </CardContent>
    </Card>
  );
}
