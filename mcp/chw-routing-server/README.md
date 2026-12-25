# `babypulmo-chw-routing-mcp`

MCP server exposing CHW geo-routing and district-level load balancing for partner integrations.

**Prototype scaffold. Nothing here is deployed, and no pilot is agreed or scheduled.**

## Tools

| Tool | Purpose |
|---|---|
| `nearest_chw(lat, lon, radius_km, max_results)` | Available workers within the radius, nearest first, with open alert counts |
| `chw_load_balance(district, max_results)` | Available workers in a district, fewest open alerts first |

## Why

Partner systems — BRAC operations dashboard, Bangladesh DGHS district health planning, third-party telemedicine triage apps — can drive the same routing primitives Baby Pulmo's production webhook uses without coupling to our internal schema.

## Companion

Pairs with `../classifier-server/` and `../imci-rag-server/`. All three reuse the same Supabase project.
