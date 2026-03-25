/**
 * Contract tests: web reconcile mapping and operator-facing display — Phase 48.
 * Phase 50 additions: E. ReconcileResponseDataSchema runtime boundary enforcement.
 *
 * Locks:
 *   A. mapCheckReconcileApiData preserves shopifyVariantIntegrity from API response
 *   B. mapCheckReconcileApiData preserves status and recommendedAction
 *   C. shouldShowVariantUnlinkedWarning is true for debt values (no_variant_row,
 *      missing_shopify_variant_id) and false for clean values (ok, null, undefined)
 *   D. ACTION_HINT_MAP: resync/inspect produce non-empty operator guidance;
 *      none produces null (must not imply "nothing to do" when debt is present
 *      — debt visibility comes from shouldShowVariantUnlinkedWarning, not the hint)
 *   E. ReconcileResponseDataSchema rejects invalid shapes at the web boundary
 *      (proves the schema is live; wiring is in checkReconciliationAction)
 *
 * Pure function tests — zero network, zero DOM, zero Next.js required.
 */
import assert from "node:assert/strict";
import {
  mapCheckReconcileApiData,
  shouldShowVariantUnlinkedWarning,
  ACTION_HINT_MAP,
  deriveReconcileOperatorState,
  deriveVariantIntegrityUiState,
  deriveReconcileErrorUiState,
  deriveReconcileCheckUiState,
} from "../reconcile-map";
import {
  ReconcileResponseDataSchema,
  summarizeReconcileContractIssues,
  RECONCILE_CONTRACT_ERROR_CODE,
} from "@ecommerce-ops/shared";

// ── Shared fixture ────────────────────────────────────────────────────────────

const LOCAL_SNAPSHOT = {
  title: "Phase48 Product",
  price: "10.00",
  sku: "REC48-SKU",
  productType: null,
} as const;

const REMOTE_SNAPSHOT = {
  title: "Phase48 Product",
  price: "10.00",
  sku: "REC48-SKU",
  productType: null,
  shopifyStatus: "active",
} as const;

// ── A & B: mapCheckReconcileApiData mapping contract ─────────────────────────

// A1. Debt case: in_sync + missing_shopify_variant_id + resync → all three preserved
{
  const result = mapCheckReconcileApiData({
    status: "in_sync",
    recommendedAction: "resync",
    shopifyDrifted: false,
    shopifyVariantIntegrity: "missing_shopify_variant_id",
    diffs: [],
    local: LOCAL_SNAPSHOT,
    remote: REMOTE_SNAPSHOT,
    checkedAt: "2026-03-24T00:00:00.000Z",
    shopifyProductId: "9447000000001",
  });
  assert.equal(result.success, true,
    "mapped result must have success: true");
  assert.equal(result.status, "in_sync",
    "mapped result must preserve status");
  assert.equal(result.recommendedAction, "resync",
    "mapped result must preserve recommendedAction");
  assert.equal(result.shopifyVariantIntegrity, "missing_shopify_variant_id",
    "mapped result must preserve shopifyVariantIntegrity");
}

// A2. Debt case: no_variant_row — integrity must not be dropped
{
  const result = mapCheckReconcileApiData({
    status: "in_sync",
    recommendedAction: "resync",
    shopifyVariantIntegrity: "no_variant_row",
    diffs: [],
    local: LOCAL_SNAPSHOT,
    remote: REMOTE_SNAPSHOT,
  });
  assert.equal(result.shopifyVariantIntegrity, "no_variant_row",
    "no_variant_row must not be dropped by mapping");
}

// B1. Clean case: ok integrity + none action → both preserved
{
  const result = mapCheckReconcileApiData({
    status: "in_sync",
    recommendedAction: "none",
    shopifyVariantIntegrity: "ok",
    diffs: [],
    local: LOCAL_SNAPSHOT,
    remote: REMOTE_SNAPSHOT,
  });
  assert.equal(result.status, "in_sync",
    "clean case: status must be preserved");
  assert.equal(result.recommendedAction, "none",
    "clean case: recommendedAction must be preserved");
  assert.equal(result.shopifyVariantIntegrity, "ok",
    "clean case: ok integrity must be preserved");
}

// B2. inspect case: remote_changed + inspect + debt → inspect not overwritten
{
  const result = mapCheckReconcileApiData({
    status: "remote_changed",
    recommendedAction: "inspect",
    shopifyVariantIntegrity: "no_variant_row",
    diffs: [{ field: "title", local: "Local", remote: "Remote" }],
    local: LOCAL_SNAPSHOT,
    remote: { ...REMOTE_SNAPSHOT, title: "Remote" },
  });
  assert.equal(result.status, "remote_changed",
    "remote_changed: status must be preserved");
  assert.equal(result.recommendedAction, "inspect",
    "remote_changed + debt: inspect must not be overwritten by mapping");
}

