# Tailwind patterns (Tailwind CSS v4)

Read this when: composing utilities, deciding between extracting a component and `@apply`, setting up or migrating Tailwind config, or reaching for an arbitrary value. The project's existing setup wins; check whether it is v3 or v4 first.

## Detect the version

- **Look for `@import "tailwindcss"` in the main CSS file.** That is v4. A `tailwind.config.js` with `content: [...]` and `@tailwind base;` directives is v3.
- **Do not mix the two styles.** v4 config lives in CSS; v3 config lives in JS. Apply the rules for the version the project actually uses.
- **Treat v3 notes below as migration help only.** Do not upgrade a project as a side effect of a styling task; the official upgrade tool (`npx @tailwindcss/upgrade`) is a separate, reviewed change.
- **Know the browser floor.** v4 targets modern browsers (Safari 16.4+, Chrome 111+, Firefox 128+). If the product must support older ones, stay on v3.

## v4 CSS-first setup

- **Import Tailwind once in your main stylesheet.** One line replaces the three v3 directives.
- **Use the Vite plugin when the project builds with Vite.** `@tailwindcss/vite` is faster than PostCSS. Otherwise use `@tailwindcss/postcss`.
- **Rely on automatic content detection.** v4 scans the project, ignoring `.gitignore`d files. Add `@source "../node_modules/some-lib"` only for a package that ships classes.
- **Put theme values in `@theme`.** Every variable in the right namespace becomes a utility and a CSS variable.

```css
@import "tailwindcss";

@theme {
  --font-display: "Satoshi", sans-serif;
  --color-brand: oklch(0.62 0.19 260);
  --breakpoint-3xl: 120rem;
}
```

```ts
// vite.config.ts
import tailwindcss from "@tailwindcss/vite";
export default { plugins: [tailwindcss()] };
```

- **Reset a namespace with `initial` before replacing it.** `--color-*: initial;` drops the default palette so only your colors exist.
- **Load a legacy JS config only when you must.** `@config "../../tailwind.config.js"` still works in v4 for gradual migration, but `corePlugins`, `safelist`, and `separator` are not supported there.
- **Register plugins in CSS.** `@plugin "@tailwindcss/typography";`.

## Utility composition

- **Compose small utilities in markup.** Co-locating style with structure is the point; do not invent semantic CSS classes for one-off elements.
- **Prefer the spacing scale.** `p-4`, `gap-6`. In v4 any integer works (`w-17`, `grid-cols-15`) because values derive from `--spacing`; you rarely need `[...]` for a number.
- **Use `gap-*` between siblings, not margins.** `gap` works in flex and grid and avoids first/last child special cases.
- **Use `size-*` when width equals height.** `size-8` replaces `h-8 w-8`.
- **Use `flex` for one axis and `grid` for two.** Reach for `grid` when rows and columns must align.
- **Use opacity shorthand on colors.** `bg-black/50`. The v3 `bg-opacity-*` utilities were removed in v4.
- **Use state variants rather than JS for style.** `hover:`, `focus-visible:`, `disabled:`, `aria-expanded:`, `data-[state=open]:`, `group-hover:`, `peer-checked:`.
- **Use `has-*`, `not-*`, and `in-*` for context.** `has-[:checked]:bg-accent` styles a parent from its child state without JS.
- **Use `starting:` for enter transitions.** It styles the first frame of an element that just appeared, so simple fade-ins need no keyframes.

```html
<label class="flex items-center gap-3 rounded-md border p-3 has-[:checked]:border-primary">
  <input type="radio" name="plan" class="size-4" />
  <span class="text-sm font-medium">Team plan</span>
</label>
```

## Extract a component, not a class

- **Extract a component when the same class list appears three or more times.** A React or Vue component keeps markup and style together; a CSS class splits them.
- **Do not extract at the first repeat.** Two copies are cheaper than the wrong abstraction.
- **Use a loop or a data array for repeated items.** Repeated list items are one template, not copies.
- **Use `cva` when a component has several styles.** One place defines variants; call sites pass props (see `shadcn-components.md`).
- **Use `@apply` rarely.** Acceptable cases: styling elements you do not control (rendered Markdown, third-party widgets) and base element defaults in `@layer base`. Do not rebuild Bootstrap-style `.btn` classes with it.
- **Prefer a CSS variable or `@utility` over `@apply` for reuse.** A custom utility composes with variants.

```css
@utility scrollbar-hidden {
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }
}

@layer base {
  h1 { @apply text-3xl font-semibold tracking-tight; }
}
```

- **Use `@reference` in scoped styles.** In a Vue `<style>` block or CSS module, add `@reference "../../app.css";` before using `@apply` or theme variables, otherwise Tailwind does not know your theme there. In v4 prefer plain CSS variables (`var(--color-brand)`) over `@apply` in those files.
- **Define custom variants in CSS.** `@custom-variant theme-midnight (&:where([data-theme=midnight], [data-theme=midnight] *));` then use `theme-midnight:bg-black`.

## Arbitrary values and properties

- **Use an arbitrary value only when the design needs a one-off.** `w-[437px]` is a sign the scale or a token is missing; add the token if it repeats.
- **Use the variable shorthand with parentheses in v4.** `bg-(--brand)` replaces v3's `bg-[--brand]`. Add a type hint when ambiguous: `text-(length:--my-size)`.
- **Use underscores for spaces.** `grid-cols-[1fr_auto_1fr]`, `content-['hello_world']`.
- **Use an arbitrary property for a single declaration.** `[mask-type:luminance]` beats a new CSS rule.
- **Use arbitrary variants for odd selectors.** `[&>svg]:size-4` styles child icons; `[&_p]:mb-2` styles descendants. Keep them short; a long selector belongs in a component.
- **Use `calc()` with theme values.** `h-[calc(100dvh-var(--header-height))]`.

