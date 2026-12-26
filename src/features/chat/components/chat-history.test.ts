import { describe, expect, it, vi } from "vitest";
import type { ChatMessage } from "../chat-types";
import { prependChatHistory, refreshChatHistory } from "./chat-history";

function message(id: string, reactions: ChatMessage["reactions"] = []): ChatMessage {
  return {
    id,
    senderId: "sender",
    type: "TEXT",
    content: id,
    sticker: null,
    createdAt: "2026-12-26T10:00:00.000Z",
    reactions,
    clientMessageId: null,
  };
}

function cursor({ id, createdAt }: ChatMessage) {
  return { id, createdAt };
}

describe("chat history across realtime changes", () => {
  it("fetches missed pages and updates reactions on previously loaded messages", async () => {
    const reviewed = message("02", [{ userId: "friend", emoji: "👍" }]);
    const readPage = vi.fn()
      .mockResolvedValueOnce({ messages: [message("04"), message("05")], nextCursor: cursor(message("04")) })
      .mockResolvedValueOnce({ messages: [reviewed, message("03")], nextCursor: cursor(reviewed) });

    await expect(refreshChatHistory(readPage, message("02"))).resolves.toEqual({
      messages: [reviewed, message("03"), message("04"), message("05")],
      nextCursor: cursor(reviewed),
    });
    expect(readPage).toHaveBeenNthCalledWith(2, cursor(message("04")));
  });

  it("keeps older messages available when a fresh page goes past the loaded range", async () => {
    const first = message("02");
    const readPage = vi.fn().mockResolvedValue({
      messages: [message("01"), first, message("03")],
      nextCursor: null,
    });

    await expect(refreshChatHistory(readPage, first)).resolves.toEqual({
      messages: [first, message("03")],
      nextCursor: cursor(first),
    });
  });

  it("clears the visible history when access expires during refresh", async () => {
    const newer = message("02");
    const readPage = vi.fn()
      .mockResolvedValueOnce({ messages: [newer], nextCursor: cursor(newer) })
      .mockResolvedValueOnce(null);

    await expect(refreshChatHistory(readPage, message("01"))).resolves.toBeNull();
  });

  it("keeps one item per ID when a history page overlaps the live messages", () => {
    const latest = message("02", [{ userId: "friend", emoji: "❤️" }]);
    const previous = { messages: [latest, message("03")], nextCursor: cursor(latest) };
    const older = { messages: [message("01"), message("02")], nextCursor: null };

    expect(prependChatHistory(previous, older)).toEqual({
      messages: [message("01"), latest, message("03")],
      nextCursor: null,
    });
  });
});
