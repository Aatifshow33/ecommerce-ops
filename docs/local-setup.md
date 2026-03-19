# Local Setup

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | ≥ 20 |
| pnpm | ≥ 9 |
| PostgreSQL | ≥ 15 |
| Docker (optional) | for running Postgres locally |

## 1. Clone and install

```bash
git clone <repo>
cd ecommerce-opsv1
pnpm install
```

## 2. Environment

```bash
cp .env.example .env
# Edit .env — at minimum set DATABASE_URL and JWT_SECRET
```

## 3. Database

```bash
# Option A: Docker
docker run --name ecom-pg -e POSTGRES_PASSWORD=password -e POSTGRES_DB=ecommerce_ops -p 5432:5432 -d postgres:15

# Option B: local Postgres
createdb ecommerce_ops
```

## 4. Prisma

```bash
pnpm --filter api db:generate   # generate Prisma client
pnpm --filter api db:migrate    # run migrations (Phase 2+)
```

## 5. Start apps

```bash
# In separate terminals:
pnpm dev:api     # http://localhost:3001
pnpm dev:web     # http://localhost:3000
```

## 6. Verify API

```bash
curl http://localhost:3001/health
# → {"status":"ok","timestamp":"...","uptime":...,"env":"development"}
```
