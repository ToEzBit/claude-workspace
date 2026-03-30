# Phase 11: Dashboard Cyberpunk Styling - Research

**Researched:** 2026-03-30
**Domain:** CSS animation, custom React components, Tailwind CSS v4, shadcn replacement
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Replace current rounded shadcn card style entirely — apply `.session-card` CSS class matching the mock exactly
- **D-02:** Card uses `background: var(--bg-card)`, `border: 1px solid var(--teal-dim)`, no border-radius, corner brackets via `::before`/`::after` pseudo-elements (6px, 1px border, teal color)
- **D-03:** Hover state: `border-color: var(--teal)`, `box-shadow: var(--teal-glow-sm)`, `background: #111528`
- **D-04:** "Active" card = `status === 'working'` — these cards get `box-shadow: var(--teal-glow)` (full, persistent), `background: #0d1625`
- **D-05:** `glitch-subtle` animation applies **only** to `status === 'working'` session names — idle/waiting/closed have no glitch
- **D-06:** Glitch targets the card name element (currently rendered by `InlineNameEditor`) — animation runs 5s infinite
- **D-07:** `glitch-subtle` keyframes: `clip-path` jitter at 91–93% of cycle — already defined in mock, add to `globals.css`
- **D-08:** Replace shadcn `Badge` component entirely — rewrite `StatusBadge.tsx` as custom `<span>` implementation
- **D-09:** Badge: pixel font (`--font-pixel`) at 6px, `border: 1px solid currentColor`, dot indicator (`5×5px`, `border-radius: 50%`, `background: currentColor`)
- **D-10:** Per-state colors and animations:
  - `idle`: color `var(--teal)`, border `var(--teal-dim)`, bg `rgba(0,229,192,0.08)`, dot `box-shadow: 0 0 4px var(--teal)`
  - `working`: color `var(--green)`, border `#1d7a3c`, bg `rgba(57,255,122,0.08)`, dot `animation: pulse-glow 1s infinite`
  - `waiting`: color `var(--amber)`, border `#7a5500`, bg `rgba(255,183,0,0.08)`, badge `animation: pulse-amber 1.5s infinite`, dot `box-shadow: var(--amber-glow)`
  - `closed`: color `var(--gray)`, border `#334`, bg `rgba(51,51,68,0.4)`, no animation
- **D-11:** ExternalLink and Trash2 icon buttons: default `var(--teal-dim)`, hover `var(--teal)` + `text-shadow: 0 0 6px var(--teal)`
- **D-12:** Trash2 button hover uses `var(--red)` + `text-shadow: 0 0 6px var(--red)` (destructive action)
- **D-13:** Add `glitch-subtle` keyframes (from mock) to `globals.css`
- **D-14:** Add `pulse-glow` and `pulse-amber` keyframes (from mock) to `globals.css`

### Claude's Discretion
- Whether to extract `.session-card` as a CSS class in `globals.css @layer components` or use Tailwind arbitrary values inline
- Exact Tailwind class composition for the card if using utilities
- Whether `InlineNameEditor` gets the glitch class applied via a wrapper or directly on its container

### Deferred Ideas (OUT OF SCOPE)
- Terminal header cyberpunk style — Phase 12
- xterm.js theme update — Phase 12
- Modal/input/button restyling — Phase 12
- Filter chips cyberpunk style — not discussed; can be included at Claude's discretion if trivial, otherwise Phase 12
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DASH-01 | Session card uses neon border + glow style with no border-radius (sharp corners) | `.session-card` CSS class with `border: 1px solid var(--teal-dim)`, hover/active states, corner bracket pseudo-elements — all tokens already in `globals.css` from Phase 10 |
| DASH-02 | Status badge uses pixel style with glow animation matching each state (idle/working/waiting/closed) | Full replacement of shadcn `Badge` with custom `<span>`; `pulse-glow` and `pulse-amber` keyframes to add; STATUS_CONFIG data structure in `StatusBadge.tsx` is reusable pattern |
| DASH-03 | Session name and headings have a subtle glitch animation | `glitch-subtle` keyframes to add to `globals.css`; wrapper `<div>` around `InlineNameEditor` with conditional `glitch` class when `session.status === 'working'` |
</phase_requirements>

