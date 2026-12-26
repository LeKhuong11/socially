import type { ConversationType, MessageType, ParticipantRole } from "@prisma/client";

export type ChatFriend = {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
};

export type ChatSummary = {
  id: string;
  viewerId: string;
  type: ConversationType;
  name: string | null;
  themeColor: string | null;
  unreadCount: number;
  role: ParticipantRole;
  members: (ChatFriend & { role: ParticipantRole })[];
  lastMessage: {
    senderId: string | null;
    senderName: string | null;
    type: MessageType;
    content: string | null;
    createdAt: string;
  } | null;
};

export type ChatMessage = {
  id: string;
  senderId: string | null;
  type: MessageType;
  content: string | null;
  sticker: { id: string; imageUrl: string } | null;
  createdAt: string;
  reactions: { userId: string; emoji: string }[];
  clientMessageId: string | null;
};

export type ChatCursor = { createdAt: string; id: string };

export type ChatStickerPack = {
  id: string;
  name: string;
  stickers: { id: string; imageUrl: string }[];
};

export type ChatMessageInput =
  | { type: "TEXT"; clientMessageId: string; content: string }
  | { type: "STICKER"; clientMessageId: string; stickerId: string };
