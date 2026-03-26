# Margin Dispatch Guardrails

Internal reference for ownership, invariants, and safe extension of the product gross-margin recomputation dispatch seam.
The margin dispatch contract is structurally complete as of Phase 67. This doc exists to make regressions hard.

---

## Canonical ownership

| Concern | Owner file |
|---------|-----------|
| Gross-margin dispatch logic (`resolveCreateGrossMarginTarget`, `resolveUpdateGrossMarginTarget`) | `apps/api/src/lib/services/product-service.ts` |
| Economics formulas (`computeGrossMarginTarget` and others) | `apps/api/src/lib/services/economics.ts` |
| Contract tests locking all dispatch branches and asymmetries | `apps/api/src/lib/__tests__/product-service-margin-dispatch.test.ts` |

`resolveCreateGrossMarginTarget` and `resolveUpdateGrossMarginTarget` in `product-service.ts` are the **canonical dispatch seam** for gross-margin persistence on every product write. All create/update margin routing must go through these helpers, not through inline branching in call sites.

---

## Non-drift rules

- **Do not** re-encode dispatch branching inline inside `createProduct` or `updateProduct` — the helpers are the single source of dispatch truth.
- **Do not** change the create/update semantics (override / recompute / omit-update) without updating `product-service-margin-dispatch.test.ts`.
- **Do not** change the create-vs-update `null` asymmetry without an explicit semantics phase and contract-test update:
  - create path: explicit `null` falls through to auto-compute
  - update path: explicit `null` is stored as null
- **Do not** mix economics formula rewrites with dispatch edits — they are separate concerns with separate tests.
- **Do not** duplicate `resolveCreateGrossMarginTarget` or `resolveUpdateGrossMarginTarget` outside `product-service.ts`.

---

## Protected paths

| File | Role |
|------|------|
| `apps/api/src/lib/services/product-service.ts` | Single dispatch seam — all create/update gross-margin routing |
| `apps/api/src/lib/services/economics.ts` | Economics formulas — called by dispatch helpers |
| `apps/api/src/lib/__tests__/product-service-margin-dispatch.test.ts` | Pure-function contract tests (14 assertions) |

### Mandatory validation commands

Run these in order before merging any change that touches the protected paths above:

```sh
# 1. Build shared (apps depend on its dist output)
cd packages/shared && pnpm run build

# 2. API — tests and typecheck
cd apps/api && pnpm run test && pnpm run typecheck

# 3. Web — tests and typecheck
cd apps/web && pnpm run test && pnpm run typecheck
```

These commands are also enforced by `.github/workflows/margin-dispatch-guardrails.yml`.

---

## Safe extension rules

**Adding a new dispatch branch (e.g. a new field that triggers recompute):**
1. Add the branch to `resolveUpdateGrossMarginTarget` (or `resolveCreateGrossMarginTarget`) in `product-service.ts`.
2. Add corresponding assertions to `product-service-margin-dispatch.test.ts` covering the new branch and any interaction with existing branches.
3. Do not add the logic inline in `createProduct` / `updateProduct` — keep it in the helpers.

**Changing economics formula behavior:**
1. Update `apps/api/src/lib/services/economics.ts`.
2. Update `apps/api/src/lib/__tests__/economics-contract.test.ts` to reflect the new behavior.
3. Dispatch tests do not need updating unless the dispatch routing itself changes — the two seams are independent.

**Where not to add logic:**
- Do not add gross-margin branching in route handlers.
- Do not add a second copy of dispatch logic in any other service.
- Do not change `Prisma.Decimal → Number()` conversion behavior in `resolveUpdateGrossMarginTarget` without updating the B3/B4 assertions that lock it.

---

## Do not

- No inline `grossMarginTarget` branching inside `createProduct` or `updateProduct` — delegate to the helpers.
- No duplicate dispatch helpers outside `product-service.ts`.
- No silent semantics changes to the create `null` → auto-compute or update `null` → store null behavior without contract-test updates.
- No formula rewrites mixed into dispatch edits in the same commit.
- No changes to the `Number(existing.landedCost)` / `Number(existing.targetPrice)` conversion path without updating the Decimal-conversion assertions (B3, B4).
