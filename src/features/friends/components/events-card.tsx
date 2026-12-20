"use client";

import { useState } from "react";
import Image from "next/image";
import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { demoPhotos } from "@/features/feed/demo-data";

export function EventsCard() {
  const t = useTranslations("Demo");
  const [going, setGoing] = useState(false);
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader className="p-4 pb-2"><CardTitle>{t("events")}</CardTitle></CardHeader>
      <CardContent className="space-y-2 p-4 pt-2">
        <div className="relative aspect-[2/1] overflow-hidden rounded-lg">
          <Image src={demoPhotos[1]} alt="" fill sizes="280px" className="object-cover" />
        </div>
        <h3 className="font-semibold">{t("eventTitle")}</h3>
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="size-4" />{t("eventDate")}</p>
        <Button type="button" variant={going ? "secondary" : "outline"} aria-pressed={going} size="sm"
          onClick={() => setGoing(!going)} className="w-full">{t(going ? "going" : "interested")}</Button>
      </CardContent>
    </Card>
  );
}
