"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { routing, usePathname, useRouter } from "@/i18n/routing";
import { useParams } from "next/navigation";
import { cn } from "@/lib/utils";

type Props = {
  defaultValue: string;
  label: string;
  query?: Record<string, string>;
  className?: string;
};

export default function LocaleSwitcherSelect({ defaultValue, label, query, className }: Props) {
  const router = useRouter();

  const pathname = usePathname();
  const params = useParams();

  function onSelectChange(nextLocale: string) {
    router.replace(
      // @ts-expect-error -- TypeScript will validate that only known `params`
      // are used in combination with a given `pathname`. Since the two will
      // always match for the current route, we can skip runtime checks.
      { pathname, params, query },
      { locale: nextLocale as string }
    );
  }

  return (
    <Select defaultValue={defaultValue} onValueChange={onSelectChange}>
      <SelectTrigger
        className={cn("h-8 w-20 border-none bg-transparent focus:ring-0 focus:ring-offset-0", className)}
        aria-label={label}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {routing.locales.map((locale) => (
          <SelectItem key={locale} value={locale}>
            {locale.toUpperCase()}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
