"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getNotifications } from "../actions";
import { NotificationList } from "./notification-list";
import { NotificationLoading } from "./notification-loading";
import { useNotifications } from "./use-notifications";

export default function Notifications() {
  const t = useTranslations("Notifications");
  const { data, failed, loading, refresh } = useNotifications(getNotifications);
  if (!data && loading) return <NotificationLoading />;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 border-b">
        <CardTitle>{t("Notifications")}</CardTitle>
        {data && (
          <span className="text-sm text-muted-foreground">
            {t("Unread label", { count: data.filter(notification => !notification.readAt).length })}
          </span>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {failed && (
          <div className="flex items-center justify-between gap-3 p-4">
            <p role="alert" className="text-sm text-destructive">{t("Error loading")}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void refresh()}>{t("Retry")}</Button>
          </div>
        )}
        {data && <NotificationList notifications={data} />}
      </CardContent>
    </Card>
  );
}
