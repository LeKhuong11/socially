import { getUserFromToken } from "@/server/auth";
import { redirect } from "next/navigation";

export default async function SignInLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  if (await getUserFromToken()) {
    redirect(`/${(await params).locale}`);
  }

  return <main className="min-h-screen max-w-3xl mx-auto px-4 py-8">{children}</main>;
}
