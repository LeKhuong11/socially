import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { chatHistoryStart, createGroupConversation, openDirectConversation, updateConversationTheme, updateGroupMember } from "./conversations";
import { advanceChatRead, insertChatMessage, updateMessageReaction } from "./messages";
import { findChatMessages, findChats, findChatStickers } from "./queries";

vi.mock("@/server/db", async () => {
  const { PrismaClient } = await import("@prisma/client");
  const url = process.env.CHAT_INTEGRATION_DATABASE_URL;
  return { prisma: url ? new PrismaClient({ datasourceUrl: url }) : null };
});

describe("chat history boundary", () => {
  it("starts group history at the latest membership or clear timestamp", () => {
    const joinedAt = new Date("2026-12-25T03:00:00Z");
    const oldClear = new Date("2026-12-25T02:00:00Z");
    const newClear = new Date("2026-12-25T04:00:00Z");
    expect(chatHistoryStart({ conversation: { type: "GROUP" }, joinedAt, historyClearedAt: oldClear })).toEqual(joinedAt);
    expect(chatHistoryStart({ conversation: { type: "GROUP" }, joinedAt, historyClearedAt: newClear })).toEqual(newClear);
    expect(chatHistoryStart({ conversation: { type: "DIRECT" }, joinedAt, historyClearedAt: null })).toBeUndefined();
  });
});

const url = process.env.CHAT_INTEGRATION_DATABASE_URL;

