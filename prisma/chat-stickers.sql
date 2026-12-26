BEGIN;

INSERT INTO "StickerPack" (id, name, "thumbnailUrl")
VALUES ('51a10000-0000-4000-8000-000000009000', 'Socially', '/stickers/star.png')
ON CONFLICT (id) DO NOTHING;

INSERT INTO "Sticker" (id, "packId", "imageUrl", keywords, position)
VALUES
  ('51a10000-0000-4000-8000-000000009001', '51a10000-0000-4000-8000-000000009000', '/stickers/star.png', 'star', 0),
  ('51a10000-0000-4000-8000-000000009002', '51a10000-0000-4000-8000-000000009000', '/stickers/heart.png', 'heart', 1),
  ('51a10000-0000-4000-8000-000000009003', '51a10000-0000-4000-8000-000000009000', '/stickers/smile.png', 'smile', 2)
ON CONFLICT (id) DO NOTHING;

COMMIT;
