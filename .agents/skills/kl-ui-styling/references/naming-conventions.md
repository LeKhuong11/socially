# Naming conventions (Tailwind CSS v4 and shadcn/ui)

Read this when: naming a component, variant, CSS variable, or design token, or deciding how to order classes. The project's existing names win over everything here; match them first.

## Components and files

- **Name components in PascalCase, files in the project's existing case.** shadcn/ui ships kebab-case files (`components/ui/dropdown-menu.tsx`) exporting PascalCase components (`DropdownMenu`). Keep that split unless the project already does otherwise.
- **Name a component after what it is, not how it looks.** `AlertBanner`, not `RedBox`. Looks change; roles do not.
- **Keep generated shadcn primitives in `components/ui/` and put app components next to the feature.** Primitives stay generic, so a `PricingCard` built from `Card` lives outside `ui/`.
- **Give compound components a shared prefix.** `Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter` read as one family and sort together in imports.
- **Extend native props instead of inventing new ones.** Type a wrapper with `React.ComponentProps<"button">` so `className`, `aria-*`, and event handlers pass through.

```tsx
// Good: role-based name, native props pass through
function StatusBadge({ className, ...props }: React.ComponentProps<"span">) {
  return <span className={cn("rounded-full px-2 py-0.5 text-xs", className)} {...props} />;
}
// Avoid: appearance-based name, closed prop surface
function RedPill({ text }: { text: string }) { /* ... */ }
```

## Variant and size names

- **Name variants by intent.** `default`, `destructive`, `outline`, `secondary`, `ghost`, `link` is the shadcn button set; reuse those words before inventing `danger` or `fancy`.
- **Name sizes with the shared scale.** `sm`, `default`, `lg`, plus `icon` for square icon-only buttons. Do not mix `small`, `s`, and `sm` in one codebase.
- **Always declare `defaultVariants`.** A variant without a default forces every call site to pass it.
- **Use booleans only for true on/off states.** `disabled` is a boolean; "style" is a variant. Do not add `isPrimary` next to a `variant` prop.
- **Keep variant values as string literals.** They become a union type through `VariantProps`, so typos fail at compile time.

```tsx
const badgeVariants = cva("inline-flex items-center rounded-md px-2 text-xs", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground",
      outline: "border text-foreground",
    },
    size: { default: "h-6", lg: "h-8 px-3 text-sm" },
  },
  defaultVariants: { variant: "default", size: "default" },
});
```

## CSS variable and token names

