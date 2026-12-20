import { Link } from "@/i18n/routing";
import { getLocale, getTranslations } from "next-intl/server";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import DesktopNavbar from "./desktop-navbar";

export default async function Navbar() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Home")]);

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-[var(--social-header-height)] max-w-[90rem] items-center gap-3 px-2 sm:gap-5 sm:px-5">
        <Link href="/" className="shrink-0 text-xl font-bold tracking-tight text-primary">Socially</Link>
        <form action={`/${locale}`} role="search" className="relative ml-auto hidden min-w-0 max-w-xs flex-1 sm:block">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" name="q" maxLength={100} aria-label={t("search")} placeholder={t("search")}
            className="rounded-lg border-0 bg-muted pl-9 shadow-none" />
        </form>
        <div className="ml-auto"><DesktopNavbar /></div>
      </div>
    </header>
  );
}
