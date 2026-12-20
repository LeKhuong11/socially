import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { demoPeople } from "@/features/feed/demo-data";

export async function FriendsList({ contacts = false }: { contacts?: boolean }) {
  const t = await getTranslations("Demo");
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader className="p-4 pb-2"><CardTitle>{t(contacts ? "contacts" : "friends")}</CardTitle></CardHeader>
      <CardContent className="p-4 pt-2">
        <ul className={contacts ? "space-y-3" : "grid grid-cols-2 gap-3"}>
          {demoPeople.slice(1).map((person) => (
            <li key={person.id} className={contacts ? "flex items-center gap-3" : "min-w-0 space-y-1"}>
              <div className={contacts ? "relative size-9 shrink-0" : "relative aspect-square overflow-hidden rounded-md"}>
                <Image src={person.avatarUrl} alt="" fill sizes={contacts ? "36px" : "140px"}
                  className={contacts ? "rounded-full object-cover" : "object-cover"} />
                {contacts && <span aria-label={t("online")} role="img" className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-card bg-emerald-500" />}
              </div>
              <span className="break-words text-sm font-medium">{person.firstName} {person.lastName}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
