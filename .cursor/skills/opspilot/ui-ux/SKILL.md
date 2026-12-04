---
name: opspilot-ui-ux
description: OpsPilot frontend design system and UI patterns. Load for web, design, or Figma tasks.
---

# OpsPilot UI / UX

## Design system source

- Art direction + tokens: `design.md` (root) — **source of truth for visual direction**
- Token implementation: `apps/web/app/globals.css`
- HTML sticker sheets: `components/*.html` (badge, button, card, input-field, table)
- Product primitives: `apps/web/components/ui/*`
- Showcase: `/design-system` (`app/design-system/page.tsx`)
- shadcn config: `apps/web/components.json` (`style: base-luma`, CSS variables, baseColor `neutral`)
- Build all UI to `design.md`; never invent a parallel visual system

## Stack conventions

- Tailwind CSS v4 via `@tailwindcss/postcss` (no separate `tailwind.config`)
- shadcn/ui with **Base UI** primitives (`@base-ui/react`), not Radix
- `cn` helper from `cn` package (`lib/utils.ts`)
- CVA for button variants
- Icons: `lucide-react` (shadcn) and `react-icons/lu` (feature UI)
- Fonts: **Inter** (`--font-sans`) + **JetBrains Mono** (`--font-mono`) for IDs, invoices, timestamps, money

## Design tokens

Use CSS variables / Tailwind theme mappings already defined in `globals.css` (from `design.md`):

- Core: `background`, `foreground`, `primary` (`#3525CD` light), `muted`, `card`, `border`, `destructive`, `success`, `warning`, `info`
- Containers: `primary-container`, `success-container`, `warning-container`, `info-container`, `error-container` (+ `on-*`)
- Surfaces: `background-subtle`, `surface`, `surface-hover`, `foreground-secondary`
- Sidebar: `--sidebar-*`
- Job/invoice status colors: `status-new`, `status-scheduled`, `status-assigned`, `status-en-route`, `status-in-progress`, `status-completed`, `status-cancelled`, `status-paid`, `status-overdue`, etc.
- Radius: `sm` 4px, `md`/`DEFAULT` 8px (buttons/inputs), `lg` 12px (cards/modals), `xl` 16px, `full` pills/avatars
- Motion: state-change `100ms ease-out`; surface-enter `200ms`; surface-exit `150ms`

Prefer existing status tokens over inventing new badge colors. Status colors are never decorative.

## Layout & navigation

- Auth: split marketing + form (`lg` breakpoint); marketing column hidden on small screens
- Dashboard: `OrgProvider` → `OrgGuard` → fixed `w-60` (240px) sidebar + sticky top bar + main with page margin 24px / `max-w-[1440px]`
- Page chrome: `PageHeader`, `OrgBreadcrumb`
- Sidebar: org switcher, role-filtered nav, sign out
- **Gap:** sidebar is not a mobile drawer yet; do not invent a second nav system—extend the existing sidebar when fixing responsive behavior
- Technician field: single-column + fixed bottom nav; touch targets ≥ 44px

## Component conventions

- Prefer `components/ui/*` primitives before adding new ones; read matching `@components/*.html` sticker when styling
- Feature UI lives in `components/<domain>/`
- Cards: hairline border, no heavy shadow; `rounded-lg` (12px) for panels; interactive cards for list/detail grouping
- Dialogs for create/edit and confirmations; list `?create=1` opens create dialog; `/new` routes redirect to that pattern
- Tables: shadcn `Table` in list views with filter controls above; mono + `tabular-nums` for IDs and money
- Selects: use Select over nested dialogs where the codebase already does (technician flows)
- Primary indigo only for primary actions and focused selection

## Forms

- Controlled inputs + native `<form onSubmit>`
- Manual validation helpers in feature files
- Shared primitives: `Input`, `Label`, `Textarea`, `Checkbox`, `Select`, `DatePicker` (Calendar + Popover + date-fns)
- Show submission progress and server errors via `toUserErrorMessage` / existing error UI

## Voice & content

- Direct, operational, calm; sentence case for titles/labels
- Actions: verb-object (`Create Job`, `Send Invoice`, `Assign Technician`)
- Domain nouns: Request, Job, Technician, Customer, Invoice, Payment, Dispatch
- Dates: `Dec 2, 2026` or `Today, 2:30 PM`

## Data & states

- TanStack Query for server state; invalidate related keys after mutations
- Org header via `lib/api/org-headers.ts`
- Always handle loading (`PageSkeleton` / local spinners), empty, error, and success
- Role-gate actions in UI **and** rely on API enforcement

## Established page patterns (reuse)

| Pattern | Examples |
|---------|----------|
| List + filters + create dialog | customers, jobs, service-requests, technicians |
| Detail + actions | `*-detail.tsx`, job execution |
| Day board | dispatch |
| Technician work | my-work list + execution |

When adding invoices/team/analytics/settings: mirror list/detail/dialog + query-module structure used by customers/jobs.

## Accessibility & responsive

- Semantic controls, labels, focus-visible styles from primitives
- Dialogs use `sm:max-w-*` patterns
- Grids use `sm:` / `lg:` / `xl:` breakpoints
- Do not ship features that only work at desktop width without checking existing responsive classes

## Do not

- Invent tokens or a second design language—extend `design.md` + `globals.css`
- Import unused `@repo/ui` starter unless deliberately revived
- Add react-hook-form/zod unless a broader form-standardization decision is made
- Create a different CRUD UX per module
- Use decorative gradients, oversized cards, or status colors for non-status chrome
