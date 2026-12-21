"use client";

import { useState } from "react";
import Image from "next/image";
import { Ellipsis, Globe, ImageIcon, Loader2Icon, Pencil, SendIcon, Smile } from "lucide-react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useAppContext } from "@/components/providers/auth-provider";
import { createPost } from "@/features/post/actions";
import UploadImage, { type UploadedImage } from "./upload-image";
import { PostOptionsFields } from "./post-options-fields";
import { defaultPostOptions } from "../post-options";

export default function CreatePost() {
  const { user } = useAppContext();
  const t = useTranslations("Home");
  const labels = useTranslations("PostOptions");
  const [content, setContent] = useState("");
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [isPosting, setIsPosting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [options, setOptions] = useState(defaultPostOptions);
  const needsAudience = options.visibility === "SPECIFIC_FRIENDS" && !options.audienceIds.length;
  const canPost = !isPosting && !isUploading && !needsAudience && (content.trim() || images.length > 0);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canPost) return;

    setIsPosting(true);
    try {
      const result = await createPost(content, images.map(({ id }) => id), options);
      if (!result?.success) throw new Error();
      setContent("");
      setImages([]);
      setShowUploader(false);
      setShowOptions(false);
      setOptions(defaultPostOptions);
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="create-post-content" className="flex items-center gap-2 font-semibold text-muted-foreground">
              <Pencil className="size-4 text-blue-600 dark:text-blue-300" />{t("createPost")}
            </label>
            <Button type="button" variant="secondary" size="sm" aria-expanded={showOptions} onClick={() => setShowOptions(!showOptions)}>
              <Globe />{labels(options.visibility)}
            </Button>
          </div>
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
          {showOptions && <PostOptionsFields value={options} onChange={setOptions} disabled={isPosting} />}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <Button type="button" variant="ghost" size="sm" disabled={isPosting || isUploading} aria-expanded={showUploader || images.length > 0}
                onClick={() => setShowUploader((visible) => !visible)}>
                <ImageIcon className="text-emerald-600 dark:text-emerald-400" />{t("photo")}
              </Button>
              <Button type="button" variant="ghost" size="sm" aria-expanded={showOptions} onClick={() => setShowOptions(!showOptions)}>
                <Smile className="text-orange-600 dark:text-orange-400" />{labels("feeling")}
              </Button>
            </div>
            <div className="ml-auto flex items-center gap-2">
            <Button type="button" variant="secondary" size="icon" aria-label={labels("options")} aria-expanded={showOptions}
              onClick={() => setShowOptions(!showOptions)}><Ellipsis /></Button>
            <Button type="submit" size="sm" disabled={!canPost}>
              {isPosting ? <Loader2Icon className="animate-spin" /> : <SendIcon />}
              {t(isPosting ? "Posting" : "post")}
            </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
