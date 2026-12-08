# Thuật toán gợi ý Feed

Tài liệu mô tả cách sắp xếp bài viết trên trang chủ (News Feed) của user.
Phạm vi: app quy mô nhỏ, **không dùng ML/AI**, chỉ dùng công thức tính điểm cố định. Chạy trên Next.js + Prisma + PostgreSQL, **không bắt buộc Redis**.

---

## 1. Mục tiêu

| Mục tiêu | Cách đạt được |
|---|---|
| Ưu tiên bài của người user thân thiết | Điểm "mức thân thiết" dựa trên tương tác 30 ngày |
| Bài mới lên trước, bài cũ tụt dần | Hệ số "độ mới" giảm theo thời gian |
| Bài hay (nhiều tương tác) được đẩy lên | Hệ số "tương tác" dạng logarit |
| **Không lặp lại bài đã xem** mỗi lần mở app | Lưu bài đã xem vào `PostView`, trừ điểm ×0.1 |
| Không lặp bài khi cuộn | Server trả sẵn danh sách id, client tải dần |
| Feed không bị 1 người chiếm hết | Không để 2 bài liền cùng tác giả |
| Tôn trọng quyền riêng tư | Lọc theo `visibility`, block, ẩn bài, bỏ theo dõi |

---

## 2. Tổng quan luồng

```text
Client mở app
   │
   ├─ Feed lưu trên máy còn hạn (< 10 phút)? ──► Có: cuộn tiếp chỗ cũ, không gọi server
   │
   └─ Không: POST /api/feed { seenIds: [lượt xem chưa gửi] }
                 │
                 ▼
        Server: 1. Ghi seenIds vào PostView
                2. Lấy ứng viên (bài 7 ngày, user được phép xem)
                3. Tính điểm từng bài
                4. Sắp xếp theo điểm
                5. Trộn đa dạng tác giả
                6. Tách thành { fresh: [...], seen: [...] }
                 │
                 ▼
        Client: lưu danh sách id → tải chi tiết từng đợt 10 bài khi cuộn
                bài hiện ≥50% trong ≥1 giây → đánh dấu đã xem
```

---

## 3. Dữ liệu cần dùng

Các bảng trong bản thiết kế `docs/schema.prisma`, cần triển khai vào `prisma/schema/` trước khi dùng thuật toán:

| Bảng | Dùng để |
|---|---|
| `Post` | Bài viết, counter (`reactionCount`, `commentCount`, `shareCount`), `visibility` |
| `Friendship` | Xác định bạn bè (kiểm tra quyền xem, trọng số nguồn) |
| `Follow` | Ai đang được theo dõi; `snoozedUntil` = tạm ẩn |
| `GroupMember` | Group user đang tham gia |
| `Block` | Loại bài của người bị chặn / đã chặn mình |
| `HiddenPost` | Bài user đã bấm "Ẩn" |
| `PostAudience` | Quyền xem chi tiết (trừ ai / chỉ ai) |
| `PostReaction`, `Comment` | Tính mức thân thiết |

Bảng nhớ bài đã xem trong bản thiết kế, đặt trong `prisma/schema/post.prisma` khi triển khai:

```prisma
model PostView {
  userId   String   @db.Uuid
  postId   String   @db.Uuid
  viewedAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  post Post @relation(fields: [postId], references: [id], onDelete: Cascade)

  @@id([userId, postId])
  @@index([userId, viewedAt])
}
```

Chạy cron hằng ngày xóa bản ghi `viewedAt` cũ hơn 30 ngày để bảng không phình to.

---

## 4. Các bước thuật toán

### Bước 1 — Lấy ứng viên

Lấy tối đa **300 bài** trong **7 ngày** gần nhất, thỏa tất cả:

