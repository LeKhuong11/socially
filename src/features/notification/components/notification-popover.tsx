"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/routing";
import { realtimeEvents } from "@/lib/realtime-events";
import { getNotificationPreview } from "../actions";
import { NotificationList } from "./notification-list";
import { useNotifications } from "./use-notifications";

export function NotificationPopover() {
  const t = useTranslations("Notifications");
  const [open, setOpen] = useState(false);
  const { data, loading, failed, refresh } = useNotifications(getNotificationPreview);
  const unreadCount = data?.unreadCount ?? 0;

  useEffect(() => {
    const toastId = "new-notification";
    const showToast = () => toast(t("New notification"), {
      id: toastId,
      position: "top-right",
      icon: <Bell aria-hidden className="size-4" />,
    });
    window.addEventListener(realtimeEvents.notificationCreated, showToast);
    return () => {
      window.removeEventListener(realtimeEvents.notificationCreated, showToast);
      toast.dismiss(toastId);
    };
  }, [t]);

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={next => {
      setOpen(next);
      if (next) void refresh();
    }}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="relative"
          aria-label={unreadCount ? t("Unread label", { count: unreadCount }) : t("Notifications")}>
          <Bell aria-hidden />
          {unreadCount > 0 && (
            <span aria-hidden className="pointer-events-none absolute right-0 top-0 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-semibold tabular-nums leading-4 text-destructive-foreground">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8}
        className="z-[60] w-80 max-w-[calc(100vw-1rem)]">
        <DropdownMenuLabel>{t("Notifications")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {failed && <p role="alert" className="px-2 py-3 text-sm text-destructive">{t("Error loading")}</p>}
        {!data && loading && <p role="status" className="px-2 py-3 text-sm text-muted-foreground">{t("Loading")}</p>}
        {data && <NotificationList compact notifications={data.notifications} onNavigate={() => setOpen(false)} />}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="justify-center font-medium">
          <Link href="/notifications">{t("View all")}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