describe.skipIf(!url)("chat with PostgreSQL", () => {
  const userA = randomUUID();
  const userB = randomUUID();
  const userC = randomUUID();
  const users = [userA, userB, userC];
  const stickerPackId = randomUUID();
  const stickerId = randomUUID();
  const conversations = new Set<string>();
  let db: PrismaClient;

  beforeAll(async () => {
    db = (await import("@/server/db")).prisma;
    await db.user.createMany({
      data: users.map((id) => ({
        id, username: `chat-test-${id}`, firstName: "Chat", lastName: "Test",
        status: id === userA ? "PENDING_VERIFICATION" : "ACTIVE",
      })),
    });
    await db.friendship.createMany({
      data: [
        { userId: userA, friendId: userB }, { userId: userB, friendId: userA },
        { userId: userA, friendId: userC }, { userId: userC, friendId: userA },
      ],
    });
    await db.stickerPack.create({
      data: {
        id: stickerPackId,
        name: "Test stickers",
        thumbnailUrl: "/stickers/test.svg",
        stickers: { create: { id: stickerId, imageUrl: "/stickers/test.svg" } },
      },
    });
  });

  afterAll(async () => {
    if (!db) return;
    await db.conversation.deleteMany({ where: { id: { in: [...conversations] } } });
    await db.stickerPack.deleteMany({ where: { id: stickerPackId } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  });

  it("accepts stickers from active packs and paginates legacy messages with equal timestamps", async () => {
    const chat = await openDirectConversation(userA, userC);
    if (chat) conversations.add(chat.id);
    expect(chat).not.toBeNull();
    const id = chat!.id;
    const createdAt = new Date("2026-12-25T00:00:00Z");
    await db.message.createMany({
      data: Array.from({ length: 31 }, (_, index) => ({
        conversationId: id, senderId: userA, createdAt, content: `Legacy ${index}`,
      })),
    });
    expect((await findChatStickers()).find(({ id }) => id === stickerPackId)?.stickers[0].id).toBe(stickerId);
    const payload = { type: "STICKER", clientMessageId: randomUUID(), stickerId } as const;
    expect(await insertChatMessage(userC, id, payload)).toContain(userA);
    const newest = await findChatMessages(userA, id);
    expect(newest?.messages).toHaveLength(30);
    expect(newest?.messages.at(-1)).toMatchObject({ type: "STICKER", sticker: { id: stickerId } });
    expect(newest?.nextCursor).not.toBeNull();
    const older = await findChatMessages(userA, id, newest!.nextCursor!);
    expect(older?.messages).toHaveLength(2);
    expect(older?.nextCursor).toBeNull();
    expect(new Set([...older!.messages, ...newest!.messages].map(({ id }) => id)).size).toBe(32);

    await db.stickerPack.update({ where: { id: stickerPackId }, data: { isActive: false } });
    expect((await findChatStickers()).some(({ id }) => id === stickerPackId)).toBe(false);
    expect(await insertChatMessage(userC, id, { ...payload, clientMessageId: randomUUID() })).toBeNull();
  });

  it("opens only one direct conversation and persists idempotent writes and read marks", async () => {
    const [one, two] = await Promise.all([
      openDirectConversation(userA, userB),
      openDirectConversation(userB, userA),
    ]);
    if (one) conversations.add(one.id);
    if (two) conversations.add(two.id);
    expect(one).not.toBeNull();
    expect(two?.id).toBe(one?.id);
    const id = one!.id;
    const message = { clientMessageId: randomUUID(), type: "TEXT", content: "Chào bạn 👋" } as const;

    expect(await findChatMessages(userC, id)).toBeNull();
    expect(await insertChatMessage(userC, id, message)).toBeNull();
    expect(await insertChatMessage(userA, id, { type: "STICKER", clientMessageId: randomUUID(), stickerId: randomUUID() })).toBeNull();
    expect(await insertChatMessage(userA, id, message)).toEqual(expect.arrayContaining([userA, userB]));
    expect(await insertChatMessage(userA, id, message)).toEqual([]);
    expect(await insertChatMessage(userA, id, { ...message, content: "Different" })).toBeNull();
    await insertChatMessage(userA, id, { ...message, clientMessageId: randomUUID(), content: "Second" });
    expect((await findChats(userB)).find((chat) => chat.id === id)?.unreadCount).toBe(2);

    const page = await findChatMessages(userB, id);
    expect(page?.messages).toHaveLength(2);
    expect(page?.messages[0].content).toBe(message.content);
    expect(page?.messages[0].clientMessageId).toBeNull();
    const [older, newer] = page!.messages;
    expect(await advanceChatRead(userB, id, newer.id)).toEqual([userB]);
    expect(await advanceChatRead(userB, id, older.id)).toEqual([]);
    expect((await findChats(userB)).find((chat) => chat.id === id)?.unreadCount).toBe(0);
    await db.conversationParticipant.update({
      where: { conversationId_userId: { conversationId: id, userId: userB } },
      data: { lastReadMessageId: null },
    });
    expect(await advanceChatRead(userB, id, older.id)).toEqual([]);

    await db.block.create({ data: { blockerId: userB, blockedId: userA } });
    try {
      expect(await insertChatMessage(userA, id, { ...message, clientMessageId: randomUUID() })).toBeNull();
      expect(await updateMessageReaction(userA, id, newer.id, "👍")).toBeNull();
      expect(await updateConversationTheme(userA, id, "blue")).toBeNull();
    } finally {
      await db.block.delete({ where: { blockerId_blockedId: { blockerId: userB, blockedId: userA } } });
    }

    await db.user.update({ where: { id: userA }, data: { status: "SUSPENDED" } });
    try {
      expect(await openDirectConversation(userA, userB)).toBeNull();
      expect(await findChatMessages(userA, id)).toBeNull();
    } finally {
      await db.user.update({ where: { id: userA }, data: { status: "PENDING_VERIFICATION" } });
    }
  });

  it("removes access and prevents rejoined members from reading earlier group history", async () => {
    const group = await createGroupConversation(userA, "Chat test", [userB, userC]);
    if (group) conversations.add(group.id);
    expect(group).not.toBeNull();
    const id = group!.id;

    await insertChatMessage(userA, id, { type: "TEXT", clientMessageId: randomUUID(), content: "Before" });
    const message = (await findChatMessages(userB, id))!.messages[0];
    expect(await updateMessageReaction(userB, id, message.id, "👍")).toContain(userA);
    expect((await findChatMessages(userA, id))!.messages[0].reactions).toEqual([{ userId: userB, emoji: "👍" }]);
    expect(await updateConversationTheme(userB, id, "blue")).toBeNull();
    expect(await updateConversationTheme(userA, id, "blue")).toContain(userB);
    expect((await findChats(userB)).find((chat) => chat.id === id)?.themeColor).toBe("blue");
    expect(await updateGroupMember(userB, id, userC, "remove")).toBeNull();
    expect(await updateGroupMember(userA, id, userB, "remove")).toContain(userB);
    expect(await findChatMessages(userB, id)).toBeNull();
    const recipients = await insertChatMessage(userA, id, {
      type: "TEXT", clientMessageId: randomUUID(), content: "While absent",
    });
    expect(recipients).not.toContain(userB);
    await updateGroupMember(userA, id, userB, "add");
    expect((await findChatMessages(userB, id))!.messages).toEqual([]);
    expect((await findChats(userB)).find(chat => chat.id === id)?.lastMessage).toBeNull();
    await insertChatMessage(userA, id, { type: "TEXT", clientMessageId: randomUUID(), content: "After" });
    const visible = (await findChatMessages(userB, id))!.messages;
    expect(visible.map(item => item.content)).toEqual(["After"]);
    expect((await findChats(userB)).find(chat => chat.id === id)?.lastMessage).toMatchObject({
      senderId: userA, senderName: "Chat Test", content: "After", type: "TEXT",
    });
    await db.hiddenMessage.create({ data: { messageId: visible[0].id, userId: userB } });
    expect((await findChats(userB)).find(chat => chat.id === id)?.lastMessage).toBeNull();
  });
});
