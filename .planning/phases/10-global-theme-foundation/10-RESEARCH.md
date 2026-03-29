# Phase 10: Global Theme Foundation - Research

**Researched:** 2026-03-29
**Domain:** CSS custom properties, Google Fonts (next/font), Tailwind v4, pseudo-element overlays
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Use **Press Start 2P** for all headings (h1/h2/h3), labels, badges, card names, buttons, filter chips — the primary display font
- **D-02:** Use **VT323** only for ASCII decorations, dividers, and topbar ASCII accents — not for UI chrome
- **D-03:** Use **Share Tech Mono** (or system monospace) for body/prose content: cwd paths, timestamps, terminal output
- **D-04:** Load all three fonts from **Google Fonts** (`preconnect` + stylesheet link in layout)
- **D-05:** Font sizes for P2P: h1=10px, h2=8px, h3/labels=7px — P2P is very small at these sizes by design
- **D-06:** Implement scanline as `body::before` pseudo-element — `position: fixed; inset: 0; pointer-events: none; z-index: 9999`
- **D-07:** Pattern: `repeating-linear-gradient(0deg, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)` — 4px stripe, 15% opacity on dark bands
- **D-08:** Add vignette via `body::after` — `radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.6) 100%)` at z-index 9998
- **D-09:** Both overlays are **static** (no animation, no scrolling scanbar)
- **D-10:** One ASCII divider on the main dashboard between the header and session list — format: `══╡ SESSIONS ╞══`
- **D-11:** ASCII decorations use **VT323** at 14px, color: `--teal-dim` (`#00a88a`), centered, non-selectable
- **D-12:** Implemented as **static JSX strings** — no generator component, no randomization
- **D-13:** `--teal-glow: 0 0 6px #00e5c0, 0 0 18px #00e5c0aa, 0 0 40px #00e5c044` / `--teal-glow-sm: 0 0 4px #00e5c0, 0 0 10px #00e5c066`
- **D-14:** State glow tokens: `--amber-glow`, `--green-glow`, `--red-glow` (declared now, consumed Phase 11)
- **D-15:** Full color palette as CSS custom properties (exact hex values locked)
- **D-16:** `.panel` corner bracket via CSS pseudo-elements — 8px L-shaped brackets in `--teal`
- **D-17:** `--radius: 0` globally — all elements sharp-cornered
- **D-18:** Phase 10 applies tokens + overlay + font imports to `globals.css` and `layout.tsx` only
- **D-19:** Individual component restyling is out of scope — Phase 11 and 12
- **D-20:** `.panel` base class is defined here as a reusable utility class for Phase 11–12

### Claude's Discretion

- Exact `@font-face` fallback stack
- Whether to use `next/font/google` vs raw `<link>` tag (either is fine — `next/font` preferred for perf)
- Tab title / `<title>` update to match cyberpunk aesthetic

### Deferred Ideas (OUT OF SCOPE)

- Session card sharp corners and neon border — Phase 11
- Status badge pixel style — Phase 11
- Glitch animation on session names — Phase 11
- Terminal header cyberpunk style — Phase 12
- xterm.js theme update — Phase 12
- Modal/input/button restyling — Phase 12
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| UI-01 | User sees a scanline overlay (CRT monitor effect) rendered across the entire app | `body::before` fixed pseudo-element with `repeating-linear-gradient` — exact CSS in UI-SPEC and mock. `pointer-events: none` ensures no interaction blocking. |
| UI-02 | User sees pixel/bitmap font (Press Start 2P or VT323) applied to all headings, labels, and buttons | `next/font/google` loads Press Start 2P + VT323 + Share Tech Mono; CSS vars `--font-pixel`, `--font-vt`, `--font-mono` applied via `@layer base` rules. |
| UI-03 | User sees neon glow teal/cyan borders and shadows around panels, cards, and interactive elements | `.panel` utility class with `box-shadow: var(--teal-glow-sm)` + `border: 1px solid var(--teal-dim)` + corner bracket pseudo-elements. |
| UI-04 | User sees ASCII art used as decorative dividers and section accents | Static JSX string `══╡ SESSIONS ╞══` inserted in `SessionDashboard.tsx` between header and session list; VT323 font + `--teal-dim` color. |
</phase_requirements>