// B3. Absent optional fields → defaults applied correctly
{
  const result = mapCheckReconcileApiData({
    status: "in_sync",
    recommendedAction: "none",
    local: LOCAL_SNAPSHOT,
    remote: REMOTE_SNAPSHOT,
  });
  assert.equal(result.shopifyVariantIntegrity, null,
    "absent shopifyVariantIntegrity must default to null");
  assert.equal(result.shopifyDrifted, false,
    "absent shopifyDrifted must default to false");
  assert.deepEqual(result.diffs, [],
    "absent diffs must default to []");
  assert.equal(result.checkedAt, "",
    "absent checkedAt must default to empty string");
  assert.equal(result.shopifyProductId, "",
    "absent shopifyProductId must default to empty string");
}

// ── C: shouldShowVariantUnlinkedWarning display predicate ─────────────────────

// C1. no_variant_row → show warning
assert.equal(
  shouldShowVariantUnlinkedWarning("no_variant_row"),
  true,
  "no_variant_row must show the variant unlinked warning"
);

// C2. missing_shopify_variant_id → show warning
assert.equal(
  shouldShowVariantUnlinkedWarning("missing_shopify_variant_id"),
  true,
  "missing_shopify_variant_id must show the variant unlinked warning"
);

// C3. ok → no warning
assert.equal(
  shouldShowVariantUnlinkedWarning("ok"),
  false,
  "ok integrity must not show the variant unlinked warning"
);

// C4. null → no warning
assert.equal(
  shouldShowVariantUnlinkedWarning(null),
  false,
  "null integrity must not show the variant unlinked warning"
);

// C5. undefined → no warning
assert.equal(
  shouldShowVariantUnlinkedWarning(undefined),
  false,
  "undefined integrity must not show the variant unlinked warning"
);

// ── D: ACTION_HINT_MAP operator guidance contract ────────────────────────────

// D1. resync produces visible, non-empty operator guidance
assert.ok(
  typeof ACTION_HINT_MAP.resync === "string" && ACTION_HINT_MAP.resync.length > 0,
  "ACTION_HINT_MAP.resync must be a non-empty string so operators see guidance"
);

// D2. inspect produces visible, non-empty operator guidance
assert.ok(
  typeof ACTION_HINT_MAP.inspect === "string" && ACTION_HINT_MAP.inspect.length > 0,
  "ACTION_HINT_MAP.inspect must be a non-empty string so operators see guidance"
);

// D3. none is null — debt warning is shown via shouldShowVariantUnlinkedWarning,
//     not via the action hint, so this path must never produce a false "nothing to do" message
assert.equal(
  ACTION_HINT_MAP.none,
  null,
  "ACTION_HINT_MAP.none must be null — operator guidance is absent for no-action state"
);

// ── E: ReconcileResponseDataSchema runtime boundary enforcement ───────────────

// E1. Schema rejects an invalid status enum value — proves enum constraint is live
{
  const result = ReconcileResponseDataSchema.safeParse({
    productId: "prod-1",
    shopifyProductId: "sp-1",
    status: "not_a_real_status",
    recommendedAction: "none",
    shopifyDrifted: false,
    shopifyVariantIntegrity: null,
    diffs: [],
    checkedAt: "2026-03-25T00:00:00.000Z",
    local: { title: "T", price: "10.00", sku: "SKU1", productType: null },
    remote: { title: "T", price: "10.00", sku: "SKU1", productType: null, shopifyStatus: "active" },
  });
  assert.equal(result.success, false,
    "schema must reject an unrecognised status value");
}

// E2. Schema rejects a payload missing a required field — proves required field enforcement
{
  const result = ReconcileResponseDataSchema.safeParse({
    productId: "prod-2",
    // shopifyProductId intentionally omitted
    status: "in_sync",
    recommendedAction: "none",
    shopifyDrifted: false,
    shopifyVariantIntegrity: null,
    diffs: [],
    checkedAt: "2026-03-25T00:00:00.000Z",
    local: { title: "T", price: "10.00", sku: "SKU2", productType: null },
    remote: { title: "T", price: "10.00", sku: "SKU2", productType: null, shopifyStatus: "active" },
  });
  assert.equal(result.success, false,
    "schema must reject a payload missing shopifyProductId");
}

// ── F: deriveReconcileOperatorState canonical operator-state matrix ───────────

