"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function PreviewSuggestion() {
  const t = useTranslations("Demo");
  const [followed, setFollowed] = useState(false);
  return <Button type="button" size="sm" variant="outline" aria-pressed={followed} onClick={() => setFollowed(!followed)}>
    {t(followed ? "following" : "follow")}
  </Button>;
}
