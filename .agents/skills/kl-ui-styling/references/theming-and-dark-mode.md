# Theming and dark mode (Tailwind CSS v4 and shadcn/ui)

Read this when: changing colors, radius, or fonts, adding design tokens, or adding or fixing dark mode. The project's existing tokens and dark mode strategy win; extend them instead of adding a second system.

## Token layers

- **Use two layers: raw values and semantic tokens.** Raw values live in `:root` and `.dark` (`--primary`); Tailwind maps them to utilities through `@theme inline`. Components only use utilities like `bg-primary`.
- **Never use palette colors in components.** `bg-blue-600` cannot switch in dark mode; `bg-primary` can.
- **Pair every surface with a foreground.** `--card` with `--card-foreground`, `--primary` with `--primary-foreground`, and so on.
- **Change the brand in one place.** Edit `--primary` and `--ring`; every button, link, and focus ring follows.
- **Keep the token set small.** The shadcn set (background, foreground, card, popover, primary, secondary, muted, accent, destructive, border, input, ring, chart, sidebar) covers most apps. Add a token only when no existing role fits (for example `--success`).

## The shadcn/Tailwind v4 stylesheet shape

- **Declare variables on `:root`, override on `.dark`.** Values are `oklch(...)` in current shadcn output.
- **Map variables with `@theme inline`.** `inline` makes utilities point to the variable at runtime, so switching `.dark` updates colors without rebuilding.
- **Declare the dark variant.** `@custom-variant dark (&:is(.dark *));` makes `dark:` follow the `.dark` class.

```css
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
}
```

```css
@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --radius-lg: var(--radius);
  --radius-md: calc(var(--radius) - 2px);
}
```

- **Do not put variable-referencing tokens in plain `@theme`.** Without `inline`, the generated variable may resolve in the wrong scope and miss the `.dark` override.
- **Do not wrap color values in `hsl()` in v4 files.** Older shadcn (Tailwind v3) stored bare HSL channels (`--primary: 222 47% 11%`) and used `hsl(var(--primary))`. v4 stores a full color value. Do not mix the two forms in one project.

## Changing the theme

- **Pick colors in `oklch`.** It gives even perceived lightness across hues, so a palette stays consistent. `oklch(L C H)` means lightness 0-1, chroma, hue angle.
- **Change the radius with `--radius`.** Derived steps follow, so one edit rounds or squares the whole UI.
- **Set fonts in `@theme`.** `--font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;` then `font-sans` uses it. Load the font file with the framework's font tooling, not an unbounded `@import url(...)` in CSS.
- **Add a new token in three steps.** Define it in `:root` and `.dark`, map it in `@theme inline` (`--color-success: var(--success)`), then use `bg-success`.
- **Add extra themes with a data attribute.** Define `[data-theme="forest"] { --primary: ...; }` after `:root`; set the attribute on `<html>`.
- **Keep chart colors in tokens.** `--chart-1`..`--chart-5` let charts follow the theme and dark mode.

```css
:root { --success: oklch(0.62 0.17 150); --success-foreground: oklch(0.985 0 0); }
.dark { --success: oklch(0.7 0.17 150); }

@theme inline {
  --color-success: var(--success);
  --color-success-foreground: var(--success-foreground);
}
```

## Dark mode strategies

Pick one. The project's current one wins.

