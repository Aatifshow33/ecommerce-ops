/**
 * Contract tests: deriveReconcileOutcome — Phase 46.
 *
 * Locks the Phase 45 contract: reconcile recommendedAction must reflect
 * local Shopify variant-integrity debt, not only remote field-sync state.
 * Specifically:
 *   - in_sync + integrity debt → action becomes "resync", status stays "in_sync"
 *   - local_ahead + integrity debt → action stays "resync" (already correct)
 *   - remote_changed/mismatch + integrity debt → action stays "inspect" (not overwritten)
 *   - clean integrity → action is not promoted
 *
 * Pure function — zero DB/network setup required.
 */
import assert from "node:assert/strict";
import { deriveReconcileOutcome } from "../services/reconcile-service.js";

// ── A. in_sync + no_variant_row ────────────────────────────────────────────────
// status must stay "in_sync" (field comparison truth);
// recommendedAction must become "resync" (integrity debt override).
{
  const { status, recommendedAction } = deriveReconcileOutcome(false, false, "no_variant_row");
  assert.strictEqual(status, "in_sync",
    "fields match → status must be in_sync regardless of integrity debt");
  assert.strictEqual(recommendedAction, "resync",
    "in_sync + no_variant_row → recommendedAction must be resync");
}

// ── B. in_sync + missing_shopify_variant_id ────────────────────────────────────
{
  const { status, recommendedAction } = deriveReconcileOutcome(false, false, "missing_shopify_variant_id");
  assert.strictEqual(status, "in_sync",
    "fields match → status must be in_sync");
  assert.strictEqual(recommendedAction, "resync",
    "in_sync + missing_shopify_variant_id → recommendedAction must be resync");
}

// ── C. in_sync + ok integrity → no override, action stays "none" ──────────────
{
  const { status, recommendedAction } = deriveReconcileOutcome(false, false, "ok");
  assert.strictEqual(status, "in_sync");
  assert.strictEqual(recommendedAction, "none",
    "in_sync + ok integrity → recommendedAction must remain none");
}

// ── D. in_sync + null integrity (not applicable) → no override ────────────────
{
  const { recommendedAction } = deriveReconcileOutcome(false, false, null);
  assert.strictEqual(recommendedAction, "none",
    "null integrity must not trigger the resync override");
}

// ── E. local_ahead + integrity debt → action stays "resync" (already correct) ─
{
  const { status, recommendedAction } = deriveReconcileOutcome(false, true, "no_variant_row");
  assert.strictEqual(status, "local_ahead",
    "no diffs + drift → status must be local_ahead");
  assert.strictEqual(recommendedAction, "resync",
    "local_ahead + integrity debt → recommendedAction must remain resync");
}

// ── F. remote_changed + integrity debt → action stays "inspect" (not overwritten)
{
  const { status, recommendedAction } = deriveReconcileOutcome(true, false, "no_variant_row");
  assert.strictEqual(status, "remote_changed",
    "diffs + no drift → status must be remote_changed");
  assert.strictEqual(recommendedAction, "inspect",
    "remote_changed + integrity debt → recommendedAction must stay inspect, not be overwritten to resync");
}

// ── G. mismatch + integrity debt → action stays "inspect" (not overwritten) ───
{
  const { status, recommendedAction } = deriveReconcileOutcome(true, true, "missing_shopify_variant_id");
  assert.strictEqual(status, "mismatch",
    "diffs + drift → status must be mismatch");
  assert.strictEqual(recommendedAction, "inspect",
    "mismatch + integrity debt → recommendedAction must stay inspect");
}

console.log("✓ reconcile-action-contract: 13/13 assertions passed");
