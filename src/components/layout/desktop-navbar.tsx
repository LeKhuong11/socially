"use client";

import { Bell, House, LogOut, Menu, MessageCircle, UserRound } from "lucide-react";
import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppContext } from "@/components/providers/auth-provider";
import { signOut } from "@/features/auth/actions";
import { NotificationPopover } from "@/features/notification/components/notification-popover";
import LocaleSwitcher from "./local-switcher";
import { ModeToggle } from "./mode-toggle";

export default function DesktopNavbar() {
  const { user } = useAppContext();
  const locale = useLocale();
  const t = useTranslations("Sidebar");
  const auth = useTranslations("Auth");
  const [signingOut, startSignOut] = useTransition();

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <ModeToggle label={auth("theme")} />
      <LocaleSwitcher defaultValue={locale} label={auth("language")} className="w-14 sm:w-20" />
      {user ? (
        <>
          <NotificationPopover key={user.id} />
          <Button variant="ghost" size="icon" asChild>
            <Link href="/messages" aria-label={t("Messages")} title={t("Messages")}><MessageCircle aria-hidden /></Link>
          </Button>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label={t("Account menu")} disabled={signingOut}>
                <UserRound />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40">
              <DropdownMenuItem asChild>
                <Link href={`/profile/${user.username}`}>
                  <UserRound />
                  {t("Profile")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={signingOut} onSelect={() => startSignOut(async () => { await signOut(); })}>
                <LogOut />
                {t("Log out")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      ) : (
        <Button asChild size="sm" className="hidden sm:inline-flex"><Link href="/auth">{auth("Login")}</Link></Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="sm:hidden" aria-label={t("Navigation")}><Menu /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild><Link href="/"><House />{t("Feed")}</Link></DropdownMenuItem>
          {user ? (
            <>
              <DropdownMenuItem asChild><Link href="/notifications"><Bell />{t("Notifications")}</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link href="/messages"><MessageCircle />{t("Messages")}</Link></DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem asChild><Link href="/auth">{auth("Login")}</Link></DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
