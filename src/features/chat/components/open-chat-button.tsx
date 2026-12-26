"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openDirectChat } from "../actions";
import { useTranslations } from "next-intl";
import { useChat } from "./chat-provider";
import toast from "react-hot-toast";

export function OpenChatButton({ otherId }: { otherId: string }) {
  const t = useTranslations("Chat");
  const { openChat } = useChat();
  const [pending, setPending] = useState(false);

  return (
    <Button type="button" variant="outline" size="icon" aria-label={t("open")} title={t("open")} disabled={pending} onClick={async () => {
      setPending(true);
      try {
        const chat = await openDirectChat(otherId);
        if (!chat) throw new Error("Chat was rejected");
        openChat(chat.id);
      } catch {
        toast.error(t("unavailable"));
      } finally {
        setPending(false);
      }
    }}>
      <MessageCircle aria-hidden />
    </Button>
  );
}
