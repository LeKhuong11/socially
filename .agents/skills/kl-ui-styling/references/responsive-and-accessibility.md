# Responsive design and accessibility (Tailwind CSS v4)

Read this when: building a layout that must work on small and large screens, adding container queries, styling focus states, checking color contrast, or handling reduced motion. The project's existing breakpoints and patterns win.

## Mobile-first breakpoints

- **Write the base classes for the smallest screen.** Unprefixed utilities apply everywhere; `sm:` `md:` `lg:` `xl:` `2xl:` apply at that width and above (`min-width`).
- **Never use `sm:` to mean "on mobile".** It means "640px and up". Put mobile styles unprefixed and override upward.
- **Default breakpoints.** `sm` 40rem (640px), `md` 48rem (768px), `lg` 64rem (1024px), `xl` 80rem (1280px), `2xl` 96rem (1536px).
- **Add a custom breakpoint with `@theme`.** `--breakpoint-3xl: 120rem;` creates `3xl:`. In v3 this was `theme.extend.screens`.
- **Limit a style to a range with `max-*`.** `md:max-xl:hidden` applies only between `md` and `xl`. `max-md:` applies below `md`.
- **Use arbitrary breakpoints sparingly.** `min-[900px]:grid-cols-3` is fine for one oddity; a repeated one deserves a theme breakpoint.
- **Test at three widths.** 375px (phone), 768px (tablet), 1280px (desktop). Also resize slowly; bugs hide between breakpoints.

```html
<!-- One column on phones, two on tablets, three on desktops -->
<ul class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
  <li class="rounded-lg border p-4">...</li>
</ul>
```

## Fluid layout

- **Prefer flexible layouts to many breakpoints.** `grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]` adapts without any variant.
- **Constrain reading width.** `max-w-prose` for text, `container mx-auto px-4` for page content. In v4 `container` has no automatic centering or padding; add `mx-auto px-4` yourself or define a `@utility container`.
- **Use `dvh` for full-height mobile layouts.** `min-h-dvh` follows the visible viewport on mobile browsers; `h-screen` can hide content behind the address bar.
- **Let content wrap.** `flex-wrap`, `min-w-0` on flex children that hold long text, and `truncate` or `line-clamp-*` for known overflow.
- **Use responsive type with care.** `text-sm md:text-base` is enough for most UIs. Avoid fluid `clamp()` unless the design asks for it.
- **Hide content only when it is truly redundant.** `hidden md:block` removes content for small screens; make sure phone users still reach the feature.
- **Keep tap targets large.** Interactive elements should be at least 24x24 CSS pixels (WCAG 2.2 minimum) and ideally 44x44 on touch screens.

## Container queries

- **Use container queries for components that live in different widths.** A card in a sidebar and in a main column should react to its own container, not the viewport.
- **v4 has them built in.** Mark the parent with `@container` and use `@sm:`, `@md:`, `@lg:` on children. In v3 this needed the `@tailwindcss/container-queries` plugin.
- **Name a container when nesting.** `@container/card` on the parent and `@md/card:flex-row` on a child avoid ambiguity.
- **Use `@max-*` for upper limits.** `@max-md:hidden`.
- **Fall back to viewport breakpoints for page-level layout.** Container queries are for components, not for the page shell.

```html
<div class="@container">
  <div class="flex flex-col gap-2 @md:flex-row @md:items-center">
    <img class="size-16 rounded-md" src="/avatar.png" alt="" />
    <p class="text-sm">Resizes with its parent, not the screen.</p>
  </div>
</div>
```

## Focus states

- **Keep a visible focus indicator on every interactive element.** Keyboard users rely on it (WCAG 2.4.7).
- **Use `focus-visible:` instead of `focus:`.** It shows the ring for keyboard focus and hides it for most mouse clicks.
- **Never remove an outline without a replacement.** In v4, use `outline-hidden` (not `outline-none`) together with a ring, so forced-colors mode still shows a visible outline.
- **Make the indicator contrast with its surroundings.** The shadcn pattern is `focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:border-ring`. Check it on both light and dark backgrounds.
- **Do not let sticky headers cover focused elements.** WCAG 2.2 (2.4.11) requires a focused element not to be fully hidden; add `scroll-mt-*` to anchors and focus targets.
- **Use `focus-within:` for composite controls.** It highlights a wrapper when any child has focus.
- **Do not trap focus.** Dialogs trap focus on purpose and return it on close; other widgets must not.
- **Keep the DOM order logical.** Reordering with `order-*` or `flex-row-reverse` changes the visual order, not the tab order. Do not use it to reshuffle meaningful content.

```html
<button
  class="rounded-md bg-primary px-4 py-2 text-primary-foreground outline-hidden
         focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
>
  Save
</button>
```

## Contrast and color

- **Meet WCAG AA.** Normal text needs at least 4.5:1 against its background; large text (18pt, or 14pt bold) and UI component boundaries need 3:1.
- **Check token pairs, not single colors.** `text-muted-foreground` on `bg-background` and on `bg-card`, in light and dark.
- **Do not rely on color alone.** Errors need text or an icon too, not just a red border; links inside text need an underline or another cue.
- **Check placeholder, disabled, and ghost states.** They are the most common contrast failures. Disabled controls are exempt from the rule, but readable text still helps.
- **Verify with a tool.** Browser devtools show the contrast ratio; the WebAIM contrast checker works for quick pairs. Automated checks catch only part of the problems.
- **Support forced colors.** `forced-colors:` lets you adjust styles in Windows High Contrast; avoid relying on background color alone to show state (for example a selected tab).
- **Offer more contrast when asked.** `contrast-more:` targets users who ask for higher contrast; use it for borders on subtle surfaces.