---

## Summary

Phase 11 is a pure visual styling phase with zero backend changes, zero new dependencies, and zero new shadcn component installs. All work is confined to three files: `globals.css`, `SessionCard.tsx`, and `StatusBadge.tsx`.

The canonical design source is `.planning/mock-ui-v1.2.html`. All CSS values have been extracted and verified against it. The Phase 10 token set (`--teal`, `--teal-dim`, `--teal-glow`, `--teal-glow-sm`, `--amber-glow`, `--green`, `--amber`, `--red`, `--gray`, `--bg-card`, `--font-pixel`) is already present in `apps/web/src/app/globals.css` — no new tokens are required.

The three keyframes (`glitch-subtle`, `pulse-glow`, `pulse-amber`) are literally copied from the mock and appended to `globals.css`. The `.session-card` component class is also taken directly from the mock. The main implementation decisions are: (1) use `@layer components` CSS class for `.session-card` (pseudo-elements cannot be expressed in Tailwind v4 without `@apply`), and (2) apply glitch via a wrapper `<div>` around `InlineNameEditor` to avoid mutating that component.

**Primary recommendation:** Three-task plan — (1) add keyframes + `.session-card` class to `globals.css`, (2) restyle `SessionCard.tsx`, (3) replace `StatusBadge.tsx`. Execute sequentially since Task 2 depends on Task 1's `.session-card` class.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Tailwind CSS | ^4.2.2 (installed) | Utility classes for non-pseudo-element styles | Already in project; v4 uses CSS-first config |
| lucide-react | ^1.6.0 (installed) | ExternalLink, Trash2 icons | Already in use in `SessionCard.tsx` |
| clsx / cn | installed via shadcn | Conditional className composition | `cn()` already imported in codebase |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Press Start 2P | loaded via `--font-pixel` | Pixel/bitmap font for card names and badges | Already in layout; used for all pixel-tier text |
| Share Tech Mono | loaded via `--font-mono` | Mono font for CWD path and timestamp | Already in body; used for secondary card metadata |

**No new installs required.** All dependencies already present.

---

## Architecture Patterns

### Recommended Project Structure

No structural changes. Phase 11 modifies three existing files only:

```
apps/web/src/
├── app/globals.css          # Add 3 keyframes + .session-card + .card-name classes
├── components/SessionCard.tsx    # Replace inline Tailwind card with .session-card; add glitch wrapper
└── components/StatusBadge.tsx    # Replace shadcn Badge with custom <span> implementation
```

### Pattern 1: CSS Class in `@layer components` for Pseudo-Element Styles

**What:** Define `.session-card` as a named CSS class in `globals.css` under `@layer components`. Use Tailwind utilities only for non-pseudo-element styles.

**When to use:** Anytime `::before`/`::after` pseudo-elements are needed. Tailwind v4 cannot express pseudo-element content, positioning, border-width shorthands, or combined properties as single utility classes without `@apply`.

**Example:**
```css
/* In globals.css @layer components */
.session-card {
  background: var(--bg-card);
  border: 1px solid var(--teal-dim);
  padding: 12px 14px;
  cursor: pointer;
  position: relative;
  transition: all 0.2s;
  overflow: hidden;
}

.session-card::before,
.session-card::after {
  content: '';
  position: absolute;
  width: 6px;
  height: 6px;
  border-color: var(--teal);
  border-style: solid;
}

.session-card::before { top: 0; left: 0; border-width: 1px 0 0 1px; }
.session-card::after  { bottom: 0; right: 0; border-width: 0 1px 1px 0; }

.session-card:hover {
  border-color: var(--teal);
  box-shadow: var(--teal-glow-sm);
  background: #111528;
}

.session-card.active {
  border-color: var(--teal);
  box-shadow: var(--teal-glow);
  background: #0d1625;
}
```

