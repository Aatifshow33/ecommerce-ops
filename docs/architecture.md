# Architecture

## Overview

`ecommerce-opsv1` is a monorepo-based ecommerce automation operating system.

## Monorepo layout

| Path | Purpose |
|------|---------|
| `apps/api` | Fastify REST API — business logic, DB access |
| `apps/web` | Next.js admin dashboard — operator UI |
| `packages/shared` | Shared TypeScript types and constants |
| `packages/config` | Shared tooling config (tsconfig, eslint, prettier) |
| `automation/n8n` | n8n workflow exports |
| `docs/` | Developer documentation |

## Tech stack

| Layer | Technology |
|-------|-----------|
| API framework | Fastify 4 |
| ORM | Prisma 5 |
| Database | PostgreSQL 15 |
| Frontend | Next.js 14 (App Router) |
| Styling | Tailwind CSS 3 |
| UI components | shadcn/ui (Phase 2+) |
| Automation | n8n |
| Package manager | pnpm workspaces |
| Language | TypeScript 5 |

## Data flow (Phase 2+)

```
n8n workflows
    ↓ webhook / REST
apps/api (Fastify)
    ↓ Prisma
PostgreSQL
    ↑
apps/web (Next.js)  →  API calls → apps/api
```

## Phase roadmap

| Phase | Scope |
|-------|-------|
| 1 (current) | Monorepo scaffold, API health route, admin shell UI |
| 2 | Domain models, CRUD endpoints, real dashboard data |
| 3 | n8n workflow integrations, automation triggers |
| 4 | Alerting, margin engine, reporting |
