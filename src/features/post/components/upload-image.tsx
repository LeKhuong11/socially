"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_POST_IMAGES } from "@/features/post/image-upload";

export type UploadedImage = { id: string; url: string };

export default function UploadImage({
  images,
  onChange,
  onUploadingChange,
  disabled,
}: {
  images: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
  onUploadingChange: (uploading: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("Home");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<"imageLimit" | "imageRequirements" | "uploadError" | null>(null);

  async function upload(files: File[]) {
    if (uploading || disabled || files.length === 0) return;

    setError(null);

    if (files.length + images.length > MAX_POST_IMAGES) {
      setError("imageLimit");
      return;
    }
    if (files.some((file) => !IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES)) {
      setError("imageRequirements");
      return;
    }

    setUploading(true);
    onUploadingChange(true);
    const next = [...images];

    try {
      for (const file of files) {
        const response = await fetch("/api/upload", { method: "POST", body: file });
        if (!response.ok) throw new Error("Image upload failed");
        const image: UploadedImage = await response.json();
        next.push(image);
      }
    } catch {
      setError("uploadError");
    } finally {
      // Keep earlier uploads available if a later file fails.
      onChange(next);
      setUploading(false);
      onUploadingChange(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border p-3">
      {images.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((image, index) => (
            <li key={image.id} className="relative aspect-square overflow-hidden rounded-md bg-muted">
              <Image
                src={image.url}
                alt={t("uploadPreview", { index: index + 1 })}
                fill
                sizes="150px"
                unoptimized
                className="object-cover"
              />
              <Button
                type="button"
                size="icon"
                variant="secondary"
                disabled={uploading || disabled}
                aria-label={t("removeImage", { index: index + 1 })}
                className="absolute right-1 top-1 size-8"
                onClick={() => onChange(images.filter(({ id }) => id !== image.id))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <label className="block text-sm">
        {t("imageRequirements")}
        <input
          className="mt-2 block max-w-full text-sm"
          type="file"
          accept={IMAGE_TYPES.join(",")}
          multiple
          disabled={uploading || disabled || images.length >= MAX_POST_IMAGES}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            void upload(files);
          }}
        />
      </label>
      {uploading && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("uploading")}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(error, { count: MAX_POST_IMAGES })}
        </p>
      )}
    </div>
  );
}