- `status = PUBLISHED`, `deletedAt = null`
- Tác giả không nằm trong danh sách chặn (cả 2 chiều)
- User chưa ẩn bài (`HiddenPost`)
- Thuộc **một trong** các nguồn:
  1. Bài của chính mình (trang cá nhân)
  2. Bài trong group mình là thành viên `ACTIVE`
  3. Bài trang cá nhân của người mình **đang follow** (không bị snooze), và mình có quyền xem:

| `visibility` | Điều kiện để thấy |
|---|---|
| `PUBLIC` | Luôn thấy |
| `FRIENDS` | Là bạn bè |
| `FRIENDS_EXCEPT` | Là bạn bè và **không** nằm trong `PostAudience` mode `EXCLUDE` |
| `SPECIFIC_FRIENDS` | Nằm trong `PostAudience` mode `INCLUDE` |
| `ONLY_ME` | Chỉ tác giả |

> Bạn bè bị "Bỏ theo dõi" sẽ không có trong `Follow` → không lên feed, nhưng vẫn là bạn.

### Bước 2 — Tính điểm

```text
điểm = thân_thiết × nguồn × độ_mới × tương_tác × đã_xem
```

| Thành phần | Công thức | Giải thích |
|---|---|---|
| `thân_thiết` | `1 + số_reaction×1 + số_comment×3` | User đã tương tác với bài của tác giả này bao nhiêu lần trong 30 ngày. Comment tốn công hơn nên nặng hơn |
| `nguồn` | bạn bè `1.0` · đang follow `0.8` · group `0.7` | Bạn bè quan trọng nhất |
| `độ_mới` | `1 / (số_giờ + 2)^1.5` | Bài càng cũ điểm càng giảm. `+2` để bài vừa đăng không bị chia cho 0 |
| `tương_tác` | `1 + ln(1 + reaction + 3×comment + 5×share)` | `ln` để bài cực nhiều like không lấn át hết |
| `đã_xem` | đã xem `0.1` · chưa xem `1` | Trừ mạnh nhưng không loại hẳn |

**Ngoại lệ:** bài của chính user đăng trong **1 giờ** gần nhất → luôn đứng đầu (đăng xong mở feed phải thấy bài mình).

#### Ví dụ

| Bài | Thân thiết | Nguồn | Tuổi | Tương tác (R/C/S) | Đã xem | Điểm |
|---|---|---|---|---|---|---|
| A — bạn thân, 3 giờ | 1+5+2×3 = 12 | 1.0 | 1/5^1.5 = 0.089 | 20/5/1 → 1+ln(41) = 4.71 | không | **5.06** |
| B — người follow, 1 giờ | 1 | 0.8 | 1/3^1.5 = 0.192 | 500/80/40 → 1+ln(941) = 7.85 | không | **1.21** |
| C — bạn thân, 3 giờ | 12 | 1.0 | 0.089 | 4.71 | **có** | **0.51** |

→ Thứ tự: A, B, C. Bài C dù của bạn thân nhưng đã xem nên tụt xuống.

### Bước 3 — Sắp xếp

Sắp giảm dần theo điểm.

### Bước 4 — Trộn đa dạng

Đi từ trên xuống, mỗi lượt chọn bài điểm cao nhất **khác tác giả** với bài vừa chọn. Nếu không còn bài nào khác tác giả thì đành lấy bài đầu.

### Bước 5 — Tách bài mới / bài đã xem

Cắt lấy **150 bài** đầu, rồi tách:

```json
{ "fresh": ["id1", "id2", "..."], "seen": ["id9", "..."] }
```

Client hiện `fresh` trước, sau đó một dòng **"✓ Bạn đã xem hết bài mới"**, rồi tới `seen` (hoặc bài gợi ý / bài cũ hơn 7 ngày).

---

## 5. Tham số

Đặt thành hằng số để dễ chỉnh.