- **Use the pair `--name` and `--name-foreground` for surfaces.** `--primary` is a background, `--primary-foreground` is the text on it. This is the shadcn convention and keeps contrast decisions in one place.
- **Name semantic tokens by role.** `--background`, `--foreground`, `--card`, `--popover`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`. Do not name tokens after colors (`--blue-button`).
- **Keep raw palette and semantic layers separate.** Palette values (`--color-brand-500`) feed semantic ones (`--primary`). Components only touch the semantic layer.
- **Prefix chart and sidebar tokens by area.** `--chart-1`..`--chart-5`, `--sidebar`, `--sidebar-primary`. A prefix groups tokens and avoids clashes.
- **Name app-specific tokens in kebab-case with a purpose.** `--header-height`, `--content-max-width`. Avoid `--x` or `--tmp`.
- **Use `--radius` as the single radius source.** Derive smaller steps from it (`calc(var(--radius) - 4px)`) instead of defining unrelated radii.

## Tailwind v4 theme variable namespaces

In Tailwind v4 the variable name prefix inside `@theme` decides which utilities exist. Use these exact namespaces so utilities generate:

| Namespace | Generates | Example |
|---|---|---|
| `--color-*` | `bg-*`, `text-*`, `border-*`, `fill-*`, ... | `--color-brand: oklch(0.6 0.2 260)` gives `bg-brand` |
| `--font-*` | `font-*` families | `--font-display: "Inter", sans-serif` |
| `--text-*` | `text-*` sizes | `--text-lead: 1.25rem` |
| `--breakpoint-*` | responsive variants | `--breakpoint-3xl: 120rem` gives `3xl:` |
| `--spacing` | base unit for spacing utilities | `--spacing: 0.25rem` |
| `--radius-*` | `rounded-*` | `--radius-card: 0.75rem` |
| `--shadow-*` | `shadow-*` | `--shadow-soft: 0 2px 8px rgb(0 0 0 / 0.08)` |
| `--animate-*` | `animate-*` | `--animate-fade-in: fade-in 0.2s ease-out` |

- **Name the part after the namespace, not before it.** `--color-brand` works; `--brand-color` creates a plain variable with no utility.
- **Use `@theme inline` when a token points to another variable.** `--color-primary: var(--primary)` needs `inline` so the utility resolves the variable at use time, which keeps dark mode switching correct.

```css
@theme inline {
  --color-background: var(--background);
  --color-primary: var(--primary);
  --radius-md: calc(var(--radius) - 2px);
}
```

## Class ordering

- **Let a formatter order classes.** Use `prettier-plugin-tailwindcss`; it sorts by Tailwind's own order, so diffs stay small and nobody argues about it. Do not hand-sort.
- **Read classes in this mental order when you must write by hand.** Layout (`flex`, `grid`), box (`p-4`, `w-full`), typography, color, border, effects, then state variants (`hover:`, `focus-visible:`), then responsive and dark variants.
- **Keep variants together per property.** `p-2 md:p-4 lg:p-6` is easier to scan than the three values scattered through the list.
- **Put `className` last in `cn()`.** `cn("base classes", className)` lets callers override; the reverse breaks overrides.
- **Configure the plugin for helper functions.** Tell it about `cn`, `cva`, and `clsx` (the `tailwindFunctions` option) so classes inside them are sorted too. Check the plugin docs for the exact option in your version.

```tsx
// Good: caller classes last, grouped by concern
cn("flex items-center gap-2 rounded-md px-3 py-2 text-sm", isActive && "bg-accent", className)
// Avoid: caller classes first, so they lose to defaults
cn(className, "flex items-center gap-2 rounded-md px-3 py-2 text-sm")
```

## Data attributes and slots

- **Name state attributes with the library's values.** Radix and shadcn expose `data-state="open"`, `data-disabled`, `data-side`. Style them with `data-[state=open]:` rather than adding your own class toggles.
- **Use `data-slot` names that match the component.** Recent shadcn components tag parts with `data-slot="card-header"`. Follow that pattern when you add a part so parents can target it (`has-data-[slot=card-action]:`).
- **Prefer `data-*` and `aria-*` variants over extra classes.** `aria-expanded:rotate-180` ties style to the accessible state, so they cannot drift apart.

## Custom utilities, variants, and animations

- **Name a custom utility after the CSS it applies.** `@utility scrollbar-hidden` or `@utility text-balance-tight` reads like a built-in; avoid project-flavored names like `@utility fancy`.
- **Name a custom variant after the condition.** `@custom-variant theme-midnight (...)` is usable as `theme-midnight:bg-black`. Keep it kebab-case and describe the state, not the page.
- **Name keyframes after the motion.** `--animate-fade-in` with `@keyframes fade-in` inside `@theme`. Avoid names tied to one screen (`hero-thing`).
- **Keep one prefix rule per project.** If the project sets a Tailwind prefix to avoid clashes, apply it everywhere, and write custom utilities so they follow the same rule.
- **Use `@layer` names Tailwind knows.** `base` for element defaults, `components` for low-specificity component classes, and `@utility` for utilities that need variants.

```css
@theme {
  --animate-fade-in: fade-in 0.2s ease-out;
  @keyframes fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }
}
@custom-variant theme-midnight (&:where([data-theme=midnight], [data-theme=midnight] *));
```

## Props, handlers, and test hooks

- **Name the style prop `className`** in React and `class` in Vue. Do not add `classes`, `styleClass`, or `cssClass` aliases.
- **Name slot-like props after the part.** `iconClassName`, `labelClassName` only when a part cannot be reached through `data-slot` selectors.
- **Use `data-testid` for test hooks only when roles and labels are not enough.** Do not style by test ids, and do not test by class names, because utilities change often.
- **Name boolean state props as adjectives or `is`/`has` forms.** `disabled`, `loading`, `isOpen`. Match the native attribute when there is one.

## Anti-patterns

- `--blue-button`, `--header-color-2` -> name by role (`--primary`, `--muted`).
- `--brand-color` placed in `@theme` and then `bg-brand-color` expected -> name it `--color-brand`.
- Several names for one size (`small`, `s`, `sm`) -> pick the shadcn scale and use it everywhere.
- Boolean prop plus variant prop for the same idea -> keep one `variant`.
- Hand-sorted class lists that differ per file -> run the Prettier plugin.
- `cn(className, "...")` with the override first -> put `className` last.
- Hard-coded `text-white` on a token surface -> use the matching `-foreground` token.
- Renaming a shadcn token (`--primary` to `--main`) -> keep the standard names so new shadcn components work without edits.

## Review checklist

- [ ] New components are PascalCase, role-named, and accept native props plus `className`.
- [ ] Variants use the shared words and have `defaultVariants`.
- [ ] Tokens come in `--x` / `--x-foreground` pairs and are named by role.
- [ ] `@theme` variables use a valid namespace (`--color-*`, `--font-*`, ...).
- [ ] Tokens that reference other variables use `@theme inline`.
- [ ] `className` is the last argument of `cn()`.
- [ ] Classes are sorted by the formatter, not by hand.

## Sources

- Tailwind CSS: Theme variables — https://tailwindcss.com/docs/theme
- Tailwind CSS: Editor setup and the Prettier plugin — https://tailwindcss.com/docs/editor-setup
- shadcn/ui: Theming — https://ui.shadcn.com/docs/theming
- shadcn/ui: Tailwind v4 — https://ui.shadcn.com/docs/tailwind-v4
- class-variance-authority — https://cva.style
- tailwindcss prettier plugin repository — https://github.com/tailwindlabs/prettier-plugin-tailwindcss
