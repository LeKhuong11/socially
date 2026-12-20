import type { ReactNode } from "react";
import { SocialShell } from "@/components/layout/social-shell";

export default function DemoLayout({ children }: { children: ReactNode }) {
  return <SocialShell preview>{children}</SocialShell>;
}
