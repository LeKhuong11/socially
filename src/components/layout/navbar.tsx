import { Link } from "@/i18n/routing";
import { getLocale, getTranslations } from "next-intl/server";
import { MessageSquareCode, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import DesktopNavbar from "./desktop-navbar";

export default async function Navbar() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Home")]);

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-[var(--social-header-height)] max-w-[90rem] items-center gap-3 px-2 sm:gap-5 sm:px-5">
        <Link href="/" className="inline-flex shrink-0 items-center gap-2.5 text-lg font-semibold tracking-tight text-foreground">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <MessageSquareCode aria-hidden="true" className="size-[18px]" />
          </span>
          <span className="max-[399px]:sr-only">Socially</span>
        </Link>
        <form action={`/${locale}`} role="search" className="relative ml-auto hidden min-w-0 max-w-xs flex-1 sm:block">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" name="q" maxLength={100} aria-label={t("search")} placeholder={t("search")}
            className="rounded-xl border bg-card pl-9 shadow-none" />
        </form>
        <div className="ml-auto"><DesktopNavbar /></div>
      </div>
    </header>
  );
}
