# Publish Guardrails

Internal reference for ownership, invariants, and safe extension of the publish/resync/lastPublishRun surface.
Publish is structurally complete as of Phase 60. This doc exists to make regressions hard.

---

## Canonical ownership

| Concern | Owner file |
|---------|-----------|
| Shared wire-format schemas (`PublishResponseDataSchema`, `ResyncResponseDataSchema`, `LastPublishRunSchema`) | `packages/shared/src/contracts/index.ts` |
| Runtime validation — API boundary (publish, resync, lastPublishRun in list) | `apps/api/src/routes/api/products.ts` |
| Runtime validation — web action boundary (publishProductAction, resyncProductAction) | `apps/web/src/lib/actions.ts` |
| Runtime validation — web data boundary (lastPublishRun per product item) | `apps/web/src/lib/api.ts` |
| Canonical publish operator-state derivation | `apps/web/src/lib/publish-operator-state.ts` |
| Rendering only | `apps/web/src/components/products/ProductPublishButton.tsx` |

`publish-operator-state.ts` is the **canonical web-side publish presentation seam**. All publish-surface semantic decisions (lastRunFailed, needsAction, showOutOfSync, hadFailedAttempt, variant warning) belong there.

---

## Non-drift rules

- **Do not** duplicate `PublishResponseDataSchema`, `ResyncResponseDataSchema`, or `LastPublishRunSchema` outside `packages/shared/src/contracts/index.ts`.
- **Do not** bypass `PublishResponseDataSchema.safeParse` / `ResyncResponseDataSchema.safeParse` at the API or web action boundary.
- **Do not** bypass `LastPublishRunSchema.nullable().safeParse` in `getProducts` (`apps/web/src/lib/api.ts`).
- **Do not** silently default invalid publish/resync or lastPublishRun data to `""`, `false`, or `null` — contract failures must be deterministic (500 at API, throw at web).
- **Components must not** re-derive publish operator semantics locally. Consume `PublishOperatorState` from `publish-operator-state.ts`.
- **Do not** add publish-specific color, label, or tooltip copy in component files.

---

## Protected paths

| File | Role |
|------|------|
| `packages/shared/src/contracts/index.ts` | Single source of truth for shared publish/resync/lastPublishRun schemas |
| `apps/api/src/routes/api/products.ts` | API-side runtime parse gates (publish, resync, lastPublishRun) |
| `apps/web/src/lib/actions.ts` | Web-side runtime parse gates (publishProductAction, resyncProductAction) |
| `apps/web/src/lib/api.ts` | Web-side runtime parse gate (lastPublishRun per product item in getProducts) |
| `apps/web/src/lib/publish-operator-state.ts` | Web presentation seam — all publish operator-state derivation |
| `apps/api/src/lib/__tests__/publish-route-contract.test.ts` | API publish/resync contract tests (14 assertions) |
| `apps/api/src/lib/__tests__/products-last-publish-run-contract.test.ts` | API lastPublishRun contract tests (13 assertions) |
| `apps/web/src/lib/__tests__/publish-web-contract.test.ts` | Web publish/resync boundary contract tests (11 assertions) |
| `apps/web/src/lib/__tests__/products-last-publish-run-web-contract.test.ts` | Web lastPublishRun boundary contract tests (12 assertions) |
| `apps/web/src/lib/__tests__/publish-operator-state.test.ts` | Publish operator-state matrix tests (42 assertions) |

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

These commands are also enforced by `.github/workflows/publish-guardrails.yml`.

---

## Safe extension rules

**Adding a new publish or resync response field:**
1. Add type/schema to `packages/shared/src/contracts/index.ts`.
2. Rebuild shared: `pnpm run build` from `packages/shared`.
3. Update the API handler parse gate in `apps/api/src/routes/api/products.ts`.
4. Update `publishProductAction` / `resyncProductAction` in `apps/web/src/lib/actions.ts`.
5. Add assertions to `apps/api/src/lib/__tests__/publish-route-contract.test.ts` and `apps/web/src/lib/__tests__/publish-web-contract.test.ts`.

**Adding a new lastPublishRun field:**
1. Add to `LastPublishRunSchema` in `packages/shared/src/contracts/index.ts`.
2. Rebuild shared.
3. Update the `wireForValidation` object in the API pre-validation loop (`apps/api/src/routes/api/products.ts`).
4. The web `LastPublishRunSchema.nullable().safeParse` in `apps/web/src/lib/api.ts` validates automatically — verify the new field is accepted.
5. Update `derivePublishOperatorState` in `publish-operator-state.ts` if the new field has operator-facing meaning.
6. Add assertions to the contract tests.

**Adding a new publish operator-state field:**
1. Add to `PublishOperatorState` in `publish-operator-state.ts`.
2. Derive it inside `derivePublishOperatorState` — **not in the component**.
3. Add assertions to `apps/web/src/lib/__tests__/publish-operator-state.test.ts`.

**Where not to add logic:**
- Do not add publish semantic logic in `ProductPublishButton.tsx` or any other component.
- Do not add a parallel schema in `actions.ts`, `api.ts`, or any component file.
- Do not add a new publish operator-state derivation helper outside `publish-operator-state.ts`.

---

## Do not

- No component-local reinterpretation of `lastPublishRun`, `shopifyDrifted`, or `shopifyVariantIntegrity` — all publish-surface meaning belongs in `publish-operator-state.ts`.
- No silent defaulting on invalid publish/resync responses or invalid lastPublishRun data.
- No duplicate publish UI-state derivation — `derivePublishOperatorState` is the single composition point.
- No route handler or web action that passes publish data through without parsing it against the shared contract schema.
- No new publish wire type/schema outside `packages/shared/src/contracts/index.ts`.
