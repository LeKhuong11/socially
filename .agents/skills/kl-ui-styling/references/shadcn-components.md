# shadcn/ui components (Tailwind CSS v4)

Read this when: adding a shadcn/ui component, customizing one, adding variants with `cva`, using the `cn` helper, or building a form. The project's existing components and `components.json` win over the examples here.

## How shadcn/ui works

- **Treat shadcn/ui as source code you own, not a package.** The CLI copies component files into your project; you edit them there. There is no `shadcn` runtime dependency to upgrade.
- **Read `components.json` first.** It records the style, base color, whether CSS variables are used, the CSS file path, and import aliases (`@/components`, `@/lib/utils`). Generated code follows it.
- **Expect these dependencies.** `tailwindcss`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react` (icons), `tw-animate-css` (animations in v4 setups), and Radix UI primitives per component. Older v3 setups use `tailwindcss-animate` instead of `tw-animate-css`; do not swap them without migrating.
- **Use shadcn-vue for Vue projects.** The commands and ideas are the same (`npx shadcn-vue@latest add button`); check its docs for file layout.

## Adding components

- **Initialize once, then add.** `npx shadcn@latest init` creates `components.json`, `lib/utils.ts`, and the CSS variables.
- **Add only what you need.** `npx shadcn@latest add button card dialog` installs those files and their dependencies. Avoid `add --all`; unused files become dead code to maintain.
- **Review the generated files in the diff.** They are yours now; commit them like any source file.
- **Overwrite deliberately.** Re-running `add` on an existing component asks before replacing local edits. Use `--overwrite` only after checking what you customized.
- **Import from the alias, not a relative path.** `import { Button } from "@/components/ui/button"`.
- **Prefer an existing component to a new one.** Check `components/ui/` before adding or writing something similar.

```bash
npx shadcn@latest init
npx shadcn@latest add button card dialog
```

## The `cn` helper

- **Use `cn()` for every dynamic class list.** It joins conditional classes with `clsx` and resolves conflicts with `tailwind-merge`, so `cn("px-2", "px-4")` yields `px-4`.
- **Put the caller's `className` last.** Later classes win in `tailwind-merge`, so callers can override defaults.
- **Do not concatenate class strings by hand.** Template literals skip conflict resolution.

```ts
// lib/utils.ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

- **Remember `tailwind-merge` is class-aware, not magic.** It knows Tailwind's default classes. If you add custom utilities that conflict (a custom `text-lead` vs `text-lg`), extend its config or avoid the clash.

## Customizing a component

- **Edit the component file for project-wide changes.** Changing the base classes in `button.tsx` updates every button; that is the intended workflow.
- **Pass `className` at the call site for one-off tweaks.** `<Button className="w-full">` works because `cn()` merges it last.
- **Change tokens before changing components.** Colors, radius, and fonts belong in CSS variables (see `theming-and-dark-mode.md`), so every component follows.
- **Keep the component's accessibility behavior.** Radix handles focus, keyboard, and ARIA. Restyle freely; do not replace the primitive with a plain `div`.
- **Use `asChild` to change the rendered element.** `<Button asChild><a href="/pricing">Pricing</a></Button>` keeps button styles on a link without nesting interactive elements.
- **Wrap, do not fork, when customizing heavily.** Make `PrimaryAction` that renders `Button` with preset props, so upstream changes to `Button` are still easy to merge.
- **Keep generated `data-slot` attributes.** Recent components tag their parts (`data-slot="button"`), which lets parents style children with selectors like `has-data-[slot=...]:`.

## Variants with `cva`

- **Define variants with `cva`, not conditionals.** One object lists base classes, variants, and defaults; call sites pass props.
- **Export the variants function too.** `buttonVariants` can style a link or another element to look like a button.
- **Type props with `VariantProps`.** Variant names then autocomplete and typos fail at compile time.
- **Use `compoundVariants` for combinations.** For example a `destructive` + `outline` style, instead of nested ternaries.

```tsx
import { cva, type VariantProps } from "class-variance-authority";

const alertVariants = cva("relative w-full rounded-lg border p-4 text-sm", {
  variants: {
    variant: {
      default: "bg-card text-card-foreground",
      destructive: "border-destructive/50 text-destructive",
    },
  },
  defaultVariants: { variant: "default" },
});

function Alert({ className, variant, ...props }:
  React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}
```

## Composing and layout

- **Compose from the family.** A dialog is `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`. Always include a title (and a description or an explicit opt-out) so screen readers announce it.
- **Use `Sheet` for side panels, `Dialog` for modals, `Popover` for small anchored content, `DropdownMenu` for actions.** Pick by interaction, not by looks.
- **Use `Skeleton` for loading and `sonner` for toasts.** The older `toast` component was replaced by `sonner` in current shadcn releases.
- **Use `Button` with `size="icon"` and an `aria-label` for icon-only actions.**
- **Use `Table` for simple tables and add TanStack Table only when you need sorting, filtering, or pagination.** Do not start with the data-table recipe for a static list.

## Forms