---

## Summary

Phase 10 is a pure CSS/typography foundation phase — no new npm packages, no logic changes, no new components. All three deliverable files are identified and understood: `globals.css`, `layout.tsx`, and `SessionDashboard.tsx`.

The canonical visual reference `.planning/mock-ui-v1.2.html` contains the exact CSS values for every token, overlay, and typography rule. The UI-SPEC at `10-UI-SPEC.md` has transcribed and verified all values against the mock. The implementation is a mechanical translation of those values into the project's Tailwind v4 `@layer base` pattern.

The key technical concern is `next/font/google` integration — the correct import syntax for three simultaneous Google Fonts in Next.js 16, and how to expose the resulting CSS variable names to `globals.css` rules. The secondary concern is Tailwind v4's `@layer base` token scoping — new cyberpunk tokens must coexist with shadcn's existing oklch vars without breaking shadcn component styles.

**Primary recommendation:** Write all CSS tokens into the `.dark` block in `globals.css` (extending the existing pattern), use `next/font/google` for font loading with `variable` option to expose CSS vars, and add the ASCII divider as a single static JSX element in `SessionDashboard.tsx`.

---

## Standard Stack

### Core (already installed — no new packages needed)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | ^16.2.1 | Framework — `next/font/google` built-in | Font loading is native to Next.js; no additional package needed |
| Tailwind CSS v4 | installed | CSS framework | Already configured with `@import "tailwindcss"` style; tokens go in `@layer base` |
| shadcn/ui (zinc/dark) | installed | Component system | Already initialized; `--radius` override must not break Radix component sizing |

**No new packages are required for Phase 10.** All capabilities come from existing stack.

### Font Loading Pattern

`next/font/google` is the locked approach (D-04, UI-SPEC). In Next.js 16, the import syntax for multiple fonts:

```typescript
// Source: Next.js 16 docs — next/font/google
import { Press_Start_2P, VT323, Share_Tech_Mono } from 'next/font/google'

const pressStart2P = Press_Start_2P({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-pixel',
  display: 'swap',
})

const vt323 = VT323({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-vt',
  display: 'swap',
})

const shareTechMono = Share_Tech_Mono({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
})
```

Then spread `className` on `<body>`:
```tsx
<body className={`${pressStart2P.variable} ${vt323.variable} ${shareTechMono.variable} bg-background text-foreground antialiased`}>
```

This injects CSS variables `--font-pixel`, `--font-vt`, `--font-mono` onto `<body>`, making them available to `globals.css` rules. The existing `bg-background text-foreground antialiased` classes are preserved.

**Version verification:** `next/font/google` is bundled with Next.js — no separate version. Next.js ^16.2.1 (confirmed in package.json) includes this API.

### Installation

No new packages needed. Phase 10 is configuration and CSS only.

---

## Architecture Patterns

### File Touch Map

Phase 10 touches exactly 3 files (per D-18 through D-20 and UI-SPEC Scope Boundary):

```
apps/web/src/app/globals.css         ← CSS custom properties + overlays + .panel
apps/web/src/app/layout.tsx          ← next/font imports + body className
apps/web/src/components/SessionDashboard.tsx  ← ASCII divider JSX
```

### Pattern 1: Tailwind v4 Token Extension

**What:** Add cyberpunk CSS custom properties inside the existing `.dark` block in `@layer base`. Tailwind v4 uses CSS-native custom properties — no `tailwind.config.js` needed.

**When to use:** Whenever adding design tokens that apply globally to the dark theme.

