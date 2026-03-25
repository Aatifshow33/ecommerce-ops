/**
 * Contract tests: publish operator state — Phase 60.
 *
 * Locks the canonical publish-surface operator-state matrix for
 * derivePublishOperatorState() so semantic drift cannot accumulate
 * silently in ProductPublishButton.
 *
 * Covers:
 *   A. Unpublished product (no shopifyProductId)
 *   B. Published product (has shopifyProductId)
 *   C. Variant integrity debt
 *   D. null lastPublishRun on a published product
 *
 * Pure function tests — zero React, zero DOM, zero network required.
 */
import assert from "node:assert/strict";
import { derivePublishOperatorState } from "../publish-operator-state";

// ── A: Unpublished product ─────────────────────────────────────────────────────

// A1. Unpublished, no publish run ever — clean base state, no false failures
{
  const state = derivePublishOperatorState({
    shopifyProductId: null,
    lastPublishRun: null,
    shopifyDrifted: false,
    shopifyVariantIntegrity: null,
  });
  assert.equal(state.isPublished, false,
    "A1: no shopifyProductId → isPublished=false");
  assert.equal(state.hadFailedAttempt, false,
    "A1: no run → hadFailedAttempt=false");
  assert.equal(state.prevAttemptTooltip, null,
    "A1: no run → prevAttemptTooltip=null");
  assert.equal(state.needsAction, false,
    "A1: unpublished, no failure → needsAction=false");
  assert.equal(state.showOutOfSync, false,
    "A1: not drifted → showOutOfSync=false");
  assert.equal(state.lastRunFailed, false,
    "A1: no run → lastRunFailed=false (published-path field only)");
}

// A2. Unpublished, prior publish attempt failed — failure state visible
{
  const state = derivePublishOperatorState({
    shopifyProductId: null,
    lastPublishRun: {
      status: "failed",
      completedAt: null,
      errorMessage: "Credentials missing",
      createdAt: "2024-09-01T10:00:00.000Z",
    },
    shopifyDrifted: false,
    shopifyVariantIntegrity: null,
  });
  assert.equal(state.isPublished, false,
    "A2: still unpublished");
  assert.equal(state.hadFailedAttempt, true,
    "A2: failed run before any Shopify link → hadFailedAttempt=true");
  assert.equal(state.prevAttemptTooltip, "Credentials missing",
    "A2: errorMessage forwarded to prevAttemptTooltip");
  assert.equal(state.lastRunFailed, false,
    "A2: lastRunFailed is the published-path field — must be false here");
  assert.equal(state.needsAction, false,
    "A2: needsAction applies to the published sync path only");
}

// A3. Unpublished, failed attempt with null errorMessage — falls back to default
{
  const state = derivePublishOperatorState({
    shopifyProductId: null,
    lastPublishRun: {
      status: "failed",
      completedAt: null,
      errorMessage: null,
      createdAt: "2024-09-01T10:00:00.000Z",
    },
    shopifyDrifted: false,
    shopifyVariantIntegrity: null,
  });
  assert.equal(state.hadFailedAttempt, true,
    "A3: failed run → hadFailedAttempt=true");
  assert.equal(state.prevAttemptTooltip, "Previous attempt failed",
    "A3: null errorMessage → default fallback tooltip");
}

// ── B: Published product ───────────────────────────────────────────────────────

// B1. Published, successful last run, no drift, no integrity debt — clean state
{
  const state = derivePublishOperatorState({
    shopifyProductId: "9433863389439",
    lastPublishRun: {
      status: "completed",
      completedAt: "2024-09-01T12:00:00.000Z",
      errorMessage: null,
      createdAt: "2024-09-01T11:59:00.000Z",
    },
    shopifyDrifted: false,
    shopifyVariantIntegrity: "ok",
  });
  assert.equal(state.isPublished, true,
    "B1: has shopifyProductId → isPublished=true");
  assert.equal(state.lastRunFailed, false,
    "B1: completed run → lastRunFailed=false");
  assert.equal(state.needsAction, false,
    "B1: no drift, no failure → needsAction=false");
  assert.equal(state.showOutOfSync, false,
    "B1: not drifted → showOutOfSync=false");
  assert.equal(state.showVariantUnlinkedWarning, false,
    "B1: integrity ok → no variant warning");
  assert.equal(state.hadFailedAttempt, false,
    "B1: published product → hadFailedAttempt=false (unpublished-path field)");
}

// B2. Published, last sync failed — lastRunFailed and needsAction set
{
  const state = derivePublishOperatorState({
    shopifyProductId: "9433863389439",
    lastPublishRun: {
      status: "failed",
      completedAt: null,
      errorMessage: "Shopify API timeout",
      createdAt: "2024-09-01T11:59:00.000Z",
    },
    shopifyDrifted: false,
    shopifyVariantIntegrity: "ok",
  });
  assert.equal(state.lastRunFailed, true,
    "B2: failed run on published product → lastRunFailed=true");
  assert.equal(state.needsAction, true,
    "B2: lastRunFailed drives needsAction=true");
  assert.equal(state.lastSyncFailedTooltip, "Shopify API timeout",
    "B2: errorMessage forwarded to lastSyncFailedTooltip");
  assert.equal(state.hadFailedAttempt, false,
    "B2: published path — hadFailedAttempt must be false");
}

