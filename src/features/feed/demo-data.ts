import type { PostView } from "@/features/post/post.types";

const base = "/images/demo";

export const demoPeople = [
  { id: "minh", username: "minh", firstName: "Minh", lastName: "Nguyễn", avatarUrl: `${base}/avatar-minh.webp` },
  { id: "an", username: "an", firstName: "An", lastName: "Trần", avatarUrl: `${base}/avatar-an.webp` },
  { id: "linh", username: "linh", firstName: "Linh", lastName: "Phạm", avatarUrl: `${base}/avatar-linh.webp` },
  { id: "nam", username: "nam", firstName: "Nam", lastName: "Lê", avatarUrl: `${base}/avatar-nam.webp` },
];

export const demoUser = demoPeople[0];
export const demoPhotos = ["city", "park", "lake"].map((name) => `${base}/photo-${name}.webp`);
export const demoCover = `${base}/cover.webp`;
export const demoStories = demoPeople.map((person, index) => ({
  ...person,
  image: `${base}/story-${["city", "park", "hills", "lake"][index]}.webp`,
}));

export function getDemoPosts(copy: { weekend: string; walk: string; comments: string[] }): PostView[] {
  const createdAt = new Date("2026-06-14T08:30:00Z");
  const comments = copy.comments.map((content, index) => ({
    id: `demo-comment-${index}`,
    author: demoPeople[(index + 1) % demoPeople.length],
    content,
    createdAt,
    replies: index === 0 ? [{ id: "demo-reply", author: demoUser, content: copy.comments[1], createdAt }] : undefined,
  }));
  return [
    { id: "demo-weekend", content: copy.weekend, author: demoUser, createdAt, media: demoPhotos.map((url) => ({ media: { url } })),
      reactions: [], comments, _count: { reactions: 24, comments: comments.length } },
    { id: "demo-walk", content: copy.walk, author: demoPeople[1], createdAt, media: [{ media: { url: demoPhotos[2] } }],
      reactions: [], comments: [], _count: { reactions: 8, comments: 0 } },
  ];
}
