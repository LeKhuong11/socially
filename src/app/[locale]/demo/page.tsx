import { getTranslations } from "next-intl/server";
import { DemoFeed } from "@/features/feed/components/demo-feed";
import { StoryBar } from "@/features/feed/components/story-bar";
import { getLocalizedDemoPosts } from "@/features/feed/server/demo-posts";
import { RightSidebar } from "@/components/layout/right-sidebar";
import { FriendsList } from "@/features/friends/components/friends-list";
import { EventsCard } from "@/features/friends/components/events-card";
import WhoToFollow from "@/features/follow/components/who-to-follow";

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const [{ q }, posts, t] = await Promise.all([searchParams, getLocalizedDemoPosts(), getTranslations("Demo")]);
  const query = typeof q === "string" ? q.trim() : "";

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_17rem]">
      <section className="min-w-0 space-y-4" aria-label={t("feed")}>
        <StoryBar />
        <DemoFeed initialPosts={posts} query={query} />
      </section>
      <RightSidebar>
        <WhoToFollow preview />
        <EventsCard />
        <FriendsList contacts />
      </RightSidebar>
    </div>
  );
}
