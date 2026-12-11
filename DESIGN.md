---
name: Trending Repos
description: A daily GitHub leaderboard with star gains and distinct days on the chart.
colors:
  sheet: "#ffffff"
  ink: "#10131a"
  muted: "#525969"
  blue: "#1046ed"
  wash: "#eff5ff"
  rule: "#dce1e9"
  track: "#e1e5ee"
  head: "#eef1f6"
  mint: "#d2fbe4"
  green: "#00663f"
typography:
  display:
    fontFamily: "Archivo, sans-serif"
    fontWeight: 800
    fontSize: "clamp(34px, 4.4vw, 56px)"
    letterSpacing: "-.055em"
    lineHeight: 1.05
  title:
    fontFamily: "Archivo, sans-serif"
    fontWeight: 800
    fontSize: "19px"
  body:
    fontFamily: "Archivo, sans-serif"
    fontWeight: 400
    fontSize: "15px"
    lineHeight: 1.45
  gain:
    fontFamily: "Archivo, sans-serif"
    fontWeight: 800
    fontSize: "24px"
spacing:
  gutter: "min(4%, 50px)"
  gutter-phone: "16px"
  cell-gap: "12px"
  row-pad: "14px"
rounded:
  badge: "7px"
  switch: "9px"
  avatar: "10px"
components:
  rank-switch-active:
    backgroundColor: "{colors.blue}"
    textColor: "#ffffff"
  new-tag:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.green}"
  chart-row:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    padding: "14px 18px"
---

# Trending Repos

The page answers two questions at a glance. Which projects gained the most stars today? Which ones keep coming back?

## Header and order

Three blue slashes precede the title. Show the snapshot age and exact UTC time together. Omit both for invalid timestamps. After 12 hours, change the status dot to amber and show a text warning.

Show repository count, total daily gain and the count of new entries above the chart. Omit the new count when zero. Two ordinary links switch order. Mark the active link with aria-current and a solid blue fill.

## Chart

Use one ordered list within a 1240px page. Align the sticky column headings with rank, repository, days trending and stars today. Separate rows with fine rules. Tint the first row, hovered rows and rows with keyboard focus.

- Use monospaced two-digit ranks and tabular numbers. Each owner avatar sits beside the text. Show the owner’s initial when the snapshot lacks a supported avatar URL.
- Emphasize the repository name within one owner/name link. Follow the description with available language, stars, forks and external homepage. Keep exact counts and topics available to screen readers.
- Count distinct UTC days since 5 October 2026. Increase weight at four and seven days. Use a mint New badge for first appearances and a dash for missing history.
- Scale blue bars against the largest gain. Give positive gains an 8% minimum and zero gains no fill. In GitHub order, mark the highest gain with a solid blue chip. Break ties by rank.

## Responsive behavior

Show topics visually from 761px through 1000px. Through 1000px, reduce avatars from 48px to 36px and use medium descriptions. Through 760px, omit avatars, put the day count below the gain and stack the summary above the order links. Allow long names to wrap. At 380px and below, reduce title and control sizes.

Follow the system color scheme. Dark mode uses a #10131a background, #f4f6fc text and #87acff gains. Solid controls retain white text on #1046ed. Keep a visible outline on focused links. Explain the bars below the list. In forced colors, keep bars visible and underline the active order. The page needs no client script or animation.

## Link preview

Generate public/og.png with npm run og. Keep the rows abstract so cached previews never show old ranks.
