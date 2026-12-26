"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { formatDistanceToNow } from "date-fns";
import { enUS, vi } from "date-fns/locale";
import { Bell, Heart, MessageCircle, UserPlus } from "lucide-react";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useRouter } from "@/i18n/routing";
import { realtimeEvents } from "@/lib/realtime-events";
import { cn } from "@/lib/utils";
import { type getNotifications, markNotificationsAsRead } from "../actions";

type Notification = Awaited<ReturnType<typeof getNotifications>>[number];

export function NotificationList({
  notifications,
  compact = false,
  onNavigate,
}: {
  notifications: Notification[];
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const t = useTranslations("Notifications");
  const friendship = useTranslations("Friendship");
  const locale = useLocale();
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string>();
  const [failedId, setFailedId] = useState<string>();

  async function openNotification(notification: Notification) {
    if (pendingId) return;
    setFailedId(undefined);
    if (!notification.readAt) {
      setPendingId(notification.id);
      try {
        const result = await markNotificationsAsRead([notification.id]);
        if (!result.success) {
          setFailedId(notification.id);
          return;
        }
        window.dispatchEvent(new Event(realtimeEvents.notificationsChanged));
      } catch {
        setFailedId(notification.id);
        return;
      } finally {
        setPendingId(undefined);
      }
    }

    const href = notification.type === "FRIEND_REQUEST"
      ? "/friends"
      : notification.post
        ? `/profile/${encodeURIComponent(notification.post.author.username)}#post-${notification.post.id}`
        : notification.actor && (notification.type === "NEW_FOLLOWER" || notification.type === "FRIEND_ACCEPT")
          ? `/profile/${encodeURIComponent(notification.actor.username)}`
          : null;
    if (href) {
      onNavigate?.();
      router.push(href);
    }
  }

  if (!notifications.length) {
    return <p className="p-4 text-center text-sm text-muted-foreground">{t("No notifications yet")}</p>;
  }

  return (
    <ul className={compact ? "max-h-[min(26rem,50dvh)] overflow-y-auto py-1" : "divide-y"}>
      {notifications.map(notification => {
        const actor = notification.actor;
        const actorName = actor && ([actor.firstName, actor.lastName].filter(Boolean).join(" ") || actor.username);
        const Icon = notification.type === "POST_REACTION" ? Heart
          : notification.type === "POST_COMMENT" ? MessageCircle
          : notification.type === "NEW_FOLLOWER" || notification.type.startsWith("FRIEND_") ? UserPlus : Bell;
        const description = notification.type === "FRIEND_REQUEST" ? friendship("requestNotice")
          : notification.type === "FRIEND_ACCEPT" ? friendship("acceptNotice")
          : notification.type === "NEW_FOLLOWER" ? t("Start following you")
          : notification.type === "POST_REACTION" ? t("Reacted to your post")
          : notification.type === "POST_COMMENT" ? t("Commented on your post")
          : t("New activity");
        const rowClass = cn("w-full items-start gap-3 text-left", !notification.readAt && "bg-muted/70");
        const row = (
          <>
            <Avatar className="size-9 shrink-0">
              <AvatarImage alt="" src={actor?.avatarUrl || "/images/avatar-default.jpg"} />
            </Avatar>
            <span className="min-w-0 flex-1 space-y-1 break-words">
              <span className="flex items-start gap-2">
                <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>{actorName && <><strong>{actorName}</strong>{" "}</>}{description}</span>
              </span>
              {notification.post && (
                <span className="block space-y-1">
                  <span className={cn("block text-muted-foreground", compact && "line-clamp-2")}>{notification.post.content}</span>
                  {!compact && notification.post.media[0]?.media.url && (
                    <Image src={notification.post.media[0].media.url} alt={t("Post image")} width={200} height={200}
                      className="max-h-40 w-auto rounded-md object-contain" />
                  )}
                  {!compact && notification.comment && (
                    <span className="block rounded-md bg-background/70 p-2 text-sm">{notification.comment.content}</span>
                  )}
                </span>
              )}
              <span className="block text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true, locale: locale === "vi" ? vi : enUS })}
              </span>
              {failedId === notification.id && <span role="alert" className="block text-sm text-destructive">{t("Error marking as read")}</span>}
            </span>
            {!notification.readAt && (
              <span className="mt-2 size-2 shrink-0 rounded-full bg-primary"><span className="sr-only">{t("Unread")}</span></span>
            )}
          </>
        );
        return (
          <li key={notification.id}>
            {compact ? (
              <DropdownMenuItem className={cn(rowClass, "min-h-12 p-2")} disabled={Boolean(pendingId)}
                onSelect={event => { event.preventDefault(); void openNotification(notification); }}>
                {row}
              </DropdownMenuItem>
            ) : (
              <button type="button" className={cn(rowClass, "flex px-4 py-3 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")}
                disabled={Boolean(pendingId)} onClick={() => void openNotification(notification)}>
                {row}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
