'use client'

import { BellIcon, Globe, UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ModeToggle } from "./mode-toggle";
import LocaleSwitcher from "./local-switcher";
import { useLocale, useTranslations } from "next-intl";
import { useAppContext } from "@/components/providers/auth-provider";

function DesktopNavbar() {
    const { user } = useAppContext();
    
    const locale = useLocale();
    const t = useTranslations('Sidebar');

    return (
      <div className="flex items-center gap-1 sm:gap-3">
        <ModeToggle />

        <Button variant="ghost" className="flex items-center gap-2 px-0 sm:px-4" asChild>
        <div className='flex items-center gap-1'>
          <Globe className='h-2 w-2 text-muted-foreground' />
          <LocaleSwitcher defaultValue={locale} label='Select a locale' />
        </div>
        </Button>

        {user ? (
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
              <Link href={`/${locale}/auth`}>Sign In</Link>
            </Button>
        )}
      </div>
    );
}

export default DesktopNavbar;