Source: `.planning/mock-ui-v1.2.html` lines 255–283 (confirmed verbatim match)

### Pattern 2: Glitch Wrapper (Do Not Mutate InlineNameEditor)

**What:** Wrap `InlineNameEditor`'s output in a `<div>` with conditional `card-name` + `glitch` classes. Do not add animation logic inside `InlineNameEditor` itself.

**When to use:** When an animation needs to be applied conditionally based on parent-component state (`session.status`), not the child component's own state.

**Example:**
```tsx
// In SessionCard.tsx
<div
  data-no-navigate
  className={cn('card-name min-w-0 flex-1', session.status === 'working' && 'glitch')}
>
  <InlineNameEditor sessionId={session.id} name={session.name} />
</div>
```

```css
/* In globals.css @layer components */
.card-name {
  font-family: var(--font-pixel);
  font-size: 8px;
  color: var(--teal);
  line-height: 1.6;
}
.card-name.glitch { animation: glitch-subtle 5s infinite; }
```

Source: `.planning/mock-ui-v1.2.html` lines 288–294; CONTEXT.md D-06, D-07; UI-SPEC Implementation Notes item 3.

### Pattern 3: STATUS_CONFIG Record Kept, Rendering Replaced

**What:** `StatusBadge.tsx` currently uses a `STATUS_CONFIG: Record<SessionStatus, {...}>` pattern. Keep this data structure (it's clean), replace only the rendering from `<Badge>` to `<span>`.

**When to use:** Always prefer preserving working data structures when only the render output changes.

**Example:**
```tsx
// StatusBadge.tsx — new render
export default function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status]
  return (
    <span className={cn('badge', status === 'waiting for input' ? 'waiting' : status, className)}>
      <span className="badge-dot" />
      {config.label}
    </span>
  )
}
```

Note: CSS class names cannot contain spaces. `waiting for input` status maps to CSS class `waiting`. The STATUS_CONFIG label for `waiting for input` is `"WAITING"` (or `"Waiting"` — Press Start 2P renders all-caps).

Source: CONTEXT.md D-08, D-09, D-10; existing `StatusBadge.tsx` line 7.

### Pattern 4: Active Card Class via Conditional className

**What:** The "active" (working) card state is a CSS class `.session-card.active` applied conditionally.

**Example:**
```tsx
<div
  onClick={handleClick}
  className={cn('session-card', session.status === 'working' && 'active')}
>
```

Source: CONTEXT.md D-04; mock `.session-card.active` CSS.

### Anti-Patterns to Avoid

- **Using Tailwind arbitrary values for box-shadow glow tokens:** `shadow-[var(--teal-glow)]` in Tailwind v4 works syntactically but `hover:shadow-[var(--teal-glow-sm)]` gets verbose and hard to read. Use CSS class with `:hover` selector in `globals.css` instead.
- **Applying glitch animation directly to `InlineNameEditor`'s `<span>` text node:** The `clip-path` animation clips the element's painting area. Applying it to the inner `<span>` in InlineNameEditor would clip within that element's box, which may conflict with the `truncate` overflow behavior. Apply to the wrapper div.
- **Matching CSS class name `waiting for input` literally:** CSS class names cannot contain spaces. The badge state `waiting for input` must map to a CSS class named `waiting` (no spaces).
- **Forgetting `position: relative` on session card:** Corner bracket pseudo-elements use `position: absolute`. The parent `.session-card` must declare `position: relative` for absolute children to position against it.
- **Using shadcn Badge import in StatusBadge after replacement:** After replacing, ensure the `import { Badge }` line is fully removed to avoid dead imports.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| CSS custom property token references | Hardcode hex values inline | `var(--teal)`, `var(--teal-glow)`, etc. in globals.css | Tokens are already defined in Phase 10; inline hardcoding breaks theme coherence |
| Animated glow effect | Manual JS-driven animation | CSS `@keyframes` + `animation` property | GPU-composited, no JS overhead, automatic cleanup |
| Conditional class application | Manual string concatenation | `cn()` (clsx wrapper already in project) | Handles undefined/false cleanly; consistent with existing codebase patterns |
| Status → CSS class name mapping | Switch statement | CSS class convention + string mapping in STATUS_CONFIG | Status string `'waiting for input'` → CSS class `'waiting'`; a simple mapping at render site |

---

## Common Pitfalls

### Pitfall 1: `waiting for input` CSS Class Name
**What goes wrong:** Developer uses `session.status` directly as a CSS class name. `waiting for input` contains spaces, making it invalid CSS and applying three separate classes (`waiting`, `for`, `input`) — none of which have badge styles.
**Why it happens:** The SessionStatus type string `'waiting for input'` is a natural-language enum, not a CSS-safe identifier.
**How to avoid:** Map in STATUS_CONFIG or at render site: `status === 'waiting for input' ? 'waiting' : status`.
**Warning signs:** Badge renders but shows no color for waiting state.

### Pitfall 2: Glitch `clip-path` Clipping Inner Content
**What goes wrong:** `clip-path: inset(10% 0 85% 0)` on the name wrapper causes only a thin horizontal slice to be visible during the glitch frames. If the element has `overflow: hidden` or is inside an `overflow: hidden` container, the effect may be invisible or mis-positioned.
**Why it happens:** `clip-path` is applied relative to the element's own border-box. If the text is very short (8px font, 1-2 words), the 10%/85% clip bands may miss the visible text area.
**How to avoid:** The `.session-card` has `overflow: hidden` — this clips the card contents, not the inner element's clip-path. The wrapper `<div>` with the glitch class itself should not have `overflow: hidden`. Test visually with a "working" session.
**Warning signs:** Glitch appears to do nothing (animation running but no visual change).

### Pitfall 3: `::before`/`::after` Corner Brackets Overlap with Card Content
**What goes wrong:** Corner brackets use `position: absolute` at `top: 0; left: 0` and `bottom: 0; right: 0`. If the card does not have `overflow: hidden`, brackets may visually extend beyond the card border.
**Why it happens:** Bracket pseudo-elements sit at the card corners without z-index isolation.
**How to avoid:** `.session-card` must include `overflow: hidden` (present in mock). The brackets are 6×6px with 1px borders — they sit inside the card's padding area, so `overflow: hidden` keeps them contained cleanly.
**Warning signs:** Bracket marks appear outside the card boundary or on top of adjacent cards.

### Pitfall 4: `pulse-glow` Keyframes Targeting Dot box-shadow but Applied to Wrong Element
**What goes wrong:** `pulse-glow` animates `box-shadow` — it is applied to the `.badge-dot` element (the 5×5px circle), not the entire badge. If applied to the parent `.badge.working` instead, the animation pulses the badge outline, not the dot.
**Why it happens:** Confusion between badge-level animation (only `pulse-amber` on `.badge.waiting`) and dot-level animation (`pulse-glow` on `.badge.working .badge-dot`).
**How to avoid:** Per mock line 337: `.badge.working .badge-dot { animation: pulse-glow 1s infinite; }`. The `pulse-amber` animation on `.badge.waiting` pulses the whole badge (box-shadow on the badge wrapper).
**Warning signs:** Working state dot does not pulse; or waiting badge outline flickers unexpectedly.

### Pitfall 5: InlineNameEditor Text Size Conflict with `.card-name` Styles
**What goes wrong:** `InlineNameEditor` currently renders the name `<span>` with `className="text-lg font-semibold text-[#d4d4d4]"` — 18px, semibold, neutral gray. The `.card-name` class sets `font-size: 8px; color: var(--teal); font-family: var(--font-pixel)`. The wrapper div applying `.card-name` will not override the inner span's Tailwind classes.
**Why it happens:** CSS specificity — Tailwind utility classes on the inner `<span>` override inherited styles from a parent class.
**How to avoid:** The wrapper approach per the UI-SPEC is the right solution — but the executor must also update `InlineNameEditor`'s inner `<span>` classes to remove `text-lg font-semibold text-[#d4d4d4]` and instead inherit from `.card-name`. Alternatively, the `.card-name` CSS can use `color: var(--teal) !important` and font overrides — but `!important` is a code smell. Preferred: update InlineNameEditor's display `<span>` to remove font size/color overrides, letting `.card-name` set them via inheritance.
**Warning signs:** Card name text appears large (18px), white-gray, without pixel font despite `.card-name` class being applied.

---

## Code Examples

Verified patterns from canonical source (`.planning/mock-ui-v1.2.html`):

### Keyframes to Add to `globals.css`
```css
/* Source: mock-ui-v1.2.html lines 94–109 */
@keyframes glitch-subtle {
  0%, 90%, 100% { clip-path: none; transform: none; opacity: 1; }
  91% { clip-path: inset(10% 0 85% 0); transform: translateX(-3px); opacity: 0.8; }
  92% { clip-path: inset(60% 0 20% 0); transform: translateX(3px); opacity: 0.9; }
  93% { clip-path: none; transform: none; opacity: 1; }
}

@keyframes pulse-glow {
  0%, 100% { box-shadow: var(--teal-glow-sm); }
  50%       { box-shadow: var(--teal-glow); }
}

@keyframes pulse-amber {
  0%, 100% { box-shadow: 0 0 4px var(--amber), 0 0 10px #ffb70066; }
  50%       { box-shadow: var(--amber-glow); }
}
```

### Badge CSS Classes
```css
/* Source: mock-ui-v1.2.html lines 313–338 */
.badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-pixel);
  font-size: 6px;
  padding: 4px 8px;
  border: 1px solid currentColor;
  white-space: nowrap;
  border-radius: 0;
}

.badge-dot {
  width: 5px; height: 5px;
  border-radius: 50%;
  background: currentColor;
  flex-shrink: 0;
}

.badge.idle    { color: var(--teal);  border-color: var(--teal-dim);  background: rgba(0,229,192,0.08); }
.badge.working { color: var(--green); border-color: #1d7a3c; background: rgba(57,255,122,0.08); }
.badge.waiting { color: var(--amber); border-color: #7a5500; background: rgba(255,183,0,0.08); animation: pulse-amber 1.5s infinite; }
.badge.closed  { color: var(--gray);  border-color: #334;    background: rgba(51,51,68,0.4); }

.badge.idle    .badge-dot { box-shadow: 0 0 4px var(--teal); }
.badge.working .badge-dot { box-shadow: 0 0 4px var(--green); animation: pulse-glow 1s infinite; }
.badge.waiting .badge-dot { box-shadow: var(--amber-glow); }
```

### Icon Button Cyberpunk Colors (Tailwind inline acceptable)
```tsx
/* ExternalLink button */
<button
  onClick={handleOpenNewTab}
  className="p-1 transition-colors"
  style={{ color: 'var(--teal-dim)' }}
  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--teal)'; (e.currentTarget as HTMLElement).style.textShadow = '0 0 6px var(--teal)'; }}
  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--teal-dim)'; (e.currentTarget as HTMLElement).style.textShadow = ''; }}
  aria-label="Open session"
  data-no-navigate
>
  <ExternalLink size={16} />
</button>
```

**Better approach** — CSS classes in `globals.css`:
```css
/* @layer components */
.icon-btn       { color: var(--teal-dim); transition: color 0.2s, text-shadow 0.2s; }
.icon-btn:hover { color: var(--teal); text-shadow: 0 0 6px var(--teal); }
.icon-btn-danger:hover { color: var(--red); text-shadow: 0 0 6px var(--red); }
```

This is cleaner than inline style handlers and avoids Tailwind's inability to express `text-shadow` with CSS variable values in v4 without arbitrary syntax.

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| shadcn `Badge` component | Custom `<span>` with `.badge` CSS class | Phase 11 | Removes Radix-UI dependency from status display; gains pixel font + glow animations |
| Inline Tailwind oklch color values for card | `.session-card` named CSS class | Phase 11 | Pseudo-element support; class is self-documenting; matches mock exactly |
| Generic rounded card (`rounded-lg`) | Sharp-corner card (no border-radius, corner brackets) | Phase 11 | `--radius: 0` already set globally from Phase 10; shadcn Badge has its own radius override that full replacement resolves |

**Deprecated/outdated in this phase:**
- `@/components/ui/badge` import in `StatusBadge.tsx`: remove after replacement
- Tailwind inline card classes on `SessionCard.tsx` `<div>`: `p-4 rounded-lg bg-[oklch(0.205_0_0)] hover:bg-[oklch(0.269_0_0)] border border-[oklch(0.3_0_0)]` — replace with `.session-card` class

---

## Existing Code Audit

### `SessionCard.tsx` — What Changes

| Element | Current | Target |
|---------|---------|--------|
| Root `<div>` className | `relative p-4 rounded-lg bg-[oklch(0.205_0_0)] hover:bg-... border border-... cursor-pointer transition-colors min-h-[96px]` | `session-card` (+ `active` when working) |
| Name wrapper `<div data-no-navigate>` | `min-w-0 flex-1` | `card-name min-w-0 flex-1` (+ `glitch` when working) |
| CWD `<p>` | `text-xs text-[oklch(0.708_0_0)] truncate mt-1` | Keep or replace with `card-cwd` class |
| Timestamp `<span>` | `text-xs text-[oklch(0.708_0_0)]` | Keep or replace with `card-time` class |
| ExternalLink button className | `p-1 text-[oklch(0.708_0_0)] hover:text-[#d4d4d4]` | `p-1 icon-btn` |
| Trash2 button className | `p-1 text-[oklch(0.708_0_0)] hover:text-[#ef4444]` | `p-1 icon-btn icon-btn-danger` |
| ExternalLink `aria-label` | `"Open in new tab"` | `"Open session"` (per UI-SPEC) |

### `StatusBadge.tsx` — What Changes

| Element | Current | Target |
|---------|---------|--------|
| Wrapper | `<Badge variant="outline" className={...}>` | `<span className={cn('badge', statusClass)}>` |
| Dot | `<span className="inline-block h-1.5 w-1.5 rounded-full bg-current ...">` | `<span className="badge-dot" aria-hidden="true" />` |
| Import | `import { Badge } from '@/components/ui/badge'` | Remove — no longer needed |
| STATUS_CONFIG | `label`, `className`, `dotClassName`, `badgeClassName` | Simplify to `label` only — all visual state is in CSS |

### `globals.css` — What Changes

| Addition | Location | What |
|----------|----------|------|
| `@keyframes glitch-subtle` | After existing keyframes (none yet — this is first) | Glitch animation for working card names |
| `@keyframes pulse-glow` | Same block | Dot pulse for working state badge |
| `@keyframes pulse-amber` | Same block | Badge pulse for waiting state |
| `.session-card` + states | `@layer components` after `.ascii-divider` | Full card styling block |
| `.card-name` + `.glitch` | `@layer components` | Name typography + glitch class |
| `.badge` + `.badge-dot` + state classes | `@layer components` | Badge styling |
| `.icon-btn` + `.icon-btn-danger` | `@layer components` | Icon button cyberpunk hover |

---

## Open Questions

1. **InlineNameEditor inner `<span>` typography conflict**
   - What we know: InlineNameEditor's display `<span>` has `text-lg font-semibold text-[#d4d4d4]` which will override `.card-name` inherited styles
   - What's unclear: Should the executor update `InlineNameEditor.tsx` to remove those overrides, or use CSS specificity tricks in `.card-name` to win?
   - Recommendation: Update `InlineNameEditor.tsx` — remove `text-lg font-semibold text-[#d4d4d4]` from the display `<span>` and let `.card-name` styles inherit. This is a minimal change (one className attribute) and is the clean solution. CONTEXT.md says not to mutate `InlineNameEditor` for the glitch wrapper, but updating typography inheritance is different from adding animation logic.

2. **`card-cwd` and `card-time` as named CSS classes vs. Tailwind**
   - What we know: The mock defines `.card-cwd` and `.card-time` classes; they're simple (font, size, color, truncate)
   - What's unclear: Claude's discretion per CONTEXT.md — either approach works
   - Recommendation: Use named CSS classes for consistency with `.card-name` and the overall "class-in-`globals.css`" pattern for cyberpunk elements.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest ^4.1.1 + @testing-library/react ^16.3.2 |
| Config file | `apps/web/vitest.config.ts` |
| Quick run command | `pnpm --filter @workspace/web test` |
| Full suite command | `pnpm --filter @workspace/web test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DASH-01 | Session card renders with `.session-card` class (no rounded shadcn class) | unit | `pnpm --filter @workspace/web test -- --reporter=verbose` | ❌ Wave 0 |
| DASH-01 | Working session card has `.active` class | unit | same | ❌ Wave 0 |
| DASH-02 | StatusBadge renders `<span class="badge idle">` for idle status | unit | same | ❌ Wave 0 |
| DASH-02 | StatusBadge renders `<span class="badge working">` for working status | unit | same | ❌ Wave 0 |
| DASH-02 | StatusBadge renders `<span class="badge waiting">` for waiting status | unit | same | ❌ Wave 0 |
| DASH-02 | StatusBadge renders `<span class="badge closed">` for closed status | unit | same | ❌ Wave 0 |
| DASH-03 | Working session name wrapper has `glitch` class | unit | same | ❌ Wave 0 |
| DASH-03 | Non-working session name wrapper does NOT have `glitch` class | unit | same | ❌ Wave 0 |

**Note on CSS animation testing:** `@keyframes` and `animation` properties cannot be tested in jsdom (CSS not evaluated). Tests verify class presence only, not visual animation rendering. This is the correct approach for this test environment.

### Sampling Rate
- **Per task commit:** `pnpm --filter @workspace/web test`
- **Per wave merge:** `pnpm --filter @workspace/web test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/web/src/__tests__/SessionCard.test.tsx` — covers DASH-01 and DASH-03
- [ ] `apps/web/src/__tests__/StatusBadge.test.tsx` — covers DASH-02

*(Existing `SessionDashboard.test.tsx` mocks `SessionCard` — does not cover card-level class assertions. New component-level tests required.)*

---

## Sources

### Primary (HIGH confidence)
- `.planning/mock-ui-v1.2.html` — canonical CSS source for all session card, badge, keyframe values; confirmed against every CONTEXT.md decision
- `apps/web/src/app/globals.css` — Phase 10 token set verified present; `.panel` corner bracket pattern confirmed
- `apps/web/src/components/SessionCard.tsx` — current implementation audited
- `apps/web/src/components/StatusBadge.tsx` — current implementation audited; STATUS_CONFIG pattern confirmed
- `apps/web/src/components/InlineNameEditor.tsx` — typography conflict identified (Pitfall 5)
- `.planning/phases/11-dashboard-cyberpunk/11-CONTEXT.md` — all decisions D-01 through D-14 confirmed
- `.planning/phases/11-dashboard-cyberpunk/11-UI-SPEC.md` — typography, spacing, color, component inventory confirmed

### Secondary (MEDIUM confidence)
- `apps/web/vitest.config.ts` — test framework confirmed; jsdom environment
- `apps/web/package.json` — dependency versions confirmed; no new installs needed

### Tertiary (LOW confidence)
- None — all claims verified from source files in repository

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new dependencies; all verified from `package.json` and `globals.css`
- Architecture: HIGH — three-file scope with canonical CSS from mock; no ambiguity
- Pitfalls: HIGH — all five pitfalls identified from direct code audit of current implementations

**Research date:** 2026-03-30
**Valid until:** 2026-04-30 (stable CSS domain; no external API dependencies)
