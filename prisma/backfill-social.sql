-- Run once after applying the expanded schema, before enabling new writes.
BEGIN;

INSERT INTO "FriendshipEdge" ("userId", "friendId", "createdAt")
SELECT "requesterId", "addresseeId", "updatedAt" FROM "Friendship" WHERE status = 'ACCEPTED'
UNION ALL
SELECT "addresseeId", "requesterId", "updatedAt" FROM "Friendship" WHERE status = 'ACCEPTED'
ON CONFLICT ("userId", "friendId") DO NOTHING;

INSERT INTO "CommentReaction" ("commentId", "userId", type, "createdAt")
SELECT "commentId", "userId", type, "createdAt"
FROM "PostReaction"
WHERE "commentId" IS NOT NULL AND "postId" IS NULL
ON CONFLICT ("commentId", "userId") DO NOTHING;

COMMIT;
