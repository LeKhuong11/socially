"use client";

import { Bell, House, Menu, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAppContext } from "@/components/providers/auth-provider";
import LocaleSwitcher from "./local-switcher";
import { ModeToggle } from "./mode-toggle";

export default function DesktopNavbar() {
  const { user } = useAppContext();
  const locale = useLocale();
  const t = useTranslations("Sidebar");
  const auth = useTranslations("Auth");

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <ModeToggle label={auth("theme")} />
      <LocaleSwitcher defaultValue={locale} label={auth("language")} />
      {user ? (
        <>
          <Button variant="ghost" size="icon" className="hidden sm:inline-flex" asChild>
            <Link href="/notifications" aria-label={t("Notifications")}><Bell /></Link>
          </Button>
          <Button variant="ghost" size="icon" className="hidden sm:inline-flex" asChild>
            <Link href={`/profile/${user.username}`} aria-label={t("Profile")}><UserRound /></Link>
          </Button>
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
              <DropdownMenuItem asChild><Link href={`/profile/${user.username}`}><UserRound />{t("Profile")}</Link></DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem asChild><Link href="/auth">{auth("Login")}</Link></DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