// F1–F3: debt + recommendedAction "resync"
{
  const state = deriveReconcileOperatorState({
    recommendedAction: "resync",
    shopifyVariantIntegrity: "no_variant_row",
  });
  assert.equal(state.showVariantUnlinkedWarning, true,
    "F1: debt+resync → showVariantUnlinkedWarning must be true");
  assert.ok(
    typeof state.actionHint === "string" && state.actionHint.length > 0,
    "F2: debt+resync → actionHint must be non-empty");
  assert.equal(state.isNoActionState, false,
    "F3: debt+resync → isNoActionState must be false");
}

// F4–F6: debt + recommendedAction "inspect"
{
  const state = deriveReconcileOperatorState({
    recommendedAction: "inspect",
    shopifyVariantIntegrity: "missing_shopify_variant_id",
  });
  assert.equal(state.showVariantUnlinkedWarning, true,
    "F4: debt+inspect → showVariantUnlinkedWarning must be true");
  assert.ok(
    typeof state.actionHint === "string" && state.actionHint.length > 0,
    "F5: debt+inspect → actionHint must reflect inspect path (non-empty)");
  assert.equal(state.isNoActionState, false,
    "F6: debt+inspect → isNoActionState must be false");
}

// F7–F9: clean integrity (ok) + recommendedAction "none"
{
  const state = deriveReconcileOperatorState({
    recommendedAction: "none",
    shopifyVariantIntegrity: "ok",
  });
  assert.equal(state.showVariantUnlinkedWarning, false,
    "F7: clean+none → showVariantUnlinkedWarning must be false");
  assert.equal(state.actionHint, null,
    "F8: clean+none → actionHint must be null");
  assert.equal(state.isNoActionState, true,
    "F9: clean+none → isNoActionState must be true");
}

// F10: clean integrity (ok) + recommendedAction "resync" — no false warning from action name alone
{
  const state = deriveReconcileOperatorState({
    recommendedAction: "resync",
    shopifyVariantIntegrity: "ok",
  });
  assert.equal(state.showVariantUnlinkedWarning, false,
    "F10: clean integrity+resync → showVariantUnlinkedWarning must be false (warning driven by integrity, not action)");
}

// F11: null integrity (not Shopify-linked or absent) treated as clean
{
  const state = deriveReconcileOperatorState({
    recommendedAction: "none",
    shopifyVariantIntegrity: null,
  });
  assert.equal(state.showVariantUnlinkedWarning, false,
    "F11: null integrity → showVariantUnlinkedWarning must be false");
}

// ── G: deriveVariantIntegrityUiState canonical integrity presentation helper ──

// G1–G2: no_variant_row is debt
{
  const state = deriveVariantIntegrityUiState("no_variant_row");
  assert.equal(state.hasIntegrityDebt, true,
    "G1: no_variant_row → hasIntegrityDebt must be true");
  assert.equal(state.showVariantUnlinkedWarning, true,
    "G2: no_variant_row → showVariantUnlinkedWarning must be true");
}

// G3–G4: missing_shopify_variant_id is debt
{
  const state = deriveVariantIntegrityUiState("missing_shopify_variant_id");
  assert.equal(state.hasIntegrityDebt, true,
    "G3: missing_shopify_variant_id → hasIntegrityDebt must be true");
  assert.equal(state.showVariantUnlinkedWarning, true,
    "G4: missing_shopify_variant_id → showVariantUnlinkedWarning must be true");
}

// G5–G6: ok is clean
{
  const state = deriveVariantIntegrityUiState("ok");
  assert.equal(state.hasIntegrityDebt, false,
    "G5: ok → hasIntegrityDebt must be false");
  assert.equal(state.showVariantUnlinkedWarning, false,
    "G6: ok → showVariantUnlinkedWarning must be false");
}

// G7–G8: null/undefined is clean
{
  const stateNull = deriveVariantIntegrityUiState(null);
  assert.equal(stateNull.hasIntegrityDebt, false,
    "G7: null → hasIntegrityDebt must be false");
  const stateUndef = deriveVariantIntegrityUiState(undefined);
  assert.equal(stateUndef.showVariantUnlinkedWarning, false,
    "G8: undefined → showVariantUnlinkedWarning must be false");
}

// ── H: summarizeReconcileContractIssues canonical failure helper ──────────────

