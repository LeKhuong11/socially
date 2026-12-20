import type { ReactNode } from "react";

export function RightSidebar({ children }: { children: ReactNode }) {
  return <aside className="min-w-0 space-y-4 xl:sticky xl:top-24 xl:self-start">{children}</aside>;
}
