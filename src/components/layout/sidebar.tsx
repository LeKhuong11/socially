
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from "@/components/ui/button";
import { Separator } from '@radix-ui/react-select';
import { House, LinkIcon, LogIn, MapPinIcon, UserRound } from 'lucide-react';
import { Link } from "@/i18n/routing";
import { getUserFromToken } from "@/server/auth";
import { Avatar, AvatarImage } from '@/components/ui/avatar';
import { getTranslations } from "next-intl/server";

async function Sidebar({ preview = false }: { preview?: boolean }) {
    if (preview) {
      const t = await getTranslations("Demo");
      return (
        <Card className="rounded-xl p-3 shadow-sm">
          <nav aria-label={t("navigation")} className="space-y-1">
            {[
              { href: "/demo", label: t("feed"), Icon: House },
              { href: "/demo/profile", label: t("profile"), Icon: UserRound },
              { href: "/demo-auth", label: t("auth"), Icon: LogIn },
            ].map(({ href, label, Icon }) => (
              <Button key={href} variant="ghost" asChild className="h-12 w-full justify-start">
                <Link href={href}><Icon className="text-blue-600 dark:text-blue-300" />{label}</Link>
              </Button>
            ))}
          </nav>
        </Card>
      );
    }
    const user = await getUserFromToken();
    if(!user) return <UnAuthenticatedSidebar />;
    
  return (
    <div className="sticky top-20">
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col items-center text-center">
            <Link
              href={`/profile/${user.username}`}
              className="flex flex-col items-center justify-center"
            >
              <Avatar className="w-20 h-20 border-2">
                <AvatarImage src={user.avatarUrl || "/images/avatar-default.jpg"} />
              </Avatar>

              <div className="mt-4 space-y-1">
                <h3 className="font-semibold">{[user.firstName, user.lastName].filter(Boolean).join(" ") || user.username}</h3>
                <p className="text-sm text-muted-foreground">{user.username}</p>
              </div>
            </Link>

            {user.bio && <p className="mt-3 text-sm text-muted-foreground">{user.bio}</p>}

            <div className="w-full">
              <Separator className="my-4" />
              <div className="flex justify-between">
                <div>
                  <p className="font-medium text-base">{user._count.following}</p>
                  <p className="text-xs text-muted-foreground">Following</p>
                </div>
                <div>
                  <p className="font-medium text-base">{user._count.followers}</p>
                  <p className="text-xs text-muted-foreground">Followers</p>
                </div>
              </div>
              <Separator className="my-4" />
            </div>

            <div className="w-full space-y-2 text-sm">
              <div className="flex items-center text-muted-foreground">
                <MapPinIcon className="w-4 h-4 mr-2" />
                {user.profile?.currentCity || "No address"}
              </div>
              <div className="flex items-center text-muted-foreground">
                <LinkIcon className="w-4 h-4 mr-2 shrink-0" />
                {user.profile?.workplace ? (
                  <span className="truncate">
                    {user.profile?.workplace}
                  </span>
                ) : (
                  "No occupation"
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

const UnAuthenticatedSidebar = () => (
    <div className="sticky top-20">
      <Card>
        <CardHeader>
          <CardTitle className="text-center text-xl font-semibold">Welcome Back!</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-center text-muted-foreground mb-4 text-sm">
            Login to access your profile and connect with others.
          </p>
          <Button asChild className="w-full">
            <Link href="/auth">Sign In</Link>
          </Button>
          <Button asChild className="mt-2 w-full" variant="destructive">
            <Link href={{ pathname: "/auth", query: { tab: "signup" } }}>Sign Up</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );

export default Sidebar

