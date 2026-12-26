"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { listChatStickers } from "../actions";
import { useTranslations } from "next-intl";

type Packs = Awaited<ReturnType<typeof listChatStickers>>;

export function StickerPicker({ onSelect }: { onSelect: (stickerId: string) => void }) {
  const t = useTranslations("Chat");
  const [packs, setPacks] = useState<Packs | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void listChatStickers().then(result => {
      if (active) setPacks(result);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [attempt]);

  return (
    <div className="max-h-44 space-y-2 overflow-y-auto rounded-md border bg-popover p-2" role="group" aria-label={t("sticker")}>
      {failed ? (
        <Button type="button" variant="outline" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>
          {t("retry")}
        </Button>
      ) : !packs ? (
        <p role="status" className="text-sm text-muted-foreground">{t("loading")}</p>
      ) : !packs.some(pack => pack.stickers.length) ? (
        <p className="text-sm text-muted-foreground">{t("noStickers")}</p>
      ) : packs.map(pack => (
        <section key={pack.id}>
          <h3 className="text-sm font-medium">{pack.name}</h3>
          <div className="flex flex-wrap gap-1">
            {pack.stickers.map((sticker, index) => (
              <Button key={sticker.id} type="button" variant="ghost" className="h-auto p-1" onClick={() => onSelect(sticker.id)}>
                {/* Sticker URLs are stored in the catalog and may use an external image host. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sticker.imageUrl} alt={`${pack.name} · ${index + 1}`} className="size-12 object-contain" />
              </Button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