// H1–H3: invalid status enum → canonical code + normalized issues with field path
{
  const parseResult = ReconcileResponseDataSchema.safeParse({
    productId: "p1",
    shopifyProductId: "sp1",
    status: "not_valid",        // invalid enum value
    recommendedAction: "none",
    shopifyDrifted: false,
    shopifyVariantIntegrity: null,
    diffs: [],
    checkedAt: "2026-03-25T00:00:00.000Z",
    local: { title: "T", price: "10.00", sku: "SKU1", productType: null },
    remote: { title: "T", price: "10.00", sku: "SKU1", productType: null, shopifyStatus: "active" },
  });
  assert.equal(parseResult.success, false, "precondition: bad status must fail parse");
  const failure = summarizeReconcileContractIssues(parseResult.error!);
  assert.equal(failure.code, RECONCILE_CONTRACT_ERROR_CODE,
    "H1: invalid status → failure.code must be the canonical error code");
  assert.ok(failure.issues.length > 0,
    "H2: invalid status → failure.issues must be non-empty");
  assert.ok(failure.issues.some((s) => s.includes("status")),
    "H3: invalid status → at least one issue must reference the 'status' field path");
}

// H4: missing required field → issues reference the missing field name
{
  const parseResult = ReconcileResponseDataSchema.safeParse({
    productId: "p2",
    // shopifyProductId intentionally omitted
    status: "in_sync",
    recommendedAction: "none",
    shopifyDrifted: false,
    shopifyVariantIntegrity: null,
    diffs: [],
    checkedAt: "2026-03-25T00:00:00.000Z",
    local: { title: "T", price: "10.00", sku: "SKU2", productType: null },
    remote: { title: "T", price: "10.00", sku: "SKU2", productType: null, shopifyStatus: "active" },
  });
  assert.equal(parseResult.success, false, "precondition: missing field must fail parse");
  const failure = summarizeReconcileContractIssues(parseResult.error!);
  assert.ok(failure.issues.some((s) => s.includes("shopifyProductId")),
    "H4: missing shopifyProductId → failure.issues must reference the missing field");
}

// ── I: deriveReconcileErrorUiState reconcile error UI semantics ───────────────

// I1–I2: contract violation → distinct, non-generic operator state
{
  const state = deriveReconcileErrorUiState({
    error: "Reconcile response does not match expected contract",
    code: "RECONCILE_CONTRACT_VIOLATION",
  });
  assert.equal(state.isContractViolation, true,
    "I1: RECONCILE_CONTRACT_VIOLATION → isContractViolation must be true");
  assert.ok(
    typeof state.message === "string" && state.message !== "remote check failed",
    "I2: RECONCILE_CONTRACT_VIOLATION → message must be distinct from the generic fallback");
}

// I3–I4: generic error (no code) → generic fallback, not a contract violation
{
  const state = deriveReconcileErrorUiState({ error: "API unavailable — is the server running?" });
  assert.equal(state.isContractViolation, false,
    "I3: generic error (no code) → isContractViolation must be false");
  assert.equal(state.message, "remote check failed",
    "I4: generic error → message must be the stable generic fallback");
}

// ── J: deriveReconcileCheckUiState full reconcile-check presentation matrix ──

// Shared base for success-path inputs
const SUCCESS_BASE = {
  success: true as const,
  shopifyDrifted: false,
  diffs: [] as { field: string; local: string; remote: string }[],
  local: LOCAL_SNAPSHOT,
  remote: REMOTE_SNAPSHOT,
  checkedAt: "2026-03-25T00:00:00.000Z",
  shopifyProductId: "sp-1",
};

// J1: null → idle
{
  const state = deriveReconcileCheckUiState(null);
  assert.equal(state.kind, "idle",
    "J1: null input → kind must be 'idle'");
}

// J2–J5: success debt + resync
{
  const state = deriveReconcileCheckUiState({
    ...SUCCESS_BASE,
    status: "in_sync",
    recommendedAction: "resync",
    shopifyVariantIntegrity: "no_variant_row",
  });
  assert.equal(state.kind, "success",
    "J2: success result → kind must be 'success'");
  assert.ok(state.kind === "success" && state.showVariantUnlinkedWarning,
    "J3: debt+resync → showVariantUnlinkedWarning must be true");
  assert.ok(state.kind === "success" && typeof state.actionHint === "string" && state.actionHint.length > 0,
    "J4: debt+resync → actionHint must be non-empty");
  assert.ok(state.kind === "success" && state.isNoActionState === false,
    "J5: debt+resync → isNoActionState must be false");
}

// J6–J7: success clean + none
{
  const state = deriveReconcileCheckUiState({
    ...SUCCESS_BASE,
    status: "in_sync",
    recommendedAction: "none",
    shopifyVariantIntegrity: "ok",
  });
  assert.ok(state.kind === "success" && state.isNoActionState,
    "J6: clean+none → isNoActionState must be true");
  assert.ok(state.kind === "success" && !state.showVariantUnlinkedWarning,
    "J7: clean+none → showVariantUnlinkedWarning must be false");
}

