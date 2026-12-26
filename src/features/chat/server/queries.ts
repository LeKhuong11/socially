import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import type { ChatCursor, ChatFriend, ChatMessage, ChatStickerPack, ChatSummary } from "../chat-types";
import { activeMember, chatAccount, chatHistoryStart, getChatMembership } from "./conversations";

const personSelect = {
  id: true, username: true, firstName: true, lastName: true, avatarUrl: true,
} as const;
const pageSize = 30;

export async function findChatFriends(userId: string): Promise<ChatFriend[]> {
  const friendships = await prisma.friendship.findMany({
    where: {
      userId,
      friend: {
        ...chatAccount,
        blocking: { none: { blockedId: userId } },
        blockedBy: { none: { blockerId: userId } },
      },
    },
    orderBy: { friend: { username: "asc" } },
    select: { friend: { select: personSelect } },
  });
  return friendships.map(({ friend }) => friend);
}

export async function findChats(userId: string): Promise<ChatSummary[]> {
  const rows = await prisma.conversationParticipant.findMany({
    where: { userId, ...activeMember, isArchived: false },
    orderBy: [
      { conversation: { lastMessageAt: { sort: "desc", nulls: "last" } } },
      { conversation: { createdAt: "desc" } },
      { conversationId: "desc" },
    ],
    select: {
      unreadCount: true,
      role: true,
      joinedAt: true,
      historyClearedAt: true,
      conversation: {
        select: {
          id: true,
          type: true,
          name: true,
          themeColor: true,
          messages: {
            where: { unsentAt: null, hiddenBy: { none: { userId } } },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 1,
            select: {
              senderId: true, type: true, content: true, createdAt: true,
              sender: { select: { firstName: true, lastName: true, username: true, deletedAt: true } },
            },
          },
          participants: {
            where: activeMember,
            orderBy: { joinedAt: "asc" },
            select: { role: true, user: { select: personSelect } },
          },
        },
      },
    },
  });
  return rows.map(({ conversation: { participants, messages: [newest], ...conversation }, role, unreadCount, joinedAt, historyClearedAt }) => {
    const historyStart = chatHistoryStart({ conversation, joinedAt, historyClearedAt });
    let lastMessage: ChatSummary["lastMessage"] = null;
    if (newest && (!historyStart || newest.createdAt >= historyStart)) {
      const { sender, createdAt, ...message } = newest;
      lastMessage = {
        ...message,
        senderName: sender && !sender.deletedAt
          ? [sender.firstName, sender.lastName].filter(Boolean).join(" ") || sender.username
          : null,
        createdAt: createdAt.toISOString(),
      };
    }
    return {
      ...conversation,
      viewerId: userId,
      unreadCount,
      role,
      members: participants.map(({ role, user }) => ({ ...user, role })),
      lastMessage,
    };
  });
}

export function visibleChatHistory(
  member: NonNullable<Awaited<ReturnType<typeof getChatMembership>>>,
): Prisma.MessageWhereInput {
  const start = chatHistoryStart(member);
  return {
    conversationId: member.conversationId,
    unsentAt: null,
    ...(start && { createdAt: { gte: start } }),
    hiddenBy: { none: { userId: member.userId } },
  };
}

export function findChatMessages(
  userId: string,
  conversationId: string,
  cursor?: ChatCursor,
): Promise<{ messages: ChatMessage[]; nextCursor: ChatCursor | null } | null> {
  return prisma.$transaction(async (tx) => {
    const member = await getChatMembership(tx, conversationId, userId);
    if (!member) return null;
    const timestamp = cursor && new Date(cursor.createdAt);
    const rows = await tx.message.findMany({
      where: {
        ...visibleChatHistory(member),
        ...(cursor && timestamp && {
          OR: [{ createdAt: { lt: timestamp } }, { createdAt: timestamp, id: { lt: cursor.id } }],
        }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: pageSize + 1,
      select: {
        id: true, senderId: true, type: true, content: true, clientMessageId: true, createdAt: true,
        sticker: { select: { id: true, imageUrl: true } },
        reactions: { select: { userId: true, emoji: true }, orderBy: { createdAt: "asc" } },
      },
    });
    const last = rows[pageSize - 1];
    return {
      messages: rows.slice(0, pageSize).reverse().map((message) => ({
        ...message,
        clientMessageId: message.senderId === userId ? message.clientMessageId : null,
        createdAt: message.createdAt.toISOString(),
      })),
      nextCursor: rows.length > pageSize ? { id: last.id, createdAt: last.createdAt.toISOString() } : null,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}

export function findChatStickers(): Promise<ChatStickerPack[]> {
  return prisma.stickerPack.findMany({
    where: { isActive: true, stickers: { some: {} } },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: {
      id: true, name: true,
      stickers: {
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: { id: true, imageUrl: true },
      },
    },
  });
}
