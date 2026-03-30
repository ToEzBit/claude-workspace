# Phase 12: Terminal and Modals Cyberpunk Styling - Research

**Researched:** 2026-03-30
**Domain:** CSS/UI styling — xterm.js theme API, Radix UI Dialog overrides, CVA buttonVariants, shadcn input/checkbox
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**xterm.js Color Palette (TERM-02)**
- D-01: Background: `--bg-base` (#07080f) — blends with surrounding UI
- D-02: Cursor: blinking block, color `#00e5c0` (teal) — hacker vibe
- D-03: ANSI palette: cyberpunk-aligned
  - Green: `#39ff7a` (matches working status badge)
  - Yellow/amber: `#ffb700` (matches waiting badge)
  - Red: `#ff2b4e`
  - Bright teal for primary foreground
- D-04: HistoryTerminal (read-only): dimmed variant — reduced fg opacity / muted palette to signal "history, not live"

**Terminal Header Bar (TERM-01)**
- D-05: Session name gets `glitch-subtle` animation when `status === 'working'` (same as dashboard cards)
- D-06: Kill button: red hover glow on hover (`--red` + `text-shadow: 0 0 6px red`) — same pattern as card trash icon
- D-07: Back-to-dashboard button: present; exact design at Claude's discretion (must fit cyberpunk theme)
- D-08: Corner brackets placement: Claude's discretion (header only vs full terminal panel wrap)

**Modal & Dialog (MODAL-01, MODAL-02)**
- D-09: Modal backdrop: scanline texture overlay (CRT feel, consistent with body scanlines)
- D-10: Modal panel: corner brackets and neon border treatment — exact approach at Claude's discretion
- D-11: Form labels typography: Claude's discretion (balance pixel font and readability)
- D-12: Checkbox "Skip Permissions": custom cyberpunk style — square box + teal checkmark glow (not browser default)

**Buttons — Global Restyling (MODAL-03)**
- D-13: Modify `buttonVariants` in `ui/button.tsx` directly — applies globally across all app buttons
- D-14: `default` variant: pixel font + cyberpunk hover glow (primary CTA style)
- D-15: `destructive` variant: cyberpunk treatment — `--red-glow` + pixel font
- D-16: VirtualKeyboardBar buttons: cyberpunk styling
- D-17: Dashboard "New Session" and other header buttons: covered in this phase

### Claude's Discretion
- Back button exact appearance (icon vs pixel text — must fit theme)
- Corner bracket placement on terminal panel (header only vs full wrap)
- Modal panel corner bracket approach
- Form label typography choice (Press Start 2P vs Share Tech Mono)

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TERM-01 | Session header bar uses cyberpunk style — neon border, pixel font, no border-radius | SessionHeader.tsx currently uses plain `bg-[#262626]` / `border-[#3f3f3f]`; replace with `.panel`-pattern + pixel font + corner brackets |
| TERM-02 | xterm.js theme updated — dark background, teal cursor, cyberpunk-aligned color palette | Terminal `theme` object in TerminalPane.tsx + HistoryTerminal.tsx needs full replacement; ANSI color keys documented in xterm.js ITheme interface |
| MODAL-01 | CreateSessionModal uses cyberpunk panel style — no border-radius, neon border, pixel typography | `ui/dialog.tsx` has `sm:rounded-lg` — must be overridden; `DialogContent` className accepts override; scanline backdrop replaces default `bg-black/80` |
| MODAL-02 | Input fields use pixel/monospace font with neon focus glow | `ui/input.tsx` currently uses `focus-visible:ring-2 focus-visible:ring-ring` — replace ring with neon `box-shadow` glow; font override to `--font-mono` |
| MODAL-03 | All buttons use pixel font with cyberpunk hover effect (neon glow intensifies on hover) | `ui/button.tsx` `buttonVariants` CVA base class + `default`/`destructive` variants need cyberpunk treatment; VirtualKeyboardBar inline styles need updating |
</phase_requirements>

---

## Summary

Phase 12 is a pure visual styling pass with no structural or functional changes. All five requirements target CSS and xterm.js theme configuration only. The codebase from Phases 10–11 has already established the complete token vocabulary (`--teal-glow`, `--teal-glow-sm`, `--red-glow`, `--font-pixel`, `--font-mono`, `--bg-base`, `--bg-panel`, `.panel` class, `glitch-subtle` keyframes) — Phase 12 applies these to the remaining unstyled surfaces.

The work divides cleanly into three groups: (1) the terminal header bar `SessionHeader.tsx`, (2) the xterm.js `theme` objects in `TerminalPane.tsx` and `HistoryTerminal.tsx`, and (3) the UI primitive layer — `ui/dialog.tsx`, `ui/input.tsx`, `ui/button.tsx`, `ui/checkbox.tsx`, and `VirtualKeyboardBar.tsx`. Group 3 is the highest leverage because `buttonVariants` in `ui/button.tsx` propagates globally.

The two known risks from STATE.md apply directly here: xterm.js theme must be applied inside the same `useEffect` that initializes the Terminal (already satisfied by the existing code structure), and neon `box-shadow` on focused inputs will conflict with shadcn's `focus-visible:ring-*` Tailwind utilities — the ring must be removed, not supplemented.

**Primary recommendation:** Apply `.panel`-class pattern to SessionHeader, replace xterm.js `theme` objects with the D-01..D-04 palette, and restyle the UI primitives (dialog, input, button, checkbox) using globals.css `@layer components` classes rather than inline Tailwind utilities — consistent with the Phase 11 pattern established in STATE.md.

---

## Standard Stack

### Core (already installed — no new dependencies)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @xterm/xterm | ^5.5.0 | Terminal emulator — `theme` object controls colors | Already in use; `ITheme` interface has all needed color keys |
| class-variance-authority (CVA) | bundled with shadcn | `buttonVariants` factory | Already in `ui/button.tsx`; extend variants in-place |
| @radix-ui/react-dialog | bundled with shadcn | Dialog primitive | Already in `ui/dialog.tsx`; override via `className` prop |
| @radix-ui/react-checkbox | bundled with shadcn | Checkbox primitive | Already in `ui/checkbox.tsx`; override via `className` prop |

**No new packages required for this phase.**

---

## Architecture Patterns

### Recommended Project Structure (no changes)
```
apps/web/src/
├── app/globals.css          # Add .session-header, .modal-panel, .cyber-input, .cyber-btn classes
├── components/
│   ├── SessionHeader.tsx    # Apply session-header CSS class + status-conditional glitch
│   ├── TerminalPane.tsx     # Update Terminal({ theme: {...} }) object
│   ├── HistoryTerminal.tsx  # Update Terminal({ theme: {...} }) object — dimmed variant
│   ├── VirtualKeyboardBar.tsx  # Replace inline Tailwind classes with cyber-btn pattern
│   └── ui/
│       ├── button.tsx       # Update buttonVariants CVA base + default + destructive
│       ├── dialog.tsx       # Remove sm:rounded-lg; add modal-panel class; update overlay
│       ├── input.tsx        # Remove ring utilities; add cyber-input class
│       └── checkbox.tsx     # Replace with pixel-checkbox class pattern
```

### Pattern 1: globals.css @layer components for new CSS classes

**What:** Define all new cyberpunk classes (`.session-header`, `.session-header-title`, `.modal-panel`, `.cyber-input`, `.cyber-btn`, `.pixel-checkbox`) in `globals.css @layer components`. Components reference class names only.

**When to use:** Always — this is the established Phase 11 pattern (see STATE.md: "CSS class pattern for cyberpunk components: globals.css owns all animation/glow rules; components reference classes by name — keeps Tailwind utilities out of visual-state logic").

**Example:**
```css
/* globals.css @layer components */
.session-header {
  background: var(--bg-panel);
  border: 1px solid var(--teal-dim);
  border-bottom: none;
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 -2px 10px rgba(0, 229, 192, 0.1);
  position: relative;
}

.session-header-title {
  font-family: var(--font-pixel), monospace;
  font-size: 9px;
  color: var(--teal);
  text-shadow: 0 0 8px var(--teal);
}

.session-header-title.glitch {
  animation: glitch-subtle 5s infinite;
}
```

### Pattern 2: xterm.js ITheme object replacement

**What:** The `Terminal` constructor accepts a `theme` object matching the `ITheme` interface. All color keys are optional strings.

**When to use:** Replace both `TerminalPane.tsx` and `HistoryTerminal.tsx` theme objects. HistoryTerminal uses a dimmed variant (per D-04).

**Verified keys from @xterm/xterm ITheme (HIGH confidence — source: CLAUDE.md + xterm.js type definitions):**
```typescript
// Source: @xterm/xterm ITheme interface (TypeScript types shipped with package)
// TerminalPane.tsx — live terminal
const TERMINAL_THEME = {
  background: '#07080f',          // --bg (D-01)
  foreground: '#c0ffe8',          // --text
  cursor: '#00e5c0',              // teal (D-02)
  cursorAccent: '#07080f',
  selectionBackground: 'rgba(0, 229, 192, 0.2)',
  // ANSI 16-color palette (D-03)
  black:         '#07080f',
  red:           '#ff2b4e',
  green:         '#39ff7a',
  yellow:        '#ffb700',
  blue:          '#0066ff',
  magenta:       '#cc44ff',
  cyan:          '#00e5c0',
  white:         '#c0ffe8',
  brightBlack:   '#334455',
  brightRed:     '#ff2b4e',
  brightGreen:   '#39ff7a',
  brightYellow:  '#ffb700',
  brightBlue:    '#4499ff',
  brightMagenta: '#ee77ff',
  brightCyan:    '#00e5c0',
  brightWhite:   '#ffffff',
}

// HistoryTerminal.tsx — read-only dimmed variant (D-04)
const HISTORY_TERMINAL_THEME = {
  background: '#07080f',
  foreground: '#6699aa',          // --text-dim (muted)
  cursor: '#00a88a',              // --teal-dim (dimmer cursor)
  cursorAccent: '#07080f',
  selectionBackground: 'rgba(0, 229, 192, 0.1)',
  black:   '#07080f',   red:    '#992244',
  green:   '#228855',   yellow: '#997700',
  blue:    '#004499',   magenta:'#882299',
  cyan:    '#007766',   white:  '#6699aa',
  brightBlack:  '#223344', brightRed:    '#cc3355',
  brightGreen:  '#33aa66', brightYellow: '#cc9900',
  brightBlue:   '#2255bb', brightMagenta:'#aa44cc',
  brightCyan:   '#00a88a', brightWhite:  '#99bbcc',
}
```

**Critical:** The `cursorBlink: true` option must remain set in `TerminalPane` — it was set in the existing code and satisfies the "blinking block cursor" requirement (D-02). It is a constructor option, not a theme key.

### Pattern 3: Dialog cyberpunk override

**What:** `DialogContent` in `ui/dialog.tsx` must remove `sm:rounded-lg` and the default black overlay. The overlay (`DialogOverlay`) needs a scanline texture background (D-09). The content panel needs the `.panel` class treatment (corner brackets + neon border).

**Two approaches for DialogContent — recommended: CSS class in globals.css**

```css
/* globals.css @layer components */
.modal-panel {
  background: rgba(5, 5, 15, 0.92);
  border: 1px solid var(--teal);
  box-shadow: var(--teal-glow), inset 0 0 60px rgba(0, 229, 192, 0.04);
  position: relative;
}

.modal-panel::before,
.modal-panel::after {
  content: '';
  position: absolute;
  width: 12px;
  height: 12px;
  border-color: var(--teal);
  border-style: solid;
}

.modal-panel::before { top: -1px; left: -1px; border-width: 2px 0 0 2px; }
.modal-panel::after  { bottom: -1px; right: -1px; border-width: 0 2px 2px 0; }

.modal-scanline-backdrop {
  background: rgba(5, 5, 15, 0.88);
  backdrop-filter: none;
}
```

The `DialogContent` className is passed through to `DialogPrimitive.Content` via `cn(...)` — the caller can add `modal-panel` via `className` prop in `CreateSessionModal.tsx`, OR `ui/dialog.tsx` can bake it into the default `cn(...)` base string. Baking it in is preferred — it applies globally to all dialogs without requiring per-call changes.

**Critical removal:** The string `sm:rounded-lg` in `DialogContent`'s `cn(...)` base class must be deleted. `--radius: 0` is set globally but `sm:rounded-lg` uses a hardcoded Tailwind value, not the CSS variable.

### Pattern 4: Input neon focus glow

**What:** Replace shadcn's `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` with a `box-shadow` neon glow.

**Known conflict (STATE.md risk):** Shadcn ring utilities (`focus-visible:ring-*`) and CSS `box-shadow` are applied at different CSS specificity levels. The ring utilities generate a `box-shadow` with `ring-offset-background` — they will override a lower-specificity `box-shadow` in globals.css. Solution: remove the ring utilities from `ui/input.tsx` base class entirely and apply the neon focus effect via `:focus-visible` in globals.css `@layer components`, OR add them inline via `className` prop. Removing from base class is cleaner.

```css
/* globals.css @layer components */
.cyber-input {
  width: 100%;
  background: var(--bg);
  border: 1px solid var(--teal-dim);
  color: var(--text);
  font-family: var(--font-mono), monospace;
  font-size: 13px;
  padding: 8px 10px;
  outline: none;
  transition: all 0.2s;
  border-radius: 0;
}

.cyber-input::placeholder {
  color: var(--text-dim);
  opacity: 0.5;
}

.cyber-input:focus-visible {
  border-color: var(--teal);
  box-shadow: var(--teal-glow-sm), inset 0 0 10px rgba(0, 229, 192, 0.05);
  color: #fff;
}

.cyber-input[aria-invalid="true"] {
  border-color: var(--red);
}

.cyber-input[aria-invalid="true"]:focus-visible {
  box-shadow: var(--red-glow);
}
```

### Pattern 5: Button CVA variants — cyberpunk

**What:** Modify the `base` string and `default`/`destructive` variants in `buttonVariants` in `ui/button.tsx`. The corner bracket effect from the mock (`.btn::before`/`::after` pseudo-elements) can be achieved via a CSS class added to the base.

**Mock-derived values (HIGH confidence — directly from .planning/mock-ui-v1.2.html):**
```css
/* globals.css @layer components */
.cyber-btn {
  font-family: var(--font-pixel), monospace;
  font-size: 7px;
  letter-spacing: 0.05em;
  border: 1px solid var(--teal-dim);
  background: transparent;
  color: var(--teal);
  cursor: pointer;
  transition: all 0.15s;
  position: relative;
  white-space: nowrap;
  border-radius: 0;
}

.cyber-btn::before,
.cyber-btn::after {
  content: '';
  position: absolute;
  width: 5px;
  height: 5px;
  border-color: var(--teal);
  border-style: solid;
  transition: all 0.15s;
}

.cyber-btn::before { top: -1px; left: -1px; border-width: 1px 0 0 1px; }
.cyber-btn::after  { bottom: -1px; right: -1px; border-width: 0 1px 1px 0; }

.cyber-btn:hover {
  background: rgba(0, 229, 192, 0.1);
  border-color: var(--teal);
  box-shadow: var(--teal-glow-sm);
  color: #fff;
  text-shadow: 0 0 6px var(--teal);
}

.cyber-btn:hover::before,
.cyber-btn:hover::after {
  width: 8px;
  height: 8px;
}

.cyber-btn-primary {
  background: var(--teal-dark);
  border-color: var(--teal);
  box-shadow: var(--teal-glow-sm);
}

.cyber-btn-primary:hover {
  background: rgba(0, 229, 192, 0.25);
  box-shadow: var(--teal-glow);
}

.cyber-btn-danger {
  color: var(--red);
  border-color: #551133;
}

.cyber-btn-danger::before,
.cyber-btn-danger::after {
  border-color: var(--red);
}

.cyber-btn-danger:hover {
  border-color: var(--red);
  box-shadow: var(--red-glow);
  color: #fff;
  text-shadow: 0 0 6px var(--red);
}
```

In `ui/button.tsx`, add `cyber-btn` to the CVA base string, and update variants:
- `default`: add `cyber-btn-primary`
- `destructive`: add `cyber-btn-danger`
- Remove `rounded-md` from base and size variants — `--radius: 0` handles it globally, but explicit `rounded-md` in size variants overrides the variable

**CVA base class changes:**
- Remove: `rounded-md`, `text-sm`, `font-medium`, `ring-offset-background`, `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`
- Add: `cyber-btn`
- Keep: `inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0`

**Size variant changes:** Remove `rounded-md` from `sm` and `lg` size variants.

### Pattern 6: Pixel checkbox

**What:** Replace shadcn Checkbox rendering in `ui/checkbox.tsx` or override classes in `CreateSessionModal.tsx`. The mock uses a purely CSS approach (no Radix indicator, just `::after` for checkmark). Using Radix Checkbox with a CSS class override is safer because it preserves keyboard accessibility and the `onCheckedChange` API.

```css
/* globals.css @layer components */
.pixel-checkbox {
  width: 16px;
  height: 16px;
  border: 1px solid var(--teal-dim);
  background: var(--bg);
  display: grid;
  place-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s;
  border-radius: 0;
}

.pixel-checkbox[data-state="checked"] {
  background: var(--teal-dark);
  border-color: var(--teal);
  box-shadow: var(--teal-glow-sm);
}

.pixel-checkbox[data-state="checked"] .pixel-checkbox-indicator {
  color: var(--teal);
  text-shadow: 0 0 4px var(--teal);
  font-family: var(--font-pixel), monospace;
  font-size: 8px;
}
```

Use as `className="pixel-checkbox"` on the `CheckboxPrimitive.Root` and `className="pixel-checkbox-indicator"` on the `CheckboxPrimitive.Indicator`.

### Anti-Patterns to Avoid

- **Adding `box-shadow` glow in globals.css while keeping `focus-visible:ring-*` in component className:** The Tailwind ring utility generates `box-shadow` with higher specificity when combined with Tailwind's `@layer utilities`. The ring wins. Remove ring utilities from `ui/input.tsx` base class.
- **Applying xterm.js theme outside the useEffect init:** The `theme` object must be passed at `new Terminal({ theme: {...} })` construction time. Setting `terminal.options.theme` after construction works for some keys but has partial support. Always set at init.
- **Using `rounded-none` Tailwind class instead of removing `rounded-md`:** `rounded-none` sets `border-radius: 0px` correctly, but leaving both classes risks confusion and relies on order-of-declaration. Remove the rounded class entirely — `--radius: 0` already handles it globally.
- **Styling the HistoryTerminal backdrop with the same scanline as body:** The body scanline is fixed-position and already covers the HistoryTerminal overlay. A second scanline layer would double the opacity and look wrong.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| xterm.js ANSI color palette | Custom color mapping or CSS overrides on terminal output | `Terminal({ theme: { ...ansiColors } })` at construction | xterm.js renders ANSI escape codes directly; CSS on the container cannot override ANSI colors |
| Focus ring on inputs | Custom JS focus tracking + class toggle | CSS `:focus-visible` pseudo-class in globals.css | Native browser API; no JS overhead; correct keyboard vs mouse distinction |
| Checkbox checked state tracking | useState + conditional class | Radix `data-[state=checked]` attribute selector | Radix always sets this attribute; CSS selector is reliable |
| Button corner brackets expand on hover | JS mouseenter handler + class toggle | CSS `::before`/`::after` with transition | Pure CSS; no event listener cost; tested in mock |

**Key insight:** All visual state in this phase is expressible in CSS — no new React state, no new event handlers. The phase is CSS-only.

---

## Common Pitfalls

### Pitfall 1: sm:rounded-lg not removed from DialogContent
**What goes wrong:** Even though `--radius: 0` is set globally, the Tailwind class `sm:rounded-lg` hardcodes `border-radius: 0.5rem` (not using the CSS variable). The dialog corners stay rounded.
**Why it happens:** Tailwind's `rounded-lg` generates `border-radius: 0.5rem` as a static value; it does not read `--radius`.
**How to avoid:** Delete `sm:rounded-lg` from the `cn(...)` base string in `DialogContent` in `ui/dialog.tsx`.
**Warning signs:** Rounded dialog corners in the browser despite `--radius: 0` everywhere else.

### Pitfall 2: xterm.js theme flash on route change
**What goes wrong:** When navigating to `/session/[id]`, React mounts `TerminalView` → `TerminalPane`. If the Terminal is initialized before the theme object is set (or if it's set in a separate useEffect), the terminal briefly renders with the default green-on-black theme.
**Why it happens:** The existing code structure is correct (theme in constructor), but any refactor that splits terminal construction from theme application would introduce a flash.
**How to avoid:** Always keep `theme: TERMINAL_THEME` inside `new Terminal({ ... })`. Never set `terminal.options.theme` in a separate call.
**Warning signs:** Brief white/green flash before teal colors appear on terminal load.

### Pitfall 3: CVA base class rounded-md in size variants
**What goes wrong:** After removing `rounded-md` from the CVA base string, buttons in `sm` and `lg` sizes still show rounded corners. The `sm` and `lg` size variants in the existing `ui/button.tsx` each have their own `rounded-md`.
**Why it happens:** CVA merges base + size variant + variant classes — `rounded-md` appears in both base and size variants independently.
**How to avoid:** Remove `rounded-md` from ALL occurrences in `buttonVariants` — the base string AND the `sm` and `lg` size variants.
**Warning signs:** Large or small buttons have rounded corners while default-size buttons are sharp.

### Pitfall 4: focus-visible ring conflicts with neon box-shadow on inputs
**What goes wrong:** Adding `box-shadow: var(--teal-glow-sm)` on `:focus-visible` in globals.css has no effect — the Tailwind `focus-visible:ring-2` utility class still shows the ring.
**Why it happens:** Tailwind utilities are in `@layer utilities`, which has higher specificity than `@layer components`. The ring (which is implemented as a multi-value `box-shadow`) overrides the neon glow.
**How to avoid:** Remove `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` from `ui/input.tsx`'s base className entirely. The neon focus effect lives in globals.css `.cyber-input:focus-visible` only.
**Warning signs:** Input focus still shows a gray ring instead of teal glow.

### Pitfall 5: VirtualKeyboardBar buttons not covered
**What goes wrong:** VirtualKeyboardBar buttons use inline Tailwind classes (`bg-[#2e2e2e] text-[#d4d4d4]`) — they do not use the `Button` component, so global `buttonVariants` changes do not affect them.
**Why it happens:** VirtualKeyboardBar was intentionally kept lean with inline styles.
**How to avoid:** Separately update VirtualKeyboardBar button classes to use cyberpunk styling (per D-16). Apply the `cyber-btn` class directly or via an explicit className update.
**Warning signs:** All other buttons look cyberpunk; VirtualKeyboardBar buttons still look gray/rounded.

---

## Code Examples

Verified patterns from canonical sources:

### xterm.js ITheme — all keys
```typescript
// Source: @xterm/xterm TypeScript types — ITheme interface
// Full list of recognized keys (all optional):
interface ITheme {
  foreground?: string;
  background?: string;
  cursor?: string;
  cursorAccent?: string;
  selectionForeground?: string;
  selectionBackground?: string;
  selectionInactiveBackground?: string;
  black?: string;
  red?: string;
  green?: string;
  yellow?: string;
  blue?: string;
  magenta?: string;
  cyan?: string;
  white?: string;
  brightBlack?: string;
  brightRed?: string;
  brightGreen?: string;
  brightYellow?: string;
  brightBlue?: string;
  brightMagenta?: string;
  brightCyan?: string;
  brightWhite?: string;
  extendedAnsi?: string[];
}
```

### SessionHeader replacement structure
```tsx
// SessionHeader.tsx — after Phase 12
// The header bar renders as a cyberpunk panel with:
// - .session-header class (neon border, bg-panel, no border-radius)
// - session name: .session-header-title with .glitch when status==='working'
// - kill button: cyber-btn cyber-btn-danger pattern
// - back button: pixel text or icon with teal hover glow

export default function SessionHeader({ name, status, onKill, isKilling }) {
  const router = useRouter()
  return (
    <div className="session-header">
      <div className="session-header-left">
        <button className="session-back-btn" onClick={() => router.push('/')}>
          {/* exact appearance: Claude's discretion per D-07 */}
        </button>
        <span className={`session-header-title${status === 'working' ? ' glitch' : ''}`}>
          {name}
        </span>
      </div>
      <div className="session-header-right">
        <StatusBadge status={status} />
        <button
          className="cyber-btn cyber-btn-danger cyber-btn-sm"
          onClick={onKill}
          disabled={isKilling || status === 'closed'}
        >
          {isKilling ? 'CLOSING...' : 'CLOSE'}
        </button>
      </div>
    </div>
  )
}
```

### CVA buttonVariants — cyberpunk update
```typescript
// ui/button.tsx — after Phase 12
const buttonVariants = cva(
  // Base: keep layout utilities; add cyber-btn; remove rounded-md, ring, text-sm, font-medium
  "inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cyber-btn",
  {
    variants: {
      variant: {
        default: "cyber-btn-primary",
        destructive: "cyber-btn-danger",
        outline: "", // teal border already from cyber-btn base
        secondary: "",
        ghost: "border-transparent bg-transparent box-shadow-none",
        link: "text-[var(--teal)] underline-offset-4 hover:underline border-transparent",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3",       // rounded-md removed
        lg: "h-11 px-8",      // rounded-md removed
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| xterm.js default theme (green/white) | Full ITheme object with cyberpunk palette | Phase 12 | All terminal output colors match UI tokens |
| shadcn Dialog with `sm:rounded-lg` | Sharp-corner modal with neon border + corner brackets | Phase 12 | No more rounded corners on any dialog |
| shadcn Input with ring focus | CSS `:focus-visible` neon glow | Phase 12 | Consistent with panel/card hover glow pattern |
| shadcn Button with generic `bg-primary` | CVA variants with `cyber-btn` base | Phase 12 | Global — all buttons across app updated in one change |
| Browser-default checkbox | Radix Checkbox with pixel-checkbox CSS | Phase 12 | Square teal glow checkmark |

---

## Open Questions

1. **Back button appearance (D-07)**
   - What we know: Must fit cyberpunk theme; can be icon or pixel text; at Claude's discretion
   - What's unclear: Whether ChevronLeft icon should be kept (from current code) or replaced with `[<< BACK]` pixel text
   - Recommendation: Keep `ChevronLeft` icon but wrap in `cyber-btn` styling with teal color and hover glow — simpler, less visual noise in a narrow header

2. **Corner brackets on full terminal panel vs header only (D-08)**
   - What we know: At Claude's discretion; header-only is simpler; full wrap requires panel class on the TerminalPane container
   - What's unclear: Whether the `<div ref={containerRef}>` in TerminalPane can host `::before`/`::after` without clipping the xterm.js canvas
   - Recommendation: Apply corner brackets to the session header bar only, not the terminal container. The xterm canvas uses `overflow: hidden` on its internal container and adding `::before`/`::after` to the parent could interfere with resize calculations. Header-only is safer.

3. **DialogOverlay scanline (D-09)**
   - What we know: Body scanline is `body::before` at `z-index: 9999` — it already covers the modal backdrop
   - What's unclear: Whether a second scanline on the overlay itself would double the effect or if the body scanline is sufficient
   - Recommendation: The body scanline at z-index 9999 already sits above the dialog (z-index 50). A separate scanline on `DialogOverlay` is redundant. Instead, update `DialogOverlay`'s background from `bg-black/80` to a custom color class matching the mock (`rgba(5, 5, 15, 0.88)`) and rely on the existing body scanline for the CRT texture.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest (configured in monorepo) |
| Config file | vitest.config.ts (root or apps/web) |
| Quick run command | `pnpm --filter web test --run` |
| Full suite command | `pnpm test --run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| TERM-01 | SessionHeader renders with cyberpunk classes present | unit/snapshot | `pnpm --filter web test --run SessionHeader` | ❌ Wave 0 |
| TERM-02 | TerminalPane passes correct `theme` keys at Terminal construction | unit (mock Terminal) | `pnpm --filter web test --run TerminalPane` | ❌ Wave 0 |
| MODAL-01 | DialogContent className does not contain `rounded` | unit/snapshot | `pnpm --filter web test --run dialog` | ❌ Wave 0 |
| MODAL-02 | Input does not apply focus ring classes | unit/snapshot | `pnpm --filter web test --run input` | ❌ Wave 0 |
| MODAL-03 | buttonVariants default includes `cyber-btn` | unit | `pnpm --filter web test --run button` | ❌ Wave 0 |

**Note:** All requirements are pure CSS class / theme object changes. Tests are shallow render + className assertions — fast and reliable.

### Sampling Rate
- **Per task commit:** `pnpm --filter web test --run`
- **Per wave merge:** `pnpm test --run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/web/src/components/__tests__/SessionHeader.test.tsx` — covers TERM-01
- [ ] `apps/web/src/components/__tests__/TerminalPane.test.tsx` — covers TERM-02 (mock @xterm/xterm Terminal constructor, assert theme keys)
- [ ] `apps/web/src/components/ui/__tests__/dialog.test.tsx` — covers MODAL-01
- [ ] `apps/web/src/components/ui/__tests__/input.test.tsx` — covers MODAL-02
- [ ] `apps/web/src/components/ui/__tests__/button.test.tsx` — covers MODAL-03

---

## Sources

### Primary (HIGH confidence)
- `.planning/mock-ui-v1.2.html` — Canonical CSS values for `.btn`, `.modal-overlay`, `.field-input`, `.pixel-checkbox`, `.session-header`, `.terminal-body`. All numeric values and color codes taken directly from this file.
- `apps/web/src/app/globals.css` — Existing token definitions (`--teal-glow`, `--font-pixel`, `--bg-panel`, etc.) confirmed present. Existing patterns (`.panel`, `.session-card`, `.card-name.glitch`) confirmed available for reuse.
- `.planning/phases/12-terminal-modals-cyberpunk/12-CONTEXT.md` — Locked decisions D-01 through D-17.
- `@xterm/xterm` TypeScript types (ITheme interface) — All theme keys verified via package types shipped with the library.

### Secondary (MEDIUM confidence)
- `.planning/STATE.md` — Phase 11 pattern decisions ("CSS class pattern: globals.css owns all animation/glow rules") confirmed as established pattern. Ring conflict risk documented.
- `apps/web/src/components/ui/button.tsx`, `dialog.tsx`, `input.tsx`, `checkbox.tsx` — Direct code inspection; current state of each file fully read.

### Tertiary (LOW confidence)
- None. All critical findings were verified against the codebase or CONTEXT.md directly.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new dependencies; all libraries already installed and typed
- Architecture: HIGH — patterns directly from Phase 11 (confirmed in STATE.md) and mock HTML (read directly)
- Pitfalls: HIGH — ring conflict verified by reading globals.css + input.tsx; rounded-lg conflict verified by reading dialog.tsx; xterm theme flash documented in STATE.md Known Risks

**Research date:** 2026-03-30
**Valid until:** 2026-05-15 (stable — no fast-moving library changes affect this work)
