import { Link } from "@/i18n/routing";
import { getLocale, getTranslations } from "next-intl/server";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import DesktopNavbar from "./desktop-navbar";

export default async function Navbar({ preview = false }: { preview?: boolean }) {
  const t = await getTranslations("Demo");
  const locale = await getLocale();
  
  return (
    <nav className="sticky top-0 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-50">
      <div className="max-w-7xl mx-auto px-2 sm:px-4">
        <div className="flex h-[var(--social-header-height)] items-center justify-between gap-2 sm:gap-5">
          <div className="flex items-center">
            <Link href={preview ? "/demo" : "/"} className="text-xl font-bold tracking-tight text-primary">
              Socially
            </Link>
          </div>

          {preview && (
            <form action={`/${locale}/demo`} role="search" className="relative hidden min-w-0 max-w-xs flex-1 md:block">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" name="q" aria-label={t("search")} placeholder={t("search")} className="rounded-lg border-0 bg-muted pl-9 shadow-none" />
            </form>
          )}
          <DesktopNavbar preview={preview} />
        </div>
      </div>
    </nav>
  )
}
