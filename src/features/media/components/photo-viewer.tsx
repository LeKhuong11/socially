"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogTitle } from "@/components/ui/dialog";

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
      className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-6xl gap-0 overflow-y-auto rounded-lg p-0"
      onKeyDown={(event) => {
        if (event.target instanceof HTMLElement && event.target.closest("input,textarea,[contenteditable]")) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        step(event.key === "ArrowLeft" ? -1 : 1);
      }}>
      <DialogTitle className="border-b px-4 py-4 pr-12 text-sm" aria-live="polite">{label}</DialogTitle>
      <div className={panel ? "grid min-h-0 md:grid-cols-[minmax(0,1fr)_19rem]" : "min-h-0"}>
        <div className="min-w-0 bg-neutral-950">
          <div key={index} className={panel ? "h-[min(42dvh,24rem)] overflow-auto md:h-[62dvh]" : "h-[65dvh] overflow-auto"}>
            <div className="relative" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
              <Image src={url} alt={label} fill sizes="(max-width: 768px) 100vw, 900px"
                unoptimized={!url.startsWith("/images/")} className="object-contain" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-background p-2">
            {images.length > 1 && <div className="flex gap-1">
              <Button type="button" size="icon" variant="outline" aria-label={t("previous")} disabled={index === 0} onClick={() => step(-1)}><ChevronLeft /></Button>
              <Button type="button" size="icon" variant="outline" aria-label={t("next")} disabled={index === images.length - 1} onClick={() => step(1)}><ChevronRight /></Button>
            </div>}
            <div className="ml-auto flex items-center gap-1">
              <Button type="button" size="icon" variant="outline" aria-label={t("zoomOut")} disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}><Minus /></Button>
              <Button type="button" size="sm" variant="outline" aria-label={t("resetZoom")} disabled={zoom === 1} onClick={() => setZoom(1)}>{zoom * 100}%</Button>
              <Button type="button" size="icon" variant="outline" aria-label={t("zoomIn")} disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)}><Plus /></Button>
            </div>
          </div>
        </div>
        {panel && <aside className="min-w-0 border-t bg-card p-3 md:h-[calc(62dvh+3.25rem)] md:overflow-y-auto md:border-l md:border-t-0">{panel}</aside>}
      </div>
    </DialogContent>
  );
}
