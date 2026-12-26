---
name: kl-ui-styling
description: Styling UI with Tailwind CSS and shadcn/ui - utility conventions, responsive layouts, theming with CSS variables, dark mode, and basic accessibility. Use when building or reviewing styled components in React or Vue projects that use Tailwind.
user-invocable: true
category: stack
---

# UI styling (Tailwind and shadcn/ui)

The project's existing tokens, components, and class conventions win over this
skill. Read the matching reference before writing styles.

## Detect first

- Tailwind version: v4 has `@import "tailwindcss"` and `@theme` in CSS; v3 has
  `tailwind.config.js` and `@tailwind` directives. Follow the one in use.
- Design tokens (CSS variables), component library (shadcn/ui, shadcn-vue,
  Headless UI), the `cn()` / `clsx` helper, and `components.json`.
- Dark mode strategy (media query, `.dark` class, or data attribute).
- Reuse existing components and tokens before adding new ones.

## Conventions

- Mobile first: base classes for small screens, then `sm:` `md:` `lg:` `xl:`.
- Use theme tokens (`bg-background`, `text-muted-foreground`, `bg-primary`)
  instead of raw colors, so dark mode and theming keep working.
- Spacing and sizes from the scale (`p-4`, `gap-6`); arbitrary values
  (`w-[437px]`) only when the design really needs them.
- Merge classes with `cn()` and put the caller's `className` last:
  ```tsx
  export function Card({ className, ...props }: React.ComponentProps<"div">) {
    return <div className={cn("rounded-lg border bg-card p-4", className)} {...props} />;
  }
  ```
- Variants with `cva` when a component has several styles; do not build class
  strings by hand in many places.
- Write full class names; never build them with string templates.

## Simple by default

- Flexbox for one dimension, Grid for two; `gap-*` instead of margins between
  siblings.
- Extract a component when the same class list appears three or more times.
  Avoid `@apply` except for base element styles and third-party markup.
- Add shadcn components on demand with the CLI
  (`npx shadcn@latest add button`); they live in the project, so edit them there.
- Use plain native elements and forms when they are enough.
- Do not upgrade Tailwind or shadcn as a side effect of a styling task.

## Testing and checks

- Check the layout at 375px, 768px, and 1280px widths.
- Toggle dark mode and look at every changed screen.
- Tab through the UI: focus must be visible and the order logical.
- Run the project's lint, type check, and build; format classes with the
  project's Prettier setup when it has the Tailwind plugin.
- For automated UI tests use `kl-web-testing`; select by role and label, not by
  class name.

## Review checklist

- [ ] Layout works at 375px, 768px, and 1280px widths.
- [ ] Theme tokens used; dark mode looks right.
- [ ] Focus visible and keyboard usable; contrast at least 4.5:1.
- [ ] No duplicated long class lists; variants use `cva`.
- [ ] No unexplained arbitrary values or dynamically built class names.
- [ ] Animations respect `motion-reduce:` / `motion-safe:`.

## Common pitfalls

- `bg-blue-600` or hex colors in components: dark mode and theming break.
- `outline-none` without a focus ring replacement (use `outline-hidden` plus a
  ring in v4).
- Mixing v3 and v4 syntax (`tailwind.config.js` edits in a v4 project,
  `bg-[--x]` instead of `bg-(--x)`).
- Tokens that reference other variables declared in plain `@theme` instead of
  `@theme inline`.
- `className` placed before the defaults in `cn()`, so overrides are lost.
- Icon-only buttons without `aria-label`.

## References

Read only the file that matches the current work.

- `references/naming-conventions.md` — read when naming components, variants, CSS variables, tokens, custom utilities, or ordering classes.
- `references/tailwind-patterns.md` — read when composing utilities, choosing between a component and `@apply`, configuring or migrating Tailwind (v3/v4), or using arbitrary values.
- `references/shadcn-components.md` — read when adding or customizing a shadcn/ui component, writing `cva` variants, using `cn`, or building a form.
- `references/theming-and-dark-mode.md` — read when changing colors, radius, fonts, design tokens, or adding or fixing dark mode.
- `references/responsive-and-accessibility.md` — read when building responsive layouts, container queries, focus states, contrast, or reduced-motion handling.
