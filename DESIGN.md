---
version: alpha
name: David McGregor
description: "An editorial portfolio with an ivory and champagne name beside a moving gold trefoil on navy."
colors:
  primary: "#EAC38A"
  on-primary: "#0D1B2E"
  canvas: "#070E19"
  surface: "#0A1628"
  title: "#F7F1E5"
  body: "#C7CED7"
typography:
  display:
    fontFamily: Fraunces
    fontSize: 180px
    fontWeight: 400
    lineHeight: 0.9
    letterSpacing: -0.055em
  body:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: 350
    lineHeight: 1.53
  label:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
rounded:
  square: 0px
spacing:
  gutter: 48px
  phone: 20px
components:
  hero:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    typography: "{typography.body}"
  name:
    textColor: "{colors.title}"
    typography: "{typography.display}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
  ticker:
    backgroundColor: "{colors.surface}"
---

## Overview

David’s name and a continuous fluted metal knot share the first screen. The first action leads to Selected Work. Keep the path to the projects short even when the reader skips the scroll sequence.

## Colors

Use champagne on the surname and main action. Keep the brighter highlights and reflected steel blue inside the sculpture. Preserve the deeper gold on the rest of the page.

## Typography

Use Fraunces at optical size 144 for the name, with the surname italic. Use Inter for prose and JetBrains Mono for navigation, location and time.

## Layout

On wide screens give each side about half of the available width. On upright screens stack the artwork above the name. Reserve the artwork’s space while WebGL starts.

## Motion

Use one Lenis instance for wheel input. Keep native touch scrolling. Follow actual page position for the sculpture, ticker, portrait, practice chapters, project cards and contact photograph. Never require scrolling to finish an animation before a link works.

Use a still rendering of the same mesh under reduced motion or if WebGL is unavailable. Keep all four practice chapters reachable by button and preserve the project links.
