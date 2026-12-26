import "server-only";

import type { ChatMessageInput } from "../chat-types";
import { activeMember, canWriteDirectChat, chatRecipients, getChatMembership, writeChat } from "./conversations";
import { visibleChatHistory } from "./queries";

export function insertChatMessage(userId: string, conversationId: string, input: ChatMessageInput) {
  return writeChat(async (tx) => {
    const member = await getChatMembership(tx, conversationId, userId);
    if (!member) return null;
    const recipients = await chatRecipients(tx, conversationId);
    if (member.conversation.type === "DIRECT" && !await canWriteDirectChat(tx, userId, recipients)) return null;
    const key = { conversationId, senderId: userId, clientMessageId: input.clientMessageId };
    const existing = await tx.message.findUnique({
      where: { conversationId_senderId_clientMessageId: key },
      select: { type: true, content: true, stickerId: true },
    });
    if (existing) {
      const same = existing.type === input.type && (input.type === "TEXT"
        ? existing.content === input.content
        : existing.stickerId === input.stickerId);
      return same ? [] : null;
    }
    if (input.type === "STICKER") {
      const sticker = await tx.sticker.findFirst({
        where: { id: input.stickerId, pack: { isActive: true } }, select: { id: true },
      });
      if (!sticker) return null;
    }

    const createdAt = new Date(Math.max(Date.now(), (member.conversation.lastMessageAt?.getTime() ?? 0) + 1));
    const message = await tx.message.create({
      data: {
        ...key, createdAt, type: input.type,
        ...(input.type === "TEXT" ? { content: input.content } : { stickerId: input.stickerId }),
      },
      select: { id: true },
    });
    await tx.conversation.update({
      where: { id: conversationId }, data: { lastMessageId: message.id, lastMessageAt: createdAt },
    });
    await tx.conversationParticipant.updateMany({
      where: { conversationId, userId: { in: recipients.filter((id) => id !== userId) }, ...activeMember },
      data: { unreadCount: { increment: 1 } },
    });
    return recipients;
  });
}

export function advanceChatRead(userId: string, conversationId: string, messageId: string) {
  return writeChat(async (tx) => {
    const member = await getChatMembership(tx, conversationId, userId);
    if (!member) return null;
    const history = visibleChatHistory(member);
    const message = await tx.message.findFirst({
      where: { ...history, id: messageId }, select: { id: true, createdAt: true },
    });
    if (!message) return null;
    const previous = member.lastReadMessageId
      ? await tx.message.findFirst({
        where: { id: member.lastReadMessageId, conversationId }, select: { createdAt: true, id: true },
      })
      : null;
    if (previous && (previous.createdAt > message.createdAt ||
        (+previous.createdAt === +message.createdAt && previous.id >= message.id))) return [];
    if (!previous && member.lastReadAt && member.lastReadAt >= message.createdAt) return [];
    const unreadCount = await tx.message.count({
      where: {
        ...history,
        OR: [{ senderId: { not: userId } }, { senderId: null }],
        AND: [{ OR: [
          { createdAt: { gt: message.createdAt } },
          { createdAt: message.createdAt, id: { gt: message.id } },
        ] }],
      },
    });
    await tx.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadMessageId: message.id, lastReadAt: message.createdAt, unreadCount },
    });
    return [userId];
  });
}

export function updateMessageReaction(userId: string, conversationId: string, messageId: string, emoji: string | null) {
  return writeChat(async (tx) => {
    const member = await getChatMembership(tx, conversationId, userId);
    if (!member) return null;
    const visible = await tx.message.findFirst({
      where: { ...visibleChatHistory(member), id: messageId }, select: { id: true },
    });
    if (!visible) return null;
    const recipients = await chatRecipients(tx, conversationId);
    if (member.conversation.type === "DIRECT" && !await canWriteDirectChat(tx, userId, recipients)) return null;
    const key = { messageId, userId };
    if (emoji) {
      await tx.messageReaction.upsert({
        where: { messageId_userId: key }, create: { ...key, emoji }, update: { emoji },
      });
    } else {
      await tx.messageReaction.deleteMany({ where: key });
    }
    return recipients;
  });
}
