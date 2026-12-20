"use client";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function PostImages({ images }: { images: string[] }) {
  const t = useTranslations("Post");
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);

  if (images.length === 0) return null;
  const activeIndex = Math.min(index, images.length - 1);
  const imageLabel = t("image", { index: activeIndex + 1, count: images.length });

  function selectImage(nextIndex: number) {
    setIndex(nextIndex);
    setZoom(1);
  }

  return (
    <div className={images.length > 1 ? "grid grid-cols-2 gap-2" : ""}>
      {images.map((url, thumbnailIndex) => (
        <Dialog key={thumbnailIndex} onOpenChange={() => selectImage(thumbnailIndex)}>
          <DialogTrigger asChild>
            <button type="button" className="block w-full overflow-hidden rounded-xl bg-muted"
              aria-label={t("viewImage", { index: thumbnailIndex + 1 })}>
              <img src={url} alt="" loading="lazy" className="max-h-96 w-full object-cover" />
            </button>
          </DialogTrigger>
          <DialogContent
            aria-describedby={undefined}
            className="w-[calc(100%-1rem)] max-w-[70rem] rounded-lg p-3 sm:p-6"
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              const nextIndex = activeIndex + (event.key === "ArrowLeft" ? -1 : 1);
              if (nextIndex >= 0 && nextIndex < images.length) selectImage(nextIndex);
            }}
          >
            <DialogTitle className="pr-8 text-sm" aria-live="polite">{imageLabel}</DialogTitle>
            <div key={activeIndex} className="h-[min(65dvh,42rem)] overflow-auto rounded-md bg-muted">
              <img src={images[activeIndex]} alt={imageLabel} className="max-w-none object-contain"
                style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {images.length > 1 && (
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="icon" aria-label={t("previous")}
                    disabled={activeIndex === 0} onClick={() => selectImage(activeIndex - 1)}>
                    <ChevronLeft className="size-5" />
                  </Button>
                  <Button type="button" variant="outline" size="icon" aria-label={t("next")}
                    disabled={activeIndex === images.length - 1} onClick={() => selectImage(activeIndex + 1)}>
                    <ChevronRight className="size-5" />
                  </Button>
                </div>
              )}
              <div className="ml-auto flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" aria-label={t("zoomOut")}
                  disabled={zoom === 1} onClick={() => setZoom(zoom - 0.5)}>
                  <Minus className="size-5" />
                </Button>
                <Button type="button" variant="outline" size="sm" aria-label={t("resetZoom")}
                  disabled={zoom === 1} onClick={() => setZoom(1)}>
                  {zoom * 100}%
                </Button>
                <Button type="button" variant="outline" size="icon" aria-label={t("zoomIn")}
                  disabled={zoom === 3} onClick={() => setZoom(zoom + 0.5)}>
                  <Plus className="size-5" />
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      ))}
    </div>
  );
}
