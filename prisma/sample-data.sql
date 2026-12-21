-- Socially local sample data. Apply the Prisma schema before importing.
-- Sign in as sql_minh@example.test or sql_linh@example.test with SociallySeed123!
BEGIN;
SET LOCAL client_encoding = 'UTF8';

CREATE FUNCTION pg_temp.socially_sample_id(n integer) RETURNS uuid
LANGUAGE sql IMMUTABLE
AS $$ SELECT ('51a10000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

DO $$
DECLARE
  sample_password constant text := '$2b$10$wbaOeYNUaAxDsMtL36Zfyu7qWh8HAge8yK0LsBpftKkYYQeab67lS';
BEGIN
  PERFORM pg_advisory_xact_lock(91220420);
  IF EXISTS (
    SELECT 1 FROM "User"
    WHERE id = pg_temp.socially_sample_id(1) AND username = 'sql_minh'
  ) THEN
    RAISE NOTICE 'Socially sample data already imported.';
    RETURN;
  END IF;

  CREATE TEMP TABLE socially_sample_people (
    n integer PRIMARY KEY, handle text, first_name text, last_name text, city text, post_text text
  ) ON COMMIT DROP;

  INSERT INTO socially_sample_people VALUES
    (1, 'minh', 'Minh', 'Nguyễn', 'Đà Nẵng', 'Cuối tuần ở Đà Nẵng. Đây là hai ảnh mình chọn để thử album.'),
    (2, 'linh', 'Linh', 'Trần', 'Hà Nội', 'Mọi người có quán cà phê yên tĩnh nào để đọc sách không?'),
    (3, 'an', 'An', 'Phạm', 'Hội An', 'Một bức ảnh cho một buổi chiều thật nhẹ.'),
    (4, 'bao', 'Bảo', 'Lê', 'Huế', 'Hôm nay đi bộ dọc bờ sông và nghe hết một album nhạc.'),
    (5, 'chau', 'Châu', 'Võ', 'Cần Thơ', 'Mình đang thử hai cách bố cục ảnh cho bài đăng này.'),
    (6, 'duy', 'Duy', 'Đặng', 'Hải Phòng', 'Tối nay thử nấu món mới. Kết quả đáng để làm lại.'),
    (7, 'giang', 'Giang', 'Hồ', 'Hà Nội', 'Mùa này đi dạo buổi sáng là thích nhất.'),
    (8, 'ha', 'Hà', 'Bùi', 'Đà Lạt', 'Một ảnh mẫu để thử xem ảnh trên điện thoại.'),
    (9, 'huy', 'Huy', 'Đỗ', 'Nha Trang', 'Buổi chiều bớt nắng nên mình ra ngoài đi một vòng.'),
    (10, 'khanh', 'Khánh', 'Trương', 'Hội An', 'Hai ảnh cho album hôm nay.'),
    (11, 'lam', 'Lâm', 'Phan', 'Đà Nẵng', 'Ai có gợi ý sách ngắn cho cuối tuần không?'),
    (12, 'mai', 'Mai', 'Vũ', 'Huế', 'Một chút màu sắc cho bảng tin hôm nay.'),
    (13, 'nam', 'Nam', 'Hoàng', 'Hải Phòng', 'Mình vừa hoàn thành một việc đã để dành cả tuần.'),
    (14, 'ngan', 'Ngân', 'Ngô', 'Cần Thơ', 'Có ai cũng thích chạy bộ lúc sáng sớm không?'),
    (15, 'phuc', 'Phúc', 'Dương', 'TP. Hồ Chí Minh', 'Mở album này để thử chuyển giữa hai ảnh.'),
    (16, 'quynh', 'Quỳnh', 'Lý', 'Hà Nội', 'Hôm nay dành thời gian để dọn lại góc làm việc.'),
    (17, 'son', 'Sơn', 'Đinh', 'Quy Nhơn', 'Một ảnh nhỏ từ nhật ký cuối tuần.'),
    (18, 'thao', 'Thảo', 'Nguyễn', 'Đà Lạt', 'Bài viết công khai đã tắt bình luận.'),
    (19, 'trang', 'Trang', 'Phạm', 'Đà Nẵng', 'Bài viết chỉ dành cho bạn bè.'),
    (20, 'alex', 'Alex', 'Nguyen', 'Ho Chi Minh City', 'A private note to try the Only Me setting.');

  INSERT INTO "User" (id, username, email, password, "firstName", "lastName", "avatarUrl", "coverUrl", bio, status, "updatedAt")
  SELECT pg_temp.socially_sample_id(n), 'sql_' || handle, 'sql_' || handle || '@example.test',
    sample_password, first_name, last_name, '/images/avatar-default.jpg',
    CASE WHEN n IN (1, 5, 10) THEN '/images/logo.jpg' END, 'Xin chào từ ' || city, 'ACTIVE', now()
  FROM socially_sample_people;

  INSERT INTO "UserProfile" ("userId", "currentCity", "updatedAt")
  SELECT pg_temp.socially_sample_id(n), city, now() FROM socially_sample_people;

  INSERT INTO "UserSetting" ("userId", language, "whoCanSeeFriendList", "updatedAt")
  SELECT pg_temp.socially_sample_id(n), CASE WHEN n = 20 THEN 'en' ELSE 'vi' END,
    (CASE WHEN n = 1 THEN 'PUBLIC' ELSE 'FRIENDS' END)::"PrivacyLevel", now()
  FROM socially_sample_people;

  INSERT INTO "Friendship" ("userId", "friendId")
  SELECT pg_temp.socially_sample_id(a), pg_temp.socially_sample_id(b)
  FROM (VALUES (1,2),(2,1),(1,19),(19,1),(2,3),(3,2),(4,5),(5,4)) AS friends(a,b);

  INSERT INTO "Follow" ("followerId", "followingId")
  SELECT pg_temp.socially_sample_id(a), pg_temp.socially_sample_id(b)
  FROM (VALUES (2,1),(3,1),(4,1),(1,5),(1,7),(5,2),(6,2),(20,1)) AS follows(a,b);

  INSERT INTO "Post" (id, "authorId", content, visibility, "commentPermission", "allowShare", "createdAt", "publishedAt", "updatedAt")
  SELECT pg_temp.socially_sample_id(100+n), pg_temp.socially_sample_id(n), post_text,
    (CASE n WHEN 19 THEN 'FRIENDS' WHEN 20 THEN 'ONLY_ME' ELSE 'PUBLIC' END)::"PostVisibility",
    (CASE n WHEN 18 THEN 'DISABLED' WHEN 19 THEN 'FRIENDS' ELSE 'EVERYONE' END)::"CommentPermission",
    n <> 20, now() - n * interval '15 min', now() - n * interval '15 min', now()
  FROM socially_sample_people;

  INSERT INTO "Media" (id, "uploaderId", type, url, "mimeType", "sizeBytes")
  SELECT pg_temp.socially_sample_id(200 + n*10 + position), pg_temp.socially_sample_id(n), 'IMAGE',
    CASE position WHEN 0 THEN '/images/logo.jpg' ELSE '/images/avatar-default.jpg' END,
    'image/jpeg', CASE position WHEN 0 THEN 233883 ELSE 7922 END
  FROM (VALUES (1,2),(3,1),(5,2),(8,1),(10,2),(12,1),(15,2),(17,1)) AS galleries(n,image_count)
  CROSS JOIN LATERAL generate_series(0, image_count-1) AS position;

  INSERT INTO "PostMedia" ("postId", "mediaId", position)
  SELECT pg_temp.socially_sample_id(100+n), pg_temp.socially_sample_id(200+n*10+position), position
  FROM (VALUES (1,2),(3,1),(5,2),(8,1),(10,2),(12,1),(15,2),(17,1)) AS galleries(n,image_count)
  CROSS JOIN LATERAL generate_series(0, image_count-1) AS position;

  INSERT INTO "PostReaction" ("postId", "userId", type, "updatedAt")
  SELECT pg_temp.socially_sample_id(100+n), pg_temp.socially_sample_id((n+k-1)%20+1),
    (ARRAY['LIKE','LOVE','CARE','HAHA','WOW','SAD','ANGRY']::"ReactionType"[])[(n+k-2)%7+1], now()
  FROM generate_series(1,17) AS n CROSS JOIN generate_series(1,3) AS k;

  INSERT INTO "Comment" (id, "postId", "authorId", content, "updatedAt")
  SELECT pg_temp.socially_sample_id(500+n), pg_temp.socially_sample_id(100+n),
    pg_temp.socially_sample_id(n%20+1), 'Cảm ơn bạn đã chia sẻ!', now()
  FROM generate_series(1,16) AS n;

  INSERT INTO "Comment" (id, "postId", "authorId", content, "parentId", "updatedAt") VALUES
    (pg_temp.socially_sample_id(530), pg_temp.socially_sample_id(101), pg_temp.socially_sample_id(3), 'Mình thích ảnh đầu tiên.', NULL, now()),
    (pg_temp.socially_sample_id(531), pg_temp.socially_sample_id(101), pg_temp.socially_sample_id(4), 'Bố cục nhìn cân đối quá.', NULL, now()),
    (pg_temp.socially_sample_id(532), pg_temp.socially_sample_id(101), pg_temp.socially_sample_id(20), 'Thanks for sharing!', NULL, now()),
    (pg_temp.socially_sample_id(533), pg_temp.socially_sample_id(101), pg_temp.socially_sample_id(1), 'Cảm ơn mọi người nhé!', pg_temp.socially_sample_id(501), now());

  UPDATE "Post" AS p SET
    "reactionCount" = (SELECT count(*) FROM "PostReaction" r WHERE r."postId" = p.id),
    "commentCount" = (SELECT count(*) FROM "Comment" c WHERE c."postId" = p.id)
  WHERE p.id IN (SELECT pg_temp.socially_sample_id(100+n) FROM socially_sample_people);

  UPDATE "Comment" SET "replyCount" = 1 WHERE id = pg_temp.socially_sample_id(501);

  UPDATE "User" AS u SET
    "friendCount" = (SELECT count(*) FROM "Friendship" f WHERE f."userId" = u.id),
    "followingCount" = (SELECT count(*) FROM "Follow" f WHERE f."followerId" = u.id),
    "followerCount" = (SELECT count(*) FROM "Follow" f WHERE f."followingId" = u.id)
  WHERE u.id IN (SELECT pg_temp.socially_sample_id(n) FROM socially_sample_people);

  INSERT INTO "Notification" (id, "recipientId", "actorId", type, "targetType", "targetId", data, "readAt", "updatedAt") VALUES
    (pg_temp.socially_sample_id(601), pg_temp.socially_sample_id(1), pg_temp.socially_sample_id(2), 'NEW_FOLLOWER', NULL, NULL, NULL, now(), now()),
    (pg_temp.socially_sample_id(602), pg_temp.socially_sample_id(1), pg_temp.socially_sample_id(2), 'POST_REACTION', 'POST', pg_temp.socially_sample_id(101), NULL, NULL, now()),
    (pg_temp.socially_sample_id(603), pg_temp.socially_sample_id(1), pg_temp.socially_sample_id(2), 'POST_COMMENT', 'POST', pg_temp.socially_sample_id(101), jsonb_build_object('commentId', pg_temp.socially_sample_id(501)), NULL, now());
END;
$$;

COMMIT;
