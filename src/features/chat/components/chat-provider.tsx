"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAppContext } from "@/components/providers/auth-provider";
import { useRouter } from "@/i18n/routing";
import { realtimeEvents } from "@/lib/realtime-events";
import { getChatMessages, listChats, markChatRead, sendChatMessage } from "../actions";
import { prependChatHistory, refreshChatHistory, type ChatPage } from "./chat-history";

type ChatList = Awaited<ReturnType<typeof listChats>>;
type MessageInput = Parameters<typeof sendChatMessage>[1];
type Pending = { input: MessageInput; status: "sending" | "failed" };
type Room = {
  page: ChatPage | null;
  status: "idle" | "loading" | "ready" | "error" | "unavailable";
  draft: string;
  pending?: Pending;
  loadingOlder: boolean;
};

const emptyRoom: Room = { page: null, status: "idle", draft: "", loadingOlder: false };

function useChatStore(viewerId: string | undefined) {
  const router = useRouter();
  const [popupId, setPopupId] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [chats, setChats] = useState<ChatList | null>(null);
  const [listError, setListError] = useState(false);
  const [rooms, setRooms] = useState<Record<string, Room>>({});
  const roomState = useRef<Record<string, Room>>({});
  const jobs = useRef(new Map<string, Promise<void>>());
  const listVersion = useRef(0);
  const readTargets = useRef(new Map<string, string>());

  const setRoom = useCallback((id: string, update: (room: Room) => Room) => {
    roomState.current = { ...roomState.current, [id]: update(roomState.current[id] ?? emptyRoom) };
    setRooms(roomState.current);
  }, []);

  const refreshChats = useCallback(async () => {
    if (!viewerId) return;
    const version = ++listVersion.current;
    try {
      const latest = await listChats();
      if (version !== listVersion.current) return;
      setChats(latest);
      setListError(false);
    } catch {
      if (version === listVersion.current) setListError(true);
    }
  }, [viewerId]);

  const loadMessages = useCallback((id: string, older = false) => {
    const previousJob = jobs.current.get(id);
    const job = (async () => {
      await previousJob;
      const room = roomState.current[id] ?? emptyRoom;
      const cursor = older ? room.page?.nextCursor : undefined;
      if (older && !cursor) return;
      setRoom(id, current => ({
        ...current,
        status: current.page ? "ready" : "loading",
        loadingOlder: older,
      }));

      try {
        const page = older ? await getChatMessages(id, cursor)
          : await refreshChatHistory(cursor => getChatMessages(id, cursor), room.page?.messages[0]);
        if (!page) {
          setRoom(id, current => ({ ...current, page: null, status: "unavailable", loadingOlder: false }));
          return;
        }

        setRoom(id, current => ({
          ...current,
          page: older && room.page ? prependChatHistory(room.page, page) : page,
          status: "ready",
          loadingOlder: false,
        }));
      } catch {
        setRoom(id, current => ({ ...current, status: "error", loadingOlder: false }));
      }
    })();
    jobs.current.set(id, job);
    void job.then(() => {
      if (jobs.current.get(id) === job) jobs.current.delete(id);
    });
    return job;
  }, [setRoom]);

  useEffect(() => {
    void refreshChats();
    const refresh = () => void refreshChats();
    window.addEventListener(realtimeEvents.chatChanged, refresh);
    window.addEventListener(realtimeEvents.chatReadChanged, refresh);
    return () => {
      window.removeEventListener(realtimeEvents.chatChanged, refresh);
      window.removeEventListener(realtimeEvents.chatReadChanged, refresh);
    };
  }, [refreshChats]);

  async function send(id: string, input: MessageInput) {
    if (roomState.current[id]?.pending?.status === "sending") return;
    setRoom(id, room => ({ ...room, pending: { input, status: "sending" } }));
    try {
      if (!await sendChatMessage(id, input)) throw new Error("Message was rejected");
      setRoom(id, room => ({
        ...room,
        pending: undefined,
        draft: input.type === "TEXT" && room.draft.trim() === input.content ? "" : room.draft,
      }));
      void refreshChats();
      await loadMessages(id);
    } catch {
      setRoom(id, room => ({ ...room, pending: { input, status: "failed" } }));
    }
  }

  const markRead = useCallback(async (id: string, messageId: string) => {
    if (document.visibilityState !== "visible" || readTargets.current.get(id) === messageId) return;
    readTargets.current.set(id, messageId);
    try {
      if (!await markChatRead(id, messageId)) throw new Error("Read marker was rejected");
      void refreshChats();
    } catch {
      if (readTargets.current.get(id) === messageId) readTargets.current.delete(id);
    }
  }, [refreshChats]);

  function openChat(id: string) {
    if (!window.matchMedia("(min-width: 768px)").matches) {
      router.push(`/messages/${id}`);
      return;
    }
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPopupId(id);
    void refreshChats();
  }

  function closePopup(restoreFocus = false) {
    setPopupId(null);
    if (restoreFocus) opener.current?.focus();
    opener.current = null;
  }

  return {
    viewerId, chats, listError, refreshChats, rooms, loadMessages, send, markRead,
    popupId, openChat, closePopup,
    setDraft: (id: string, draft: string) => setRoom(id, room => ({ ...room, draft })),
    discard: (id: string) => setRoom(id, room => ({ ...room, pending: undefined })),
  };
}

const ChatContext = createContext<ReturnType<typeof useChatStore> | null>(null);

function ChatSession({ viewerId, children }: { viewerId?: string; children: ReactNode }) {
  const store = useChatStore(viewerId);
  return <ChatContext.Provider value={store}>{children}</ChatContext.Provider>;
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user } = useAppContext();
  return <ChatSession key={user?.id ?? "guest"} viewerId={user?.id}>{children}</ChatSession>;
}

export function useChat() {
  const store = useContext(ChatContext);
  if (!store) throw new Error("Chat components require ChatProvider");
  return store;
}
