"use client";

import { useState } from "react";
import { Bookmark, Ellipsis, EyeOff, Flag, Pencil, Pin, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/routing";
import { editPost, managePost } from "../actions";
import type { PostOptions } from "../post-options";
import type { PostView } from "../post.types";
import { DeleteAlertDialog } from "./delete-alert-dialog";
import { PostOptionsFields } from "./post-options-fields";

const reportReasons = [
  "SPAM",
  "NUDITY",
  "VIOLENCE",
  "HARASSMENT",
  "HATE_SPEECH",
  "FALSE_INFORMATION",
  "SCAM",
  "OTHER",
] as const;
type ReportReason = (typeof reportReasons)[number];

export function PostMenu({
  post,
  signedIn,
  isOwnPost,
}: {
  post: PostView;
  signedIn: boolean;
  isOwnPost: boolean;
}) {
  const t = useTranslations("PostMenu");
  const [dialog, setDialog] = useState<"edit" | "delete" | "report" | null>(null);
  const [pending, setPending] = useState(false);
  const [content, setContent] = useState(post.content ?? "");
  const [options, setOptions] = useState<PostOptions>({
    visibility: post.visibility,
    audienceIds: post.audienceIds,
    commentPermission: post.commentPermission,
    allowShare: post.allowShare,
    hideReactionCount: post.hideReactionCount,
    feeling: post.feeling ?? "",
    locationName: post.locationName ?? "",
  });
  const [reason, setReason] = useState<ReportReason>("SPAM");
  const canEdit =
    (content.trim() || post.media.length > 0) &&
    (options.visibility !== "SPECIFIC_FRIENDS" || options.audienceIds.length > 0);

  function openEdit() {
    setContent(post.content ?? "");
    setOptions({
      visibility: post.visibility,
      audienceIds: post.audienceIds,
      commentPermission: post.commentPermission,
      allowShare: post.allowShare,
      hideReactionCount: post.hideReactionCount,
      feeling: post.feeling ?? "",
      locationName: post.locationName ?? "",
    });
    setDialog("edit");
  }

  async function run(action: () => Promise<{ success: boolean }>, message: "done" | "reported" = "done") {
    if (pending) return;
    setPending(true);
    try {
      const result = await action();
      if (!result.success) throw new Error();
      toast.success(t(message));
      setDialog(null);
    } catch {
      toast.error(t("error"));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label={t("options")}
            disabled={pending}
            className="size-11 shrink-0 rounded-xl"
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {signedIn ? (
            <>
              {isOwnPost && (
                <>
                  <DropdownMenuItem onSelect={openEdit}>
                    <Pencil />
                    {t("edit")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => void run(() => managePost(post.id, post.isPinned ? "unpin" : "pin"))}
                  >
                    <Pin />
                    {t(post.isPinned ? "unpin" : "pin")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem
                onSelect={() => void run(() => managePost(post.id, post.isSaved ? "unsave" : "save"))}
              >
                <Bookmark />
                {t(post.isSaved ? "unsave" : "save")}
              </DropdownMenuItem>
              {isOwnPost ? (
                <DropdownMenuItem className="text-destructive" onSelect={() => setDialog("delete")}>
                  <Trash2 />
                  {t("delete")}
                </DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuItem onSelect={() => void run(() => managePost(post.id, "hide"))}>
                    <EyeOff />
                    {t("hide")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setDialog("report")}>
                    <Flag />
                    {t("report")}
                  </DropdownMenuItem>
                </>
              )}
            </>
          ) : (
            <DropdownMenuItem asChild>
              <Link href="/auth">{t("signIn")}</Link>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteAlertDialog
        open={dialog === "delete"}
        onOpenChange={(open) => {
          if (!open && !pending) setDialog(null);
        }}
        pending={pending}
        onDelete={() => void run(() => managePost(post.id, "delete"))}
      />
      <Dialog
        open={dialog === "edit" || dialog === "report"}
        onOpenChange={(open) => {
          if (!open && !pending) setDialog(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[90dvh] w-[calc(100%-1rem)] overflow-y-auto rounded-xl"
        >
          <DialogTitle>{t(dialog === "edit" ? "edit" : "report")}</DialogTitle>
          {dialog === "edit" ? (
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (canEdit) void run(() => editPost(post.id, content, options));
              }}
            >
              <Textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                aria-label={t("content")}
                disabled={pending}
              />
              <PostOptionsFields value={options} onChange={setOptions} disabled={pending} />
              <Button type="submit" disabled={!canEdit || pending}>
                {t("apply")}
              </Button>
            </form>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                void run(() => managePost(post.id, "report", reason), "reported");
              }}
            >
              <label className="block space-y-1">
                <span className="block">{t("reason")}</span>
                <select
                  className="h-9 w-full rounded-md border bg-background px-2"
                  value={reason}
                  disabled={pending}
                  onChange={(event) =>
                    setReason(reportReasons.find((value) => value === event.target.value) ?? "SPAM")
                  }
                >
                  {reportReasons.map((value) => (
                    <option key={value} value={value}>
                      {t(`report_${value}`)}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" disabled={pending}>
                {t("report")}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
