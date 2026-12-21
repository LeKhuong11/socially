import { getLocale, getTranslations } from "next-intl/server";
import { FriendRequests } from "@/features/friends/components/friend-requests";
import { redirect } from "@/i18n/routing";
import { getDbUserId } from "@/server/auth";

export default async function FriendsPage() {
  const [viewerId, locale, t] = await Promise.all([getDbUserId(), getLocale(), getTranslations("Friendship")]);
  if (!viewerId) redirect({ href: "/auth", locale });

  return (
    <section className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-xl font-semibold">{t("requests")}</h1>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <FriendRequests />
        <FriendRequests direction="outgoing" />
      </div>
    </section>
  );
}
