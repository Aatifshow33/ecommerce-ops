# Reconcile Guardrails

Internal reference for ownership, invariants, and safe extension of the reconcile feature.
Reconcile is structurally complete as of Phase 56. This doc exists to make regressions hard.

---

## Canonical ownership

| Concern | Owner file |
|---------|-----------|
| Shared types, Zod schemas, error code, contract failure helper | `packages/shared/src/contracts/index.ts` |
| Runtime validation — API boundary | `apps/api/src/routes/api/products.ts` (parses before `reply.send`) |
| Runtime validation — web boundary | `apps/web/src/lib/actions.ts` (parses before calling mapper) |
| Web presentation mapping + UI-state derivation | `apps/web/src/lib/reconcile-map.ts` |
| Rendering only | `apps/web/src/components/products/ProductPublishButton.tsx` |

`reconcile-map.ts` is the **canonical web-side presentation seam**. All reconcile semantic decisions (operator state, error tone, status tokens, integrity warnings) belong there.

---

## Non-drift rules

- Components **must not** re-derive reconcile semantics locally. Consume `ReconcileCheckUiState` and `VariantIntegrityUiState` from `reconcile-map.ts`.
- **Do not** duplicate `ReconcileStatus`, `RecommendedAction`, `ShopifyVariantIntegrity`, or `ReconcileCheckUiState` outside their declared owners.
- **Do not** bypass `ReconcileResponseDataSchema.safeParse` at either the API or web boundary. The parse must happen before the data is mapped or sent.
- **Do not** branch on raw error strings in components. Use `isContractViolation` / `errorToneClass` from `ReconcileCheckUiState`.
- **Do not** add reconcile-specific color, label, icon, or tooltip copy in component files.

---

## Protected paths

| File | Role |
|------|------|
| `packages/shared/src/contracts/index.ts` | Single source of truth for shared reconcile contract types and schemas |
| `apps/api/src/routes/api/products.ts` | API-side runtime parse gate |
| `apps/web/src/lib/actions.ts` | Web-side runtime parse gate |
| `apps/web/src/lib/reconcile-map.ts` | Web presentation seam — all derivation logic |
| `apps/web/src/lib/__tests__/reconcile-web-contract.test.ts` | 69-assertion contract test suite |
| `apps/api/src/lib/__tests__/reconcile-route-contract.test.ts` | API-side reconcile route contract tests |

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

These commands are also enforced by `.github/workflows/reconcile-guardrails.yml`.

---

## Safe extension rules

**Adding a new reconcile field** (e.g. a new diff field or integrity value):
1. Add type/schema to `packages/shared/src/contracts/index.ts` — bump both the Zod schema and the inferred type.
2. Rebuild shared: `pnpm run build` from `packages/shared`.
3. Update the API handler if the new field is computed server-side.
4. Update `mapCheckReconcileApiData` in `reconcile-map.ts` if the field needs web-side mapping.
5. Update derivation helpers (`deriveVariantIntegrityUiState`, `deriveReconcileCheckUiState`, etc.) in `reconcile-map.ts` — **not in components**.
6. Add assertions to `apps/web/src/lib/__tests__/reconcile-web-contract.test.ts`.

**Where not to add logic:**
- Do not add reconcile semantic logic in `ProductPublishButton.tsx` or any other component.
- Do not add a parallel type/schema in `actions.ts` or any component file.
- Do not add a new derivation helper outside `reconcile-map.ts`.

---

## Do not

- No component-local interpretation of `ReconcileStatus` or `RecommendedAction` values.
- No raw-error-string branching in JSX (use `isContractViolation` from `ReconcileCheckUiState`).
- No duplicate UI-state derivation — `deriveReconcileCheckUiState` is the single composition point.
- No route handler or web action that passes reconcile data through without parsing it against `ReconcileResponseDataSchema`.
- No new reconcile union/enum outside `packages/shared/src/contracts/index.ts`.
