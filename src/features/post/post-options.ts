import type { CommentPermission, PostVisibility } from "@prisma/client";

export const postVisibilities = ["PUBLIC", "FRIENDS", "FRIENDS_EXCEPT", "SPECIFIC_FRIENDS", "ONLY_ME"] as const;
export const commentPermissions = ["EVERYONE", "FRIENDS", "DISABLED"] as const;

export type PostOptions = {
  visibility: PostVisibility;
  audienceIds: string[];
  commentPermission: CommentPermission;
  allowShare: boolean;
  hideReactionCount: boolean;
  feeling: string;
  locationName: string;
};

export const defaultPostOptions: PostOptions = {
  visibility: "FRIENDS",
  audienceIds: [],
  commentPermission: "EVERYONE",
  allowShare: true,
  hideReactionCount: false,
  feeling: "",
  locationName: "",
};