```html
<!-- Good: token via variable shorthand, scale for the rest -->
<div class="bg-(--surface) p-4 grid-cols-[1fr_auto]">...</div>
<!-- Avoid: magic numbers that repeat across files -->
<div class="mt-[13px] w-[437px] text-[#3b82f6]">...</div>
```

## Dynamic classes

- **Write complete class names in source.** Tailwind finds classes by scanning text, so `` `text-${color}-500` `` never generates anything.
- **Map props to full strings.** An object `{ red: "text-red-500", blue: "text-blue-500" }` is scannable; string building is not.
- **Pass dynamic numbers through CSS variables.** `style={{ "--progress": `${n}%` } as React.CSSProperties}` with `w-(--progress)` keeps the class static.
- **Use `@source inline("...")` only for classes that exist at runtime but not in source.** Example: classes returned by a CMS. It requires Tailwind v4.1 or later; in v3 this was `safelist`.

## Typography and layout recipes

- **Use `text-balance` on headings and `text-pretty` on paragraphs.** They improve line breaks with no extra markup.
- **Use `tracking-tight` for large headings and `leading-*` for body text.** Set line height with `leading-6` or the combined form `text-sm/6`.
- **Use `prose` from the typography plugin for rendered Markdown.** Register it with `@plugin "@tailwindcss/typography";` and add `dark:prose-invert` when dark mode is on.
- **Stack with `flex flex-col gap-*` or `grid gap-*`.** Avoid `space-y-*` when children can be hidden or reordered, since its selector is margin-based.
- **Center with grid.** `grid place-items-center` is the shortest form for centering one child.
- **Use `sticky top-0` with a background and a `z-*` step.** A transparent sticky header shows content through it.
- **Use the `z-*` scale sparingly.** Define named layers (`--z-modal`) as theme tokens if the project has many overlays.
- **Use `truncate` for single lines and `line-clamp-N` for blocks.** Add `min-w-0` to flex children so truncation can actually work.

```html
<header class="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
  <div class="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
    <a href="/" class="font-semibold tracking-tight">Acme</a>
    <nav class="flex items-center gap-4 text-sm text-muted-foreground">...</nav>
  </div>
</header>
```

## v3 to v4 differences worth knowing

- **Gradients:** `bg-gradient-to-r` is now `bg-linear-to-r`.
- **Renamed scale:** `shadow-sm` is now `shadow-xs`, `shadow` is `shadow-sm`; the same shift applies to `rounded-*`, `blur-*`, and `drop-shadow-*`.
- **`outline-none` is `outline-hidden`.** `outline-none` now really sets `outline-style: none`, which removes focus rings in forced-colors mode.
- **`ring` default width is 1px, not 3px.** Use `ring-3` for the old look.
- **Default border color is `currentColor`.** Add an explicit color (`border-border`) instead of relying on gray.
- **Renamed:** `flex-shrink-*` is `shrink-*`, `flex-grow-*` is `grow-*`, `overflow-ellipsis` is `text-ellipsis`.
- **Important modifier moved to the end:** `bg-red-500!` instead of `!bg-red-500` (the old form still works but is deprecated).
- **Variant stacking reads left to right:** `*:first:pt-0` in v4 (v3 wrote `first:*:pt-0`).
- **`space-x-*` and `divide-*` selectors changed.** Prefer `gap-*` so a migration cannot shift layouts.

## Anti-patterns

- `@apply` to build `.btn`, `.card` classes everywhere -> a component with `cva`.
- `` `bg-${color}-500` `` -> a lookup object of full class names.
- `w-[437px]` repeated in five files -> add a `--spacing`-based value or a theme variable.
- Editing `tailwind.config.js` in a v4 project -> add `@theme` in CSS.
- `bg-[--brand]` in a v4 project -> `bg-(--brand)`.
- Margin between siblings (`mr-4` on each) -> `gap-4` on the parent.
- Using `!important` utilities to win a specificity fight -> fix the order or use `cn()` merging.
- Long `[&_*]:...` chains -> extract a component.

## Review checklist

- [ ] Version confirmed (v3 or v4) and the matching config style used.
- [ ] No dynamically built class names.
- [ ] Repeated class lists (3+) extracted into a component or `cva`.
- [ ] `@apply` limited to base styles or third-party markup.
- [ ] Arbitrary values justified; repeated ones became tokens.
- [ ] Spacing uses `gap-*` and the scale.
- [ ] Scoped styles that use theme values include `@reference`.

## Sources

- Tailwind CSS: Functions and directives — https://tailwindcss.com/docs/functions-and-directives
- Tailwind CSS: Theme variables — https://tailwindcss.com/docs/theme
- Tailwind CSS: Adding custom styles — https://tailwindcss.com/docs/adding-custom-styles
- Tailwind CSS: Detecting classes in source files — https://tailwindcss.com/docs/detecting-classes-in-source-files
- Tailwind CSS: Reusing styles — https://tailwindcss.com/docs/reusing-styles
- Tailwind CSS: Upgrade guide — https://tailwindcss.com/docs/upgrade-guide
- Tailwind CSS: Installation with Vite — https://tailwindcss.com/docs/installation/using-vite
