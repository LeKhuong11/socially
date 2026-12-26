import { describe, expect, it } from "vitest";
import { visiblePosts } from "./visibility";

describe("visiblePosts", () => {
  const publicFeed = {
    deletedAt: null,
    status: "PUBLISHED",
    groupId: null,
    OR: [{ visibility: "PUBLIC" }],
  };

  it.each([undefined, null])("only includes public posts for a guest (%s)", (viewerId) => {
    expect(visiblePosts(viewerId)).toEqual(publicFeed);
  });

  it("includes the viewer's own posts and each permitted friend audience", () => {
    const viewerId = "viewer";
    const friends = { author: { friendships: { some: { friendId: viewerId } } } };

    expect(visiblePosts(viewerId)).toEqual({
      ...publicFeed,
      OR: [
        { visibility: "PUBLIC" },
        { authorId: viewerId },
        { visibility: "FRIENDS", ...friends },
        {
          visibility: "FRIENDS_EXCEPT",
          ...friends,
          audiences: { none: { userId: viewerId, mode: "EXCLUDE" } },
        },
        {
          visibility: "SPECIFIC_FRIENDS",
          ...friends,
          audiences: { some: { userId: viewerId, mode: "INCLUDE" } },
        },
      ],
    });
  });
});
