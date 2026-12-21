"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { PhotoViewer } from "@/features/media/components/photo-viewer";

export function PostImages({
  images,
  panel,
  gallery,
  preview,
}: {
  images: string[];
  panel?: ReactNode;
  gallery?: boolean;
  preview?: boolean;
}) {
  const t = useTranslations("Post");

  if (!images.length) return null;

  // Limit the thumbnails while keeping the full album available in the viewer.
  const thumbnails = gallery ? (preview ? images.slice(0, 6) : images) : images.slice(0, 3);
  const layout = images.length === 1 ? "grid-cols-1" : images.length === 2 ? "grid-cols-2" : "grid-cols-3";

  return (
    <div className={gallery ? "grid grid-cols-3 gap-1.5" : `grid gap-2 ${layout}`}>
      {thumbnails.map((url, index) => (
        <Dialog key={`${index}-${url}`}>
          <DialogTrigger asChild>
            <button
              type="button"
              className={`relative min-w-0 overflow-hidden rounded-md bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${!gallery && images.length === 1 ? "aspect-video" : "aspect-square"}`}
              aria-label={t("viewImage", { index: index + 1 })}
            >
              <Image
                src={url}
                alt=""
                fill
                sizes={
                  images.length === 1 ? "(max-width: 640px) 100vw, 720px" : "(max-width: 640px) 50vw, 320px"
                }
                unoptimized={!url.startsWith("/images/")}
                className="object-cover"
              />
              {!gallery && index === 2 && images.length > 3 && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 grid place-items-center bg-black/55 text-xl font-semibold text-white"
                >
                  +{images.length - 3}
                </span>
              )}
            </button>
          </DialogTrigger>
          <PhotoViewer images={images} startIndex={index} panel={panel} />
        </Dialog>
      ))}
    </div>
  );
}
