---
name: "OpsPilot Design System"
description: "Clean, high-craft light-first SaaS design system for OpsPilot field-service operations, built with Indigo accents, crisp neutral surfaces, and Inter typography."
source: provided
character: "Light-mode-first operational SaaS with Linear-like keyboard clarity, Stripe Dashboard financial legibility, Attio CRM hierarchy, and Cal.com scheduling density. Neutral slate surfaces, hairline borders, focused Indigo primary—built for daily field-service speed, not decoration."
tokens: "Canonical values below; implemented in apps/web/app/globals.css. Prefer CSS variables in product UI."
contrast: "Primary on white and status containers sized for operational badges; verify body/on-surface ≥ 4.5:1 in light and dark."
---

## Build mandate

Every OpsPilot surface ships complete and operational: clear hierarchy, scannable tables, unmistakable primary actions, and full states (empty, loading, error). Prefer hairline borders and tonal stepping over shadows and decorative gradients. Maximalist in information clarity, minimalist in chrome.

## Overview

OpsPilot is an AI-powered operations management platform for small field-service businesses (5–20 employees) such as HVAC repair, appliance service, and property maintenance. The visual language combines the typographic precision and keyboard-first clarity of Linear, the financial legibility of Stripe Dashboard, the structured CRM hierarchy of Attio, and the calm scheduling density of Cal.com.

The interface is **light-mode first** with full **dark-mode support**, anchored by neutral white and subtle slate-gray surfaces, hairline borders, and a focused Indigo/Blue primary accent. Every surface is designed for daily operational speed—eliminating visual clutter, oversized cards, and decorative gradients in favor of scannable tables, clear status indicators, and unmistakable primary actions.

## Colors

The palette pairs crisp, neutral slate surfaces (`#FFFFFF` cards on `#F8FAFC` canvas) with an accessible Indigo primary (`#4338CA` / `#4F46E5`) and semantic status tokens for operational clarity. Status colors (`success`, `warning`, `info`, `error`) are reserved strictly for job states, payment statuses, and alerts—never used decoratively.

```yaml
colors:
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  info: "#1D4ED8"
  on-info: "#FFFFFF"
  info-container: "#DBEAFE"
  on-info-container: "#1E3A8A"
  light:
    primary: "#3525CD"
    on-primary: "#FFFFFF"
    primary-container: "#E0E7FF"
    on-primary-container: "#1E1B4B"
    secondary: "#475569"
    on-secondary: "#FFFFFF"
    secondary-container: "#F1F5F9"
    on-secondary-container: "#1E293B"
    tertiary: "#7E3000"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFEDD5"
    on-tertiary-container: "#7C2D12"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FEE2E2"
    on-error-container: "#7F1D1D"
    background: "#F8FAFC"
    on-background: "#0F172A"
    surface: "#F8FAFC"
    surface-dim: "#E2E8F0"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F8FAFC"
    surface-container: "#F1F5F9"
    surface-container-high: "#E2E8F0"
    surface-container-highest: "#CBD5E1"
    on-surface: "#0F172A"
    surface-variant: "#F1F5F9"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#E2E8F0"
    inverse-surface: "#0F172A"
    inverse-on-surface: "#F8FAFC"
    inverse-primary: "#C3C0FF"
    shadow: "#0F172A"
    scrim: "#0F172A"
  dark:
    primary: "#C3C0FF"
    on-primary: "#1D00A5"
    primary-container: "#312E81"
    on-primary-container: "#E0E7FF"
    secondary: "#CBD5E1"
    on-secondary: "#0F172A"
    secondary-container: "#1E293B"
    on-secondary-container: "#E2E8F0"
    tertiary: "#FFB695"
    on-tertiary: "#571F00"
    tertiary-container: "#7C2D12"
    on-tertiary-container: "#FFEDD5"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#7F1D1D"
    on-error-container: "#FEE2E2"
    background: "#0B0F19"
    on-background: "#F1F5F9"
    surface: "#0B0F19"
    surface-dim: "#0B0F19"
    surface-bright: "#1E293B"
    surface-container-lowest: "#0F172A"
    surface-container-low: "#131C2E"
    surface-container: "#182235"
    surface-container-high: "#1E293B"
    surface-container-highest: "#334155"
    on-surface: "#F1F5F9"
    surface-variant: "#1E293B"
    on-surface-variant: "#94A3B8"
    outline: "#64748B"
    outline-variant: "#1E293B"
    inverse-surface: "#F1F5F9"
    inverse-on-surface: "#0F172A"
    inverse-primary: "#4F46E5"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

OpsPilot uses **Inter** across all display, headline, title, body, and label roles for crisp legibility at high operational density, paired with **JetBrains Mono** for job IDs, invoice numbers, timestamps, and tabular financial figures.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.3px
  title-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: -0.1px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop applications use a persistent 240px left sidebar paired with a fluid main workspace (`max-w-[1440px]`) and a sticky 56px top bar. Grids use CSS Grid with an explicit 4px/8px spacing scale. Tablet views collapse the sidebar behind a drawer toggle; mobile views (especially the Technician field app) use a single-column stacked layout with a fixed bottom navigation bar and touch-friendly 44px+ targets.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is achieved through **low-contrast hairline outlines** (`1px solid outline-variant`) and subtle tonal stepping (`surface` `#F8FAFC` canvas behind `surface-container-lowest` `#FFFFFF` cards). Heavy drop shadows are avoided; only floating menus, modals, and command palettes use a tight, diffused ambient shadow.

