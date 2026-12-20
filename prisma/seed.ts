import { stat } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const password = "SociallySeed123!";
const baseAccounts = [
  { username: "seed_minh", firstName: "Minh", lastName: "Nguyễn", city: "Đà Nẵng", bio: "Mình thích chụp ảnh và đi dạo." },
  { username: "seed_linh", firstName: "Linh", lastName: "Trần", city: "Hà Nội", bio: "Cuối tuần thường đi tìm quán cà phê mới." },
  { username: "seed_alex", firstName: "Alex", lastName: "Nguyen", city: "Ho Chi Minh City", bio: "Here to share photos and meet new friends." },
];
const extraAccounts = [
  ["an", "An", "Phạm", "Hà Nội"],
  ["bao", "Bảo", "Lê", "Đà Nẵng"],
  ["chau", "Châu", "Võ", "Huế"],
  ["duy", "Duy", "Đặng", "Hải Phòng"],
  ["giang", "Giang", "Hồ", "Cần Thơ"],
  ["ha", "Hà", "Bùi", "Hà Nội"],
  ["huy", "Huy", "Đỗ", "Nha Trang"],
  ["khanh", "Khánh", "Trương", "Đà Lạt"],
  ["lam", "Lâm", "Phan", "Đà Nẵng"],
  ["mai", "Mai", "Vũ", "Huế"],
  ["nam", "Nam", "Hoàng", "Hải Phòng"],
  ["ngan", "Ngân", "Ngô", "Cần Thơ"],
  ["phuc", "Phúc", "Dương", "Thành phố Hồ Chí Minh"],
  ["quynh", "Quỳnh", "Lý", "Hà Nội"],
  ["son", "Sơn", "Đinh", "Quy Nhơn"],
  ["thao", "Thảo", "Nguyễn", "Đà Lạt"],
  ["trang", "Trang", "Phạm", "Đà Nẵng"],
  ["tuan", "Tuấn", "Võ", "Vũng Tàu"],
  ["vy", "Vy", "Trần", "Hội An"],
  ["yen", "Yến", "Lê", "Thành phố Hồ Chí Minh"],
];

