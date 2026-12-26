---
name: Our Year 2027
themes:
  journal:   # A, default
    bg: "#F6F1E7"; surface: "#FFFDF8"; surface-2: "#EDE5D4"; ink: "#1E2A24"; ink-2: "#59625B"
    accent: "#1F4D3A"; accent-ink: "#FFFFFF"; accent-soft: "#DCE8DF"; ring-track: "#E3DAC6"
    success: "#2E6B44"; warning: "#8A5800"; danger: "#A3302B"
    persons: ["#2D6A8C", "#9A4A6B", "#5F7526", "#8C6517", "#6A4C93", "#2F6B6B", "#A0472E", "#4B5A8C"]
    fonts: { display: "Fraunces Variable 600", body: "Inter Variable 400/600" }
  luxe:      # B
    bg: "#0B0F1A"; surface: "#151B2B"; surface-2: "#1D2538"; ink: "#F2EFE8"; ink-2: "#A7AEBF"
    accent: "#D9B46A"; accent-ink: "#1A1405"; accent-soft: "#2A2516"; ring-track: "#283149"
    success: "#6FCF97"; warning: "#F2C14E"; danger: "#FF8A7E"
    persons: ["#82B4FF", "#F49AAB", "#7FD8A8", "#C7A3FF", "#F2C14E", "#6FD3E0", "#FFB37A", "#B8C4FF"]
    fonts: { display: "Inter Variable 600, -0.02em", body: "Inter Variable, tabular numbers" }
  bright:    # C
    bg: "#FFFFFF"; surface: "#F5F5F7"; surface-2: "#EAEAEE"; ink: "#1D1D1F"; ink-2: "#5C5C66"
    accent: "#1D1D1F"; accent-ink: "#FFFFFF"; accent-soft: "#EDEDF0"; ring-track: "#E6E6EB"
    success: "#156B40"; warning: "#935C00"; danger: "#C4262E"; focus: "#0062E6"
    persons: ["#0062E6", "#D92D35", "#0B7A3B", "#8A44C8", "#C2410C", "#0E7490", "#BE185D", "#4D7C0F"]
    fonts: { display: "Plus Jakarta Sans Variable 700", body: "Plus Jakarta Sans Variable 400/600" }
space: [4, 8, 12, 16, 24, 32, 48, 64]
type: { xs: "12/16", sm: "14/20", md: "17/25 body", lg: "20/26", xl: "28/34", 2xl: "40/44 big numbers" }
radius: { sm: 10, md: 16, lg: "22 (bright 26)", pill: 999 }
motion: { ease: "cubic-bezier(.2,.8,.2,1)", press: "140ms scale .96", route-and-sheet: "240ms", ring: "600ms, on change only" }
---

# Our Year 2027: design

Source of truth for values: `src/styles/tokens.css` and `src/styles/themes.css` (the contrast test reads that file).
References: Apple web principles (one idea per screen, quiet chrome, type does the work); `lovable` and `mastercard`
(warm paper canvas, A); `linear.app` and `superhuman` (dark, precise, one gold accent, B); `airbnb` (white canvas,
people's colours carry the personality, C).

## Overview
One memorable element, the **Year Ribbon**: 12 month segments at the top of Home with milestone dots (filled = done,
ring = planned), past months soft, the current month in the accent (in Bright: in your own colour) and labelled.
Boldness is spent there and in the "This month" hero. Everything else is quiet lists on the page background.

## Colors
- Accent is for actions only (primary pill, active chip, ring fill). Person colours are for avatars, ribbon (Bright), step
  ticks and family bars, never for body text. Colour is never the only signal: every state also has a word or an icon
  ("Overdue" + clock, "Late, from February", avatars carry an initial, the ring carries the %).
- Contrast is tested automatically (`tests/contrast.test.js`): text >= 4.5:1 on bg/surface/surface-2, accent-ink on accent
  >= 4.5:1, person colours >= 3:1 against bg and surface, avatar text >= 4.5:1, focus ring >= 3:1.

## Typography
Journal: Fraunces for display (greeting, titles, big numbers, quotes in italic), Inter for UI. Luxe: Inter only, tight
tracking, tabular numbers. Bright: Plus Jakarta Sans, 700 only for big numbers. All sizes in rem, so Android font
scaling works. Sentence case everywhere, no ALL-CAPS labels.

## Layout
Phone first at 390 px: 16 px side margins, 16 px gaps, primary actions in the lower half (thumb zone), tab bar 64 px +
safe area, FAB 56 px bottom right. 600-899 px: phone layout centred, max 600. >= 900 px: 240 px side nav, content max
720 (Home 1040 in two columns, the ribbon spans both), sheets become centred 480 px dialogs.

## Elevation and shapes
No drop shadows on cards. Journal and Bright cards are a lighter surface; Luxe cards are translucent glass
(`backdrop-filter`) with a 1 px inner highlight over one very soft navy radial (the only atmosphere). Only sheets, the
FAB and toasts cast a shadow. Radii: rows 10, cards 22 (Bright 26), pills fully round.

## Components
Pill button (primary / outline / text), icon button 44, list row (56-80 px, pressed = surface-2), progress ring (40 /
160 px, number inside), money bar (8 / 12 px), habit tick 56 px (pops 1 -> 1.12 -> 1), segmented status buttons 64 px,
5 mood faces 52 px, chips 44 px, switch 52x32, colour swatches (taken colours show the owner's initial and are disabled),
theme tiles with a mini ribbon, bottom sheet with handle + swipe-down + focus trap, toast (status / alert).

## Do's and don'ts
- Do: one focal point per screen, verbs on buttons ("Check in", "Add money"), warm plain copy with no guilt
  ("No check-in on Read 12 books since 2 Feb."), at most one exclamation mark ("Target reached!").
- Don't: emoji, gradient blobs, stacks of identical cards, dot-joined meta strings, orange/coral on cream, colour-only meaning.

## Responsive and motion
`prefers-reduced-motion` sets every duration to 0. The theme is applied before first paint (inline script reads
`oy:theme`) so a reload never flashes the wrong theme. Status bar colour follows the theme on Android.
