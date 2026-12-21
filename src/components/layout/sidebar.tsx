import Image from "next/image";
import { Bell, Bookmark, House, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getUserFromToken } from "@/server/auth";

export default async function Sidebar() {
  const [user, t, auth] = await Promise.all([getUserFromToken(), getTranslations("Sidebar"), getTranslations("Auth")]);

  return (
    <Card className="shadow-sm">
      <CardContent className="space-y-3 p-3">
        {user && (
          <Link href={`/profile/${user.username}`} className="flex items-center gap-3 rounded-lg border-b p-2 pb-3 hover:bg-muted">
            <Image src={user.avatarUrl || "/images/avatar-default.jpg"} alt="" width={40} height={40}
              unoptimized={Boolean(user.avatarUrl && !user.avatarUrl.startsWith("/images/"))} className="size-10 rounded-full object-cover" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{[user.firstName, user.lastName].filter(Boolean).join(" ") || user.username}</span>
              <span className="block truncate text-xs text-muted-foreground">@{user.username}</span>
            </span>
          </Link>
        )}

        <nav aria-label={t("Navigation")} className="space-y-1">
          <Button asChild variant="ghost" className="h-11 w-full justify-start">
            <Link href="/"><House className="text-blue-600 dark:text-blue-300" />{t("Feed")}</Link>
          </Button>
          {user ? (
            <>
              <Button asChild variant="ghost" className="h-11 w-full justify-start">
                <Link href={{ pathname: "/", query: { saved: "1" } }}><Bookmark className="text-blue-600 dark:text-blue-300" />{t("Saved")}</Link>
              </Button>
              <Button asChild variant="ghost" className="h-11 w-full justify-start">
                <Link href="/notifications"><Bell className="text-blue-600 dark:text-blue-300" />{t("Notifications")}</Link>
              </Button>
              <Button asChild variant="ghost" className="h-11 w-full justify-start">
                <Link href={`/profile/${user.username}`}><UserRound className="text-blue-600 dark:text-blue-300" />{t("Profile")}</Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild className="w-full"><Link href="/auth">{auth("Login")}</Link></Button>
              <Button asChild variant="outline" className="w-full">
                <Link href={{ pathname: "/auth", query: { tab: "signup" } }}>{auth("register")}</Link>
              </Button>
            </>
          )}
        </nav>
      </CardContent>
    </Card>
  );
}

