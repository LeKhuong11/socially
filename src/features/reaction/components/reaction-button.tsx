"use client";

import type { ReactionType } from "@prisma/client";
import { Angry, Frown, Heart, HeartHandshake, Laugh, Sparkles, ThumbsUp } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import SignInModal from "@/features/auth/components/signin-modal";
import { cn } from "@/lib/utils";

const reactions = {
  LIKE: { Icon: ThumbsUp, color: "from-blue-400 to-blue-700 text-white" },
  LOVE: { Icon: Heart, color: "from-pink-500 to-rose-700 text-white" },
  CARE: { Icon: HeartHandshake, color: "from-amber-200 to-orange-400 text-amber-950" },
  HAHA: { Icon: Laugh, color: "from-yellow-200 to-amber-400 text-amber-950" },
  WOW: { Icon: Sparkles, color: "from-violet-400 to-indigo-700 text-white" },
  SAD: { Icon: Frown, color: "from-sky-300 to-sky-600 text-sky-950" },
  ANGRY: { Icon: Angry, color: "from-orange-300 to-red-500 text-red-950" },
} satisfies Record<ReactionType, { Icon: LucideIcon; color: string }>;
const types = Object.keys(reactions) as ReactionType[];
const LONG_PRESS_MS = 450;
const HOVER_OPEN_MS = 240;
const HOVER_CLOSE_MS = 220;
const reactionButtonClass = "select-none text-muted-foreground hover:bg-muted hover:text-foreground";

function ReactionIcon({ type, size }: { type: ReactionType; size: "small" | "picker" }) {
  const { Icon, color } = reactions[type];
  return (
    <span aria-hidden="true" className={cn(
      "grid shrink-0 place-items-center rounded-full bg-gradient-to-br shadow-sm ring-1 ring-inset ring-black/10",
      size === "small" ? "size-5" : "size-7 sm:size-8",
      color,
    )}>
      <Icon strokeWidth={2.4} className={size === "small" ? "!size-3" : "size-4 sm:size-[18px]"} />
    </span>
  );
}

export function ReactionButton({ reaction, count, canReact, pending, onReact }: {
  reaction: ReactionType | null;
  count: number | null;
  canReact: boolean;
  pending: boolean;
  onReact: (type: ReactionType | null) => void;
}) {
  const t = useTranslations("Reaction");
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const mode = useRef<"hover" | "touch" | "trigger">("trigger");
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const didLongPress = useRef(false);

  useEffect(() => () => {
    clearTimeout(holdTimer.current);
    clearTimeout(hoverTimer.current);
    clearTimeout(closeTimer.current);
  }, []);

  const icon = reaction ? <ReactionIcon type={reaction} size="small" />
    : <ThumbsUp aria-hidden="true" className="!size-5" />;
  const label = reaction ? t("remove", { reaction: t(reaction) }) : t("LIKE");

  function queueHoverClose() {
    if (mode.current !== "hover") return;
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), HOVER_CLOSE_MS);
  }

  if (!canReact) {
    return (
      <SignInModal>
        <Button type="button" variant="ghost" size="sm" aria-label={label} className={reactionButtonClass}>
          {icon}{count !== null && format.number(count)}
        </Button>
      </SignInModal>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`${label} · ${t("choose")}`}
          aria-pressed={Boolean(reaction)}
          disabled={pending}
          className={cn(reactionButtonClass, "disabled:opacity-100")}
          onPointerEnter={(event) => {
            clearTimeout(closeTimer.current);
            if (event.pointerType !== "mouse" || open || pending) return;

            hoverTimer.current = setTimeout(() => {
              mode.current = "hover";
              setOpen(true);
            }, HOVER_OPEN_MS);
          }}
          onPointerLeave={() => {
            clearTimeout(hoverTimer.current);
            queueHoverClose();
          }}
          onPointerDown={(event) => {
            // Keep a short click for the default reaction and use Radix for keyboard navigation.
            event.preventDefault();
            clearTimeout(hoverTimer.current);
            didLongPress.current = false;
            if (event.pointerType === "mouse" || event.button !== 0) return;

            holdTimer.current = setTimeout(() => {
              didLongPress.current = true;
              mode.current = "touch";
              setOpen(true);
            }, LONG_PRESS_MS);
          }}
          onPointerUp={() => clearTimeout(holdTimer.current)}
          onPointerCancel={() => clearTimeout(holdTimer.current)}
          onContextMenu={(event) => event.preventDefault()}
          onKeyDown={() => {
            mode.current = "trigger";
            clearTimeout(hoverTimer.current);
            clearTimeout(closeTimer.current);
          }}
          onClick={(event) => {
            if (event.detail > 0 && didLongPress.current) return;
            setOpen(false);
            onReact(reaction ? null : "LIKE");
          }}
        >
          {icon}{count !== null && format.number(count)}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" sideOffset={5} aria-label={t("choose")}
        onCloseAutoFocus={(event) => {
          if (mode.current === "hover") event.preventDefault();
        }}
        onPointerEnter={() => clearTimeout(closeTimer.current)}
        onPointerLeave={queueHoverClose}
        className="flex min-w-0 items-center gap-0.5 rounded-full p-1 shadow-lg">
        {types.map((type) => (
          <DropdownMenuItem key={type} aria-label={t(type)} title={t(type)} disabled={pending}
            onSelect={() => onReact(reaction === type ? null : type)}
            className={cn("grid size-8 cursor-pointer place-items-center rounded-full p-0 transition-transform motion-safe:hover:-translate-y-0.5 sm:size-9",
              reaction === type && "bg-accent ring-1 ring-inset ring-ring")}>
            <ReactionIcon type={type} size="picker" />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
