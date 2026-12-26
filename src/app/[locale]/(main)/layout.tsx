import { SocialShell } from "@/components/layout/social-shell";
import { ChatPopup } from "@/features/chat/components/chat-popup";
import { ChatProvider } from "@/features/chat/components/chat-provider";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <ChatProvider>
      <SocialShell>{children}</SocialShell>
      <ChatPopup />
    </ChatProvider>
  );
}
