'use client'

import { BellIcon, Globe, House, Menu, UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { ModeToggle } from "./mode-toggle";
import LocaleSwitcher from "./local-switcher";
import { useLocale, useTranslations } from "next-intl";
import { useAppContext } from "@/components/providers/auth-provider";

function DesktopNavbar({ preview = false }: { preview?: boolean }) {
    const { user } = useAppContext();
    
    const locale = useLocale();
    const t = useTranslations('Sidebar');
    const auth = useTranslations("Auth");
    const demo = useTranslations("Demo");

    return (
      <div className="flex items-center gap-1 sm:gap-3">
        <ModeToggle label={auth("theme")} />

        <Button variant="ghost" className="flex items-center gap-2 px-0 sm:px-4" asChild>
        <div className='flex items-center gap-1'>
          <Globe className='h-2 w-2 text-muted-foreground' />
          <LocaleSwitcher defaultValue={locale} label={auth("language")} />
        </div>
        </Button>

        {preview ? (
          <>
            <Button variant="ghost" size="icon" className="hidden lg:inline-flex" asChild>
              <Link href={`/${locale}/demo`} aria-label={demo("feed")}><House /></Link>
            </Button>
            <Button variant="ghost" size="icon" className="hidden lg:inline-flex" asChild>
              <Link href={`/${locale}/demo/profile`} aria-label={t("Profile")}><UserIcon /></Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label={demo("navigation")}><Menu /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild><Link href={`/${locale}/demo`}>{demo("feed")}</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href={`/${locale}/demo/profile`}>{demo("profile")}</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href={`/${locale}/demo-auth`}>{demo("auth")}</Link></DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : user ? (
          <>
                <Button variant="ghost" className="flex w-9 items-center gap-2 px-0 lg:w-auto lg:px-4" asChild>
              <Link href={`/${locale}/notifications`} aria-label={t("Notifications")}>
                <BellIcon className="w-4 h-4" />
                <span className="hidden lg:inline">{t("Notifications")}</span>
              </Link>
            </Button>
            <Button variant="ghost" className="flex w-9 items-center gap-2 px-0 lg:w-auto lg:px-4" asChild>
              <Link
                aria-label={t("Profile")} href={`/${locale}/profile/${
                  user.username
                }`}
              >
                <UserIcon className="w-4 h-4" />
                <span className="hidden lg:inline">{t("Profile")}</span>
              </Link>
            </Button>
          </>
        ) : (
            <Button variant="default" asChild>
              <Link href={`/${locale}/auth`}>{auth("Login")}</Link>
            </Button>
        )}
      </div>
    );
}

export default DesktopNavbar;
