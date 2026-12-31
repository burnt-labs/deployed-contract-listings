---
title: CosmJS encoding compatibility hold is mirrored for npm and pnpm
type: dependency
scope: "{package.json,package-lock.json,pnpm-lock.yaml}"
confidence: 0.97
sources: [26]
updated: 2026-12-31
---
The CosmJS 0.39 dependency stack deliberately holds `@cosmjs/encoding`'s `@scure/base` dependency at `~2.2.0`.
`package.json` expresses the same hold twice: nested npm `overrides` and pnpm's `@cosmjs/encoding>@scure/base` selector.
Both checked-in lockfiles resolve `@scure/base` to 2.2.0; pnpm explicitly records that edge under `@cosmjs/encoding@0.39.0`.
PR #26 identifies this as an address-decoding compatibility hold, with removal tracked separately in ENG-2023.
When updating this stack, preserve the hold across both package managers and lockfiles until the compatibility fix is verified; do not treat it as redundant cleanup.
