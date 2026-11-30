# One-page style file

You can't install taste from a skill. When you aren't building a full design system from scratch (`playbook/design-system.md`), separate **parts** from **look**:

- **Parts:** pull working components from the library the app already uses (shadcn/ui, Radix, Base UI, Tailwind, etc.). Accessibility, keyboard behaviour and focus states come for free.
- **Look:** write one page (`style.md`) from three real references you picked yourself, then make the agent replace every default token *before* placing a single component.

Keep this file to one page. Every line is a rule or a value.

---

## Template (`style.md`)

```markdown
# Style: <product name>

## References (in words — the agent does not see the images)

Pick 3 references (print, packaging, editorial, signage or shipped products —
e.g. Fonts In Use, Are.na, Siteinspire, or real objects from the subject's world).
Write 3–5 lines per reference on how it handles space, type and contrast, plus what to leave.
Describing them in words stops the agent from cloning a layout or a brand.

1. **<Reference 1>**
   - Space: <margins, density, rhythm, how groups separate>
   - Type: <scale jump, weight contrast, casing, alignment>
   - Contrast: <ground vs. ink, border strength, where colour sits>
   - Leave: <what belongs to their brand, not ours>

2. **<Reference 2>**
   - Space: …
   - Type: …
   - Contrast: …
   - Leave: …

3. **<Reference 3>**
   - Space: …
   - Type: …
   - Contrast: …
   - Leave: …

## Tokens (replace library defaults before placing components)

- **Typeface:** <1 face (or 1 + mono for tabular/code only)>, <rejected alternatives>
- **Ground / surface / ink / muted:** `<hex>`, `<hex>`, `<hex>`, `<hex>`
- **Accent & job:** `<hex>` — used only for <one structural role, e.g. primary action and active state>
- **Radius:** `<value>` on controls, `<value>` on containers (at most 2–3 values)
- **Borders & elevation:** <e.g. 1px hairline `#…`, no drop shadows>
- **Spacing unit:** `<4px or 8px>`, body measure `<60–72ch>`

## Refusals

- One typeface (plus mono only for code or tabular numbers)
- One accent colour with one meaning
- No boxed card grids where a list, table or unboxed column works
- No two-button hero stack
- <add 1–2 refusals specific to this product>
```

---

## Build loop

Hand `style.md` and `rules/anti-slop.md` to the agent and run this order:

1. **Re-skin first.** Pull the components you need, then replace every default token in the theme file (font, colour, radius, shadow, spacing) with the values in `style.md` before laying out any screen. Never leave stock preset tokens in place (`tells check` flags untouched shadcn/ui theme variables with `stock-theme`).
2. **Spec the layout in words first.** Write the screen structure, reading order and real copy in plain text before writing JSX or HTML.
3. **Build and audit.** Implement the screen with real content, then run:
   ```sh
   tells check <paths>
   tells render <files or URLs>
   ```
   Fix every error (or justify an exception with `tells-ok: <rule-id> <reason>`).
4. **Screenshot and diff against the library default.** Capture 1440, 960 and 390px, open the images, and list **5 things in the screenshot that a default page from this library also has**.
5. **Apply the removal test before changing anything.** Not every shared trait is a defect — standard table headers, clear focus rings and predictable button placement help people work.
   - Change untouched defaults (stock grey borders, generic card grids, unedited radii, template hero stacks).
   - Keep working conventions.
   - **Never bolt on novelty chrome** (fake viewfinder HUDs, decorative telemetry, dither borders, floating badges) just to shrink the list. Re-run `tells check` and `tells render` after each pass.
