"use client";

import Image from "next/image";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { demoStories } from "../demo-data";

export function StoryBar() {
  const t = useTranslations("Demo");
  const [addedStory, setAddedStory] = useState(false);
  const stories = addedStory ? [{ ...demoStories[0], id: "your-story", isOwn: true }, ...demoStories] : demoStories;
  return (
    <section aria-label={t("stories")} className="flex gap-2 overflow-x-auto p-1">
      {!addedStory && (
        <Button type="button" onClick={() => setAddedStory(true)}
          className="flex h-44 w-28 shrink-0 flex-col justify-end gap-2 rounded-lg bg-slate-800 p-3 text-xs text-white hover:bg-slate-700 sm:h-48 sm:w-32">
          <span className="grid size-10 place-items-center rounded-full bg-white text-blue-700"><Plus /></span>
          {t("addStory")}
        </Button>
      )}
      {stories.map((story) => (
        <Dialog key={story.id}>
          <DialogTrigger asChild>
            <Button type="button" className="relative h-44 w-28 shrink-0 overflow-hidden rounded-lg bg-muted p-0 sm:h-48 sm:w-32">
              <Image src={story.image} alt="" fill sizes="128px" className="object-cover" />
              <span className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 bg-gradient-to-t from-black/85 to-transparent px-1 pb-2 pt-6 text-xs text-white">
                <Image src={story.avatarUrl} alt="" width={38} height={38} className="rounded-full border-2 border-white" />
                {"isOwn" in story ? t("yourStory") : `${story.firstName} ${story.lastName}`}
              </span>
            </Button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="w-[min(96vw,25rem)] rounded-lg p-3">
            <DialogTitle className="pr-8">{"isOwn" in story ? t("yourStory") : t("storyBy", { name: story.firstName })}</DialogTitle>
            <div className="relative h-[min(68dvh,36rem)] overflow-hidden rounded-md bg-muted">
              <Image src={story.image} alt={t("storyBy", { name: story.firstName })} fill sizes="400px" className="object-contain" />
            </div>
          </DialogContent>
        </Dialog>
      ))}
    </section>
  );
}
