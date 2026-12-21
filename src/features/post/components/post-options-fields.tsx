"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { getPostAudienceChoices } from "../actions";
import { commentPermissions, postVisibilities, type PostOptions } from "../post-options";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

export function PostOptionsFields({
  value,
  onChange,
  disabled,
}: {
  value: PostOptions;
  onChange: (value: PostOptions) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("PostOptions");
  const [friends, setFriends] = useState<Awaited<ReturnType<typeof getPostAudienceChoices>> | null>(null);
  const [hasError, setHasError] = useState(false);
  const customAudience = value.visibility === "SPECIFIC_FRIENDS" || value.visibility === "FRIENDS_EXCEPT";

  useEffect(() => {
    if (!customAudience || friends) return;

    let active = true;

    getPostAudienceChoices()
      .then((choices) => {
        if (active) setFriends(choices);
      })
      .catch(() => {
        if (active) setHasError(true);
      });

    // Ignore a response from a request that outlived this audience selection.
    return () => {
      active = false;
    };
  }, [customAudience, friends]);

  return (
    <fieldset disabled={disabled} className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm">
        <span className="block font-medium">{t("audience")}</span>
        <select
          className={selectClass}
          value={value.visibility}
          onChange={(event) => {
            const visibility = postVisibilities.find((option) => option === event.target.value);
            if (visibility) onChange({ ...value, visibility, audienceIds: [] });
          }}
        >
          {postVisibilities.map((visibility) => (
            <option key={visibility} value={visibility}>
              {t(visibility)}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-sm">
        <span className="block font-medium">{t("comments")}</span>
        <select
          className={selectClass}
          value={value.commentPermission}
          onChange={(event) => {
            const commentPermission = commentPermissions.find((option) => option === event.target.value);
            if (commentPermission) onChange({ ...value, commentPermission });
          }}
        >
          {commentPermissions.map((permission) => (
            <option key={permission} value={permission}>
              {t(`comments_${permission}`)}
            </option>
          ))}
        </select>
      </label>
      {customAudience && (
        <fieldset className="max-h-32 space-y-1 overflow-y-auto rounded-md border p-2 sm:col-span-2">
          <legend className="px-1 text-xs font-medium">
            {t(value.visibility === "SPECIFIC_FRIENDS" ? "include" : "exclude")}
          </legend>
          {friends?.map((friend) => (
            <label key={friend.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={value.audienceIds.includes(friend.id)}
                onChange={(event) =>
                  onChange({
                    ...value,
                    audienceIds: event.target.checked
                      ? [...value.audienceIds, friend.id]
                      : value.audienceIds.filter((id) => id !== friend.id),
                  })
                }
              />
              {friend.name}
            </label>
          ))}
          {(!friends || friends.length === 0) && (
            <p className="text-xs text-muted-foreground">
              {t(hasError ? "friendsError" : friends ? "noFriends" : "loadingFriends")}
            </p>
          )}
        </fieldset>
      )}
      <label className="space-y-1 text-sm">
        <span className="block font-medium">{t("feeling")}</span>
        <Input
          value={value.feeling}
          maxLength={100}
          onChange={(event) => onChange({ ...value, feeling: event.target.value })}
        />
      </label>
      <label className="space-y-1 text-sm">
        <span className="block font-medium">{t("location")}</span>
        <Input
          value={value.locationName}
          maxLength={255}
          onChange={(event) => onChange({ ...value, locationName: event.target.value })}
        />
      </label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          checked={value.allowShare}
          onChange={(event) => onChange({ ...value, allowShare: event.target.checked })}
        />
        {t("allowShare")}
      </label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          checked={value.hideReactionCount}
          onChange={(event) => onChange({ ...value, hideReactionCount: event.target.checked })}
        />
        {t("hideReactionCount")}
      </label>
    </fieldset>
  );
}
