import { getLocale } from "next-intl/server";
import { MessagesPage } from "@/features/chat/components/messages-page";
import { redirect } from "@/i18n/routing";
import { getDbUserId } from "@/server/auth";

export default async function MessagesRoute() {
  if (!await getDbUserId()) redirect({ href: "/auth", locale: await getLocale() });
  return <MessagesPage />;
}
