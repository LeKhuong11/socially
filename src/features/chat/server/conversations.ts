import "server-only";

import { Prisma, type ConversationType } from "@prisma/client";
import { prisma } from "@/server/db";

// Password accounts can sign in before email verification is configured.
export const chatAccount: Prisma.UserWhereInput = {
  status: { in: ["ACTIVE", "PENDING_VERIFICATION"] },
  deletedAt: null,
};
export const activeMember = { leftAt: null, user: chatAccount } as const;

export async function writeChat<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (attempt >= 3 || !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          (error.code !== "P2034" && error.code !== "P2002")) throw error;
    }
  }
}

export async function getChatMembership(tx: Prisma.TransactionClient, conversationId: string, userId: string) {
  return tx.conversationParticipant.findFirst({
    where: { conversationId, userId, ...activeMember },
    include: { conversation: true },
  });
}

export async function chatRecipients(tx: Prisma.TransactionClient, conversationId: string) {
  const participants = await tx.conversationParticipant.findMany({
    where: { conversationId, ...activeMember },
    select: { userId: true },
  });
  return participants.map((participant) => participant.userId);
}

export function chatHistoryStart(member: {
  conversation: { type: ConversationType };
  joinedAt: Date;
  historyClearedAt: Date | null;
}) {
  const joinedAt = member.conversation.type === "GROUP" ? member.joinedAt : undefined;
  return joinedAt && (!member.historyClearedAt || joinedAt > member.historyClearedAt)
    ? joinedAt
    : member.historyClearedAt ?? undefined;
}

export async function canStartDirectChat(tx: Prisma.TransactionClient, userId: string, otherId: string) {
  if (userId === otherId) return false;
  const friendship = await tx.friendship.findFirst({
    where: {
      userId,
      friendId: otherId,
      user: chatAccount,
      friend: {
        ...chatAccount,
        OR: [{ setting: null }, { setting: { is: { whoCanMessage: { in: ["FRIENDS", "EVERYONE"] } } } }],
        blocking: { none: { blockedId: userId } },
        blockedBy: { none: { blockerId: userId } },
      },
    },
    select: { userId: true },
  });
  return Boolean(friendship);
}

export async function canWriteDirectChat(tx: Prisma.TransactionClient, userId: string, recipients: string[]) {
  const otherId = recipients.find((id) => id !== userId);
  return recipients.length === 2 && Boolean(otherId && await canStartDirectChat(tx, userId, otherId));
}

export function openDirectConversation(viewerId: string, targetId: string) {
  const userId = viewerId.toLowerCase();
  const otherId = targetId.toLowerCase();
  return writeChat(async (tx) => {
    if (!await canStartDirectChat(tx, userId, otherId)) return null;
    const directKey = [userId, otherId].sort().join(":");
    const conversation = await tx.conversation.upsert({
      where: { directKey },
      update: {},
      create: {
        directKey,
        type: "DIRECT",
        participants: { create: [{ userId }, { userId: otherId }] },
      },
      select: { id: true },
    });
    const recipients = await chatRecipients(tx, conversation.id);
    if (recipients.length !== 2 || !recipients.includes(userId) || !recipients.includes(otherId)) return null;
    return conversation;
  });
}

export function createGroupConversation(userId: string, name: string, memberIds: string[]) {
  return writeChat(async (tx) => {
    const members = [...new Set(memberIds)].filter((id) => id !== userId);
    if (members.length < 2) return null;
    const allowed = await Promise.all(members.map((id) => canStartDirectChat(tx, userId, id)));
    if (allowed.some((member) => !member)) return null;
    const { id } = await tx.conversation.create({
      data: {
        type: "GROUP",
        name,
        participants: {
          create: [{ userId, role: "OWNER" }, ...members.map((id) => ({ userId: id }))],
        },
      },
      select: { id: true },
    });
    return { id, recipients: [userId, ...members] };
  });
}

export function updateGroupMember(
  actorId: string,
  conversationId: string,
  targetId: string,
  action: "add" | "remove" | "promote" | "demote" | "leave",
) {
  return writeChat(async (tx) => {
    const actor = await getChatMembership(tx, conversationId, actorId);
    if (actor?.conversation.type !== "GROUP") return null;
    const key = { conversationId, userId: targetId };
    const target = await tx.conversationParticipant.findUnique({ where: { conversationId_userId: key } });
    if (action === "add") {
      if (actor.role === "MEMBER" || (target && !target.leftAt) ||
          !await canStartDirectChat(tx, actorId, targetId)) return null;
      // A returning member cannot read messages from an earlier membership.
      const joinedAt = new Date(Math.max(Date.now(), (actor.conversation.lastMessageAt?.getTime() ?? 0) + 1));
      await tx.conversationParticipant.upsert({
        where: { conversationId_userId: key },
        create: { ...key, joinedAt },
        update: {
          joinedAt, role: "MEMBER", leftAt: null, unreadCount: 0, lastReadAt: null,
          lastReadMessageId: null, isArchived: false, historyClearedAt: null,
        },
      });
    } else {
      if (!target || target.leftAt || target.role === "OWNER") return null;
      let data: Prisma.ConversationParticipantUpdateInput;
      if (action === "leave") {
        if (actorId !== targetId) return null;
        data = { leftAt: new Date(), unreadCount: 0 };
      } else if (action === "remove") {
        if (actorId === targetId || actor.role === "MEMBER" ||
            (actor.role === "ADMIN" && target.role !== "MEMBER")) return null;
        data = { leftAt: new Date(), unreadCount: 0 };
      } else {
        if (actor.role !== "OWNER" || (action === "promote" ? target.role !== "MEMBER" : target.role !== "ADMIN")) return null;
        data = { role: action === "promote" ? "ADMIN" : "MEMBER" };
      }
      await tx.conversationParticipant.update({ where: { conversationId_userId: key }, data });
    }
    // A removed member needs this final invalidation to close the conversation on their device.
    return [...new Set([...await chatRecipients(tx, conversationId), targetId])];
  });
}

export function updateConversationTheme(userId: string, conversationId: string, themeColor: string | null) {
  return writeChat(async (tx) => {
    const member = await getChatMembership(tx, conversationId, userId);
    if (!member || (member.conversation.type === "GROUP" && member.role === "MEMBER")) return null;
    const recipients = await chatRecipients(tx, conversationId);
    if (member.conversation.type === "DIRECT" && !await canWriteDirectChat(tx, userId, recipients)) return null;
    await tx.conversation.update({ where: { id: conversationId }, data: { themeColor } });
    return recipients;
  });
}