| Hằng số | Mặc định | Ý nghĩa |
|---|---|---|
| `CANDIDATE_DAYS` | `7` | Lấy bài trong bao nhiêu ngày |
| `CANDIDATE_LIMIT` | `300` | Số ứng viên tối đa |
| `AFFINITY_DAYS` | `30` | Khoảng thời gian tính mức thân thiết |
| `FEED_SIZE` | `150` | Số id trả về mỗi lần |
| `OWN_POST_PIN_HOURS` | `1` | Bài mình vừa đăng ghim đầu bao lâu |
| `SOURCE_WEIGHT` | `1.0 / 0.8 / 0.7` | Trọng số bạn bè / follow / group |
| `FRESHNESS_GRAVITY` | `1.5` | Tốc độ giảm điểm theo thời gian |
| `SEEN_PENALTY` | `0.1` | Hệ số trừ bài đã xem |
| `FEED_STALE_MS` (client) | `10 phút` | Feed lưu trên máy còn dùng được bao lâu |
| `VIEW_MIN_RATIO` (client) | `0.5` | Bài hiện bao nhiêu % mới tính là xem |
| `VIEW_MIN_MS` (client) | `1000` | Bài hiện bao lâu mới tính là xem |

### Chỉnh theo triệu chứng

| Triệu chứng | Chỉnh |
|---|---|
| Feed toàn bài cũ | Tăng `FRESHNESS_GRAVITY` lên `1.8` |
| Bài viral lấn át bài bạn thân | Giảm hệ số share/comment trong `tương_tác` |
| Bài đã xem vẫn hiện nhiều | Giảm `SEEN_PENALTY` xuống `0.05` |
| App ít bài, feed trống | Tăng `CANDIDATE_DAYS` lên `14–30` |
| Group lấn át bạn bè | Giảm trọng số group xuống `0.5` |

---

## 6. Phía client

### 6.1 Mở app

```ts
const FEED_STALE_MS = 10 * 60 * 1000;

const cached = JSON.parse(localStorage.getItem("feedCache") ?? "null");
if (cached && Date.now() - cached.createdAt < FEED_STALE_MS) {
  restoreFeed(cached, cached.scrollIndex);       // cuộn tiếp chỗ cũ
} else {
  const feed = await loadFeed();                 // tạo feed mới
  localStorage.setItem("feedCache", JSON.stringify({ ...feed, createdAt: Date.now(), scrollIndex: 0 }));
}
```

Có thêm **kéo xuống để làm mới** (pull-to-refresh) → gọi `loadFeed()`.

### 6.2 Tải chi tiết khi cuộn

Danh sách id đã chốt từ lúc mở app → gọi `GET /api/posts?ids=...` cho 10 id tiếp theo.
**Không phân trang bằng `OFFSET`**: khi có bài mới chen vào, trang sau sẽ lặp bài.

### 6.3 Đánh dấu đã xem — không được mất

Lỗi hay gặp nhất: user lướt rồi tắt app trước khi lượt xem kịp gửi → lần sau bài cũ quay lại đầu feed.
Cách tránh: lưu hàng chờ xuống máy, gửi khi app bị ẩn, và gửi kèm request lấy feed lần sau.

```ts
const PENDING_KEY = "pendingViews";

// Gọi khi bài hiện ≥50% trong ≥1 giây (dùng IntersectionObserver)
function markSeen(postId: string) {
  const pending = new Set<string>(JSON.parse(localStorage.getItem(PENDING_KEY) ?? "[]"));
  pending.add(postId);
  localStorage.setItem(PENDING_KEY, JSON.stringify([...pending]));
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushViews();
});

function flushViews() {
  const ids = localStorage.getItem(PENDING_KEY);
  if (!ids || ids === "[]") return;
  navigator.sendBeacon("/api/feed/seen", ids);
  localStorage.removeItem(PENDING_KEY);
}

async function loadFeed() {
  const seenIds = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "[]");
  const res = await fetch("/api/feed", { method: "POST", body: JSON.stringify({ seenIds }) });
  localStorage.removeItem(PENDING_KEY);
  return res.json() as Promise<{ fresh: string[]; seen: string[] }>;
}
```

