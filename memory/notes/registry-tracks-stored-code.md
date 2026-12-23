---
title: Registry deployment records describe stored code, not live instances
type: module
scope: "{contracts.json,scripts/verify-contracts.js,scripts/validate.js}"
confidence: 0.99
sources: [22, 21]
updated: 2026-12-23
---
Registry network blocks identify stored CosmWasm code; their presence does not establish an instantiated contract or product launch.
`scripts/verify-contracts.js` compares mainnet records with `/cosmwasm/wasm/v1/code` and correlates governance `MsgStoreCode` messages; it does not query instances.
`scripts/validate.js` requires only `code_id`, `hash`, and `governance` within `mainnet`, with no instance address field.
The One-Way Swap row illustrates this contract: mainnet code 70/proposal 68 and testnet code 2332 share a checksum in one listing (`contracts.json:1671-1695`).
Review additions against stored-code identity and provenance; require separate evidence before interpreting a listing as a live instance or launch.
