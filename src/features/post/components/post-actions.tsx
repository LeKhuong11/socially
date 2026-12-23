"use client";

import type { ReactNode } from "react";
import type { ReactionType } from "@prisma/client";
import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ReactionButton } from "@/features/reaction/components/reaction-button";
import toast from "react-hot-toast";

export function PostActions({ postId, count, reaction, canReact, canShare, pending, onReact, children }: {
  postId: string;
  count: number | null;
  reaction: ReactionType | null;
  canReact: boolean;
  canShare: boolean;
  pending: boolean;
  onReact: (type: ReactionType | null) => void;
  children: ReactNode;
}) {
  const t = useTranslations("Post");

  async function copyLink() {
    const url = new URL(location.href);
    url.hash = `post-${postId}`;
    try {
      await navigator.clipboard.writeText(url.href);
      toast.success(t("linkCopied"));
    } catch {
      toast.error(t("copyError"));
    }
  }
  return (
    <div className="flex items-center gap-2 border-t pt-2">
      <ReactionButton reaction={reaction} count={count} canReact={canReact} pending={pending} onReact={onReact} />
      {children}
      {canShare && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("copyLink")}
          onClick={copyLink}
          className="ml-auto rounded-full border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
        >
          <Share2 />
          <span className="hidden sm:inline">{t("copyLink")}</span>
        </Button>
      )}
    </div>
  );
}