## Reduced motion

- **Respect `prefers-reduced-motion`.** Use `motion-safe:` to add animation only when allowed, or `motion-reduce:` to remove it.
- **Prefer `motion-safe:` for decorative animation.** `motion-safe:animate-spin` never runs for users who opted out.
- **Keep essential feedback without motion.** A spinner can become a static text label; do not remove the loading signal itself.
- **Avoid large parallax, auto-playing carousels, and flashing.** They can cause motion sickness or seizures; never flash more than three times per second.
- **Keep transitions short and subtle.** `transition-colors duration-150` is enough for hover and focus.

```html
<div class="motion-safe:animate-pulse motion-reduce:opacity-70">Loading</div>
<a class="transition-transform motion-reduce:transition-none hover:scale-105">Card</a>
```

## Semantics and labels

- **Use the right element.** `<button>` for actions, `<a href>` for navigation, `<nav>`, `<main>`, `<header>`, and heading levels in order. Styling a `div` as a button loses keyboard and screen reader support.
- **Give icon-only buttons an accessible name.** `aria-label="Close"`; mark purely decorative icons `aria-hidden="true"`.
- **Use `sr-only` for text that is only for assistive tech.** Use `not-sr-only` to bring it back at a breakpoint or on focus.
- **Add a skip link.** `sr-only focus:not-sr-only` on the first link lets keyboard users jump past navigation.
- **Pair every input with a label.** `<Label htmlFor>` or a wrapping `<label>`; placeholders are not labels.
- **Reflect state in ARIA and style from it.** `aria-expanded`, `aria-current`, `aria-invalid`, and `data-[state=...]` variants keep style and semantics in sync.
- **Set `alt` text.** Describe informative images; use `alt=""` for decorative ones.
- **Do not zoom-lock.** Never set `maximum-scale=1` or `user-scalable=no` in the viewport meta tag; use `rem`-based sizes so text can scale.

```html
<a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2
   focus:rounded-md focus:bg-background focus:px-3 focus:py-2">Skip to content</a>
<button aria-label="Close dialog" class="size-8"><XIcon aria-hidden="true" /></button>
```

## Responsive patterns that hold up

- **Stack on mobile, row on desktop.** `flex flex-col gap-4 md:flex-row` is the base of most layouts.
- **Collapse navigation on small screens.** Use a `Sheet` or menu button below `md`, and a visible `nav` above. Keep one source of links.
- **Make tables scroll, not squish.** Wrap in `overflow-x-auto`, or turn rows into cards below `md`.
- **Use `aspect-video` or `aspect-square` for media.** It reserves space and avoids layout shift.
- **Serve images at a size that fits.** Use `w-full h-auto` with `srcset` or the framework's image component; do not ship desktop images to phones.
- **Use `hover:` safely.** Touch devices have no hover; v4 applies `hover:` only on devices that support hover, but never hide required actions behind it.
- **Use `print:` for print styles.** Hide navigation with `print:hidden` when the page is likely to be printed.
- **Respect safe areas.** On notched phones, add `pb-[env(safe-area-inset-bottom)]` to fixed bottom bars.

```html
<div class="overflow-x-auto">
  <table class="w-full min-w-[40rem] text-sm">...</table>
</div>
<nav class="fixed inset-x-0 bottom-0 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
  ...
</nav>
```

## Anti-patterns

- `sm:` used for "mobile" styles -> unprefixed base classes.
- `outline-none` with no ring -> `outline-hidden` plus `focus-visible:ring-*`.
- `h-screen` for a mobile full-page layout -> `min-h-dvh`.
- A clickable `div` -> a `button` or `a`.
- Gray text on gray surfaces that "looks fine" -> measure the ratio.
- Animations with no reduced-motion variant -> `motion-safe:` or `motion-reduce:`.
- Viewport breakpoints for a component that appears in several containers -> container queries.
- Placeholder as the only label -> a real `Label`.
- Tiny icon buttons on touch screens -> at least 24px, ideally 44px targets.

## Review checklist

- [ ] Layout works at 375px, 768px, and 1280px; no horizontal scroll.
- [ ] Base classes are mobile; larger breakpoints only add or override.
- [ ] Every interactive element shows a visible focus indicator and works by keyboard.
- [ ] Text contrast is at least 4.5:1 (3:1 for large text and UI boundaries) in light and dark.
- [ ] Meaning is not carried by color alone.
- [ ] Animations respect `prefers-reduced-motion`.
- [ ] Icon-only controls have an accessible name; form fields have labels.
- [ ] Headings and landmarks are in a sensible order.

## Sources

- Tailwind CSS: Responsive design — https://tailwindcss.com/docs/responsive-design
- Tailwind CSS: Hover, focus, and other states — https://tailwindcss.com/docs/hover-focus-and-other-states
- Tailwind CSS: Upgrade guide — https://tailwindcss.com/docs/upgrade-guide
- Tailwind CSS: Screen readers — https://tailwindcss.com/docs/display#screen-reader-only
- WCAG 2.2 quick reference — https://www.w3.org/WAI/WCAG22/quickref/
- MDN: prefers-reduced-motion — https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
- MDN: CSS container queries — https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries
- WebAIM contrast checker — https://webaim.org/resources/contrastchecker/