// J8–J9: success inspect + debt
{
  const state = deriveReconcileCheckUiState({
    ...SUCCESS_BASE,
    status: "remote_changed",
    recommendedAction: "inspect",
    shopifyVariantIntegrity: "missing_shopify_variant_id",
    diffs: [{ field: "title", local: "A", remote: "B" }],
  });
  assert.ok(state.kind === "success" && state.showVariantUnlinkedWarning,
    "J8: inspect+debt → showVariantUnlinkedWarning must be true");
  assert.ok(state.kind === "success" && typeof state.actionHint === "string" && state.actionHint.length > 0,
    "J9: inspect+debt → inspect actionHint must be non-empty");
}

// J10–J11: error contract violation
{
  const state = deriveReconcileCheckUiState({
    error: "Reconcile response does not match expected contract",
    code: "RECONCILE_CONTRACT_VIOLATION",
  });
  assert.equal(state.kind, "error",
    "J10: error result → kind must be 'error'");
  assert.ok(state.kind === "error" && state.isContractViolation,
    "J11: contract violation → isContractViolation must be true");
}

// J12–J13: error generic (no code)
{
  const state = deriveReconcileCheckUiState({
    error: "API unavailable — is the server running?",
  });
  assert.equal(state.kind, "error",
    "J12: generic error → kind must be 'error'");
  assert.ok(state.kind === "error" && !state.isContractViolation,
    "J13: generic error → isContractViolation must be false");
}

// ── K: Phase 56 — status tokens, warningTooltip, errorToneClass ──────────────

// K1–K3: deriveVariantIntegrityUiState warningTooltip per integrity value
assert.ok(
  typeof deriveVariantIntegrityUiState("no_variant_row").warningTooltip === "string" &&
    deriveVariantIntegrityUiState("no_variant_row").warningTooltip!.length > 0,
  "K1: no_variant_row → warningTooltip must be a non-empty string"
);
assert.ok(
  typeof deriveVariantIntegrityUiState("missing_shopify_variant_id").warningTooltip === "string" &&
    deriveVariantIntegrityUiState("missing_shopify_variant_id").warningTooltip!.length > 0,
  "K2: missing_shopify_variant_id → warningTooltip must be a non-empty string"
);
assert.equal(
  deriveVariantIntegrityUiState("ok").warningTooltip,
  null,
  "K3: ok integrity → warningTooltip must be null"
);

// K4–K6: deriveReconcileCheckUiState success path surfaces status display tokens
{
  const state = deriveReconcileCheckUiState({
    ...SUCCESS_BASE,
    status: "in_sync",
    recommendedAction: "none",
    shopifyVariantIntegrity: "ok",
  });
  assert.ok(
    state.kind === "success" && typeof state.statusIcon === "string" && state.statusIcon.length > 0,
    "K4: in_sync success → statusIcon must be a non-empty string"
  );
  assert.ok(
    state.kind === "success" && state.statusLabel === "in sync",
    "K5: in_sync success → statusLabel must be 'in sync'"
  );
  assert.ok(
    state.kind === "success" && state.statusColor.includes("green"),
    "K6: in_sync success → statusColor must reference the green palette"
  );
}

// K7: success debt path → warningTooltip propagated into state
{
  const state = deriveReconcileCheckUiState({
    ...SUCCESS_BASE,
    status: "in_sync",
    recommendedAction: "resync",
    shopifyVariantIntegrity: "no_variant_row",
  });
  assert.ok(
    state.kind === "success" && typeof state.warningTooltip === "string" && state.warningTooltip.length > 0,
    "K7: debt+resync → warningTooltip in success state must be a non-empty string"
  );
}

// K8–K9: deriveReconcileCheckUiState error path surfaces errorToneClass
{
  const contractState = deriveReconcileCheckUiState({
    error: "Reconcile response does not match expected contract",
    code: "RECONCILE_CONTRACT_VIOLATION",
  });
  assert.ok(
    contractState.kind === "error" && contractState.errorToneClass.includes("orange"),
    "K8: contract violation → errorToneClass must reference the orange palette"
  );
}
{
  const genericState = deriveReconcileCheckUiState({
    error: "API unavailable — is the server running?",
  });
  assert.ok(
    genericState.kind === "error" && genericState.errorToneClass.includes("red"),
    "K9: generic error → errorToneClass must reference the red palette"
  );
}

console.log("✓ reconcile-web-contract: 69/69 assertions passed");
