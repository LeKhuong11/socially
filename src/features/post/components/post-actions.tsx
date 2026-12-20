"use client";

import type { ReactNode } from "react";
import { Heart, Share2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import SignInModal from "@/features/auth/components/signin-modal";
import toast from "react-hot-toast";

export function PostActions({ postId, count, liked, canLike, canShare, pending, onLike, children }: {
  postId: string;
  count: number;
  liked: boolean;
  canLike: boolean;
  canShare: boolean;
  pending: boolean;
  onLike: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("Post");
  const format = useFormatter();
  const icon = <Heart className={liked ? "size-5 fill-current text-rose-500" : "size-5"} />;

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
      {canLike ? (
        <Button type="button" variant="ghost" size="sm" aria-label={t(liked ? "unlike" : "like")} aria-pressed={liked}
          onClick={onLike} disabled={pending} className="text-muted-foreground">
          {icon}{format.number(count)}
        </Button>
      ) : (
        <SignInModal>
          <Button type="button" variant="ghost" size="sm" aria-label={t("like")} className="text-muted-foreground">
            {icon}{format.number(count)}
          </Button>
        </SignInModal>
      )}
      {children}
      {canShare && (
        <Button type="button" variant="ghost" size="sm" aria-label={t("copyLink")} onClick={copyLink}
          className="ml-auto text-muted-foreground"><Share2 /><span className="hidden sm:inline">{t("copyLink")}</span></Button>
      )}
    </div>
  );
}
