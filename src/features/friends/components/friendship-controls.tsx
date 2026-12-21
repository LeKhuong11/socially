"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { changeFriendship } from "../actions";
import type { getFriendStatus } from "../server/queries";

type Status = NonNullable<Awaited<ReturnType<typeof getFriendStatus>>>;
type Action = Parameters<typeof changeFriendship>[1];

export function FriendshipControls({ otherId, status }: { otherId: string; status: Status }) {
  const t = useTranslations("Friendship");
  const [pending, startTransition] = useTransition();

  function change(action: Action) {
    startTransition(async () => {
      try {
        if (!await changeFriendship(otherId, action)) toast.error(t("error"));
      } catch {
        toast.error(t("error"));
      }
    });
  }

  if (status === "friends") {
    return (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="secondary" disabled={pending}>{t("friends")}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => change("remove")}>{t("remove")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  if (status === "incoming") {
    return (
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="bg-blue-600 text-white hover:bg-blue-700" disabled={pending} onClick={() => change("accept")}>
          {t("accept")}
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => change("reject")}>{t("reject")}</Button>
      </div>
    );
  }

  return status === "available" ? (
    <Button type="button" disabled={pending} onClick={() => change("send")}>{t("send")}</Button>
  ) : (
    <Button type="button" variant="secondary" disabled={pending} onClick={() => change("cancel")}>{t("cancel")}</Button>
  );
}
