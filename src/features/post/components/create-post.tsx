"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageIcon, Loader2Icon, Pencil, SendIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useAppContext } from "@/components/providers/auth-provider";
import { createPost } from "@/features/post/actions";
import UploadImage, { type UploadedImage } from "./upload-image";

export default function CreatePost() {
  const { user } = useAppContext();
  const t = useTranslations("Home");
  const [content, setContent] = useState("");
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [isPosting, setIsPosting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const canPost = !isPosting && !isUploading && (content.trim() || images.length > 0);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canPost) return;

    setIsPosting(true);
    try {
      const result = await createPost(content, images.map(({ id }) => id));
      if (!result?.success) throw new Error();
      setContent("");
      setImages([]);
      setShowUploader(false);
      toast.success(t("postCreated"));
    } catch {
      toast.error(t("postError"));
    } finally {
      setIsPosting(false);
    }
  }

  return (
    <Card className="mb-4 shadow-sm">
      <CardContent className="p-4 sm:p-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <label htmlFor="create-post-content" className="flex items-center gap-2 font-semibold">
            <Pencil className="size-4 text-blue-600 dark:text-blue-300" />{t("createPost")}
          </label>
          <div className="flex items-start gap-3 rounded-lg border p-2.5">
            <Image src={user?.avatarUrl || "/images/avatar-default.jpg"} alt="" width={32} height={32}
              unoptimized={Boolean(user?.avatarUrl && !user.avatarUrl.startsWith("/images/"))}
              className="size-8 shrink-0 rounded-full object-cover" />
            <Textarea id="create-post-content" placeholder={t("createPostPlaceholder")} value={content}
              onChange={(event) => setContent(event.target.value)} disabled={isPosting}
              className="min-h-20 resize-none border-none p-1 text-sm shadow-none" />
          </div>
          {(showUploader || images.length > 0) && (
            <UploadImage images={images} onChange={setImages} onUploadingChange={setIsUploading} disabled={isPosting} />
          )}
          <div className="flex items-center justify-between gap-2 border-t pt-3">
            <Button type="button" variant="ghost" size="sm" disabled={isPosting || isUploading} aria-expanded={showUploader || images.length > 0}
              onClick={() => setShowUploader((visible) => !visible)}>
              <ImageIcon />{t("photo")}
            </Button>
            <Button type="submit" size="sm" disabled={!canPost}>
              {isPosting ? <Loader2Icon className="animate-spin" /> : <SendIcon />}
              {t(isPosting ? "Posting" : "post")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
