import { getRandomUsers } from "@/features/follow/server/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { demoPeople } from "@/features/feed/demo-data";
import { PreviewSuggestion } from "./preview-suggestion";
import FollowButton from "@/features/follow/components/follow-button";

async function WhoToFollow({ preview = false }: { preview?: boolean } = {}) {
    const t = await getTranslations("Demo");
    const users = preview ? demoPeople.slice(1).map((person, index) => ({
      ...person, _count: { followers: 12 + index * 5 },
    })) : await getRandomUsers();

    if(users.length === 0) return null;

  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader className="p-4 pb-2">
        <CardTitle>{t("suggestions")}</CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-2">
        <div className="space-y-4">
          {users.map((user) => (
            <div key={user.id} className="flex gap-2 items-center justify-between ">
              <div className="flex min-w-0 items-center gap-2">
                <Image src={user.avatarUrl || "/images/avatar-default.jpg"} alt="" width={36} height={36}
                  unoptimized={!user.avatarUrl?.startsWith("/images/")} className="size-9 shrink-0 rounded-full object-cover" />
                <div className="min-w-0 text-xs">
                  {preview ? <p className="break-words font-medium">{user.firstName} {user.lastName}</p> : (
                    <Link href={`/profile/${user.username}`} className="break-words font-medium hover:underline">
                      {[user.firstName, user.lastName].filter(Boolean).join(" ") || user.username}
                    </Link>
                  )}
                  <p className="text-muted-foreground">{t("followers", { count: user._count.followers })}</p>
                </div>
              </div>
              {preview ? <PreviewSuggestion /> : <FollowButton userId={user.id} />}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

export default WhoToFollow
