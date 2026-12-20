import { SocialShell } from "@/components/layout/social-shell";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return <SocialShell>{children}</SocialShell>;
}