// B3. Published, last sync failed, null errorMessage — falls back to default
{
  const state = derivePublishOperatorState({
    shopifyProductId: "9433863389439",
    lastPublishRun: {
      status: "failed",
      completedAt: null,
      errorMessage: null,
      createdAt: "2024-09-01T11:59:00.000Z",
    },
    shopifyDrifted: false,
    shopifyVariantIntegrity: "ok",
  });
  assert.equal(state.lastRunFailed, true,
    "B3: failed run → lastRunFailed=true");
  assert.equal(state.lastSyncFailedTooltip, "Last sync attempt failed",
    "B3: null errorMessage → default fallback tooltip");
}

// B4. Published, drifted, last run succeeded — drift alone drives needsAction
{
  const state = derivePublishOperatorState({
    shopifyProductId: "9433863389439",
    lastPublishRun: {
      status: "completed",
      completedAt: "2024-09-01T12:00:00.000Z",
      errorMessage: null,
      createdAt: "2024-09-01T11:59:00.000Z",
    },
    shopifyDrifted: true,
    shopifyVariantIntegrity: "ok",
  });
  assert.equal(state.showOutOfSync, true,
    "B4: shopifyDrifted=true → showOutOfSync=true");
  assert.equal(state.needsAction, true,
    "B4: drift alone → needsAction=true");
  assert.equal(state.lastRunFailed, false,
    "B4: last run completed — only drift drives needsAction here");
}

// B5. Published, drifted AND last run failed — both signals present
{
  const state = derivePublishOperatorState({
    shopifyProductId: "9433863389439",
    lastPublishRun: {
      status: "failed",
      completedAt: null,
      errorMessage: "timeout",
      createdAt: "2024-09-01T11:59:00.000Z",
    },
    shopifyDrifted: true,
    shopifyVariantIntegrity: "ok",
  });
  assert.equal(state.needsAction, true,
    "B5: drift + failure → needsAction=true");
  assert.equal(state.showOutOfSync, true,
    "B5: drift signal present");
  assert.equal(state.lastRunFailed, true,
    "B5: failure signal present");
}

// ── C: Variant integrity debt ──────────────────────────────────────────────────

// C1. Published, no_variant_row — warning visible with correct tooltip
{
  const state = derivePublishOperatorState({
    shopifyProductId: "9433863389439",
    lastPublishRun: null,
    shopifyDrifted: false,
    shopifyVariantIntegrity: "no_variant_row",
  });
  assert.equal(state.showVariantUnlinkedWarning, true,
    "C1: no_variant_row → showVariantUnlinkedWarning=true");
  assert.ok(
    state.variantWarningTooltip?.includes("No local variant row"),
    "C1: tooltip must describe the no_variant_row debt"
  );
}

// C2. Published, missing_shopify_variant_id — warning visible with correct tooltip
{
  const state = derivePublishOperatorState({
    shopifyProductId: "9433863389439",
    lastPublishRun: null,
    shopifyDrifted: false,
    shopifyVariantIntegrity: "missing_shopify_variant_id",
  });
  assert.equal(state.showVariantUnlinkedWarning, true,
    "C2: missing_shopify_variant_id → showVariantUnlinkedWarning=true");
  assert.ok(
    state.variantWarningTooltip?.includes("shopifyVariantId is missing"),
    "C2: tooltip must describe the missing variant ID debt"
  );
}

// C3. Published, integrity ok — no warning, no tooltip
{
  const state = derivePublishOperatorState({
    shopifyProductId: "9433863389439",
    lastPublishRun: null,
    shopifyDrifted: false,
    shopifyVariantIntegrity: "ok",
  });
  assert.equal(state.showVariantUnlinkedWarning, false,
    "C3: integrity ok → no variant warning");
  assert.equal(state.variantWarningTooltip, null,
    "C3: no debt → variantWarningTooltip=null");
}

// C4. Unpublished, integrity null (not yet Shopify-linked) — no warning
{
  const state = derivePublishOperatorState({
    shopifyProductId: null,
    lastPublishRun: null,
    shopifyDrifted: false,
    shopifyVariantIntegrity: null,
  });
  assert.equal(state.showVariantUnlinkedWarning, false,
    "C4: null integrity (not linked) → no variant warning");
}

// ── D: null lastPublishRun on a published product ──────────────────────────────

// D1. Published, no lastPublishRun at all — no false failure state
{
  const state = derivePublishOperatorState({
    shopifyProductId: "9433863389439",
    lastPublishRun: null,
    shopifyDrifted: false,
    shopifyVariantIntegrity: "ok",
  });
  assert.equal(state.isPublished, true,
    "D1: has shopifyProductId → isPublished=true");
  assert.equal(state.lastRunFailed, false,
    "D1: null run → no false failure state");
  assert.equal(state.needsAction, false,
    "D1: no drift, no run failure → needsAction=false");
  assert.equal(state.lastSyncFailedTooltip, null,
    "D1: no failure → lastSyncFailedTooltip=null");
}

console.log("✓ publish-operator-state: 42/42 assertions passed");
