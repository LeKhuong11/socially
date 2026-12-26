export const realtimeEvents = {
  friendsChanged: "friends:changed",
  notificationsChanged: "notifications:changed",
  notificationCreated: "notifications:created",
  chatChanged: "chat:changed",
  chatReadChanged: "chat:read-changed",
} as const;

export type RealtimeEvent = (typeof realtimeEvents)[keyof typeof realtimeEvents];

export const realtimeResyncEvent = "realtime:resync";