> App React Native: thay `localStorage` bằng `AsyncStorage`, bắt sự kiện `AppState` thay cho `visibilitychange`.

---

## 7. API

| Method | Path | Body / Query | Trả về |
|---|---|---|---|
| `POST` | `/api/feed` | `{ seenIds: string[] }` | `{ fresh: string[], seen: string[] }` |
| `GET` | `/api/posts` | `?ids=a,b,c` (tối đa 10) | Chi tiết bài (tác giả, media, counter, reaction của mình) |
| `POST` | `/api/feed/seen` | `string[]` (id bài) | `{ ok: true }` |

**Quan trọng:** `/api/feed` phải **ghi `seenIds` vào `PostView` trước**, rồi mới gọi `buildFeed`. Làm ngược thì các bài đó chưa bị trừ điểm.

Ghi `PostView` dùng `createMany({ skipDuplicates: true })` để không lỗi khi id đã tồn tại.

`/api/posts` phải **kiểm tra lại quyền xem** từng bài (không tin id client gửi lên).

---

## 8. Code tham khảo — `lib/feed.ts`

```ts
import { prisma } from "@/lib/prisma";

const HOUR_MS = 3_600_000;
const CANDIDATE_DAYS = 7;
const CANDIDATE_LIMIT = 300;
const AFFINITY_DAYS = 30;
const FEED_SIZE = 150;
const OWN_POST_PIN_HOURS = 1;
const SOURCE_WEIGHT = { friend: 1.0, following: 0.8, group: 0.7 };
const SEEN_PENALTY = 0.1;
const FRESHNESS_GRAVITY = 1.5;

export async function buildFeed(userId: string) {
  const now = Date.now();

  // 1. Quan hệ của user
  const [friends, follows, groups, blocks] = await Promise.all([
    prisma.friendship.findMany({ where: { userId }, select: { friendId: true } }),
    prisma.follow.findMany({
      where: { followerId: userId, OR: [{ snoozedUntil: null }, { snoozedUntil: { lt: new Date() } }] },
      select: { followingId: true },
    }),
    prisma.groupMember.findMany({ where: { userId, status: "ACTIVE" }, select: { groupId: true } }),
    prisma.block.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    }),
  ]);

  const blocked = blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId));
  const friendIds = friends.map((f) => f.friendId);
  const friendSet = new Set(friendIds);
  const followingIds = follows.map((f) => f.followingId);

  // 2. Ứng viên + quyền xem
  const posts = await prisma.post.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      createdAt: { gte: new Date(now - CANDIDATE_DAYS * 24 * HOUR_MS) },
      authorId: { notIn: blocked },
      hiddenBy: { none: { userId } },
      OR: [
        { authorId: userId, groupId: null },
        { groupId: { in: groups.map((g) => g.groupId) } },
        {
          groupId: null,
          authorId: { in: followingIds },
          OR: [
            { visibility: "PUBLIC" },
            { visibility: "FRIENDS", authorId: { in: friendIds } },
            { visibility: "FRIENDS_EXCEPT", authorId: { in: friendIds }, audiences: { none: { userId, mode: "EXCLUDE" } } },
            { visibility: "SPECIFIC_FRIENDS", audiences: { some: { userId, mode: "INCLUDE" } } },
          ],
        },
      ],
    },
    select: {
      id: true, authorId: true, groupId: true, createdAt: true,
      reactionCount: true, commentCount: true, shareCount: true,
    },
    orderBy: { createdAt: "desc" },
    take: CANDIDATE_LIMIT,
  });

  // 3. Mức thân thiết + bài đã xem
  const affinitySince = new Date(now - AFFINITY_DAYS * 24 * HOUR_MS);
  const [myReactions, myComments, views] = await Promise.all([
    prisma.postReaction.findMany({
      where: { userId, createdAt: { gte: affinitySince } },
      select: { post: { select: { authorId: true } } },
    }),
    prisma.comment.findMany({
      where: { authorId: userId, deletedAt: null, createdAt: { gte: affinitySince } },
      select: { post: { select: { authorId: true } } },
    }),
    prisma.postView.findMany({
      where: { userId, postId: { in: posts.map((p) => p.id) } },
      select: { postId: true },
    }),
  ]);

  const affinity = new Map<string, number>();
  for (const r of myReactions) affinity.set(r.post.authorId, (affinity.get(r.post.authorId) ?? 0) + 1);
  for (const c of myComments) affinity.set(c.post.authorId, (affinity.get(c.post.authorId) ?? 0) + 3);
  const seen = new Set(views.map((v) => v.postId));

  // 4. Tính điểm
  const scored = posts.map((p) => {
    const ageHours = (now - p.createdAt.getTime()) / HOUR_MS;
    if (p.authorId === userId && ageHours < OWN_POST_PIN_HOURS) {
      return { ...p, score: Number.MAX_SAFE_INTEGER };
    }
    const source = p.groupId ? "group" : friendSet.has(p.authorId) ? "friend" : "following";
    const score =
      (1 + (affinity.get(p.authorId) ?? 0)) *
      SOURCE_WEIGHT[source] *
      (1 / Math.pow(ageHours + 2, FRESHNESS_GRAVITY)) *
      (1 + Math.log1p(p.reactionCount + 3 * p.commentCount + 5 * p.shareCount)) *
      (seen.has(p.id) ? SEEN_PENALTY : 1);
    return { ...p, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // 5. Trộn đa dạng + tách mới / đã xem
  const ranked = diversify(scored).slice(0, FEED_SIZE);
  return {
    fresh: ranked.filter((p) => !seen.has(p.id)).map((p) => p.id),
    seen: ranked.filter((p) => seen.has(p.id)).map((p) => p.id),
  };
}

function diversify<T extends { authorId: string }>(sorted: T[]): T[] {
  const result: T[] = [];
  const pool = [...sorted];
  while (pool.length) {
    const last = result[result.length - 1]?.authorId;
    const idx = pool.findIndex((p) => p.authorId !== last);
    result.push(pool.splice(idx === -1 ? 0 : idx, 1)[0]);
  }
  return result;
}
```

