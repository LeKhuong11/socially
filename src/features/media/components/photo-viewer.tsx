"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const controlClass = "size-10 rounded-full bg-neutral-800/95 text-white hover:bg-neutral-700 hover:text-white disabled:opacity-40";

export function PhotoViewer({ images, startIndex, panel }: { images: string[]; startIndex: number; panel?: ReactNode }) {
  const t = useTranslations("Post");
  const [index, setIndex] = useState(startIndex);
  const [zoom, setZoom] = useState(1);
  const label = t("image", { index: index + 1, count: images.length });
  const url = images[index];

  function step(delta: number) {
    const next = index + delta;
    if (next < 0 || next >= images.length) return;
    setIndex(next);
    setZoom(1);
  }

  return (
    <DialogContent aria-describedby={undefined}
      className={cn("inset-0 h-dvh w-full max-w-none translate-x-0 translate-y-0 gap-0 overflow-hidden border-0 p-0 sm:rounded-none",
        "data-[state=open]:animate-none data-[state=closed]:animate-none",
        panel && "grid-rows-[minmax(0,45dvh)_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_22rem] md:grid-rows-1")}
      closeClassName={cn(controlClass, "left-4 right-auto top-4 z-10 grid place-items-center opacity-100 data-[state=open]:bg-neutral-800 data-[state=open]:text-white")}
      onKeyDown={(event) => {
        if (event.target instanceof HTMLElement && event.target.closest("input,textarea,[contenteditable]")) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        step(event.key === "ArrowLeft" ? -1 : 1);
      }}>
      <DialogTitle className="sr-only" aria-live="polite">{label}</DialogTitle>
      <div className="relative min-h-0 min-w-0 bg-black">
          <div key={index} className="absolute inset-0 overflow-auto overscroll-contain">
            <div className="relative" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
              <Image src={url} alt={label} fill sizes="(max-width: 768px) 100vw, 900px"
                unoptimized={!url.startsWith("/images/")} className="object-contain" />
            </div>
          </div>
          {images.length > 1 && <>
            <Button type="button" size="icon" className={cn(controlClass, "absolute left-4 top-1/2 -translate-y-1/2")}
              aria-label={t("previous")} disabled={index === 0} onClick={() => step(-1)}><ChevronLeft /></Button>
            <Button type="button" size="icon" className={cn(controlClass, "absolute right-4 top-1/2 -translate-y-1/2")}
              aria-label={t("next")} disabled={index === images.length - 1} onClick={() => step(1)}><ChevronRight /></Button>
            <span aria-hidden="true" className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-neutral-800/95 px-3 py-1 text-xs font-medium text-white">
              {index + 1}/{images.length}
            </span>
          </>}
          <div className="absolute right-4 top-4 flex gap-2">
            <Button type="button" size="icon" className={controlClass} aria-label={t("zoomIn")} disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)}><ZoomIn /></Button>
            <Button type="button" size="icon" className={controlClass} aria-label={t("zoomOut")} disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}><ZoomOut /></Button>
            <Button type="button" size="icon" className={controlClass} aria-label={t("resetZoom")} disabled={zoom === 1} onClick={() => setZoom(1)}><Maximize /></Button>
          </div>
      </div>
      {panel && <aside className="flex min-h-0 min-w-0 flex-col border-t bg-card md:border-l md:border-t-0">{panel}</aside>}
    </DialogContent>
  );
}
