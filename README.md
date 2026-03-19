# ecommerce-opsv1

Production-minded ecommerce automation operating system.

## Monorepo layout

```
.
├── apps/
│   ├── api          # Fastify REST API
│   └── web          # Next.js admin dashboard
├── packages/
│   ├── shared       # Shared types and constants
│   └── config       # Shared tsconfig / eslint / prettier
├── automation/
│   └── n8n          # n8n workflow exports
└── docs/            # Architecture and setup docs
```

## Quick start

```bash
# 1. Install dependencies
pnpm install

# 2. Copy env file
cp .env.example .env

# 3. Start API (port 3001)
pnpm dev:api

# 4. Start web (port 3000)
pnpm dev:web
```

See [docs/local-setup.md](docs/local-setup.md) for full setup instructions.
