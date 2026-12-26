import { getLocale } from "next-intl/server";
import { MessagesPage } from "@/features/chat/components/messages-page";
import { redirect } from "@/i18n/routing";
import { getDbUserId } from "@/server/auth";

export default async function ConversationRoute({ params }: { params: Promise<{ conversationId: string }> }) {
  if (!await getDbUserId()) redirect({ href: "/auth", locale: await getLocale() });
  const { conversationId } = await params;
  return <MessagesPage conversationId={conversationId} />;
}
