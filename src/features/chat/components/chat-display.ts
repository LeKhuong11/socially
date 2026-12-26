type Person = { firstName: string | null; lastName: string | null; username: string };

export const chatThemeClasses: Record<string, { bubble: string; send: string }> = {
  blue: { bubble: "bg-blue-100 text-blue-950 dark:bg-blue-950 dark:text-blue-100", send: "bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-400 dark:text-blue-950 dark:hover:bg-blue-300" },
  violet: { bubble: "bg-violet-100 text-violet-950 dark:bg-violet-950 dark:text-violet-100", send: "bg-violet-700 text-white hover:bg-violet-800 dark:bg-violet-400 dark:text-violet-950 dark:hover:bg-violet-300" },
  rose: { bubble: "bg-rose-100 text-rose-950 dark:bg-rose-950 dark:text-rose-100", send: "bg-rose-700 text-white hover:bg-rose-800 dark:bg-rose-400 dark:text-rose-950 dark:hover:bg-rose-300" },
  green: { bubble: "bg-green-100 text-green-950 dark:bg-green-950 dark:text-green-100", send: "bg-green-700 text-white hover:bg-green-800 dark:bg-green-400 dark:text-green-950 dark:hover:bg-green-300" },
};

export function chatDisplayName(person: Person) {
  return [person.firstName, person.lastName].filter(Boolean).join(" ") || person.username;
}

export function chatTitle(chat: {
  type: string; name: string | null; members: (Person & { id: string })[];
}, viewerId: string | undefined, fallback: string) {
  if (chat.type === "GROUP") return chat.name ?? fallback;
  const other = chat.members.find(member => member.id !== viewerId);
  return other ? chatDisplayName(other) : fallback;
}
