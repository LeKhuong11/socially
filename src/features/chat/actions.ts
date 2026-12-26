"use server";

import { z } from "zod";
import { realtimeEvents } from "@/lib/realtime-events";
import { getDbUserId } from "@/server/auth";
import { publishUserEvent } from "@/server/realtime";
import { chatReactions, chatThemes } from "./chat-options";
import type { ChatCursor, ChatMessageInput } from "./chat-types";
import { createGroupConversation, openDirectConversation, updateConversationTheme, updateGroupMember } from "./server/conversations";
import { advanceChatRead, insertChatMessage, updateMessageReaction } from "./server/messages";
import { findChatFriends, findChatMessages, findChats, findChatStickers } from "./server/queries";

const idSchema = z.uuid().toLowerCase();
const messageInput = z.discriminatedUnion("type", [
  z.object({ type: z.literal("TEXT"), clientMessageId: idSchema, content: z.string().trim().min(1).max(4000) }),
  z.object({ type: z.literal("STICKER"), clientMessageId: idSchema, stickerId: idSchema }),
]);
const cursorSchema = z.object({ createdAt: z.iso.datetime(), id: idSchema });
const groupInput = z.object({ name: z.string().trim().min(1).max(150), memberIds: z.array(idSchema).min(2).max(30) });
const memberAction = z.enum(["add", "remove", "promote", "demote", "leave"]);

export async function listChats() {
  const userId = await getDbUserId();
  return userId ? findChats(userId) : [];
}

export async function listChatFriends() {
  const userId = await getDbUserId();
  return userId ? findChatFriends(userId) : [];
}

export async function listChatStickers() {
  return await getDbUserId() ? findChatStickers() : [];
}

export async function openDirectChat(otherId: string) {
  const userId = await getDbUserId();
  const target = idSchema.safeParse(otherId);
  if (!userId || !target.success) return null;
  return openDirectConversation(userId, target.data);
}

export async function getChatMessages(conversationId: string, cursor?: ChatCursor | null) {
  const userId = await getDbUserId();
  const id = idSchema.safeParse(conversationId);
  const olderThan = cursorSchema.optional().safeParse(cursor ?? undefined);
  if (!userId || !id.success || !olderThan.success) return null;
  return findChatMessages(userId, id.data, olderThan.data);
}

async function notifyChat(
  recipients: string[] | null,
  event: typeof realtimeEvents.chatChanged | typeof realtimeEvents.chatReadChanged = realtimeEvents.chatChanged,
) {
  if (!recipients) return false;
  if (recipients.length) await publishUserEvent(recipients, event);
  return true;
}

export async function sendChatMessage(conversationId: string, message: ChatMessageInput) {
  const userId = await getDbUserId();
  const id = idSchema.safeParse(conversationId);
  const input = messageInput.safeParse(message);
  if (!userId || !id.success || !input.success) return false;
  return notifyChat(await insertChatMessage(userId, id.data, input.data));
}

export async function markChatRead(conversationId: string, messageId: string) {
  const userId = await getDbUserId();
  const input = z.object({ conversationId: idSchema, messageId: idSchema }).safeParse({ conversationId, messageId });
  if (!userId || !input.success) return false;
  return notifyChat(
    await advanceChatRead(userId, input.data.conversationId, input.data.messageId),
    realtimeEvents.chatReadChanged,
  );
}

export async function setChatReaction(conversationId: string, messageId: string, emoji: string | null) {
  const userId = await getDbUserId();
  const input = z.object({
    conversationId: idSchema, messageId: idSchema, emoji: z.enum(chatReactions).nullable(),
  }).safeParse({ conversationId, messageId, emoji });
  if (!userId || !input.success) return false;
  return notifyChat(await updateMessageReaction(userId, input.data.conversationId, input.data.messageId, input.data.emoji));
}

export async function setChatTheme(conversationId: string, theme: string | null) {
  const userId = await getDbUserId();
  const input = z.object({ conversationId: idSchema, theme: z.enum(chatThemes).nullable() })
    .safeParse({ conversationId, theme });
  if (!userId || !input.success) return false;
  return notifyChat(await updateConversationTheme(userId, input.data.conversationId, input.data.theme));
}

export async function createGroupChat(name: string, memberIds: string[]) {
  const userId = await getDbUserId();
  const input = groupInput.safeParse({ name, memberIds });
  if (!userId || !input.success) return null;
  const group = await createGroupConversation(userId, input.data.name, input.data.memberIds);
  if (!group) return null;
  await notifyChat(group.recipients);
  return { id: group.id };
}

export async function changeChatMember(
  conversationId: string, targetId: string, action: z.infer<typeof memberAction>,
) {
  const userId = await getDbUserId();
  const input = z.object({ conversationId: idSchema, targetId: idSchema, action: memberAction })
    .safeParse({ conversationId, targetId, action });
  if (!userId || !input.success) return false;
  return notifyChat(await updateGroupMember(userId, input.data.conversationId, input.data.targetId, input.data.action));
}