- **Keep forms simple first.** A short form can use native `<form>`, `Label`, `Input`, and `useState`. Add a form library when validation or many fields justify it.
- **Use the project's form setup when there is one.** shadcn/ui's `Form` components wrap `react-hook-form`; newer releases also document a `Field` family. Check the docs for the version the project uses and follow what is already in the codebase.
- **Validate with a schema.** Pair `react-hook-form` with a Zod resolver so the same schema validates on the client and the server.
- **Connect each input to a label and message.** `Label htmlFor` plus `aria-describedby` and `aria-invalid` on the input make errors reachable for assistive tech.
- **Show the error next to the field and mark it invalid.** `aria-invalid:border-destructive` styles the state from the attribute.
- **Disable submit while pending and show feedback.** Use `disabled={isSubmitting}` and a spinner icon, not a silent wait.

```tsx
<form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
  <div className="grid gap-2">
    <Label htmlFor="email">Email</Label>
    <Input
      id="email"
      type="email"
      aria-invalid={!!form.formState.errors.email}
      aria-describedby="email-error"
      {...form.register("email")}
    />
    <p id="email-error" className="text-sm text-destructive">
      {form.formState.errors.email?.message}
    </p>
  </div>
  <Button type="submit" disabled={form.formState.isSubmitting}>Save</Button>
</form>
```

## Tailwind v4 notes for shadcn

- **Colors are `oklch` CSS variables.** The `:root` and `.dark` blocks hold raw values; `@theme inline` maps them to `--color-*` so utilities like `bg-primary` exist.
- **Animations come from `tw-animate-css`.** The CSS imports it (`@import "tw-animate-css";`). If animations on dialogs vanish after an upgrade, check that import.
- **`tailwind.config` is blank in `components.json` for v4.** Config lives in CSS.
- **React 19 components drop `forwardRef`.** Newer templates use plain function components with `ref` as a prop. Keep whichever form matches the project's React version.
- **Dark variant is declared in CSS.** `@custom-variant dark (&:is(.dark *));` is part of the generated stylesheet.

## Upgrading and keeping components current

- **Compare against upstream before changing a component's structure.** Open the component page in the docs, or run `npx shadcn@latest add <name> --overwrite` on a clean branch and review the diff against your edits.
- **Keep local edits small and obvious.** A short comment saying why a class was changed makes a later merge easy.
- **Update dependencies with the component.** A new component version may need a newer `radix-ui` or `lucide-react`; read the CLI output.
- **Migrate v3 projects deliberately.** Moving to Tailwind v4 changes the CSS file, the animation plugin, and some default classes; follow the shadcn Tailwind v4 guide and do it in a separate change.
- **Do not edit files in `node_modules`.** Everything you change lives under your own `components/ui/`.

## Choosing a component

- **Start from the closest shadcn component, not a blank file.** `Button`, `Input`, `Select`, `Checkbox`, `Tabs`, `Tooltip`, and `Card` cover most screens.
- **Use native elements when they are enough.** A native `<select>` or `<input type="date">` is more accessible and cheaper than a custom one for simple cases.
- **Use `Command` for searchable lists and `Combobox` patterns for large selects.** A plain `Select` is better under about a dozen options.
- **Use `Tooltip` only for short, non-essential hints.** Touch users cannot hover; never hide required information in one.
- **Use `AlertDialog` for destructive confirmations and `Dialog` for the rest.** `AlertDialog` blocks outside clicks by design.
- **Wrap the app once.** Providers such as `TooltipProvider` and the `Toaster` from `sonner` go in the root layout, not in each page.

## Anti-patterns

- Adding every component "just in case" -> add on demand.
- Wrapping the shadcn package in another library layer -> edit the files you own.
- `className={`px-2 ${className}`}` -> `cn("px-2", className)`.
- Replacing Radix primitives with `div`s to restyle -> restyle the primitive.
- Hard-coded hex colors inside a component -> theme tokens.
- A dialog without a title -> add `DialogTitle` (visually hidden if the design omits it).
- Repeating a long variant in many places -> add a `cva` variant or a wrapper.
- Re-running `add` without reading the diff -> local edits may be overwritten.

## Review checklist

- [ ] New components live in `components/ui/` and use the `@/` alias.
- [ ] `cn()` merges classes with `className` last.
- [ ] Variants use `cva` with `defaultVariants`.
- [ ] Interactive wrappers keep Radix behavior; icon-only buttons have `aria-label`.
- [ ] Dialogs and sheets have a title and description.
- [ ] Forms link labels, errors, and invalid state; submit shows pending state.
- [ ] Colors and radius come from tokens, not literals.

## Sources

- shadcn/ui: Introduction — https://ui.shadcn.com/docs
- shadcn/ui: components.json — https://ui.shadcn.com/docs/components-json
- shadcn/ui: CLI — https://ui.shadcn.com/docs/cli
- shadcn/ui: Tailwind v4 — https://ui.shadcn.com/docs/tailwind-v4
- shadcn/ui: Forms — https://ui.shadcn.com/docs/forms
- class-variance-authority — https://cva.style
- tailwind-merge — https://github.com/dcastil/tailwind-merge
- Radix UI Primitives: Composition (`asChild`) — https://www.radix-ui.com/primitives/docs/guides/composition
