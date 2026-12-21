import type { ReactNode } from "react";
import Image from "next/image";
import { useFormatter } from "next-intl";
import { Link } from "@/i18n/routing";
import type { PostView } from "../post.types";

export function PostHeader({
  author,
  createdAt,
  children,
}: Pick<PostView, "author" | "createdAt"> & {
  children?: ReactNode;
}) {
  const format = useFormatter();
  const name = [author.firstName, author.lastName].filter(Boolean).join(" ") || author.username;
  const href = `/profile/${author.username}`;

  return (
    <div className="flex items-center gap-3">
      <Link href={href} aria-label={name} className="shrink-0">
        <Image
          src={author.avatarUrl || "/images/avatar-default.jpg"}
          alt=""
          width={44}
          height={44}
          unoptimized={Boolean(author.avatarUrl && !author.avatarUrl.startsWith("/images/"))}
          className="size-11 rounded-full object-cover"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={href} className="break-words font-semibold hover:underline">
          {name}
        </Link>
        <p className="text-xs text-muted-foreground">
          {format.dateTime(createdAt, { dateStyle: "medium", timeStyle: "short" })}
        </p>
      </div>
      {children}
    </div>
  );
}
