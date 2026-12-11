---
version: 3
slug: "src-render-ts"
primary_target: "src/render.ts"
related_targets: ["src/index.ts"]
---

# Surface: trending page (`GET /` and `GET /?sort=github`, rendered by src/render.ts)

Mode: Read. A public developer checks what is gaining stars today and which repos are new or staying.

Audience and job: first-time and returning developers, desk or phone, a 10-second scan, then open a repo.
Content: one KV snapshot (about 17-25 repos), freshness (age and exact UTC time), per-repo history (days on chart, new today). API fields can be missing.
Order: `/` ranks by stars today, stable on ties; `/?sort=github` keeps github.com/trending's own order. `src/index.ts` reads `sort` and adds it to the ETag.
Constraints: no client JS (CSP has no script-src), fonts self-hosted in public/fonts (CSP font-src 'self'), follows system light/dark, keep "Not affiliated with GitHub" and the data credit.

## Direction contract

Revised 2026-12-11. Use one ordered list with sticky headings. Keep star gains aligned on the right across both orders. Use blue bars for daily gains, mint badges for first appearances and heavier type for frequent appearances.

Lead with the title, snapshot age and UTC time. Place totals next to the order links. Keep links usable without scripts. On phones, stack days under gains and hide avatars. DESIGN.md records the layout and color choices.
