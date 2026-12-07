import { getUserFromToken } from "@/actions/user.action";
import { redirect } from "next/navigation";

export default async function SignInLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  if (await getUserFromToken()) {
    redirect(`/${params.locale}`);
  }

  return children;
}