**Correct approach — extend `.dark`, do not replace it:**
```css
/* Source: existing globals.css pattern */
@layer base {
  .dark {
    /* existing shadcn oklch vars stay untouched above this line */

    /* Cyberpunk palette */
    --teal:          #00e5c0;
    --teal-dim:      #00a88a;
    --teal-dark:     #003d32;
    --bg:            #07080f;
    --bg-panel:      #0c0e18;
    --bg-card:       #0f1120;
    --text:          #c0ffe8;
    --text-dim:      #6699aa;
    --amber:         #ffb700;
    --red:           #ff2255;
    --green:         #39ff7a;
    --gray:          #334;

    /* Glow tokens */
    --teal-glow:     0 0 6px #00e5c0, 0 0 18px #00e5c0aa, 0 0 40px #00e5c044;
    --teal-glow-sm:  0 0 4px #00e5c0, 0 0 10px #00e5c066;
    --amber-glow:    0 0 6px #ffb700, 0 0 18px #ffb700aa;
    --green-glow:    0 0 6px #39ff7a, 0 0 18px #39ff7a88;
    --red-glow:      0 0 6px #ff2255, 0 0 18px #ff225588;

    /* Override shadcn radius — sharp corners globally */
    --radius: 0;
  }
}
```

**Critical:** `--radius: 0` goes inside `.dark`, not `:root`. The existing `:root` has `--radius: 0.625rem` which is fine to leave — shadcn components always operate in `.dark` context (html has `class="dark"`).

### Pattern 2: Scanline + Vignette Overlays

**What:** `body::before` (scanline) and `body::after` (vignette) as fixed pseudo-elements — both `pointer-events: none` so they never block interactions.

**Critical z-index consideration:** z-index 9999 (scanline) and 9998 (vignette) sit above all application content. This is intentional — they render on top of modals, dropdowns, everything. The `pointer-events: none` means they are visually above but interactively invisible.

**Where it goes:** A new `@layer base` block after the existing ones, or added to the existing second `@layer base` block:

```css
/* Source: mock-ui-v1.2.html lines 56–79 + CONTEXT.md D-06 to D-09 */
@layer base {
  body::before {
    content: '';
    position: fixed;
    inset: 0;
    z-index: 9999;
    pointer-events: none;
    background: repeating-linear-gradient(
      0deg,
      transparent 2px,
      rgba(0, 0, 0, 0.15) 2px,
      rgba(0, 0, 0, 0.15) 4px
    );
  }

  body::after {
    content: '';
    position: fixed;
    inset: 0;
    z-index: 9998;
    pointer-events: none;
    background: radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.6) 100%);
  }
}
```

### Pattern 3: `.panel` Utility Class

**What:** A non-Tailwind CSS utility class defined in `@layer components` (or `@layer base`) that Phase 11–12 apply to panel/card elements.

**Where it goes:** `globals.css` in a new `@layer components` block:

```css
/* Source: mock-ui-v1.2.html lines 133–151 + CONTEXT.md D-16, D-20 */
@layer components {
  .panel {
    background: var(--bg-panel);
    border: 1px solid var(--teal-dim);
    box-shadow: var(--teal-glow-sm), inset 0 0 20px rgba(0, 229, 192, 0.03);
    position: relative;
  }

  .panel::before,
  .panel::after {
    content: '';
    position: absolute;
    width: 8px;
    height: 8px;
    border-color: var(--teal);
    border-style: solid;
    z-index: 1;
  }

  .panel::before {
    top: -1px;
    left: -1px;
    border-width: 2px 0 0 2px;
  }

  .panel::after {
    bottom: -1px;
    right: -1px;
    border-width: 0 2px 2px 0;
  }
}
```

### Pattern 4: Typography Base Rules

**What:** CSS rules that assign the font families via CSS vars. These must be inside `@layer base` so they apply globally without fighting specificity.

```css
/* Source: mock-ui-v1.2.html lines 124–129 + CONTEXT.md D-01 to D-05 */
@layer base {
  body {
    font-family: var(--font-mono), 'Courier New', Courier, monospace;
    font-size: 14px;
    line-height: 1.6;
    background-color: var(--bg);
    color: var(--text);
  }

  h1, h2, h3, .pixel {
    font-family: var(--font-pixel), 'Courier New', monospace;
  }

  h1 { font-size: 10px; letter-spacing: 0.08em; }
  h2 { font-size: 8px;  letter-spacing: 0.05em; }
  h3 { font-size: 7px;  letter-spacing: 0.05em; }

  .vt, .ascii-divider {
    font-family: var(--font-vt), 'Courier New', monospace;
  }
}
```

