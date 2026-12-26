"use client";

import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

const emoji = ["😀", "😂", "🥰", "😍", "😎", "😢", "😮", "😡", "👍", "👏", "❤️", "🎉", "✨", "🙏", "🤝", "🔥"];

export function EmojiPicker({ onSelect }: { onSelect: (emoji: string) => void }) {
  const t = useTranslations("Chat");
  return (
    <div className="flex flex-wrap gap-1 rounded-md border bg-popover p-2" role="group" aria-label={t("emoji")}>
      {emoji.map(value => (
        <Button key={value} type="button" variant="ghost" size="icon" onClick={() => onSelect(value)}>
          {value}
        </Button>
      ))}
    </div>
  );
}