- **System preference only (`media`).** Tailwind v4's default `dark:` variant follows `prefers-color-scheme`. Zero JS, but users cannot override it. Fine for simple sites.
- **Class (`.dark` on `<html>`).** Needs `@custom-variant dark (&:where(.dark, .dark *));` (or shadcn's `&:is(.dark *)`). This is the shadcn default and supports a user toggle.
- **Data attribute.** `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));` with `data-theme="dark"` on `<html>`. Useful when several themes exist.
- **Three-way setting: light, dark, system.** Store the user's choice; apply `.dark` when it is `dark` or when it is `system` and the OS prefers dark.
- **Prefer variable overrides to `dark:` utilities.** If tokens switch in `.dark`, `bg-background` needs no `dark:` prefix. Use `dark:` only for one-off differences (for example a different shadow).
- **v3 difference.** In v3 the strategy was `darkMode: "class"` in `tailwind.config.js`. In v4 there is no such option; use `@custom-variant`.

## Wiring the toggle

- **Use `next-themes` in Next.js.** Wrap the app in `ThemeProvider` with `attribute="class"`, `defaultTheme="system"`, and `enableSystem`. Add `suppressHydrationWarning` to `<html>` because the library changes its class before React hydrates.
- **Avoid a flash of the wrong theme.** The class must be set before first paint. Libraries like `next-themes` inject a small inline script; if you hand-roll it, put the script in `<head>` and read `localStorage` plus `matchMedia`.
- **Vite or plain React/Vue: write a tiny helper.** Read the stored choice, fall back to `matchMedia("(prefers-color-scheme: dark)")`, toggle the class on `document.documentElement`, and persist the choice.
- **Set `color-scheme` so native UI matches.** `html { color-scheme: light; } .dark { color-scheme: dark; }` makes scrollbars and form controls follow the theme.
- **Render the toggle only after mount if it shows the current theme.** The server does not know the user's choice, so reading it during server render causes a mismatch.

```ts
function applyTheme(choice: "light" | "dark" | "system") {
  const dark =
    choice === "dark" ||
    (choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  localStorage.setItem("theme", choice);
}
```

## Dark mode design rules

- **Do not invert colors mechanically.** Pure black backgrounds with pure white text look harsh; shadcn uses near-black and near-white.
- **Lift surfaces with lightness, not shadows.** In dark mode, cards are slightly lighter than the page; shadows are barely visible.
- **Reduce chroma on large areas.** Saturated colors vibrate on dark backgrounds. Lighten the accent a little instead.
- **Recheck contrast in both themes.** A pair that passes in light can fail in dark. See `responsive-and-accessibility.md`.
- **Check images and icons.** Dark logos disappear on dark backgrounds; provide a variant or use `currentColor` SVGs.
- **Use `border-border` and `ring-ring` explicitly.** Tailwind v4's default border color is `currentColor`, which looks wrong if you forget the token.

## Design tokens beyond color

- **Tokenize spacing, radius, shadow, and type only when the design system defines them.** Use the default Tailwind scale until a real design requires custom values.
- **Override one value, not the whole scale.** `--spacing: 0.25rem;` (the default) controls every spacing utility; change it only for a deliberate density shift.
- **Define shadows as tokens.** `--shadow-card: 0 1px 3px rgb(0 0 0 / 0.1);` in `@theme` gives `shadow-card`; shadows can differ per theme if the variable is overridden in `.dark`.
- **Keep layout constants as plain variables.** `--header-height: 3.5rem;` in `:root` works in `calc()` and arbitrary values without being a utility.
- **Avoid theming everything.** Each token is a decision someone must maintain. Fixed values stay as utilities.
- **Share tokens with non-CSS code through variables.** JS (charts, canvas) can read them with `getComputedStyle(document.documentElement).getPropertyValue("--primary")`. Do not duplicate the values in JS.
- **Expose theme variables in v4.** Every `@theme` value is also emitted as a CSS variable, so `var(--color-brand)` works in plain CSS without `theme()`.

```css
@theme {
  --shadow-card: 0 1px 3px rgb(0 0 0 / 0.1);
  --text-lead: 1.25rem;
  --text-lead--line-height: 1.75rem;
}
:root { --header-height: 3.5rem; }
```

## Anti-patterns

- `bg-white dark:bg-gray-900` repeated everywhere -> `bg-background`.
- Two sources of truth (JS theme object plus CSS variables) -> variables only.
- Hex colors in components -> tokens.
- `@theme { --color-primary: var(--primary) }` without `inline` -> use `@theme inline`.
- Toggle component rendering its state during server render -> render after mount or use the library's pattern.
- A new `dark:` prefix on every element after changing tokens -> let the tokens switch.
- Mixing `hsl(var(--x))` with `oklch` tokens -> convert one way.

## Review checklist

- [ ] Components use semantic tokens, not palette colors or hex.
- [ ] Every surface token has a matching `-foreground`.
- [ ] `:root` and `.dark` define the same token names.
- [ ] `@theme inline` maps each token that components use.
- [ ] The `dark` variant matches the strategy the toggle uses.
- [ ] No flash of the wrong theme on first load.
- [ ] Contrast checked in light and dark.
- [ ] `color-scheme` set so native controls follow the theme.

## Sources

- Tailwind CSS: Dark mode — https://tailwindcss.com/docs/dark-mode
- Tailwind CSS: Theme variables — https://tailwindcss.com/docs/theme
- Tailwind CSS: Colors — https://tailwindcss.com/docs/colors
- shadcn/ui: Theming — https://ui.shadcn.com/docs/theming
- shadcn/ui: Dark mode — https://ui.shadcn.com/docs/dark-mode
- shadcn/ui: Tailwind v4 — https://ui.shadcn.com/docs/tailwind-v4
- next-themes — https://github.com/pacocoursey/next-themes
- MDN: color-scheme — https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme
