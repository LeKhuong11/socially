"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Maximize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { useChat } from "./chat-provider";
import { ConversationPanel } from "./conversation-panel";

const desktopQuery = "(min-width: 768px)";

function subscribeDesktop(callback: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export function ChatPopup() {
  const t = useTranslations("Chat");
  const { popupId, closePopup } = useChat();
  const pathname = usePathname();
  const desktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia(desktopQuery).matches, () => false);
  const desktopPopup = desktop && !!popupId && pathname !== `/messages/${popupId}`;
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (desktopPopup) close.current?.focus();
  }, [desktopPopup, popupId]);

  if (!desktopPopup || !popupId) return null;

  return (
    <aside className="fixed bottom-0 right-4 z-40 h-[min(33rem,calc(100dvh-5rem))] w-96 overflow-hidden rounded-t-lg border shadow-xl"
      onKeyDown={event => {
        if (event.key === "Escape" && event.target instanceof Node && event.currentTarget.contains(event.target)) closePopup(true);
      }}>
      <ConversationPanel conversationId={popupId} className="h-full" actions={
        <>
          <Button asChild size="icon" variant="ghost">
            <Link href={`/messages/${popupId}`} aria-label={t("expand")} onClick={() => closePopup()}>
              <Maximize2 aria-hidden />
            </Link>
          </Button>
          <Button ref={close} type="button" size="icon" variant="ghost" aria-label={t("close")} onClick={() => closePopup(true)}>
            <X aria-hidden />
          </Button>
        </>
      } />
    </aside>
  );
}
