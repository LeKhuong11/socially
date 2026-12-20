import { getUserFromToken } from "@/server/auth";
import { redirect } from "next/navigation";

export default async function AuthLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  if (await getUserFromToken()) {
    redirect(`/${(await params).locale}`);
  }

  return <main>{children}</main>;
}