const email = (username: string) => `${username}@example.test`;
const seedId = (index: number) => `736f6369-616c-406c-8000-${String(index).padStart(12, "0")}`;
const accountIds = { minh: seedId(1), linh: seedId(2), alex: seedId(3) };
const accounts = [
  ...baseAccounts.map((account, index) => ({ ...account, id: seedId(index + 1) })),
  ...extraAccounts.map(([handle, firstName, lastName, city], index) => ({
    id: seedId(index + 100), username: `seed_${handle}`, firstName, lastName, city, bio: null,
  })),
];
const galleryId = seedId(10);
const postImages = [
  { id: seedId(20), url: "/images/logo.jpg" },
  { id: seedId(21), url: "/images/avatar-default.jpg" },
];

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseUrl).hostname)) {
    throw new Error("Use the local PostgreSQL DATABASE_URL from .env.");
  }

  const prisma = new PrismaClient();
  try {
    const passwordHash = await hash(password, 10);
    const media = await Promise.all(postImages.map(async ({ id, url }) => ({
      id, url, uploaderId: accountIds.minh, type: "IMAGE" as const, mimeType: "image/jpeg",
      sizeBytes: (await stat(new URL(`../public${url}`, import.meta.url))).size,
    })));
    const date = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000);
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findMany({
        where: { id: { in: accounts.map(({ id }) => id) } },
        select: { id: true, username: true, email: true },
      });
      const existingById = new Map(existing.map((user) => [user.id, user]));
      const baseCount = Object.values(accountIds).filter((id) => existingById.has(id)).length;
      if (baseCount !== 0 && baseCount !== baseAccounts.length) {
        throw new Error("Some original seed accounts are missing.");
      }

      let created = 0;
      for (const [index, account] of accounts.entries()) {
        const current = existingById.get(account.id);
        if (current) {
          if (current.username !== account.username || current.email !== email(account.username)) {
            throw new Error("Seed accounts conflict with existing data.");
          }
          continue;
        }

        await tx.user.create({
          data: {
            id: account.id, username: account.username, email: email(account.username),
            firstName: account.firstName, lastName: account.lastName, status: "ACTIVE", password: passwordHash,
            bio: account.bio, avatarUrl: postImages[1].url, coverUrl: postImages[0].url,
            friendCount: index < 2 ? 1 : 0, followerCount: index === 0 ? 1 : 0, followingCount: index === 1 ? 1 : 0,
            profile: { create: { currentCity: account.city } },
            setting: { create: { language: index === 2 ? "en" : "vi" } },
          },
        });
        created += 1;
      }
      if (baseCount > 0) return created;

      const { minh, linh, alex } = accountIds;
      await tx.friendship.createMany({ data: [{ userId: minh, friendId: linh }, { userId: linh, friendId: minh }] });
      await tx.follow.create({ data: { followerId: linh, followingId: minh } });
      await tx.media.createMany({ data: media });
      await tx.post.createMany({
        data: [
          { id: galleryId, authorId: minh, content: "Một buổi chiều đi dạo và chụp vài tấm ảnh.", visibility: "PUBLIC", createdAt: date(18), publishedAt: date(18), commentCount: 5, reactionCount: 1 },
          { id: seedId(11), authorId: minh, content: "Một ảnh để thử trình xem. Bình luận đã tắt.", visibility: "PUBLIC", commentPermission: "DISABLED", createdAt: date(55), publishedAt: date(55) },
          { id: seedId(12), authorId: linh, content: "Anyone have recommendations for a quiet café?", visibility: "PUBLIC", commentPermission: "FRIENDS", createdAt: date(72), publishedAt: date(72) },
          { id: seedId(13), authorId: minh, content: "Bài viết dành cho bạn bè.", visibility: "FRIENDS", createdAt: date(85), publishedAt: date(85) },
          { id: seedId(14), authorId: minh, content: "Ghi chú riêng của mình.", visibility: "ONLY_ME", allowShare: false, createdAt: date(100), publishedAt: date(100) },
        ],
      });
      await tx.postMedia.createMany({
        data: [
          ...media.map((image, position) => ({ postId: galleryId, mediaId: image.id, position })),
          { postId: seedId(11), mediaId: media[0].id, position: 0 },
        ],
      });
      await tx.postReaction.create({ data: { postId: galleryId, userId: linh, type: "LIKE", createdAt: date(15) } });
      const firstCommentId = seedId(30);
      await tx.comment.create({
        data: { id: firstCommentId, postId: galleryId, authorId: linh, content: "Ảnh thứ hai chụp ở đâu vậy?", replyCount: 1, createdAt: date(14) },
      });
      await tx.comment.createMany({
        data: [
          { postId: galleryId, parentId: firstCommentId, authorId: minh, content: "Ở gần trung tâm thành phố đó!", createdAt: date(12) },
          { postId: galleryId, authorId: alex, content: "I like the colors in the first photo.", createdAt: date(10) },
          { postId: galleryId, authorId: linh, content: "Cuối tuần mình đi thử nhé.", createdAt: date(8) },
          { postId: galleryId, authorId: alex, content: "Thanks for sharing!", createdAt: date(6) },
        ],
      });
      await tx.notification.createMany({
        data: [
          { recipientId: minh, actorId: linh, type: "NEW_FOLLOWER", createdAt: date(45), readAt: date(30) },
          { recipientId: minh, actorId: linh, type: "POST_REACTION", targetType: "POST", targetId: galleryId, createdAt: date(15) },
          { recipientId: minh, actorId: linh, type: "POST_COMMENT", targetType: "POST", targetId: galleryId, data: { commentId: firstCommentId }, createdAt: date(14) },
        ],
      });

      return created;
    });

    console.log(result ? `Added ${result} sample accounts.` : "Sample accounts already exist. No changes made.");
    console.log(`Sample accounts: ${accounts.map(({ username }) => email(username)).join(", ")}`);
    if (result) console.log(`Password: ${password}`);
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