## Shapes

Corners are crisp and structured: `8px` (`DEFAULT`) for buttons, inputs, and inner cards; `12px` (`md`) for primary dashboard cards, panels, and modals; `4px` (`sm`) for compact badges and table tags; and `9999px` (`full`) for status pills and avatars.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and functional. Hover states and focus rings respond immediately (`100ms`), while drawers, dropdowns, and modals decelerate smoothly (`200ms`). Nothing loops or animates purely for decoration.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone**: Direct, operational, and calm. No marketing buzzwords or exclamation marks.
- **Capitalisation**: Sentence case for page titles, table headers, and form labels; concise verb-object labels for actions (`Create Job`, `Send Invoice`, `Assign Technician`).
- **Terminology**: Use consistent domain nouns: `Request`, `Job`, `Technician`, `Customer`, `Invoice`, `Payment`, `Dispatch`.
- **Numbers & Dates**: All currency, percentages, counts, and timestamps use `tabular-nums`. Dates format as `Dec 2, 2026` or `Today, 2:30 PM`.

## Composition patterns

- **App shell**: 240px sidebar + sticky 56px top bar + fluid main (`max-w-[1440px]`, page margin 24px).
- **List pages**: filters above a dense table; primary CTA in the page header.
- **Detail pages**: identity + status first; actions secondary; related records in calm sections.
- **Field / technician**: single column, fixed bottom nav, 44px+ targets.

## Component & usage rules

- Primary accent only for primary actions and focused selection—never decorative fills.
- Status colors only for job/payment/alert semantics.
- Prefer tables and tonal surfaces over oversized cards and gradient chrome.
- Elevation: hairline `outline-variant` borders first; ambient shadow only for menus, modals, command palette.
- Radius: buttons/inputs `8px`; dashboard cards/modals `12px`; compact badges `4px`; pills/avatars `full`.

## Components

Product UI primitives live in `apps/web/components/ui/*`. Canonical HTML sticker sheets for agent/reference use live in `components/`. Each file contains styled HTML with `<!-- COMPONENT: name -->` markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`

## Responsive & accessibility direction

- Collapse sidebar to a drawer on tablet; bottom nav on technician mobile.
- Touch targets ≥ 44px on field surfaces.
- Visible focus rings at `100ms`; do not remove outline styles.
- Prefer semantic tables, labels, and status text—not color alone.