Note: The existing `body` rule in `globals.css` uses `background-color: var(--background)` and `color: var(--foreground)`. The new rules use `--bg` and `--text`. Since these are in the same `@layer base`, the last declaration wins by source order — place the cyberpunk rules after the existing shadcn body rule.

### Pattern 5: ASCII Divider JSX

**What:** A single static JSX element in `SessionDashboard.tsx` between the header section and the session list.

```tsx
{/* Source: CONTEXT.md D-10 to D-12; UI-SPEC ASCII Decoration section */}
<div
  className="ascii-divider"
  aria-hidden="true"
>
  ══╡ SESSIONS ╞══
</div>
```

The `.ascii-divider` class comes from `globals.css`:
```css
.ascii-divider {
  font-family: var(--font-vt), 'Courier New', monospace;
  font-size: 14px;
  color: var(--teal-dim);
  text-align: center;
  padding: 4px 0;
  letter-spacing: 1px;
  user-select: none;
}
```

### Anti-Patterns to Avoid

- **Do not add cyberpunk tokens to `:root`** — the app is always dark mode (`html.dark`). Tokens only in `.dark` block.
- **Do not replace shadcn oklch vars** — only append new cyberpunk vars and override `--radius`. Replacing will break shadcn component styles.
- **Do not use inline styles for glow** — must be CSS custom properties so Phase 11 can reference them by name.
- **Do not add `@layer base` body rules that duplicate the existing ones** — extend them by placing new rules after; last rule wins in same layer.
- **Do not use CSS animations on scanline overlay** — D-09 says static only. Removing the `scanbar` animation from mock (it's defined but not applied to `body::before`).
- **Do not add font-family CSS vars to `:root`** — they come from `next/font`'s `variable` option injected on `<body>`; they are available on `body` and all descendants.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Google Font loading | Manual `<link>` tags with preconnect | `next/font/google` | Automatic font-display, subset optimization, self-hosting for performance; zero CLS |
| CSS variable tokens | Hardcoded hex in component classNames | `var(--teal-glow-sm)` etc. | Phase 11/12 need to reference tokens by name; inline values cannot be reused |
| ASCII divider component | Generator function / randomizer | Static JSX string | D-12 is explicit: no generator, no randomization |

**Key insight:** This entire phase is CSS authoring — the primary risk is incorrect layering order (shadcn vars broken), not missing capabilities.

---

## Common Pitfalls

### Pitfall 1: `next/font` Variable Not Available in CSS

**What goes wrong:** Font CSS variable (`--font-pixel`) is defined but `body` doesn't have the `variable` className applied, so `var(--font-pixel)` resolves to nothing and the browser falls back to the system default.

**Why it happens:** `next/font/google` only injects the CSS variable when the object's `.variable` (a hashed className) is present on a DOM element. If the className is omitted from `<body>`, the variable is never declared.

**How to avoid:** Always spread all three `.variable` classNames on `<body>` in `layout.tsx`. Verify in DevTools that `--font-pixel`, `--font-vt`, `--font-mono` appear in the computed styles for `body`.

**Warning signs:** Press Start 2P not loading; fallback monospace visible; `var(--font-pixel)` computes to empty string in DevTools.

### Pitfall 2: Scanline Overlay Blocking Interactions

**What goes wrong:** Click events on buttons, modals, or the xterm terminal are absorbed by the scanline pseudo-element.

**Why it happens:** `pointer-events` defaults to `auto` — forgetting `pointer-events: none` on `body::before` and `body::after`.

**How to avoid:** Both `body::before` and `body::after` must have `pointer-events: none`. Verify by clicking interactive elements in the UI after applying.

**Warning signs:** Buttons unresponsive; xterm terminal not receiving keyboard input.

### Pitfall 3: `--radius: 0` Breaking Shadcn Components

**What goes wrong:** Shadcn buttons, dialogs, popovers render with broken visual geometry because the `cn()` utility references `--radius` for rounded-* utilities.

**Why it happens:** Shadcn generates inline style references to `--radius` via `calc(var(--radius) - 2px)` etc. Setting `--radius: 0` makes all these expressions evaluate to negative px or `0` — which is actually fine visually (sharp corners), but can cause `calc()` issues if the value is empty.

**How to avoid:** Set `--radius: 0` — zero is a valid CSS length and `calc(0 - 2px) = -2px` which CSS clamps to `0` for `border-radius`. This is acceptable behavior for the cyberpunk aesthetic. Verify in DevTools that shadcn dialogs and popovers still render without CSS errors.

**Warning signs:** CSS parsing errors in browser console; elements with visually broken shapes.

### Pitfall 4: `body` Color Token Conflict

**What goes wrong:** The existing `body` rule uses `background-color: var(--background)` (oklch dark value) while the new cyberpunk rule uses `var(--bg)` (`#07080f`). If both are in the same `@layer base`, the last one wins — but if they land in different layers, specificity fights occur.

**Why it happens:** Tailwind v4 `@layer base` does not auto-merge; declarations are order-dependent.

**How to avoid:** Place all new cyberpunk body rules in the same `@layer base` block, after the existing shadcn body rule. The new `background-color: var(--bg)` will override `var(--background)` by source order, which is the desired outcome.

**Warning signs:** Background is the shadcn dark oklch color (`~#252525`) instead of `#07080f`; text is white instead of `#c0ffe8`.

### Pitfall 5: Tailwind v4 and `@layer components` vs `@layer base`

**What goes wrong:** `.panel` class defined in `@layer base` gets lower specificity than Tailwind utilities, causing utility-class overrides to unexpectedly win.

**Why it happens:** In Tailwind v4, `@layer base` is for element resets/defaults, `@layer components` is for component classes. Component classes in `@layer base` can be overridden unexpectedly.

**How to avoid:** Define `.panel`, `.ascii-divider`, `.pixel`, and `.vt` helper classes in `@layer components`.

**Warning signs:** `.panel` border-color overridden by an arbitrary `border-teal-*` utility on the same element.

---

## Code Examples

### Complete `next/font` Integration (layout.tsx)

```typescript
// Source: Next.js 16 docs — next/font/google API
import { Press_Start_2P, VT323, Share_Tech_Mono } from 'next/font/google'

const pressStart2P = Press_Start_2P({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-pixel',
  display: 'swap',
})

const vt323 = VT323({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-vt',
  display: 'swap',
})

const shareTechMono = Share_Tech_Mono({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
})

// In RootLayout:
<body className={`${pressStart2P.variable} ${vt323.variable} ${shareTechMono.variable} bg-background text-foreground antialiased`}>
```

### Complete `.dark` Token Block (globals.css addition)

```css
/* Source: mock-ui-v1.2.html :root block; CONTEXT.md D-13 to D-17 */
/* Append inside the existing .dark { } block */

/* Cyberpunk color palette */
--teal:         #00e5c0;
--teal-dim:     #00a88a;
--teal-dark:    #003d32;
--bg:           #07080f;
--bg-panel:     #0c0e18;
--bg-card:      #0f1120;
--text:         #c0ffe8;
--text-dim:     #6699aa;
--amber:        #ffb700;
--red:          #ff2255;
--green:        #39ff7a;
--gray:         #334;

/* Glow tokens */
--teal-glow:    0 0 6px #00e5c0, 0 0 18px #00e5c0aa, 0 0 40px #00e5c044;
--teal-glow-sm: 0 0 4px #00e5c0, 0 0 10px #00e5c066;
--amber-glow:   0 0 6px #ffb700, 0 0 18px #ffb700aa;
--green-glow:   0 0 6px #39ff7a, 0 0 18px #39ff7a88;
--red-glow:     0 0 6px #ff2255, 0 0 18px #ff225588;

/* Sharp corners globally */
--radius: 0;
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `xterm` (unscoped) | `@xterm/xterm` | v5.4.0 (2023) | Not relevant to Phase 10 — for awareness |
| `tailwind.config.js` custom properties | `@layer base` CSS vars in v4 | Tailwind v4 (2024) | Phase 10 uses the v4 pattern — no config file needed |
| Google Fonts `<link>` tag | `next/font/google` | Next.js 13+ | Self-hosted fonts, zero layout shift, built into Next.js |

**Deprecated/outdated:**
- Raw `<link rel="stylesheet" href="https://fonts.googleapis.com">` in Next.js: works but loses self-hosting perf benefits. UI-SPEC prefers `next/font/google`.

---

## Open Questions

1. **Font variable naming conflict with shadcn**
   - What we know: `next/font` injects `--font-pixel`, `--font-vt`, `--font-mono` as CSS vars
   - What's unclear: Whether shadcn uses any of these variable names internally
   - Recommendation: Shadcn uses `--font-sans`, `--font-mono` (yes, `--font-mono` is a shadcn variable). This means the `--font-mono` var from `next/font` will override shadcn's `--font-mono`. This is intentional — Share Tech Mono should be the monospace font. Verify no shadcn component relies on `--font-mono` for non-monospace rendering.

2. **`body` background color after applying `var(--bg)`**
   - What we know: Existing body rule uses `bg-background` Tailwind class (= `var(--background)`); new CSS rule sets `background-color: var(--bg)`
   - What's unclear: Whether the Tailwind utility class or the `@layer base` rule wins
   - Recommendation: In Tailwind v4, `@layer base` rules and utility classes interact by specificity. A utility class (`bg-background`) has lower cascade layer precedence than explicit CSS in `@layer base` if Tailwind utilities are in `@layer utilities`. The `@layer base` cyberpunk rule will win. Alternatively, remove `bg-background` from `<body>` className in `layout.tsx` since the new CSS rule covers it.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest + jsdom + @vitejs/plugin-react |
| Config file | `apps/web/vitest.config.ts` |
| Quick run command | `pnpm --filter web test --run` |
| Full suite command | `pnpm --filter web test --run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| UI-01 | Scanline overlay rendered across full viewport | manual-only | visual inspection | N/A |
| UI-02 | Pixel font applied to headings/labels/buttons | manual-only | visual inspection | N/A |
| UI-03 | Neon glow borders visible on panels | manual-only | visual inspection | N/A |
| UI-04 | ASCII divider present in SessionDashboard | unit | `pnpm --filter web test --run SessionDashboard` | ❌ Wave 0 |

**Manual-only justification (UI-01, UI-02, UI-03):** CSS rendering, font loading, and visual effects (box-shadow, overlay gradients) cannot be verified by jsdom — jsdom does not render fonts or compute visual compositing. These require browser visual inspection.

**UI-04 (ASCII divider)** is testable: confirm the static string `══╡ SESSIONS ╞══` is present in the rendered output of `SessionDashboard`.

### Sampling Rate

- **Per task commit:** `pnpm --filter web test --run` (existing tests must remain green)
- **Per wave merge:** `pnpm --filter web test --run`
- **Phase gate:** Full suite green + visual inspection before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `apps/web/src/__tests__/SessionDashboard.test.tsx` — covers UI-04 (ASCII divider presence check)

---

## Sources

### Primary (HIGH confidence)
- `apps/web/src/app/globals.css` — current Tailwind v4 token structure, existing `.dark` block, existing body rules
- `apps/web/src/app/layout.tsx` — current layout structure, `className="dark"` on `<html>`, existing `<head>` contents
- `.planning/mock-ui-v1.2.html` — canonical visual reference, exact CSS values for all tokens (user-approved)
- `.planning/phases/10-global-theme-foundation/10-UI-SPEC.md` — verified design contract transcribed from mock
- `.planning/phases/10-global-theme-foundation/10-CONTEXT.md` — locked decisions D-01 through D-20
- `apps/web/vitest.config.ts` — test framework configuration

### Secondary (MEDIUM confidence)
- Next.js 16 `next/font/google` API — import syntax and `variable` option pattern (well-established since Next.js 13, stable in v16)
- Tailwind v4 `@layer components` vs `@layer base` semantics — CSS cascade layer behavior is CSS-standard, behavior confirmed by Tailwind v4 migration docs

### Tertiary (LOW confidence — not needed, all info from codebase)
- None required

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; all from existing codebase
- Architecture: HIGH — exact file targets identified, CSS patterns from approved mock
- Pitfalls: HIGH — derived from codebase inspection (existing token patterns, layer structure)
- Test map: HIGH for unit test; HIGH for manual-only designation (jsdom limitation is factual)

**Research date:** 2026-03-29
**Valid until:** 2026-04-28 (stable domain — CSS, Next.js font loading)
