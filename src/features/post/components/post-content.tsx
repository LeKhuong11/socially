"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";

const PREVIEW_LENGTH = 200;

export function PostContent({ content, feeling, locationName }: {
  content: string | null;
  feeling: string | null;
  locationName: string | null;
}) {
  const t = useTranslations("Post");
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const isLong = Boolean(content && content.length > PREVIEW_LENGTH);
  const text = content && isLong && !expanded
    ? content.slice(0, PREVIEW_LENGTH).replace(/\s+\S*$/, "").trimEnd() + "…"
    : content;

  return (
    <>
      {(feeling || locationName) && (
        <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
          {feeling && <span>{t("feelingStatus", { feeling })}</span>}
          {locationName && <span>{t("locationStatus", { location: locationName })}</span>}
        </div>
      )}
      {text && (
        <p className="whitespace-pre-wrap break-words leading-relaxed">
          <span id={id}>{text}</span>
          {isLong && (
            <>
              {" "}
              <button type="button" aria-expanded={expanded} aria-controls={id}
                onClick={() => setExpanded(!expanded)} className="font-semibold text-blue-700 hover:underline dark:text-blue-300">
                {t(expanded ? "seeLess" : "seeMore")}
              </button>
            </>
          )}
        </p>
      )}
    </>
  );
}