---

## 9. Trường hợp đặc biệt

| Tình huống | Xử lý |
|---|---|
| User mới, chưa có bạn | `fresh` rỗng → hiện gợi ý kết bạn / group phổ biến / bài `PUBLIC` nhiều tương tác |
| Hết bài trong 7 ngày | Sau dòng "Đã xem hết", tải thêm bài cũ hơn theo thời gian |
| Bài bị xóa / đổi quyền sau khi feed đã tạo | `/api/posts` kiểm tra lại, bỏ qua bài không còn hợp lệ |
| User block ai đó khi đang cuộn | Client xóa bài của người đó khỏi danh sách đang hiển thị |
| Bài group `PENDING_APPROVAL` | Không lên feed (chỉ `PUBLISHED`) |

---

## 10. Khi app lớn hơn

Chỉ làm khi thật sự chậm, không làm trước.

| Dấu hiệu | Giải pháp |
|---|---|
| Truy vấn `PostView` chậm (bảng rất lớn) | Chuyển "đã xem" sang Redis sorted set `seen:{userId}`, giữ 7 ngày / 2000 bài |
| Tính mức thân thiết chậm | Bảng `UserAffinity(userId, targetId, score)` cộng dồn mỗi khi có tương tác, giảm dần theo thời gian bằng cron |
| `buildFeed` chậm do nhiều bạn bè / follow | Cache kết quả feed 5–10 phút; hoặc tạo sẵn feed khi có bài mới (fan-out on write) cho user ít bạn |
| Muốn bài cũ có hoạt động mới quay lại | Nếu bạn thân comment sau `viewedAt` → bỏ trừ điểm đã xem, hiện kèm "B đã bình luận" |
