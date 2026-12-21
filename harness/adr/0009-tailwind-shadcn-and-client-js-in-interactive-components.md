# 0009 — Use Tailwind and shadcn/ui; client JavaScript only in interactive components

- Status: Accepted
- Date: 2026-12-21
- Ticket: #36

## Context

The app had a plain header and ~40 lines of global CSS. The ticket asks for a
product look: a fixed side menu on desktop, a drawer on phones, and one set of
components (button, field, table, card, dialog, alert) on every page. Until now
`CLAUDE.md` said forms work without client JavaScript and that a client
component is added only when a form cannot give the interaction.

## Decision

Use Tailwind CSS v4 and shadcn/ui-style components (Radix primitives, lucide
icons) in `src/components/ui/`, with colour tokens taken from the logo in
`src/app/globals.css`. Pages stay server components and forms still submit
through server actions and redirects. `"use client"` is allowed only for
components that need interaction: the side menu/drawer (`src/app/nav.tsx`),
the `Sheet` and the `Dialog`.

The rule in `CLAUDE.md` should read: "Pages and forms work server-side;
client JavaScript only in interactive components (menu, drawer, dialogs)".
`CLAUDE.md` was not edited (ask-first); the maintainer applies that wording.

## Alternatives considered

- **Own components and CSS, no dependency** — least JS, but every component
  (accessible drawer, focus return, Esc) is written and maintained by hand.
- **`<details>`/checkbox drawer with no JS** — works without JS but cannot
  close on choosing an item or on Esc, nor return focus.

## Consequences

- The drawer needs JavaScript; below 900px the menu button does nothing
  without it. Desktop navigation and every form still work without JS.
- Old global element rules (`table`, `input`, plain `button`) now live in
  `@layer components`, so Tailwind utilities override them. Pages not yet on
  the components (`events/[id]`, `som`) keep their look through them; move them
  to the components as they are touched.
- `Dialog` exists but is not used: no screen has a confirmation today.
